import { SensorType } from "@/app/generated/prisma/enums";

export const sensorTypes = {
  WATER_LEVEL: { name: "Ketinggian Air", usage: "Mengukur tinggi air sawah" },
  WATER_FLOW: { name: "Debit Air", usage: "Mengukur aliran air pompa" },
  SOIL_MOISTURE: { name: "Kelembapan Tanah", usage: "Mengukur kadar air tanah" },
  SOIL_PH: { name: "pH Tanah", usage: "Mengukur keasaman tanah" },
  WATER_PH: { name: "pH Air", usage: "Mengukur keasaman air" },
  TEMPERATURE: { name: "Suhu", usage: "Mengukur suhu lingkungan" },
  HUMIDITY: { name: "Kelembapan Udara", usage: "Mengukur kelembapan udara" },
  RAINFALL: { name: "Curah Hujan", usage: "Mengukur intensitas hujan" },
  LIGHT: { name: "Intensitas Cahaya", usage: "Mengukur cahaya matahari" },
  WATER_EC: { name: "Konduktivitas Air", usage: "Mengukur konduktivitas air" },
  SOIL_EC: { name: "Konduktivitas Tanah", usage: "Mengukur konduktivitas tanah" },
  WATER_TURBIDITY: { name: "Kekeruhan Air", usage: "Mengukur kekeruhan air" },
} satisfies Record<SensorType, { name: string; usage: string }>;

export function isSensorType(value: string): value is SensorType {
  return Object.hasOwn(sensorTypes, value);
}
