CREATE TABLE `app_meta` (
	`key` varchar(64) NOT NULL,
	`value` varchar(255) NOT NULL,
	CONSTRAINT `app_meta_key` PRIMARY KEY(`key`)
);
--> statement-breakpoint
CREATE TABLE `booking_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`bookingId` int NOT NULL,
	`kind` varchar(24) NOT NULL,
	`detail` varchar(255) NOT NULL DEFAULT '',
	`actor` enum('patient','office') NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `booking_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `bookings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`token` varchar(32) NOT NULL,
	`code` varchar(12) NOT NULL,
	`visitTypeId` int NOT NULL,
	`providerId` int NOT NULL,
	`date` varchar(10) NOT NULL,
	`startMin` int NOT NULL,
	`durationMin` int NOT NULL,
	`status` enum('requested','confirmed','cancelled') NOT NULL DEFAULT 'requested',
	`coverage` enum('insurance','membership','self_pay') NOT NULL,
	`insurancePlanId` int,
	`insuranceName` varchar(120),
	`memberId` varchar(64),
	`firstName` varchar(80) NOT NULL,
	`lastName` varchar(80) NOT NULL,
	`dob` varchar(10) NOT NULL,
	`phone` varchar(32) NOT NULL,
	`email` varchar(320) NOT NULL,
	`note` text,
	`health` json,
	`formsDone` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `bookings_id` PRIMARY KEY(`id`),
	CONSTRAINT `bookings_token_unique` UNIQUE(`token`),
	CONSTRAINT `bookings_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `insurance_plans` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`network` varchar(20) NOT NULL DEFAULT 'PPO',
	`sortOrder` int NOT NULL DEFAULT 0,
	`active` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `insurance_plans_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `providers` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`shortName` varchar(60) NOT NULL,
	`credential` varchar(40) NOT NULL DEFAULT '',
	`role` varchar(120) NOT NULL DEFAULT '',
	`visitTypeKeys` json NOT NULL,
	`hours` json NOT NULL,
	`timeOff` json NOT NULL,
	`sortOrder` int NOT NULL DEFAULT 0,
	`active` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `providers_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `visit_types` (
	`id` int AUTO_INCREMENT NOT NULL,
	`key` varchar(40) NOT NULL,
	`name` varchar(80) NOT NULL,
	`summary` varchar(160) NOT NULL DEFAULT '',
	`durationMin` int NOT NULL,
	`selfPayCents` int NOT NULL DEFAULT 0,
	`sameDay` boolean NOT NULL DEFAULT false,
	`sortOrder` int NOT NULL DEFAULT 0,
	`active` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `visit_types_id` PRIMARY KEY(`id`),
	CONSTRAINT `visit_types_key_unique` UNIQUE(`key`)
);
--> statement-breakpoint
CREATE INDEX `booking_events_booking` ON `booking_events` (`bookingId`);--> statement-breakpoint
CREATE INDEX `bookings_date_provider` ON `bookings` (`date`,`providerId`);