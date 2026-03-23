// SvelteKit server hooks — session management & rate limiting
import type { Handle } from '@sveltejs/kit';
import { generateSessionToken, getClientIP, checkIPLimit } from '$lib/server/middleware/rate-limiter';

export const handle: Handle = async ({ event, resolve }) => {
	// Set session token if not present
	let sessionId = event.cookies.get('pc_session');
	if (!sessionId) {
		sessionId = generateSessionToken();
		event.cookies.set('pc_session', sessionId, {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: false, // Set to true in production
			maxAge: 60 * 60 * 24 // 24 hours
		});
	}

	// Attach session and IP to locals for use in routes
	event.locals.sessionId = sessionId!;
	event.locals.clientIP = getClientIP(event.request);

	// Rate limit API routes
	if (event.url.pathname.startsWith('/api/')) {
		const ipCheck = checkIPLimit(event.locals.clientIP);
		if (!ipCheck.allowed) {
			return new Response(
				JSON.stringify({ error: ipCheck.reason }),
				{
					status: 429,
					headers: {
						'Content-Type': 'application/json',
						'Retry-After': String(Math.ceil((ipCheck.retryAfterMs || 60000) / 1000))
					}
				}
			);
		}
	}

	return resolve(event);
};
