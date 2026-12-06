ALTER TABLE `expenses` ADD COLUMN `clientFileId` INTEGER NULL;
CREATE INDEX `expenses_clientFileId_expenseDate_idx` ON `expenses`(`clientFileId`, `expenseDate`);
ALTER TABLE `expenses` ADD CONSTRAINT `expenses_clientFileId_fkey` FOREIGN KEY (`clientFileId`) REFERENCES `client_files`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
