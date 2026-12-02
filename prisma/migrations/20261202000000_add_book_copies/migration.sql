-- CreateEnum
CREATE TYPE "BookCopyStatus" AS ENUM ('AVAILABLE', 'BORROWED', 'DAMAGED', 'LOST');

-- AlterTable
ALTER TABLE "Book"
ADD COLUMN "isbn" TEXT,
ADD COLUMN "callNumber" TEXT;

-- CreateTable
CREATE TABLE "BookCopy" (
    "id" TEXT NOT NULL,
    "copyCode" TEXT NOT NULL,
    "bookId" TEXT NOT NULL,
    "receiptId" TEXT,
    "status" "BookCopyStatus" NOT NULL DEFAULT 'AVAILABLE',
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BookCopy_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "Borrow"
ADD COLUMN "bookCopyId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "BookCopy_copyCode_key" ON "BookCopy"("copyCode");

-- CreateIndex
CREATE INDEX "BookCopy_bookId_status_idx" ON "BookCopy"("bookId", "status");

-- CreateIndex
CREATE INDEX "BookCopy_receiptId_idx" ON "BookCopy"("receiptId");

-- CreateIndex
CREATE INDEX "Borrow_bookCopyId_idx" ON "Borrow"("bookCopyId");

-- AddForeignKey
ALTER TABLE "BookCopy" ADD CONSTRAINT "BookCopy_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "Book"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookCopy" ADD CONSTRAINT "BookCopy_receiptId_fkey" FOREIGN KEY ("receiptId") REFERENCES "BookReceipt"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Borrow" ADD CONSTRAINT "Borrow_bookCopyId_fkey" FOREIGN KEY ("bookCopyId") REFERENCES "BookCopy"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill BookCopy records for existing books and link open/lost borrows
DO $$
DECLARE
  b RECORD;
  br RECORD;
  i INT;
  seq INT := 0;
  year_str TEXT := to_char(CURRENT_DATE, 'YYYY');
  target_copy_id TEXT;
BEGIN
  FOR b IN SELECT id, quantity FROM "Book" ORDER BY "createdAt" ASC LOOP
    IF b.quantity > 0 THEN
      FOR i IN 1..b.quantity LOOP
        seq := seq + 1;
        INSERT INTO "BookCopy" ("id", "copyCode", "bookId", "status", "createdAt", "updatedAt")
        VALUES (
          gen_random_uuid()::text,
          'LIB-' || year_str || '-' || lpad(seq::text, 5, '0'),
          b.id,
          'AVAILABLE'::"BookCopyStatus",
          CURRENT_TIMESTAMP,
          CURRENT_TIMESTAMP
        );
      END LOOP;
    END IF;
  END LOOP;

  FOR br IN
    SELECT id, "bookId", status
    FROM "Borrow"
    WHERE "isReturned" = false OR status = 'LOST'::"BorrowingStatus"
    ORDER BY "createdAt" ASC
  LOOP
    SELECT id INTO target_copy_id
    FROM "BookCopy"
    WHERE "bookId" = br."bookId" AND status = 'AVAILABLE'::"BookCopyStatus"
    ORDER BY "copyCode" ASC
    LIMIT 1;

    IF target_copy_id IS NOT NULL THEN
      UPDATE "BookCopy"
      SET status = CASE
        WHEN br.status = 'LOST'::"BorrowingStatus" THEN 'LOST'::"BookCopyStatus"
        ELSE 'BORROWED'::"BookCopyStatus"
      END,
      "updatedAt" = CURRENT_TIMESTAMP
      WHERE id = target_copy_id;

      UPDATE "Borrow"
      SET "bookCopyId" = target_copy_id
      WHERE id = br.id;
    END IF;
  END LOOP;
END $$;
