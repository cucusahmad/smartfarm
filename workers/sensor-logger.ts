import "dotenv/config";
import { setTimeout as sleep } from "node:timers/promises";
import { db } from "../lib/db.ts";
import { createSensorFirebase } from "../lib/firebase-admin.ts";
import { runLogRetention } from "../lib/log-retention-service.ts";
import { syncPumpStatuses } from "../services/pump-status.service.ts";
import { parsePathGrants, SensorLoggingService } from "../services/sensor-logging.service.ts";

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required.");
  const grants = parsePathGrants(process.env.SENSOR_FIREBASE_PATH_GRANTS ?? "{}");
  const shutdown = new AbortController();
  const stop = () => shutdown.abort();
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);

  const firebase = createSensorFirebase();
  const logging = new SensorLoggingService(grants, (path, receive, cancel) => {
    const ref = firebase.database.ref(path);
    const listener = ref.on("value", (snapshot) => receive(snapshot.val()), cancel);
    return () => ref.off("value", listener);
  });
  const connection = firebase.database.ref(".info/connected");
  let connected = false;
  let cleanup: Promise<void> | undefined;
  let pumpSync: Promise<void> | undefined;
  let nextCleanup = 0;
  let nextRefresh = 0;
  let expired = 0;
  let cleanupFailed = false;
  let refreshFailed = false;
  try {
    connection.on("value", (snapshot) => {
      const online = snapshot.val() === true;
      if (online !== connected) console.info(online ? "Firebase connected" : "Firebase disconnected, waiting for SDK reconnect");
      connected = online;
    });
    pumpSync = (async () => {
      while (!shutdown.signal.aborted) {
        const startedAt = Date.now();
        if (connected) {
          try {
            await syncPumpStatuses(firebase.database, () => connected && !shutdown.signal.aborted);
          } catch (error) {
            console.error("Pump sync failed", error instanceof Error ? error.name : "UnknownError");
          }
        }
        await sleep(Math.max(0, startedAt + 5000 - Date.now()), undefined, { signal: shutdown.signal }).catch(() => {});
      }
    })();
    console.info("Sensor logger started");
    while (!shutdown.signal.aborted) {
      if (Date.now() >= nextRefresh) {
        try {
          await logging.refresh();
          refreshFailed = false;
        } catch (error) {
          refreshFailed = true;
          console.error("Sensor configuration refresh failed", error instanceof Error ? error.name : "UnknownError");
        }
        nextRefresh = Date.now() + (refreshFailed ? 5000 : 10_000);
      }
      if (shutdown.signal.aborted) break;
      if (!cleanup && Date.now() >= nextCleanup) {
        nextCleanup = Date.now() + 60_000;
        cleanup = runLogRetention().then((count) => {
          expired = count;
          cleanupFailed = false;
        }).catch(() => {
          cleanupFailed = true;
          console.error("Sensor retention cycle failed");
        }).finally(() => { cleanup = undefined; });
      }

      let delay = 1000;
      try {
        logging.connect();
        const result = await logging.flush(() => connected, shutdown.signal);
        const status = {
          checkedAt: new Date(),
          saved: result.saved,
          errors: result.errors + Number(cleanupFailed) + Number(refreshFailed) + Number(!connected),
          expired,
        };
        await db.sensorLoggingStatus.upsert({ where: { id: 1 }, create: { id: 1, ...status }, update: status });
        if (status.saved) console.info("Sensor readings saved", status.saved);
      } catch (error) {
        console.error("Sensor logging cycle failed", error instanceof Error ? error.name : "UnknownError");
        delay = 5000;
      }
      await sleep(delay, undefined, { signal: shutdown.signal }).catch(() => {});
    }
  } finally {
    shutdown.abort();
    logging.close();
    connection.off();
    try {
      await firebase.close();
    } finally {
      await Promise.all([cleanup, pumpSync]);
      process.off("SIGINT", stop);
      process.off("SIGTERM", stop);
      console.info("Sensor logger stopped");
    }
  }
}

main().finally(() => db.$disconnect()).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Sensor worker failed");
  process.exitCode = 1;
});
