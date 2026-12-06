ALTER TABLE `users`
  ADD COLUMN `staffId` INTEGER NULL,
  ADD UNIQUE INDEX `users_staffId_key` (`staffId`),
  ADD CONSTRAINT `users_staffId_fkey` FOREIGN KEY (`staffId`)
    REFERENCES `staff`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
