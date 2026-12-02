-- AlterTable
ALTER TABLE "BookOrderItem"
ALTER COLUMN "bookId" DROP NOT NULL,
ADD COLUMN "newBookTitle" TEXT,
ADD COLUMN "newBookAuthor" TEXT,
ADD COLUMN "newBookIsbn" TEXT,
ADD COLUMN "newBookCallNumber" TEXT,
ADD COLUMN "newBookCategoryId" TEXT,
ADD COLUMN "newBookDescription" TEXT;

-- CreateIndex
CREATE INDEX "BookOrderItem_newBookCategoryId_idx" ON "BookOrderItem"("newBookCategoryId");

-- AddForeignKey
ALTER TABLE "BookOrderItem" ADD CONSTRAINT "BookOrderItem_newBookCategoryId_fkey" FOREIGN KEY ("newBookCategoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;
