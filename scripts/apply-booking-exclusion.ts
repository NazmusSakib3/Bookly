import { config as loadEnv } from "dotenv";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import { prisma } from "../src/lib/db/prisma";

const __dirname = dirname(fileURLToPath(import.meta.url));
loadEnv({ path: join(__dirname, "../.env") });

async function main() {
  await prisma.$executeRawUnsafe(`CREATE EXTENSION IF NOT EXISTS btree_gist`);

  await prisma.$executeRawUnsafe(`
    ALTER TABLE "Booking"
      ADD COLUMN IF NOT EXISTS "startsAtEpoch" bigint,
      ADD COLUMN IF NOT EXISTS "endsAtEpoch" bigint
  `);

  await prisma.$executeRawUnsafe(`
    UPDATE "Booking"
    SET
      "startsAtEpoch" = (EXTRACT(EPOCH FROM "startsAt") * 1000)::bigint,
      "endsAtEpoch" = (EXTRACT(EPOCH FROM "endsAt") * 1000)::bigint
    WHERE "startsAtEpoch" IS NULL OR "endsAtEpoch" IS NULL
  `);

  await prisma.$executeRawUnsafe(`
    CREATE OR REPLACE FUNCTION bookly_sync_booking_epochs()
    RETURNS trigger
    LANGUAGE plpgsql
    AS $fn$
    BEGIN
      NEW."startsAtEpoch" := (EXTRACT(EPOCH FROM NEW."startsAt") * 1000)::bigint;
      NEW."endsAtEpoch" := (EXTRACT(EPOCH FROM NEW."endsAt") * 1000)::bigint;
      RETURN NEW;
    END;
    $fn$
  `);

  await prisma.$executeRawUnsafe(
    `DROP TRIGGER IF EXISTS booking_sync_epochs ON "Booking"`,
  );

  // PG13+ uses EXECUTE FUNCTION; PG12 uses EXECUTE PROCEDURE.
  try {
    await prisma.$executeRawUnsafe(`
      CREATE TRIGGER booking_sync_epochs
        BEFORE INSERT OR UPDATE OF "startsAt", "endsAt"
        ON "Booking"
        FOR EACH ROW
        EXECUTE FUNCTION bookly_sync_booking_epochs()
    `);
  } catch {
    await prisma.$executeRawUnsafe(`
      CREATE TRIGGER booking_sync_epochs
        BEFORE INSERT OR UPDATE OF "startsAt", "endsAt"
        ON "Booking"
        FOR EACH ROW
        EXECUTE PROCEDURE bookly_sync_booking_epochs()
    `);
  }

  await prisma.$executeRawUnsafe(
    `ALTER TABLE "Booking" DROP CONSTRAINT IF EXISTS booking_staff_no_overlap`,
  );

  await prisma.$executeRawUnsafe(`
    ALTER TABLE "Booking"
      ADD CONSTRAINT booking_staff_no_overlap
      EXCLUDE USING gist (
        "staffId" WITH =,
        int8range("startsAtEpoch", "endsAtEpoch", '[)') WITH &&
      )
      WHERE (status IN ('PENDING', 'CONFIRMED'))
  `);

  console.log("Applied booking_staff_no_overlap exclusion constraint");
  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect().catch(() => undefined);
  process.exit(1);
});
