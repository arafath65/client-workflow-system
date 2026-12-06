ALTER TABLE `follow_ups`
  ADD COLUMN `workflowTemplateId` INTEGER NULL,
  ADD INDEX `follow_ups_workflowTemplateId_idx` (`workflowTemplateId`),
  ADD CONSTRAINT `follow_ups_workflowTemplateId_fkey` FOREIGN KEY (`workflowTemplateId`) REFERENCES `workflow_templates` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;
