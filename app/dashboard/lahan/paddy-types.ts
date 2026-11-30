export const paddyTypes = {
  IRRIGATED: { name: "Irigasi", guidance: "Mengisi air saat kurang" },
  RAINFED: { name: "Tadah hujan", guidance: "Mengisi air dari sumber cadangan" },
  LOWLAND_SWAMP: { name: "Rawa lebak", guidance: "Menguras air berlebih, atau mengisi saat diperlukan" },
  TIDAL: { name: "Pasang surut", guidance: "Mengatur masuk dan keluarnya air" },
} as const;

export type PaddyType = keyof typeof paddyTypes;

export function isPaddyType(value: string): value is PaddyType {
  return Object.hasOwn(paddyTypes, value);
}
