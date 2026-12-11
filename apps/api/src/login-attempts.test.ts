import { describe, expect, it } from 'vitest';
import {
	LOGIN_LOCK_MS,
	LOGIN_MAX_ATTEMPTS,
	LOGIN_WINDOW_MS,
	computeAttemptState,
	nextAttemptState,
} from './index';

const now = 1_700_000_000_000;

const row = (overrides: Partial<Parameters<typeof computeAttemptState>[0]> = {}) => ({
	attempts: 2,
	windowStartedAt: new Date(now - 60_000),
	lockedUntil: null as Date | null,
	...overrides,
});

describe('computeAttemptState', () => {
	it('starts fresh when there is no row', () => {
		expect(computeAttemptState(undefined, now)).toEqual({
			attempts: 0,
			windowStartedAt: now,
			locked: false,
		});
		expect(computeAttemptState(null, now)).toEqual({
			attempts: 0,
			windowStartedAt: now,
			locked: false,
		});
	});

	it('carries the count inside a valid window', () => {
		const startedAt = now - 60_000;
		expect(computeAttemptState(row({ attempts: 3, windowStartedAt: new Date(startedAt) }), now)).toEqual({
			attempts: 3,
			windowStartedAt: startedAt,
			locked: false,
		});
	});

	it('resets after the window expires', () => {
		expect(
			computeAttemptState(
				row({ attempts: 4, windowStartedAt: new Date(now - LOGIN_WINDOW_MS - 1) }),
				now,
			),
		).toEqual({ attempts: 0, windowStartedAt: now, locked: false });
	});

	it('reports locked while the lock is in the future', () => {
		expect(
			computeAttemptState(
				row({ attempts: 5, lockedUntil: new Date(now + 1_000) }),
				now,
			),
		).toMatchObject({ locked: true });
	});

	it('ignores an expired lock and keeps a valid window', () => {
		const startedAt = now - 60_000;
		expect(
			computeAttemptState(
				row({
					attempts: 2,
					windowStartedAt: new Date(startedAt),
					lockedUntil: new Date(now - 1),
				}),
				now,
			),
		).toEqual({ attempts: 2, windowStartedAt: startedAt, locked: false });
	});

	it('checks the lock before the window', () => {
		// Expired window but a live lock: the lock wins.
		expect(
			computeAttemptState(
				row({
					attempts: 5,
					windowStartedAt: new Date(now - LOGIN_WINDOW_MS - 1),
					lockedUntil: new Date(now + 1_000),
				}),
				now,
			),
		).toMatchObject({ locked: true });
	});
});

describe('nextAttemptState', () => {
	it('increments without locking below the limit', () => {
		expect(nextAttemptState(0, now)).toEqual({ attempts: 1, lockedUntil: null });
		expect(nextAttemptState(3, now)).toEqual({ attempts: 4, lockedUntil: null });
	});

	it('locks on the 5th failure', () => {
		const result = nextAttemptState(LOGIN_MAX_ATTEMPTS - 1, now);
		expect(result.attempts).toBe(LOGIN_MAX_ATTEMPTS);
		expect(result.lockedUntil).toEqual(new Date(now + LOGIN_LOCK_MS));
	});

	it('stays locked on the 6th attempt', () => {
		const result = nextAttemptState(LOGIN_MAX_ATTEMPTS, now);
		expect(result.attempts).toBe(LOGIN_MAX_ATTEMPTS + 1);
		expect(result.lockedUntil).not.toBeNull();
		// A row written by the 6th failure is locked when read back.
		expect(
			computeAttemptState(
				{
					attempts: result.attempts,
					windowStartedAt: new Date(now),
					lockedUntil: result.lockedUntil,
				},
				now,
			).locked,
		).toBe(true);
	});
});
