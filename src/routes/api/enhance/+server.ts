// API: Enhance prompt — streaming SSE response
import type { RequestHandler } from './$types';
import { enhancePrompt, scoreAndExplain } from '$lib/server/pipeline/enhancer';
import { checkSessionLimit, checkConcurrentLimit, releaseConcurrent } from '$lib/server/middleware/rate-limiter';
import type { EnhancePayload } from '$lib/types';

export const POST: RequestHandler = async ({ request, locals }) => {
	// Session rate limit check
	const sessionCheck = checkSessionLimit(locals.sessionId);
	if (!sessionCheck.allowed) {
		return new Response(
			JSON.stringify({ error: sessionCheck.reason }),
			{
				status: 429,
				headers: { 'Content-Type': 'application/json' }
			}
		);
	}

	// Concurrent limit check
	const concurrentCheck = checkConcurrentLimit();
	if (!concurrentCheck.allowed) {
		return new Response(
			JSON.stringify({ error: concurrentCheck.reason }),
			{
				status: 503,
				headers: { 'Content-Type': 'application/json' }
			}
		);
	}

	try {
		const payload = (await request.json()) as EnhancePayload;

		if (!payload.prompt?.trim()) {
			releaseConcurrent();
			return new Response(
				JSON.stringify({ error: 'Prompt tidak boleh kosong.' }),
				{ status: 400, headers: { 'Content-Type': 'application/json' } }
			);
		}

		if (payload.prompt.length > 5000) {
			releaseConcurrent();
			return new Response(
				JSON.stringify({ error: 'Prompt terlalu panjang (maks 5000 karakter).' }),
				{ status: 400, headers: { 'Content-Type': 'application/json' } }
			);
		}

		const aiStream = await enhancePrompt(payload.prompt, {
			domain: payload.domain || 'general',
			targetModel: payload.targetModel || 'general',
			dialogHistory: payload.dialogHistory || []
		});

		// Wrap stream: collect full text, then append score/explanation
		let fullText = '';
		const encoder = new TextEncoder();

		const outputStream = new ReadableStream({
			async start(controller) {
				const reader = aiStream.getReader();
				try {
					while (true) {
						const { done, value } = await reader.read();
						if (done) break;
						if (value.type === 'text') {
							fullText += value.content;
							controller.enqueue(
								encoder.encode(`data: ${JSON.stringify({ type: 'text', content: value.content })}\n\n`)
							);
						}
					}

					// Send completion marker
					controller.enqueue(
						encoder.encode(`data: ${JSON.stringify({ type: 'prompt_done', content: fullText })}\n\n`)
					);

					// Now get score and explanation
					try {
						const scoreResult = await scoreAndExplain(payload.prompt, fullText);
						controller.enqueue(
							encoder.encode(`data: ${JSON.stringify({ type: 'score', ...scoreResult })}\n\n`)
						);
					} catch (scoreErr) {
						console.error('Score error:', scoreErr);
						// Non-fatal, just skip scoring
					}

					controller.enqueue(
						encoder.encode(`data: ${JSON.stringify({ type: 'done' })}\n\n`)
					);
				} catch (err) {
					controller.enqueue(
						encoder.encode(`data: ${JSON.stringify({ type: 'error', content: 'Gagal generate prompt.' })}\n\n`)
					);
				} finally {
					releaseConcurrent();
					controller.close();
				}
			}
		});

		return new Response(outputStream, {
			headers: {
				'Content-Type': 'text/event-stream',
				'Cache-Control': 'no-cache',
				'Connection': 'keep-alive'
			}
		});
	} catch (err) {
		releaseConcurrent();
		console.error('Enhance error:', err);
		return new Response(
			JSON.stringify({ error: 'Gagal memproses prompt. Coba lagi.' }),
			{ status: 500, headers: { 'Content-Type': 'application/json' } }
		);
	}
};
