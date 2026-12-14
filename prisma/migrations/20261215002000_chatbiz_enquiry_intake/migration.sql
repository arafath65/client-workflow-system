-- Keep a unique receipt after a lead is archived so a late retry cannot recreate it.
CREATE TABLE `chatbiz_enquiry_receipts` (
  `event_key` CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `conversation_ref` VARCHAR(128) NULL,
  `follow_up_id` INTEGER NULL,
  `received_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`event_key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE=InnoDB;

-- No login, no role, no staff assignment, and an intentionally unusable password hash.
-- An existing conflicting account is never modified or used by this webhook.
INSERT INTO `users` (`username`, `passwordHash`, `createdAt`, `updatedAt`, `isOwner`, `loginDisabled`, `sessionVersion`)
VALUES ('integration.chatbiz', '!CHATBIZ_NO_LOGIN', CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3), FALSE, TRUE, 0)
ON DUPLICATE KEY UPDATE `username` = `username`;
