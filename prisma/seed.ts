import "dotenv/config";
import { db } from "../lib/db.ts";
import { hashPassword, verifyPassword } from "../lib/password.ts";

const username = "superadmin";
const password = process.env.SUPERADMIN_PASSWORD || "12345678";

try {
  const { count } = await db.user.createMany({
    data: {
      username,
      passwordHash: await hashPassword(password),
      role: "SUPERADMIN",
    },
    skipDuplicates: true,
  });

  const user = await db.user.findUniqueOrThrow({
    where: { username },
    select: { role: true, passwordHash: true },
  });

  if (user.role !== "SUPERADMIN" || !(await verifyPassword(password, user.passwordHash))) {
    throw new Error("The existing superadmin username has a different role or password.");
  }

  console.log(count ? "Default superadmin created." : "Default superadmin already exists.");
} finally {
  await db.$disconnect();
}
