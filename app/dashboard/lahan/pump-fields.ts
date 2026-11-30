export const pumpPowerSources = ["Listrik", "Bensin", "Diesel", "Solar"];
export const pumpPowerUnits = ["Watt", "HP"];

export const pumpMeasurements = [
  { key: "power", label: "Daya", unit: "" },
  { key: "inlet", label: "Diameter inlet", unit: "inci" },
  { key: "outlet", label: "Diameter outlet", unit: "inci" },
  { key: "flowRate", label: "Debit air", unit: "liter/menit" },
  { key: "maxHead", label: "Head maksimum", unit: "meter" },
] as const;
