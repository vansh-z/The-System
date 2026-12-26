-- Departure waits for every milestone of its chain, also ones added in the app, instead of a fixed list.
UPDATE `quest_templates` SET `rule` = '{"kind":"chain_completed"}' WHERE `id` = 'G20';--> statement-breakpoint
UPDATE `quest_instances` SET `rule` = '{"kind":"chain_completed"}' WHERE `template_id` = 'G20' AND `status` = 'PENDING';
