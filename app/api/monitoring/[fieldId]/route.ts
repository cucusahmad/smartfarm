import { applicationDefault, getApps, initializeApp } from "firebase-admin/app";
import { getDatabase, type DataSnapshot } from "firebase-admin/database";
import { deviceName } from "@/lib/irrigation";
import { db } from "@/lib/db";
import { firebaseConfig } from "@/lib/firebase-config";
import { firebaseDeviceKey, readNodeTelemetry, readPump, readWater, type NodeTelemetry, type PumpReading, type WaterReading } from "@/lib/monitoring";
import { fieldScope, currentUser } from "@/lib/session";

const databaseURL = process.env.FIREBASE_DATABASE_URL || firebaseConfig.databaseURL;

const headers = { "Cache-Control": "private, no-store" };

type RegisteredPump = {
  id: number;
  name: string;
  active: boolean;
  automatic: boolean;
  sensors: { id: number; name: string; type: string; active: boolean; firebasePath: string; reportingIntervalMs: number }[];
};

function waterSensorNames(pump: RegisteredPump) {
  return pump.sensors.filter((sensor) => sensor.type === "WATER_LEVEL" &&
    sensor.name !== "esp32_01").map((sensor) => sensor.name);
}

export async function GET(request: Request, { params }: { params: Promise<{ fieldId: string }> }) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Silakan masuk." }, { status: 401 });

  const { fieldId } = await params;
  const id = Number(fieldId);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    return Response.json({ error: "Lahan tidak ditemukan." }, { status: 404 });
  }

  const field = await db.farmField.findFirst({
    where: { id, ...fieldScope(user) },
    select: {
      pumps: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          name: true,
          active: true,
          automatic: true,
          sensors: { orderBy: { id: "asc" }, select: { id: true, name: true, type: true, active: true, firebasePath: true, reportingIntervalMs: true } },
        },
      },
    },
  });
  if (!field) return Response.json({ error: "Lahan tidak ditemukan." }, { status: 404 });

  const readWaterSensors = () => db.pumpSensor.findMany({
    where: { type: "WATER_LEVEL", pump: { fieldId: id, field: fieldScope(user) } },
    select: { name: true, latestReading: true },
  });
  const devices = field.pumps.map(pump => ({
    ...pump, sensors: pump.sensors.map(({ id, name, type, active, reportingIntervalMs }) =>
      ({ id, name, type, active, reportingIntervalMs })),
  }));
  const searchParams = new URL(request.url).searchParams;
  if (searchParams.get("live") === "1") return liveResponse(request.signal, readWaterSensors, field.pumps, devices, () =>
    db.fieldPump.findMany({
      where: { fieldId: id, field: fieldScope(user), id: { in: field.pumps.map((pump) => pump.id) } },
      select: { id: true, automatic: true, runningSince: true, offAt: true },
    }),
  );

  const includeStatus = searchParams.get("status") === "1";
  const snapshot = (readings: unknown[] | null) =>
    Response.json(includeStatus ? { pumps: devices, readings } : readings, { headers });
  return snapshot((await readWaterSensors()).map(displayWater).filter(Boolean));
}

type WaterRow = { name: string; latestReading: unknown };

function displayWater({ name, latestReading }: WaterRow) {
  if (!latestReading || typeof latestReading !== "object") return;
  return readWater(name, { ...latestReading, nama_sensor: name });
}

function liveResponse(
  signal: AbortSignal,
  readWaterSensors: () => Promise<WaterRow[]>,
  pumps: RegisteredPump[],
  devices: unknown[],
  readRuntime: () => Promise<{ id: number; automatic: boolean; runningSince: Date | null; offAt: Date | null }[]>,
) {
  const pumpSensors = new Map<string, Set<string>>();
  const otherSensorNames = new Set(pumps.flatMap(({ sensors }) => sensors
    .filter(({ name, type }) => type !== "WATER_LEVEL" && name !== "esp32_01" && firebaseDeviceKey(name))
    .map(({ name }) => name)));
  for (const pump of pumps) {
    if (!firebaseDeviceKey(pump.name)) continue;
    const names = pumpSensors.get(pump.name) ?? new Set<string>();
    for (const sensor of pump.sensors) if (sensor.type === "WATER_LEVEL") names.add(deviceName(sensor));
    pumpSensors.set(pump.name, names);
  }

  const encoder = new TextEncoder();
  let dispose = () => {};
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const detach: (() => void)[] = [];
      const pending = new Set<string>();
      const readings = new Map<string, WaterReading>();
      const sensorNodes = new Map<string, NodeTelemetry>();
      const pumpNodes = new Map<string, NodeTelemetry>();
      const pumpReadings = new Map<string, PumpReading>();
      let closed = false;
      const send = (message: string) => controller.enqueue(encoder.encode(message));
      const close = () => {
        if (closed) return;
        dispose();
        controller.close();
      };
      // Revalidate the session and registered device mapping on each reconnect.
      const expiry = setTimeout(close, 55_000);
      const initialTimeout = setTimeout(close, 10_000);
      const heartbeat = setInterval(() => send(": keepalive\n\n"), 15_000);
      let runtimeTimer: ReturnType<typeof setTimeout> | undefined;
      let previousRuntime: string | undefined;

      async function publishRuntime() {
        try {
          const [runtime, water] = await Promise.all([readRuntime(), readWaterSensors()]);
          if (closed) return;
          readings.clear();
          for (const pump of pumps) {
            for (const name of waterSensorNames(pump)) sensorNodes.delete(name);
          }
          for (const row of water) {
            const reading = displayWater(row);
            const node = readNodeTelemetry(row.latestReading);
            if (reading) readings.set(row.name, reading);
            if (node) sensorNodes.set(row.name, node);
          }
          pending.delete("postgres");
          publish();
          const payload = JSON.stringify(runtime);
          if (payload !== previousRuntime) {
            send(`event: pump-runtime\ndata: ${payload}\n\n`);
            previousRuntime = payload;
          }
        } catch {
          if (!closed && previousRuntime !== "[]") {
            send("event: pump-runtime\ndata: []\n\n");
            previousRuntime = "[]";
          }
        } finally {
          if (!closed) runtimeTimer = setTimeout(publishRuntime, 5000);
        }
      }

      dispose = () => {
        if (closed) return;
        closed = true;
        clearTimeout(expiry);
        clearTimeout(initialTimeout);
        clearInterval(heartbeat);
        clearTimeout(runtimeTimer);
        signal.removeEventListener("abort", close);
        for (const unsubscribe of detach) unsubscribe();
      };
      if (signal.aborted) {
        close();
        return;
      }
      signal.addEventListener("abort", close, { once: true });
      send(`retry: 1500\nevent: devices\ndata: ${JSON.stringify(devices)}\n\n`);
      pending.add("postgres");

      const publish = () => {
        if (closed || pending.size) return;
        clearTimeout(initialTimeout);
        send(`data: ${JSON.stringify({
          readings: [...readings.values()], pumpReadings: [...pumpReadings.values()],
          sensorNodes: [...sensorNodes], pumpNodes: [...pumpNodes],
        })}\n\n`);
      };
      const updateSensorNode = (name: string, value: unknown) => {
        const payload = value as { nama_sensor?: unknown } | null;
        const node = payload && (payload.nama_sensor === undefined || payload.nama_sensor === name) ? readNodeTelemetry(value) : undefined;
        if (node) sensorNodes.set(name, node);
        else sensorNodes.delete(name);
      };
      void publishRuntime();
      const subscriptions = [
        ...Array.from(otherSensorNames, (name) => ({
          path: `monitoring_sensor/${name}`,
          optional: true,
          update: (value: unknown) => updateSensorNode(name, value),
        })),
        ...Array.from(pumpSensors, ([name, names]) => ({
          path: `monitoring_pompa/${name}`,
          update(value: unknown) {
            const reading = readPump(name, value, names);
            if (reading) {
              const sensors = pumps.find(pump => pump.name === name)?.sensors ?? [];
              reading.status_sensor = Object.fromEntries(sensors.flatMap(sensor => {
                const status = reading.status_sensor[deviceName(sensor)];
                return sensor.type === "WATER_LEVEL" && status ? [[sensor.name, status]] : [];
              }));
              pumpReadings.set(name, reading);
            }
            else pumpReadings.delete(name);
          },
        })),
        ...Array.from(pumpSensors.keys(), (name) => ({
          path: `status_relay_pompa/${name}`,
          optional: true,
          update(value: unknown) {
            const node = readNodeTelemetry(value);
            if (node) pumpNodes.set(name, node);
            else pumpNodes.delete(name);
          },
        })),
      ];

      if (!subscriptions.length) {
        publish();
        return;
      }

      try {
        const appName = "live-monitor";
        const app = getApps().find((app) => app.name === appName) ?? initializeApp({
          credential: applicationDefault(),
          databaseURL,
        }, appName);
        const database = getDatabase(app);
        for (const { path } of subscriptions) pending.add(path);
        for (const subscription of subscriptions) {
          if (closed) break;
          const { path, update } = subscription;
          const reference = database.ref(path);
          const receive = (snapshot: DataSnapshot) => {
            if (closed) return;
            update(snapshot.val());
            pending.delete(path);
            publish();
          };
          detach.push(() => reference.off("value", receive));
          reference.on("value", receive, () => {
            if (!("optional" in subscription)) {
              close();
              return;
            }
            update(null);
            pending.delete(path);
            publish();
          });
        }
      } catch {
        close();
      }
    },
    cancel() {
      dispose();
    },
  });

  return new Response(stream, {
    headers: { ...headers, "Content-Type": "text/event-stream", "X-Accel-Buffering": "no" },
  });
}
