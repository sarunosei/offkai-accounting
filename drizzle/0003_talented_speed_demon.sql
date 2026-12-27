ALTER TABLE `events` ADD `ticket_image_key` text;--> statement-breakpoint
ALTER TABLE `expenses` ADD `date` text;--> statement-breakpoint
ALTER TABLE `expenses` ADD `account` text DEFAULT '諸経費' NOT NULL;--> statement-breakpoint
ALTER TABLE `expenses` ADD `reimbursed_date` text;--> statement-breakpoint
ALTER TABLE `participants` ADD `confirmed` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `participants` ADD `qr_key` text;