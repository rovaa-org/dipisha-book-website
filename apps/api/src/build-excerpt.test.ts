import { describe, expect, it } from 'vitest';
import { buildExcerpt } from './index';

const paragraph = (text: string) => ({
	type: 'paragraph',
	content: [{ type: 'text', text }],
});

const doc = (...content: unknown[]) => ({ type: 'doc', content });

describe('buildExcerpt', () => {
	it('flattens nested content', () => {
		const content = doc({
			type: 'blockquote',
			content: [
				paragraph('Nested'),
				{
					type: 'bulletList',
					content: [{ type: 'listItem', content: [paragraph('deep')] }],
				},
			],
		});

		expect(buildExcerpt(content)).toBe('Nested deep');
	});

	it('keeps blocks separated by a space', () => {
		expect(buildExcerpt(doc(paragraph('First'), paragraph('Second')))).toBe(
			'First Second',
		);
		expect(
			buildExcerpt({
				type: 'doc',
				content: [
					{ type: 'text', text: 'word' },
					{ type: 'text', text: 's' },
				],
			}),
		).toBe('words');
	});

	it('truncates to 160 characters', () => {
		const result = buildExcerpt(doc(paragraph('x'.repeat(500))));
		expect(result).toHaveLength(160);
		expect(result).toBe('x'.repeat(160));
	});

	it('trims the truncated result at a word boundary when possible', () => {
		const result = buildExcerpt(doc(paragraph(`${'word '.repeat(40)}end`)));
		expect(result.length).toBeLessThanOrEqual(160);
		expect(result.endsWith(' ')).toBe(false);
	});

	it('ignores null and non-object values', () => {
		expect(buildExcerpt(null)).toBe('');
		expect(buildExcerpt(undefined)).toBe('');
		expect(buildExcerpt(42)).toBe('');
		expect(buildExcerpt('a string')).toBe('');
		expect(buildExcerpt([null, 7, false, paragraph('kept')])).toBe('kept');
	});
});
