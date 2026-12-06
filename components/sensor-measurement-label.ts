const labels: Record<string, string> = {
  tinggi_air_cm: "Ketinggian air (cm)",
  jarak_cm: "Jarak sensor (cm)",
};

export function sensorMeasurementLabel(key: string) {
  return labels[key] ?? key.replaceAll("_", " ");
}
