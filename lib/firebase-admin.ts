import { applicationDefault, deleteApp, initializeApp } from "firebase-admin/app";
import { getDatabase } from "firebase-admin/database";
import { firebaseConfig } from "./firebase-config.ts";

export function createSensorFirebase() {
  const app = initializeApp({
    credential: applicationDefault(),
    databaseURL: process.env.FIREBASE_DATABASE_URL || firebaseConfig.databaseURL,
  }, "sensor-logger");

  return {
    database: getDatabase(app),
    close: () => deleteApp(app),
  };
}
