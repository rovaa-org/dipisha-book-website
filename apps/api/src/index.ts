import { Hono } from 'hono';
import { cors } from 'hono/cors'
import { sign, verify } from 'hono/jwt';
import { drizzle } from 'drizzle-orm/d1';
import { loginAttempts, posts } from '@dipisha/database';
import { desc, eq} from 'drizzle-orm';
import type { D1Database, R2Bucket} from "@cloudflare/workers-types";

// This defines the structure of our environment variables
// We'll need to create a .dev.vars file for wrangler to use these locally
type Bindings = {
	JWT_SECRET: string;
	ADMIN_EMAIL: string;
	ADMIN_PASS_HASH: string;
	GITHUB_PAT:string;
	DB: D1Database;
	R2: R2Bucket;
};
type Variables = {
	db: ReturnType<typeof drizzle>;
	user: unknown;
};

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// potential management need here
const allowedOrigins = [
	'http://localhost:3000',
	'http://localhost:3001',
	'http://127.0.0.1:3000',
	'http://127.0.0.1:3001',
	'http://192.168.101.2:3001',
	'https://admin.dipishakalura.com',
	'https://dipisha-admin.deepeshkalurs.workers.dev',
	'https://dipishakalura.com'
];


app.use('/api/*', cors({
	allowMethods: ["GET", "POST", "OPTIONS", "DELETE", "PUT", "PATCH"],
    origin: (origin, c) => {
        if (allowedOrigins.includes(origin)) {
            return origin;
        }
        return null; // Reject requests from unauthorized origins
    },
	credentials: true,
	allowHeaders: ['Content-Type', 'Authorization', 'x-dipisha-filename'],
}))


app.use('/api/*', async (c, next) => {
	const db = drizzle(c.env.DB);
	c.set('db', db);
	await next();
});

// --- LOGIN ROUTE ---

const LOGIN_MAX_ATTEMPTS = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const LOGIN_LOCK_MS = 15 * 60 * 1000; // 15 minutes
const LOGIN_ERROR = 'Invalid email or password';

export { LOGIN_MAX_ATTEMPTS, LOGIN_WINDOW_MS, LOGIN_LOCK_MS, LOGIN_ERROR };

type LoginAttemptRow = {
	attempts: number;
	windowStartedAt: Date | null;
	lockedUntil: Date | null;
};

type AttemptState = {
	attempts: number;
	windowStartedAt: number;
	locked: boolean;
};

// Derives the counter state for an IP. A live lock always wins; a still-valid
// window carries its count forward; anything else starts a fresh window.
export const computeAttemptState = (
	row: LoginAttemptRow | null | undefined,
	now: number,
): AttemptState => {
	if (!row) {
		return { attempts: 0, windowStartedAt: now, locked: false };
	}

	if (row.lockedUntil && row.lockedUntil.getTime() > now) {
		return {
			attempts: row.attempts,
			windowStartedAt: row.windowStartedAt?.getTime() ?? now,
			locked: true,
		};
	}

	if (row.windowStartedAt && now - row.windowStartedAt.getTime() < LOGIN_WINDOW_MS) {
		return {
			attempts: row.attempts,
			windowStartedAt: row.windowStartedAt.getTime(),
			locked: false,
		};
	}

	return { attempts: 0, windowStartedAt: now, locked: false };
};

// Counts one more failure and starts a lock once the limit is reached.
export const nextAttemptState = (
	attempts: number,
	now: number,
): { attempts: number; lockedUntil: Date | null } => {
	const nextAttempts = attempts + 1;
	return {
		attempts: nextAttempts,
		lockedUntil: nextAttempts >= LOGIN_MAX_ATTEMPTS ? new Date(now + LOGIN_LOCK_MS) : null,
	};
};

const sha256 = async (value: string) => {
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
	return new Uint8Array(digest);
};

// Hashes both values first (so the comparison never depends on the input
// length) and then XOR-accumulates every byte without an early exit.
export const constantTimeEqual = async (provided: string, expected: string) => {
	const [a, b] = await Promise.all([sha256(provided), sha256(expected)]);
	let diff = 0;
	for (let i = 0; i < a.length; i++) {
		diff |= a[i] ^ b[i];
	}
	return diff === 0;
};

app.post('/api/login', async (c) => {
	let email: unknown;
	let password: unknown;

	try {
		const body = await c.req.json();
		email = body?.email;
		password = body?.password;
	} catch {
		return c.json({ error: LOGIN_ERROR }, 401);
	}

	if (typeof email !== 'string' || typeof password !== 'string') {
		return c.json({ error: LOGIN_ERROR }, 401);
	}

	const db = c.var.db;
	const ip = c.req.header('CF-Connecting-IP') ?? 'unknown';
	const now = Date.now();

	// Brute-force protection. Every DB access fails open so login keeps
	// working even before the loginAttempts migration has been applied.
	let attemptState: AttemptState = { attempts: 0, windowStartedAt: now, locked: false };

	try {
		const row = await db
			.select()
			.from(loginAttempts)
			.where(eq(loginAttempts.ip, ip))
			.get();

		attemptState = computeAttemptState(row, now);
	} catch {
		// Fail open: the counter is best-effort, never a login blocker.
	}

	if (attemptState.locked) {
		return c.json({ error: 'Too many login attempts. Try again later.' }, 429);
	}

	// Fail closed when the admin credentials are not configured. Comparing
	// against empty strings would let an empty email/password through.
	const adminEmail = c.env.ADMIN_EMAIL;
	const adminPassword = c.env.ADMIN_PASS_HASH;
	if (!adminEmail || !adminPassword) {
		console.error('[API Auth] ADMIN_EMAIL or ADMIN_PASS_HASH is not configured');
		return c.json({ error: 'Server configuration error' }, 500);
	}

	// Both comparisons always run, then the results are combined.
	const [emailMatch, passwordMatch] = await Promise.all([
		constantTimeEqual(email, adminEmail),
		constantTimeEqual(password, adminPassword),
	]);
	const authenticated = (emailMatch ? 1 : 0) & (passwordMatch ? 1 : 0);

	if (authenticated !== 1) {
		const { attempts: nextAttempts, lockedUntil } = nextAttemptState(attemptState.attempts, now);

		try {
			await db
				.insert(loginAttempts)
				.values({
					ip,
					attempts: nextAttempts,
					windowStartedAt: new Date(attemptState.windowStartedAt),
					lockedUntil,
				})
				.onConflictDoUpdate({
					target: loginAttempts.ip,
					set: {
						attempts: nextAttempts,
						windowStartedAt: new Date(attemptState.windowStartedAt),
						lockedUntil,
					},
				});
		} catch {
			// Fail open on DB errors.
		}

		return c.json({ error: LOGIN_ERROR }, 401);
	}

	try {
		await db.delete(loginAttempts).where(eq(loginAttempts.ip, ip));
	} catch {
		// Fail open on DB errors.
	}

	// Create JWT payload
	const payload = {
		sub: email,
		role: 'admin',
		exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7, // 7 days
	};

	const token = await sign(payload, c.env.JWT_SECRET);

	return c.json({ 
		message: 'Logged in successfully',
		token: token,
		expiresIn: 7 * 24 * 60 * 60 // 7 days in seconds
	});
});

const getBearerToken = (c: any) => {
	const authHeader = c.req.header('Authorization');
	if (!authHeader || !authHeader.startsWith('Bearer ')) {
		return null;
	}
	return authHeader.substring(7); // Remove 'Bearer ' prefix
};

const requireAuth = async (c: any, next: any) => {
	try {
		const token = getBearerToken(c);
		if (!token) {
			return c.json({ error: 'Authorization header required' }, 401);
		}

		const payload = await verify(token, c.env.JWT_SECRET, 'HS256');

		if (!payload) {
			return c.json({ error: 'Invalid token' }, 401);
		}

		// Add user info to context
		c.set('user', payload);
		await next();
	} catch (error) {
		console.error('[Auth] Token verification failed:', error);
		return c.json({ error: 'Invalid or expired token' }, 401);
	}
};

// Attaches the user when a valid token is present, but never rejects the
// request: anonymous visitors keep getting through as guests.
const optionalAuth = async (c: any, next: any) => {
	try {
		const token = getBearerToken(c);
		if (token) {
			c.set('user', await verify(token, c.env.JWT_SECRET, 'HS256'));
		}
	} catch {
		// Invalid or expired token: continue as anonymous.
	}
	await next();
};


app.get('/api/posts', requireAuth, async (c) => {
	const db = c.var.db;
	try {
		const allPosts = await db.select().from(posts).all();
		return c.json(allPosts);
	} catch (err) {
		console.error(err);
		return c.json({ error: 'Failed to fetch posts' }, 500);
	}
});


app.get('/api/posts/:id', optionalAuth, async (c) => {
	const db = c.var.db;
	const id = c.req.param('id');

	try {
		const post = await db.select().from(posts).where(eq(posts.id, id)).get();
		// Drafts are only visible to authenticated admins; anonymous visitors
		// get the same 404 as a missing post so drafts cannot be discovered.
		if (!post || (post.status !== 'published' && !c.get('user'))) {
			return c.json({ error: 'Post not found' }, 404);
		}
		return c.json(post);
	} catch (err) {
		console.error(err);
		return c.json({ error: 'Failed to fetch post' }, 500);
	}
});


app.put('/api/posts/:id', requireAuth, async (c) => {
	const db = c.var.db;
	const id = c.req.param('id');
	const content = await c.req.json();

	let title = 'Untitled Post';
	if (content?.content?.[0]?.content?.[0]?.text) {
		title = content.content[0].content[0].text;
	}

	const postData = {
		id,
		title,
		content,
	};

	try {
		await db
			.insert(posts)
			.values(postData)
			.onConflictDoUpdate({
				target: posts.id,
				set: {
					title: postData.title,
					content: postData.content,
					updatedAt: new Date(),
				},
			});

		return c.json({ success: true, message: 'Post saved' });
	} catch (err) {
		console.error(err);
		return c.json({ success: false, error: 'Failed to save post' }, 500);
	}
});

app.delete('/api/posts/:id', requireAuth, async (c) => {
	const db = c.var.db;
	const id = c.req.param('id');

	try {
		const result = await db.delete(posts).where(eq(posts.id, id)).run();

		if (result.changes === 0) {
			return c.json({ error: 'Post not found' }, 404);
		}

		return c.json({ success: true, message: 'Post deleted' });
	} catch (err) {
		console.error(err);
		return c.json({ error: 'Failed to delete post' }, 500);
	}
});

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const IMAGE_EXTENSIONS = {
	'image/jpeg': 'jpg',
	'image/png': 'png',
	'image/webp': 'webp',
	'image/gif': 'gif',
	'image/avif': 'avif',
} as const;

export type ImageType = keyof typeof IMAGE_EXTENSIONS;

const EXTENSION_TYPES: Record<string, ImageType> = {
	jpg: 'image/jpeg',
	jpeg: 'image/jpeg',
	png: 'image/png',
	webp: 'image/webp',
	gif: 'image/gif',
	avif: 'image/avif',
};

const startsWithBytes = (bytes: Uint8Array, signature: number[]) =>
	signature.every((byte, index) => bytes[index] === byte);

const ascii = (bytes: Uint8Array, start: number, end: number) =>
	String.fromCharCode(...bytes.slice(start, end));

// Detects the image type from the file content, never from client headers.
export const detectImageType = (bytes: Uint8Array): ImageType | null => {
	if (startsWithBytes(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
	if (startsWithBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
	if (startsWithBytes(bytes, [0x47, 0x49, 0x46, 0x38])) return 'image/gif'; // GIF87a / GIF89a
	if (bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP') {
		return 'image/webp';
	}
	if (bytes.length >= 12 && ascii(bytes, 4, 8) === 'ftyp') {
		const brands = ascii(bytes, 8, Math.min(bytes.length, 32));
		if (brands.includes('avif') || brands.includes('avis')) return 'image/avif';
	}
	return null;
};

export const sanitizeFilename = (raw: string, type: ImageType) => {
	// Keep only the basename, drop path separators/control characters and any
	// character that is not safe inside an object key.
	const base = raw.split(/[\\/]/).pop() ?? '';
	const cleaned = base
		.replace(/[\u0000-\u001f\u007f]/g, '')
		.replace(/[^a-zA-Z0-9._-]/g, '_');

	const match = /^(.+)\.([a-zA-Z0-9]+)$/.exec(cleaned);
	const extension = match?.[2]?.toLowerCase() ?? '';
	const name = (match?.[1] ?? cleaned).replace(/^[._-]+/, '').slice(0, 80) || 'image';

	// Only keep the client extension when it is whitelisted and matches the
	// verified content type; otherwise force the canonical extension.
	const finalExtension = EXTENSION_TYPES[extension] === type ? extension : IMAGE_EXTENSIONS[type];

	return `${name}.${finalExtension}`;
};

app.post('/api/uploads', requireAuth, async (c) => {
	const rawFilename = c.req.header('x-dipisha-filename') ?? 'image';

	// Reject obviously oversized bodies before buffering them. The buffered
	// length check below stays authoritative because Content-Length can lie.
	const declaredLength = Number(c.req.header('content-length') ?? '0');
	if (Number.isFinite(declaredLength) && declaredLength > MAX_UPLOAD_BYTES) {
		return c.json({ error: 'File too large (max 10MB)' }, 413);
	}

	let file: ArrayBuffer;
	try {
		file = await c.req.arrayBuffer();
	} catch {
		return c.json({ error: 'Invalid upload body' }, 400);
	}

	if (file.byteLength === 0) {
		return c.json({ error: 'Empty upload' }, 400);
	}
	if (file.byteLength > MAX_UPLOAD_BYTES) {
		return c.json({ error: 'File too large (max 10MB)' }, 413);
	}

	const bytes = new Uint8Array(file);
	const type = detectImageType(bytes);
	if (!type) {
		return c.json({ error: 'Unsupported image type' }, 415);
	}

	// The declared type may only be a whitelisted image type that matches the
	// actual file content; anything else is rejected.
	const declared = (c.req.header('content-type') ?? '').split(';')[0].trim().toLowerCase();
	if (declared && declared !== 'application/octet-stream') {
		if (!(declared in IMAGE_EXTENSIONS)) {
			return c.json({ error: 'Unsupported image type' }, 415);
		}
		if (declared !== type) {
			return c.json({ error: 'File content does not match its type' }, 415);
		}
	}

	const safeName = sanitizeFilename(rawFilename, type);
	const key = `uploads/${crypto.randomUUID()}-${safeName}`;

	try {
		const object = await c.env.R2.put(key, file, {
			httpMetadata: {
				contentType: type,
				cacheControl: 'public, max-age=31536000, immutable',
			},
		});

		if (!object) {
			return c.json({ error: 'Failed to upload image' }, 500);
		}

		const publicUrl = `https://pub-aa79c46eef5149deb47cea3e1ca9b261.r2.dev/${object.key}`;

		return c.json({ url: publicUrl });
	} catch (err) {
		console.error(err);
		return c.json({ error: 'Failed to upload image' }, 500);
	}
});

app.patch('/api/posts/:id/cover', requireAuth, async (c) => {
	const db = c.var.db;
	const id = c.req.param('id');
	const { coverImageUrl } = await c.req.json<{ coverImageUrl: string }>();

	if (!coverImageUrl) {
		return c.json({ error: 'Missing coverImageUrl' }, 400);
	}

	try {
		await db
			.update(posts)
			.set({ coverImageUrl: coverImageUrl, updatedAt: new Date() })
			.where(eq(posts.id, id));

		return c.json({ success: true, message: 'Cover image updated' });
	} catch (err) {
		console.error(err);
		return c.json({ error: 'Failed to update cover image' }, 500);
	}
});

app.patch('/api/posts/:id/status', requireAuth, async (c) => {
	const db = c.var.db;
	const id = c.req.param('id');
	const { status } = await c.req.json<{ status: 'published' | 'draft' }>();

	if (!status || !['published', 'draft'].includes(status)) {
		return c.json({ error: 'Invalid status' }, 400);
	}

	try {
		await db
			.update(posts)
			.set({ status: status, updatedAt: new Date() })
			.where(eq(posts.id, id));

		console.log('[API] Status Update:', { id, status });
		return c.json({ success: true, message: 'Status updated' });
	} catch (err) {
		console.error(err);
		return c.json({ error: 'Failed to update status' }, 500);
	}
});

// --- PUBLIC ENDPOINTS ---

const EXCERPT_LENGTH = 160;

/**
 * Flattens Novel/Tiptap JSON content into a plain-text excerpt.
 */
export const buildExcerpt = (content: unknown): string => {
	let text = '';

	const walk = (node: unknown) => {
		if (text.length >= EXCERPT_LENGTH || node == null) return;

		if (Array.isArray(node)) {
			for (const child of node) walk(child);
			return;
		}

		if (typeof node !== 'object') return;

		const { text: nodeText, content: nodeContent } = node as {
			text?: unknown;
			content?: unknown;
		};

		if (typeof nodeText === 'string') {
			text += nodeText;
		}

		if (Array.isArray(nodeContent)) {
			for (const child of nodeContent) walk(child);
			// Keep words from adjacent blocks separated.
			text += ' ';
		}
	};

	walk(content);

	return text.replace(/\s+/g, ' ').trim().slice(0, EXCERPT_LENGTH).trim();
};

app.get('/api/published-posts', async (c) => {
	const db = c.var.db;
	const fields = c.req.query('fields');

	if (fields !== undefined && fields !== 'meta' && fields !== 'list') {
		return c.json({ error: "Invalid fields value. Use 'meta' or 'list'." }, 400);
	}

	try {
		const publishedPosts = await db
			.select()
			.from(posts)
			.where(eq(posts.status, 'published'))
			.orderBy(desc(posts.pinned), desc(posts.createdAt))
			.all();

		if (fields === 'meta' || fields === 'list') {
			return c.json(
				publishedPosts.map((post) => {
					const meta = {
						id: post.id,
						title: post.title,
						status: post.status,
						pinned: post.pinned,
						createdAt: post.createdAt,
						updatedAt: post.updatedAt,
						coverImageUrl: post.coverImageUrl,
					};

					return fields === 'list'
						? { ...meta, excerpt: buildExcerpt(post.content) }
						: meta;
				}),
			);
		}

		return c.json(publishedPosts);
	} catch (err) {
		console.error(err);
		return c.json({ error: 'Failed to fetch published posts' }, 500);
	}
});


app.post('/api/trigger-rebuild', requireAuth, async (c) => {
	const owner = 'rovaa-org'; // Your GitHub username or organization
	const repo = 'dipisha-book-website'; // Your repository name
	const workflow_id = 'deploy-frontend.yml'; // The filename of the workflow
	const ref = 'main'; // The branch to deploy

	const githubToken = c.env.GITHUB_PAT;

	if (!githubToken) {
		console.error('[API] GITHUB_PAT secret is not set.');
		return c.json({ error: 'Server configuration error.' }, 500);
	}

	const dispatchUrl = `https://api.github.com/repos/${owner}/${repo}/actions/workflows/${workflow_id}/dispatches`;

	try {
		const response = await fetch(dispatchUrl, {
			method: 'POST',
			headers: {
				'Authorization': `Bearer ${githubToken}`,
				'Accept': 'application/vnd.github.v3+json',
				'User-Agent': 'Dipisha-Admin-Dashboard'
			},
			body: JSON.stringify({ ref }),
		});

		if (response.status !== 204) {
			const errorBody = await response.text();
			throw new Error(`Failed to trigger GitHub Action: ${response.status} ${errorBody}`);
		}

		return c.json({ success: true, message: 'Frontend rebuild triggered successfully.' });
	} catch (err: any) {
		console.error(err.message);
		return c.json({ error: 'Failed to trigger rebuild.' }, 500);
	}
});


app.get("/", (c) => {
 return c.json({"Healthy": "Mean Strong"});
});

export default app;