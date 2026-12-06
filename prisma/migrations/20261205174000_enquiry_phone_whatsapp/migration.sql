ALTER TABLE clients ADD COLUMN phone VARCHAR(32) NULL;
ALTER TABLE follow_ups ADD COLUMN whatsapp VARCHAR(32) NULL;
UPDATE follow_ups SET whatsapp = phone WHERE whatsapp IS NULL;
