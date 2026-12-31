-- migrate:up

-- Home prices are stored in cents. "integer" stops at $21,474,836.47, so a Zillow import of a $110M home
-- failed on its last save. bigint has no practical limit.
-- Not double precision: a Prisma client that still has these fields as Int silently writes 0 into it.
ALTER TABLE "listings" ALTER COLUMN "price_cents" TYPE bigint;
ALTER TABLE "campaigns"
  ALTER COLUMN "new_price_cents" TYPE bigint,
  ALTER COLUMN "old_price_cents" TYPE bigint;

-- migrate:down

-- Fails if a home above $21,474,836.47 is stored: such a price does not fit in integer.
ALTER TABLE "campaigns"
  ALTER COLUMN "old_price_cents" TYPE integer,
  ALTER COLUMN "new_price_cents" TYPE integer;
ALTER TABLE "listings" ALTER COLUMN "price_cents" TYPE integer;
