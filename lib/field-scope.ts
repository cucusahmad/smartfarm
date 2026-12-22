import type { SessionUser } from "./session";

export function fieldScope(user: SessionUser) {
  if (user.role === "SUPERADMIN") return {};
  return user.role === "PETANI"
    ? { farmerId: user.petani?.id ?? "00000000-0000-0000-0000-000000000000" }
    : { ownerId: user.id, owner: { deletedAt: null, poktan: { isNot: null } } };
}
