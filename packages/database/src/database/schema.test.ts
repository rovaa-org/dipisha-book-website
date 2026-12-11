import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getTableConfig } from 'drizzle-orm/sqlite-core';
import { describe, expect, it } from 'vitest';
import { loginAttempts, posts } from './schema';

const migrationsDir = fileURLToPath(new URL('../../migrations', import.meta.url));

const sqlFiles = () =>
	readdirSync(migrationsDir)
		.filter((file) => file.endsWith('.sql'))
		.sort();

const migrationSql = () =>
	sqlFiles()
		.map((file) => readFileSync(join(migrationsDir, file), 'utf8'))
		.join('\n');

interface JournalEntry {
	idx: number;
	tag: string;
}

const journalEntries = (): JournalEntry[] => {
	const journal = JSON.parse(
		readFileSync(join(migrationsDir, 'meta', '_journal.json'), 'utf8'),
	) as { entries: JournalEntry[] };
	return [...journal.entries].sort((a, b) => a.idx - b.idx);
};

describe('migrations', () => {
	it('has exactly one SQL file per journal entry, in order', () => {
		const expected = journalEntries().map((entry) => `${entry.tag}.sql`);
		expect(sqlFiles()).toEqual(expected);
	});

	it('has no duplicate journal tags or indices', () => {
		const entries = journalEntries();
		expect(new Set(entries.map((entry) => entry.tag)).size).toBe(entries.length);
		expect(new Set(entries.map((entry) => entry.idx)).size).toBe(entries.length);
		expect(entries.map((entry) => entry.idx)).toEqual(
			entries.map((_, index) => index),
		);
	});

	it('has a journal entry for every SQL file', () => {
		const tags = new Set(journalEntries().map((entry) => `${entry.tag}.sql`));
		for (const file of sqlFiles()) {
			expect(tags.has(file), `missing journal entry for ${file}`).toBe(true);
		}
	});
});

describe('schema drift', () => {
	const tables = [
		{ table: posts, label: 'posts' },
		{ table: loginAttempts, label: 'login_attempts' },
	];

	for (const { table, label } of tables) {
		it(`migrations contain every column and index of ${label}`, () => {
			const config = getTableConfig(table);
			const sql = migrationSql();

			expect(config.name).toBe(label);
			expect(sql).toContain(`\`${config.name}\``);

			for (const column of config.columns) {
				expect(sql, `missing column ${config.name}.${column.name}`).toContain(
					`\`${column.name}\``,
				);
			}

			for (const index of config.indexes) {
				expect(sql, `missing index ${index.config.name}`).toContain(
					`\`${index.config.name}\``,
				);
			}
		});
	}
});
