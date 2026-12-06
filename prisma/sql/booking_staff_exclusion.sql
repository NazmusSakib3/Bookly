-- Prevent overlapping active bookings for the same staff member at the DB layer.
-- App checks remain as a fast path; this closes check-then-insert races.
-- Apply with: npm run db:constraints
--
-- timestamptz ranges are not IMMUTABLE for GiST indexes, so we sync epoch ms
-- columns and exclude on int8range (fully immutable).

CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Booking"
  ADD COLUMN IF NOT EXISTS "startsAtEpoch" bigint,
  ADD COLUMN IF NOT EXISTS "endsAtEpoch" bigint;

UPDATE "Booking"
SET
  "startsAtEpoch" = (EXTRACT(EPOCH FROM "startsAt") * 1000)::bigint,
  "endsAtEpoch" = (EXTRACT(EPOCH FROM "endsAt") * 1000)::bigint
WHERE "startsAtEpoch" IS NULL OR "endsAtEpoch" IS NULL;

CREATE OR REPLACE FUNCTION bookly_sync_booking_epochs()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW."startsAtEpoch" := (EXTRACT(EPOCH FROM NEW."startsAt") * 1000)::bigint;
  NEW."endsAtEpoch" := (EXTRACT(EPOCH FROM NEW."endsAt") * 1000)::bigint;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS booking_sync_epochs ON "Booking";
CREATE TRIGGER booking_sync_epochs
  BEFORE INSERT OR UPDATE OF "startsAt", "endsAt"
  ON "Booking"
  FOR EACH ROW
  EXECUTE FUNCTION bookly_sync_booking_epochs();

ALTER TABLE "Booking" DROP CONSTRAINT IF EXISTS booking_staff_no_overlap;

ALTER TABLE "Booking"
  ADD CONSTRAINT booking_staff_no_overlap
  EXCLUDE USING gist (
    "staffId" WITH =,
    int8range("startsAtEpoch", "endsAtEpoch", '[)') WITH &&
  )
  WHERE (status IN ('PENDING', 'CONFIRMED'));
