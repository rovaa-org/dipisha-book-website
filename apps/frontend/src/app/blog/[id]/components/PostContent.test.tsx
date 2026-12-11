import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { PostContentNode } from '@/app/types/post';
import PostContent from './PostContent';

const render = (content: PostContentNode) =>
	renderToStaticMarkup(<PostContent content={content} />);

const text = (value: string, marks?: PostContentNode['marks']): PostContentNode => ({
	type: 'text',
	text: value,
	marks,
});

const doc = (...content: PostContentNode[]): PostContentNode => ({
	type: 'doc',
	content,
});

describe('PostContent', () => {
	it('renders marks', () => {
		const html = render(
			doc({
				type: 'paragraph',
				content: [
					text('bold', [{ type: 'bold' }]),
					text('italic', [{ type: 'italic' }]),
					text('underline', [{ type: 'underline' }]),
					text('strike', [{ type: 'strike' }]),
					text('code', [{ type: 'code' }]),
				],
			}),
		);

		expect(html).toContain('<strong>bold</strong>');
		expect(html).toContain('<em>italic</em>');
		expect(html).toContain('<u>underline</u>');
		expect(html).toContain('<s>strike</s>');
		expect(html).toContain('<code>code</code>');
	});

	it('renders a link mark only when it has an href', () => {
		const linked = render(
			doc({
				type: 'paragraph',
				content: [
					text('click', [
						{ type: 'link', attrs: { href: 'https://example.com' } },
					]),
				],
			}),
		);
		expect(linked).toContain('<a href="https://example.com">click</a>');

		const unlinked = render(
			doc({
				type: 'paragraph',
				content: [text('plain', [{ type: 'link' }])],
			}),
		);
		expect(unlinked).toBe('<p>plain</p>');
	});

	it('drops unknown marks but keeps their text', () => {
		const html = render(
			doc({
				type: 'paragraph',
				content: [text('kept', [{ type: 'highlight' }])],
			}),
		);
		expect(html).toBe('<p>kept</p>');
	});

	it('clamps heading levels to h1..h6', () => {
		const heading = (level: number) =>
			render(doc({ type: 'heading', attrs: { level }, content: [text('x')] }));

		expect(heading(0)).toBe('<h1>x</h1>');
		expect(heading(1)).toBe('<h1>x</h1>');
		expect(heading(3)).toBe('<h3>x</h3>');
		expect(heading(9)).toBe('<h6>x</h6>');
		expect(render(doc({ type: 'heading', content: [text('x')] }))).toBe('<h1>x</h1>');
	});

	it('renders children of unknown nodes', () => {
		expect(
			render(doc({ type: 'mystery', content: [text('hello')] })),
		).toBe('hello');
		expect(render(doc({ type: 'mystery', text: 'bare' }))).toBe('bare');
		expect(render(doc({ type: 'mystery' }))).toBe('');
	});

	it('renders nothing for an image without src', () => {
		expect(render(doc({ type: 'image', attrs: { alt: 'missing' } }))).toBe('');
	});

	it('renders an image with src and alt', () => {
		const html = render(
			doc({ type: 'image', attrs: { src: 'https://example.com/a.png', alt: 'A' } }),
		);
		expect(html).toContain('src="https://example.com/a.png"');
		expect(html).toContain('alt="A"');
	});

	it('renders lists, quotes, code blocks and breaks', () => {
		const html = render(
			doc(
				{
					type: 'bulletList',
					content: [
						{ type: 'listItem', content: [{ type: 'paragraph', content: [text('item')] }] },
					],
				},
				{ type: 'blockquote', content: [{ type: 'paragraph', content: [text('quote')] }] },
				{ type: 'codeBlock', content: [text('const a = 1;')] },
				{ type: 'hardBreak' },
				{ type: 'horizontalRule' },
			),
		);

		expect(html).toContain('<ul><li><p>item</p></li></ul>');
		expect(html).toContain('<blockquote><p>quote</p></blockquote>');
		expect(html).toContain('<pre><code>const a = 1;</code></pre>');
		expect(html).toContain('<br/>');
		expect(html).toContain('<hr/>');
	});
});
