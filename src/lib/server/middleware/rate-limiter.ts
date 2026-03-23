// Rate Limiter & Anti-Abuse — in-memory, no database required
import { env } from '$env/dynamic/private';

interface RateLimitEntry {
	count: number;
	windowStart: number;
}

interface SessionEntry {
	enhancementCount: number;
	windowStart: number;
}

const IP_LIMIT = parseInt(env.RATE_LIMIT_IP_MAX || '20');
const IP_WINDOW = parseInt(env.RATE_LIMIT_IP_WINDOW_MINUTES || '15') * 60 * 1000;
const SESSION_LIMIT = parseInt(env.RATE_LIMIT_SESSION_MAX || '10');
const SESSION_WINDOW = parseInt(env.RATE_LIMIT_SESSION_WINDOW_MINUTES || '60') * 60 * 1000;
const CONCURRENT_MAX = parseInt(env.RATE_LIMIT_CONCURRENT_MAX || '50');

// In-memory stores
const ipLimits = new Map<string, RateLimitEntry>();
const sessionLimits = new Map<string, SessionEntry>();
let activeConcurrent = 0;

// Cleanup expired entries every 5 minutes
setInterval(() => {
	const now = Date.now();
	for (const [key, entry] of ipLimits) {
		if (now - entry.windowStart > IP_WINDOW) ipLimits.delete(key);
	}
	for (const [key, entry] of sessionLimits) {
		if (now - entry.windowStart > SESSION_WINDOW) sessionLimits.delete(key);
	}
}, 5 * 60 * 1000);

export interface RateLimitResult {
	allowed: boolean;
	reason?: string;
	retryAfterMs?: number;
}

/** Check IP-based rate limit */
export function checkIPLimit(ip: string): RateLimitResult {
	const now = Date.now();
	const entry = ipLimits.get(ip);

	if (!entry || now - entry.windowStart > IP_WINDOW) {
		ipLimits.set(ip, { count: 1, windowStart: now });
		return { allowed: true };
	}

	if (entry.count >= IP_LIMIT) {
		const retryAfterMs = IP_WINDOW - (now - entry.windowStart);
		return {
			allowed: false,
			reason: `Terlalu banyak request. Coba lagi dalam ${Math.ceil(retryAfterMs / 60000)} menit.`,
			retryAfterMs
		};
	}

	entry.count++;
	return { allowed: true };
}

/** Check session-based enhancement limit */
export function checkSessionLimit(sessionId: string): RateLimitResult {
	const now = Date.now();
	const entry = sessionLimits.get(sessionId);

	if (!entry || now - entry.windowStart > SESSION_WINDOW) {
		sessionLimits.set(sessionId, { enhancementCount: 1, windowStart: now });
		return { allowed: true };
	}

	if (entry.enhancementCount >= SESSION_LIMIT) {
		const retryAfterMs = SESSION_WINDOW - (now - entry.windowStart);
		return {
			allowed: false,
			reason: `Kamu sudah melakukan ${SESSION_LIMIT} enhancement dalam 1 jam terakhir. Istirahat dulu ya! Coba lagi dalam ${Math.ceil(retryAfterMs / 60000)} menit.`,
			retryAfterMs
		};
	}

	entry.enhancementCount++;
	return { allowed: true };
}

/** Check concurrent request limit */
export function checkConcurrentLimit(): RateLimitResult {
	if (activeConcurrent >= CONCURRENT_MAX) {
		return {
			allowed: false,
			reason: 'Server sedang sibuk. Coba lagi beberapa saat lagi.'
		};
	}
	activeConcurrent++;
	return { allowed: true };
}

/** Release concurrent slot (call when request completes) */
export function releaseConcurrent(): void {
	activeConcurrent = Math.max(0, activeConcurrent - 1);
}

/** Generate a session token */
export function generateSessionToken(): string {
	const array = new Uint8Array(32);
	crypto.getRandomValues(array);
	return Array.from(array, b => b.toString(16).padStart(2, '0')).join('');
}

/** Get client IP from request (handles proxies) */
export function getClientIP(request: Request): string {
	const forwarded = request.headers.get('x-forwarded-for');
	if (forwarded) return forwarded.split(',')[0].trim();
	const realIP = request.headers.get('x-real-ip');
	if (realIP) return realIP;
	return '127.0.0.1';
}
