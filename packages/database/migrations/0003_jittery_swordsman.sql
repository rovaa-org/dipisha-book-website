CREATE TABLE `login_attempts` (
	`ip` text PRIMARY KEY NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`window_started_at` integer DEFAULT (strftime('%s', 'now')) NOT NULL,
	`locked_until` integer
);
