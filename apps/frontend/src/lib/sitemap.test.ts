import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Post } from '@/app/types/post';
import {
	buildSitemapEntries,
	getPublishedPosts,
	parseDate,
} from './sitemap';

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

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('parseDate', () => {
	it('parses valid dates and rejects invalid ones', () => {
		expect(parseDate('2024-01-02T03:04:05.000Z')).toEqual(
			new Date('2024-01-02T03:04:05.000Z'),
		);
		expect(parseDate('not-a-date')).toBeUndefined();
		expect(parseDate('')).toBeUndefined();
		expect(parseDate(undefined)).toBeUndefined();
		expect(parseDate(null)).toBeUndefined();
	});
});

describe('getPublishedPosts', () => {
	it('requests the meta fields endpoint and returns the posts', async () => {
		const posts = [post()];
		const fetchMock = vi.fn().mockResolvedValue({
			ok: true,
			json: async () => posts,
		});
		vi.stubGlobal('fetch', fetchMock);

		await expect(getPublishedPosts('https://api.example.com')).resolves.toEqual(posts);
		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(fetchMock.mock.calls[0][0]).toMatch(
			/^https:\/\/api\.example\.com\/api\/published-posts\?fields=meta&build=\d+$/,
		);
	});

	it('returns [] when the fetch rejects', async () => {
		vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
		await expect(getPublishedPosts('https://api.example.com')).resolves.toEqual([]);
	});

	it('returns [] on a non-OK response', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn().mockResolvedValue({ ok: false, json: async () => [] }),
		);
		await expect(getPublishedPosts('https://api.example.com')).resolves.toEqual([]);
	});
});

describe('buildSitemapEntries', () => {
	it('normalizes a trailing-slash base URL', () => {
		const urls = buildSitemapEntries([], 'https://example.com///').map(
			(entry) => entry.url,
		);

		expect(urls).toEqual([
			'https://example.com/',
			'https://example.com/blog/',
			'https://example.com/books/in-your-memories/',
		]);
	});

	it('builds the post URL under /blog/<id>/', () => {
		const entries = buildSitemapEntries([post()], 'https://example.com');
		expect(entries.at(-1)?.url).toBe('https://example.com/blog/abc-123/');
	});

	it('falls back to createdAt when updatedAt is invalid', () => {
		const entries = buildSitemapEntries(
			[post({ updatedAt: 'not-a-date' })],
			'https://example.com',
		);
		const blog = entries.find(
			(entry) => entry.url === 'https://example.com/blog/',
		);
		expect(blog?.lastModified).toEqual(new Date('2024-01-02T03:04:05.000Z'));
	});

	it('puts the newest post date on the blog index only', () => {
		const entries = buildSitemapEntries(
			[
				post({ id: 'older', updatedAt: '2024-02-03T04:05:06.000Z' }),
				post({ id: 'newest', updatedAt: '2024-05-06T07:08:09.000Z' }),
			],
			'https://example.com',
		);
		const blog = entries.find(
			(entry) => entry.url === 'https://example.com/blog/',
		);
		expect(blog?.lastModified).toEqual(new Date('2024-05-06T07:08:09.000Z'));
		expect(entries.at(-1)?.lastModified).toBeUndefined();
		expect(entries[0].lastModified).toBeUndefined();
	});

	it('leaves lastModified off the blog index when both dates are invalid', () => {
		const entries = buildSitemapEntries(
			[post({ updatedAt: 'nope', createdAt: 'also-nope' })],
			'https://example.com',
		);
		const blog = entries.find(
			(entry) => entry.url === 'https://example.com/blog/',
		);
		expect(blog?.lastModified).toBeUndefined();
	});

	it('keeps the static entries', () => {
		const entries = buildSitemapEntries([], 'https://example.com');
		expect(entries).toHaveLength(3);
		expect(entries.map((entry) => entry.url)).toContain(
			'https://example.com/books/in-your-memories/',
		);
	});
});
