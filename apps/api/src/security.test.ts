import { describe, expect, it } from 'vitest';
import {
	constantTimeEqual,
	detectImageType,
	sanitizeFilename,
	type ImageType,
} from './index';

const bytes = (...values: number[]) => new Uint8Array(values);

const asciiBytes = (text: string) =>
	new Uint8Array([...text].map((char) => char.charCodeAt(0)));

const concatBytes = (...parts: Uint8Array[]) => {
	const total = parts.reduce((sum, part) => sum + part.length, 0);
	const out = new Uint8Array(total);
	let offset = 0;
	for (const part of parts) {
		out.set(part, offset);
		offset += part.length;
	}
	return out;
};

describe('constantTimeEqual', () => {
	it('accepts equal values', async () => {
		expect(await constantTimeEqual('correct horse', 'correct horse')).toBe(true);
	});

	it('rejects different values', async () => {
		expect(await constantTimeEqual('correct horse', 'battery staple')).toBe(false);
	});

	it('accepts two empty values', async () => {
		expect(await constantTimeEqual('', '')).toBe(true);
	});

	it('rejects empty against non-empty', async () => {
		expect(await constantTimeEqual('', 'secret')).toBe(false);
		expect(await constantTimeEqual('secret', '')).toBe(false);
	});

	it('rejects a prefix of the expected value', async () => {
		expect(await constantTimeEqual('secret', 'secretx')).toBe(false);
		expect(await constantTimeEqual('secretx', 'secret')).toBe(false);
	});
});

describe('sanitizeFilename', () => {
	const png: ImageType = 'image/png';
	const jpeg: ImageType = 'image/jpeg';

	it('strips path traversal and keeps the basename', () => {
		expect(sanitizeFilename('../../etc/passwd', png)).toBe('passwd.png');
		expect(sanitizeFilename('..\\..\\windows\\evil.png', png)).toBe('evil.png');
	});

	it('removes control characters', () => {
		expect(sanitizeFilename('evil\u0000na\u001fme\u007f.png', png)).toBe('evilname.png');
	});

	it('keeps a whitelisted extension that matches the content type', () => {
		expect(sanitizeFilename('photo.JPG', jpeg)).toBe('photo.jpg');
		expect(sanitizeFilename('cover.webp', 'image/webp')).toBe('cover.webp');
	});

	it('forces the canonical extension on a mismatch', () => {
		expect(sanitizeFilename('photo.png', jpeg)).toBe('photo.jpg');
		expect(sanitizeFilename('photo.jpg', png)).toBe('photo.png');
	});

	it('replaces unsafe characters with underscores', () => {
		expect(sanitizeFilename('my file(1).png', png)).toBe('my_file_1_.png');
	});

	it('falls back to image.<ext> for an empty name', () => {
		expect(sanitizeFilename('', png)).toBe('image.png');
		expect(sanitizeFilename('...', jpeg)).toBe('image.jpg');
	});

	it('clamps the base name to 80 characters', () => {
		const result = sanitizeFilename(`${'a'.repeat(120)}.png`, png);
		expect(result).toBe(`${'a'.repeat(80)}.png`);
	});
});

describe('detectImageType', () => {
	it('detects JPEG magic bytes', () => {
		expect(detectImageType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe('image/jpeg');
	});

	it('detects PNG magic bytes', () => {
		expect(
			detectImageType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)),
		).toBe('image/png');
	});

	it('detects GIF magic bytes', () => {
		expect(detectImageType(asciiBytes('GIF89a'))).toBe('image/gif');
		expect(detectImageType(asciiBytes('GIF87a'))).toBe('image/gif');
	});

	it('detects WebP (RIFF....WEBP)', () => {
		const webp = concatBytes(
			asciiBytes('RIFF'),
			bytes(0x24, 0x00, 0x00, 0x00),
			asciiBytes('WEBP'),
		);
		expect(detectImageType(webp)).toBe('image/webp');
	});

	it('detects AVIF (ftyp brand)', () => {
		const avif = concatBytes(
			bytes(0x00, 0x00, 0x00, 0x1c),
			asciiBytes('ftypavif'),
			bytes(0x00, 0x00, 0x00, 0x00),
		);
		expect(detectImageType(avif)).toBe('image/avif');
		expect(
			detectImageType(concatBytes(bytes(0, 0, 0, 0x20), asciiBytes('ftypavis'))),
		).toBe('image/avif');
	});

	it('returns null for garbage', () => {
		expect(detectImageType(asciiBytes('not an image at all'))).toBeNull();
		expect(detectImageType(new Uint8Array(0))).toBeNull();
	});

	it('returns null for truncated signatures', () => {
		expect(detectImageType(bytes(0xff, 0xd8))).toBeNull();
		expect(detectImageType(bytes(0x89, 0x50, 0x4e))).toBeNull();
		expect(detectImageType(asciiBytes('RIFF'))).toBeNull();
		expect(detectImageType(asciiBytes('RIFFxxxx'))).toBeNull();
		expect(detectImageType(concatBytes(bytes(0, 0, 0, 0), asciiBytes('ftyp')))).toBeNull();
	});
});
