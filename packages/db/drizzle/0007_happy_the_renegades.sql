ALTER TABLE "carts" ADD COLUMN "currency" varchar(3);
--> statement-breakpoint
UPDATE "carts" AS "c"
SET
  "currency" = "src"."currency",
  "updated_at" = now()
FROM (
  SELECT
    "ci"."cart_id",
    min("ci"."currency") AS "currency"
  FROM "cart_items" AS "ci"
  GROUP BY "ci"."cart_id"
  HAVING count(DISTINCT "ci"."currency") = 1
) AS "src"
WHERE "c"."id" = "src"."cart_id"
  AND "c"."currency" IS NULL;
