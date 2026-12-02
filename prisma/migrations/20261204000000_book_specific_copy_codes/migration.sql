ALTER TABLE "Category"
ADD COLUMN "copyCodePrefix" TEXT;

ALTER TABLE "Book"
ADD COLUMN "copyCodeSequence" INTEGER;

ALTER TABLE "BookCopy"
ADD COLUMN "copySequence" INTEGER;

WITH numbered_books AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "categoryId"
      ORDER BY "createdAt" ASC, "id" ASC
    )::INTEGER AS sequence
  FROM "Book"
)
UPDATE "Book" AS book
SET "copyCodeSequence" = numbered_books.sequence
FROM numbered_books
WHERE book."id" = numbered_books."id";

WITH numbered_copies AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "bookId"
      ORDER BY "createdAt" ASC, "copyCode" ASC, "id" ASC
    )::INTEGER AS sequence
  FROM "BookCopy"
)
UPDATE "BookCopy" AS copy
SET "copySequence" = numbered_copies.sequence
FROM numbered_copies
WHERE copy."id" = numbered_copies."id";

ALTER TABLE "Book"
ADD COLUMN "lastCopySequence" INTEGER NOT NULL DEFAULT 0;

UPDATE "Book" AS book
SET "lastCopySequence" = COALESCE(
  (SELECT MAX(copy."copySequence") FROM "BookCopy" AS copy WHERE copy."bookId" = book."id"),
  0
);

UPDATE "Category"
SET "copyCodePrefix" = 'B'
WHERE "title" = 'คอมพิวเตอร์';

UPDATE "BookCopy" AS copy
SET "copyCode" =
  category."copyCodePrefix"
  || LPAD(book."copyCodeSequence"::text, GREATEST(3, LENGTH(book."copyCodeSequence"::text)), '0')
  || '-'
  || LPAD(copy."copySequence"::text, GREATEST(3, LENGTH(copy."copySequence"::text)), '0')
FROM "Book" AS book
JOIN "Category" AS category ON category."id" = book."categoryId"
WHERE copy."bookId" = book."id"
  AND category."copyCodePrefix" IS NOT NULL;

ALTER TABLE "Book"
ALTER COLUMN "copyCodeSequence" SET NOT NULL;

ALTER TABLE "BookCopy"
ALTER COLUMN "copySequence" SET NOT NULL;

CREATE UNIQUE INDEX "Book_categoryId_copyCodeSequence_key"
ON "Book"("categoryId", "copyCodeSequence");

CREATE UNIQUE INDEX "BookCopy_bookId_copySequence_key"
ON "BookCopy"("bookId", "copySequence");

CREATE UNIQUE INDEX "Category_copyCodePrefix_key"
ON "Category"("copyCodePrefix");
