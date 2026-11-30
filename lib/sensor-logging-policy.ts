export const intervalOptions = {
  5: "5 detik", 10: "10 detik", 30: "30 detik", 60: "1 menit", 300: "5 menit",
  600: "10 menit", 900: "15 menit", 1800: "30 menit", 3600: "1 jam",
};
export const retentionOptions = [30, 90, 180, 365];
export const maxInterval = 31_536_000;
export const maxRetention = 36_500;

export const measurementKeys = {
  WATER_LEVEL: ["level_persen", "tinggi_air_cm", "jarak_cm"],
  WATER_FLOW: ["debit_l_min", "flow_rate", "flow_l_min"],
  SOIL_MOISTURE: ["kelembapan_tanah", "soil_moisture", "moisture_percent"],
  SOIL_PH: ["ph_tanah", "ph"],
  WATER_PH: ["ph_air", "ph"],
  TEMPERATURE: ["suhu_c", "temperature_c", "temperature", "suhu"],
  HUMIDITY: ["kelembapan_udara", "humidity_percent", "humidity"],
  RAINFALL: ["curah_hujan_mm", "rainfall_mm", "rainfall"],
  LIGHT: ["lux", "intensitas_cahaya"],
  WATER_EC: ["ec_us_cm", "ec"],
  SOIL_EC: ["ec_us_cm", "ec"],
  WATER_TURBIDITY: ["kekeruhan_ntu", "turbidity_ntu", "ntu"],
};

export function firebasePath(value: string) {
  const path = "/" + value.trim().replace(/^\/+|\/+$/g, "");
  if (path.length > 1024 || !path.slice(1).split("/").every((key) =>
    key && Buffer.byteLength(key) <= 768 && !/[.#$\[\]]/.test(key) &&
    [...key].every((char) => char.charCodeAt(0) >= 32 && char.charCodeAt(0) !== 127))) return null;
  return path;
}

export function loggingSettings(form: FormData) {
  const loggingEnabled = form.get("loggingEnabled") === "on";
  const rawPath = String(form.get("firebasePath") ?? "").trim();
  const interval = form.get("interval");
  const retention = form.get("retention");
  const loggingIntervalSeconds = Number(interval === "custom" ? form.get("customInterval") : interval);
  const retentionDays = retention === "unlimited" ? null : Number(retention === "custom" ? form.get("customRetention") : retention);
  return validateLoggingSettings({
    active: form.get("sensorActive") === "on",
    loggingEnabled, firebasePath: rawPath, loggingIntervalSeconds, retentionDays,
  });
}

export function validateLoggingSettings(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const { active, loggingEnabled, firebasePath: rawPath, loggingIntervalSeconds, retentionDays } =
    value as Record<string, unknown>;
  if (typeof active !== "boolean" || typeof loggingEnabled !== "boolean" || typeof rawPath !== "string" ||
      typeof loggingIntervalSeconds !== "number" || (retentionDays !== null && typeof retentionDays !== "number")) return null;
  const path = rawPath.trim() ? firebasePath(rawPath) : "";
  if (!Number.isInteger(loggingIntervalSeconds) || loggingIntervalSeconds < 5 || loggingIntervalSeconds > maxInterval ||
      (retentionDays !== null && (!Number.isInteger(retentionDays) || retentionDays < 1 || retentionDays > maxRetention)) ||
      path === null) return null;
  return { loggingEnabled, loggingIntervalSeconds, retentionDays, firebasePath: path, active };
}

export function due(lastLoggedAt: Date | null, interval: number, now: number) {
  return !lastLoggedAt || lastLoggedAt.getTime() <= now - interval * 1000;
}

export function validReading(payload: unknown, type: keyof typeof measurementKeys, now: number) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  const data = payload as Record<string, unknown>;
  const updated = data.updated_at;
  if (typeof updated !== "number" || !Number.isSafeInteger(updated) || updated < 1e9 ||
      data.online === false || data.offline === true || (typeof data.status === "string" && data.status.toUpperCase() === "OFFLINE")) return null;
  const time = updated < 1e12 ? updated * 1000 : updated;
  if (now - time >= 120_000 || time - now > 5_000) return null;
  const hasMeasurement = measurementKeys[type].some((key) => typeof data[key] === "number" && Number.isFinite(data[key]));
  if (!hasMeasurement) return null;
  if (type === "WATER_LEVEL" && measurementKeys.WATER_LEVEL.some((key) => {
    const value = data[key];
    return typeof value !== "number" || !Number.isFinite(value) || value < 0 || (key === "level_persen" && value > 100);
  })) return null;
  return new Date(time);
}
