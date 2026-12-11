import { describe, expect, it } from 'vitest';
import { safeJsonLd } from './safe-json-ld';

describe('safeJsonLd', () => {
	it('round-trips through JSON.parse', () => {
		const data = {
			'@context': 'https://schema.org',
			'@type': 'BlogPosting',
			headline: 'A post',
			values: [1, 'two', null, { nested: true }],
		};

		expect(JSON.parse(safeJsonLd(data))).toEqual(data);
	});

	it('escapes a closing script tag', () => {
		const output = safeJsonLd({ text: '</script><script>alert(1)</script>' });

		expect(output).not.toContain('</script>');
		expect(output).not.toContain('<script>');
		expect(output).toContain('\\u003c/script>');
		expect(JSON.parse(output)).toEqual({
			text: '</script><script>alert(1)</script>',
		});
	});

	it('never emits a raw "<" character', () => {
		const output = safeJsonLd({
			a: '<',
			b: 'a < b',
			c: ['<div>', '--></script>'],
		});

		expect(output).not.toContain('<');
		expect(JSON.parse(output)).toEqual({
			a: '<',
			b: 'a < b',
			c: ['<div>', '--></script>'],
		});
	});
});
