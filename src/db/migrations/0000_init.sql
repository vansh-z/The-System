CREATE TABLE `audit_log` (
	`id` text PRIMARY KEY NOT NULL,
	`at` text NOT NULL,
	`entity` text NOT NULL,
	`entity_id` text NOT NULL,
	`action` text NOT NULL,
	`reason` text
);
--> statement-breakpoint
CREATE TABLE `budget_categories` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`default_paise` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `budgets` (
	`id` text PRIMARY KEY NOT NULL,
	`month` text NOT NULL,
	`category_key` text NOT NULL,
	`limit_paise` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `streak_habits` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`template_ids` text NOT NULL,
	`active` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `quest_instances` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text NOT NULL,
	`category` text NOT NULL,
	`chain` text,
	`time_start` text,
	`time_end` text,
	`due_date` text,
	`xp` integer NOT NULL,
	`stat` text,
	`mandatory` integer NOT NULL,
	`penalty_paise` integer NOT NULL,
	`note_prompt` text,
	`xp_tiers` text,
	`rule` text,
	`money_action` text,
	`bonus_point` text,
	`skill` text,
	`achievement` text,
	`sort_order` integer NOT NULL,
	`template_id` text NOT NULL,
	`period_key` text NOT NULL,
	`period_start` text NOT NULL,
	`period_end` text NOT NULL,
	`scheduled_date` text NOT NULL,
	`lock_at` text,
	`on_rest_day` integer NOT NULL,
	`status` text NOT NULL,
	`status_reason` text,
	`note` text,
	`tier_counts` text,
	`resolved_at` text,
	`rescheduled_from_id` text,
	`transaction_id` text
);
--> statement-breakpoint
CREATE TABLE `day_overrides` (
	`id` text PRIMARY KEY NOT NULL,
	`start_date` text NOT NULL,
	`end_date` text NOT NULL,
	`kind` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `penalties` (
	`id` text PRIMARY KEY NOT NULL,
	`instance_id` text NOT NULL,
	`incurred_on` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`status` text NOT NULL,
	`waive_reason` text,
	`transaction_id` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `penalties_instanceId_unique` ON `penalties` (`instance_id`);--> statement-breakpoint
CREATE TABLE `record_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`record_type_id` text NOT NULL,
	`date` text NOT NULL,
	`created_at` text NOT NULL,
	`weight_g` integer,
	`reps` integer,
	`distance_m` integer,
	`time_cs` integer,
	`voided` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `record_types` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`measure` text NOT NULL,
	`min_step` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text
);
--> statement-breakpoint
CREATE TABLE `stat_events` (
	`id` text PRIMARY KEY NOT NULL,
	`at` text NOT NULL,
	`stat` text NOT NULL,
	`kind` text NOT NULL,
	`amount` integer NOT NULL,
	`source` text NOT NULL,
	`reason` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `quest_templates` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text NOT NULL,
	`category` text NOT NULL,
	`chain` text,
	`time_start` text,
	`time_end` text,
	`due_date` text,
	`xp` integer NOT NULL,
	`stat` text,
	`mandatory` integer NOT NULL,
	`penalty_paise` integer NOT NULL,
	`note_prompt` text,
	`xp_tiers` text,
	`rule` text,
	`money_action` text,
	`bonus_point` text,
	`skill` text,
	`achievement` text,
	`sort_order` integer NOT NULL,
	`recurrence` text NOT NULL,
	`start_date` text,
	`end_date` text,
	`deadline_at` text,
	`activates` text NOT NULL,
	`retires` text NOT NULL,
	`status` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`occurred_on` text NOT NULL,
	`created_at` text NOT NULL,
	`type` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`from_wallet_id` text,
	`to_wallet_id` text,
	`category_key` text,
	`note` text,
	`reverses_id` text,
	`instance_id` text,
	`penalty_id` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `transactions_reversesId_unique` ON `transactions` (`reverses_id`);--> statement-breakpoint
CREATE TABLE `achievement_unlocks` (
	`id` text PRIMARY KEY NOT NULL,
	`at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `wallets` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `xp_events` (
	`id` text PRIMARY KEY NOT NULL,
	`at` text NOT NULL,
	`amount` integer NOT NULL,
	`source` text NOT NULL,
	`reason` text NOT NULL
);
