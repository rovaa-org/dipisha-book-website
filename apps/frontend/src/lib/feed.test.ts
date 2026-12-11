import { describe, expect, it } from 'vitest';
import type { Post } from '@/app/types/post';
import { buildRssFeed, escapeXml } from './feed';

const post = (overrides: Partial<Post> = {}): Post => ({
	id: 'abc-123',
	title: 'A post',
	content: { type: 'doc' },
	status: 'published',
	pinned: false,
	createdAt: '2024-01-02T03:04:05.000Z',
	updatedAt: '2024-02-03T04:05:06.000Z',
	...overrides,
});

describe('escapeXml', () => {
	it('escapes XML special characters', () => {
		expect(escapeXml(`<&>"'`)).toBe('&lt;&amp;&gt;&quot;&apos;');
	});

	it('escapes ampersands before entity-like sequences', () => {
		expect(escapeXml('&lt;')).toBe('&amp;lt;');
	});
});

describe('buildRssFeed', () => {
	it('returns a complete channel without items or lastBuildDate for no posts', () => {
		const feed = buildRssFeed([], 'https://example.com');

		expect(feed).toContain('<?xml version="1.0" encoding="UTF-8"?>');
		expect(feed).toContain('<rss version="2.0"');
		expect(feed).toContain('<channel>');
		expect(feed).toContain('<title>Dipisha Kalura</title>');
		expect(feed).toContain('<link>https://example.com/</link>');
		expect(feed).toContain('<language>en</language>');
		expect(feed).toContain(
			'<atom:link href="https://example.com/feed.xml" rel="self"',
		);
		expect(feed).not.toContain('<item>');
		expect(feed).not.toContain('<lastBuildDate>');
		expect(feed).toContain('</channel>');
		expect(feed).toContain('</rss>');
	});

	it('normalizes a trailing-slash base URL', () => {
		const feed = buildRssFeed([post()], 'https://example.com///');

		expect(feed).toContain('<link>https://example.com/</link>');
		expect(feed).toContain(
			'<link>https://example.com/blog/abc-123/</link>',
		);
		expect(feed).toContain(
			'<guid isPermaLink="true">https://example.com/blog/abc-123/</guid>',
		);
		expect(feed).toContain('<atom:link href="https://example.com/feed.xml"');
		expect(feed).not.toContain('https://example.com//');
	});

	it('escapes titles and descriptions', () => {
		const feed = buildRssFeed(
			[post({ title: `<&>"'`, excerpt: 'Rock & roll <3' })],
			'https://example.com',
		);

		expect(feed).toContain('<title>&lt;&amp;&gt;&quot;&apos;</title>');
		expect(feed).toContain('<description>Rock &amp; roll &lt;3</description>');
	});

	it('uses an empty description when the post has no excerpt', () => {
		const feed = buildRssFeed([post()], 'https://example.com');
		expect(feed).toContain('<description></description>');
	});

	it('omits pubDate when both dates are invalid', () => {
		const feed = buildRssFeed(
			[post({ updatedAt: 'nope', createdAt: 'also-nope' })],
			'https://example.com',
		);

		expect(feed).toContain('<item>');
		expect(feed).not.toContain('<pubDate>');
		expect(feed).not.toContain('<lastBuildDate>');
	});

	it('falls back to createdAt when updatedAt is invalid', () => {
		const feed = buildRssFeed(
			[post({ updatedAt: 'nope' })],
			'https://example.com',
		);

		expect(feed).toContain(
			`<pubDate>${new Date('2024-01-02T03:04:05.000Z').toUTCString()}</pubDate>`,
		);
	});

	it('uses the newest valid post date for lastBuildDate', () => {
		const feed = buildRssFeed(
			[
				post({ id: 'older', updatedAt: '2024-02-03T04:05:06.000Z' }),
				post({ id: 'newest', updatedAt: '2024-05-06T07:08:09.000Z' }),
				post({ id: 'invalid', updatedAt: 'nope', createdAt: 'nope' }),
			],
			'https://example.com',
		);

		expect(feed).toContain(
			`<lastBuildDate>${new Date('2024-05-06T07:08:09.000Z').toUTCString()}</lastBuildDate>`,
		);
	});

	it('preserves the API order of posts', () => {
		const feed = buildRssFeed(
			[post({ id: 'first' }), post({ id: 'second' }), post({ id: 'third' })],
			'https://example.com',
		);

		const first = feed.indexOf('/blog/first/');
		const second = feed.indexOf('/blog/second/');
		const third = feed.indexOf('/blog/third/');

		expect(first).toBeGreaterThan(-1);
		expect(second).toBeGreaterThan(first);
		expect(third).toBeGreaterThan(second);
	});
});
