export const poktanFields = [
  { key: "namaPoktan", label: "Nama Poktan", maxLength: 100 },
  { key: "namaKetua", label: "Nama ketua", maxLength: 100 },
  { key: "noHp", label: "Nomor HP ketua", maxLength: 24 },
  { key: "desa", label: "Desa atau kelurahan", maxLength: 100 },
  { key: "kecamatan", label: "Kecamatan", maxLength: 100 },
  { key: "kabupaten", label: "Kabupaten", maxLength: 100 },
  { key: "provinsi", label: "Provinsi", maxLength: 100 },
  { key: "alamat", label: "Alamat sekretariat", maxLength: 250 },
] as const;

export type PoktanDetails = Record<(typeof poktanFields)[number]["key"], string>;
