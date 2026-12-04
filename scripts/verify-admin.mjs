import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const user = await prisma.user.findUnique({
  where: { email: "admin@bookly.demo" },
});

if (!user) {
  console.error("NO_ADMIN_USER");
  process.exit(1);
}

const ok = await bcrypt.compare("booklyadmin", user.passwordHash);
console.log(
  JSON.stringify({
    email: user.email,
    role: user.role,
    passwordMatches: ok,
  }),
);

await prisma.$disconnect();
process.exit(ok ? 0 : 1);
