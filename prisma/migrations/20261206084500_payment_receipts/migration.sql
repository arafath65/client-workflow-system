CREATE TABLE `payment_receipts` (
  `paymentId` INTEGER NOT NULL,
  `snapshot` JSON NOT NULL,
  `logo` MEDIUMBLOB NULL,
  `issuedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`paymentId`),
  CONSTRAINT `payment_receipts_paymentId_fkey` FOREIGN KEY (`paymentId`) REFERENCES `payments` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
