ALTER TABLE `users` ADD COLUMN `isOwner` BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE `access_roles` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(80) NOT NULL,
  `nameKey` VARCHAR(120) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `access_roles_nameKey_key` (`nameKey`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `access_role_assignments` (
  `userId` INTEGER NOT NULL,
  `roleId` INTEGER NOT NULL,
  INDEX `access_role_assignments_roleId_idx` (`roleId`),
  PRIMARY KEY (`userId`, `roleId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `access_role_grants` (
  `roleId` INTEGER NOT NULL,
  `permissionKey` VARCHAR(96) NOT NULL,
  PRIMARY KEY (`roleId`, `permissionKey`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `access_role_assignments`
  ADD CONSTRAINT `access_role_assignments_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `access_role_assignments_roleId_fkey` FOREIGN KEY (`roleId`) REFERENCES `access_roles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `access_role_grants`
  ADD CONSTRAINT `access_role_grants_roleId_fkey` FOREIGN KEY (`roleId`) REFERENCES `access_roles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
