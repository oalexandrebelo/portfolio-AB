CREATE TABLE `metricas_diarias` (
	`day` text NOT NULL,
	`event` text NOT NULL,
	`key` text NOT NULL,
	`count` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`day`, `event`, `key`),
	CONSTRAINT "metricas_diarias_day_length" CHECK(length("metricas_diarias"."day") = 10),
	CONSTRAINT "metricas_diarias_key_length" CHECK(length("metricas_diarias"."key") BETWEEN 1 AND 185),
	CONSTRAINT "metricas_diarias_count_nonnegative" CHECK("metricas_diarias"."count" >= 0)
);
