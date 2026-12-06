ALTER TABLE `client_files`
  ADD COLUMN `deliveryReadyAt` DATETIME(3) NULL,
  ADD COLUMN `deliveredOn` DATE NULL,
  ADD COLUMN `deliveryMethod` VARCHAR(24) NULL,
  ADD COLUMN `deliveryReference` VARCHAR(160) NULL,
  ADD COLUMN `deliveryHandedBy` VARCHAR(160) NULL,
  ADD COLUMN `deliveryRecordedBy` VARCHAR(191) NULL;
