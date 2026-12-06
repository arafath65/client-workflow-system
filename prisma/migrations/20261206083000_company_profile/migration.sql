CREATE TABLE `company_profile` (
  `id` INTEGER NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `address` VARCHAR(600) NULL,
  `phone` VARCHAR(40) NULL,
  `whatsapp` VARCHAR(40) NULL,
  `email` VARCHAR(254) NULL,
  `website` VARCHAR(500) NULL,
  `logo` MEDIUMBLOB NULL,
  `logoVersion` VARCHAR(64) NULL,
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `company_profile` (`id`, `name`, `updatedAt`) VALUES (1, 'A&I Global', CURRENT_TIMESTAMP(3));
