CREATE TABLE `app_settings` (
	`settingKey` varchar(64) NOT NULL,
	`settingValue` text NOT NULL,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `app_settings_settingKey` PRIMARY KEY(`settingKey`)
);
--> statement-breakpoint
CREATE TABLE `draw_records` (
	`id` int AUTO_INCREMENT NOT NULL,
	`participantId` varchar(120) NOT NULL,
	`serialCode` varchar(64),
	`deviceId` varchar(128),
	`prizeId` int,
	`prizeName` varchar(120) NOT NULL,
	`prizeTier` varchar(40) NOT NULL,
	`prizeCategory` enum('physical','cash','none') NOT NULL DEFAULT 'cash',
	`isWinning` boolean NOT NULL DEFAULT true,
	`redemptionCode` varchar(32) NOT NULL,
	`isScratched` boolean NOT NULL DEFAULT false,
	`claimStatus` enum('pending','claimed','void') NOT NULL DEFAULT 'pending',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`scratchedAt` timestamp,
	CONSTRAINT `draw_records_id` PRIMARY KEY(`id`),
	CONSTRAINT `draw_records_redemptionCode_unique` UNIQUE(`redemptionCode`)
);
--> statement-breakpoint
CREATE TABLE `prizes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`tierLabel` varchar(40) NOT NULL,
	`description` varchar(255) NOT NULL DEFAULT '',
	`category` enum('physical','cash','none') NOT NULL DEFAULT 'cash',
	`probability` double NOT NULL,
	`totalStock` int NOT NULL,
	`remainingStock` int NOT NULL,
	`isFallback` boolean NOT NULL DEFAULT false,
	`isWinning` boolean NOT NULL DEFAULT true,
	`sortOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `prizes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `serial_codes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(64) NOT NULL,
	`assignedMember` varchar(120),
	`status` enum('unused','used','disabled') NOT NULL DEFAULT 'unused',
	`usedBy` varchar(120),
	`usedAt` timestamp,
	`drawRecordId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `serial_codes_id` PRIMARY KEY(`id`),
	CONSTRAINT `serial_codes_code_unique` UNIQUE(`code`)
);
