// Shared SSE stream parser for OpenAI-compatible streaming responses
import type { StreamChunk } from '$lib/types';

/**
 * Parses a streaming OpenAI-compatible SSE response body into StreamChunk objects.
 * Reusable by any provider using the standard format.
 */
export function parseOpenAISSEStream(body: ReadableStream<Uint8Array>): ReadableStream<StreamChunk> {
	const reader = body.getReader();
	const decoder = new TextDecoder();
	let buffer = '';

	return new ReadableStream<StreamChunk>({
		async pull(controller) {
			while (true) {
				const { done, value } = await reader.read();
				if (done) {
					controller.enqueue({ type: 'done', content: '' });
					controller.close();
					return;
				}

				buffer += decoder.decode(value, { stream: true });
				const lines = buffer.split('\n');
				buffer = lines.pop() || '';

				for (const line of lines) {
					const trimmed = line.trim();
					if (!trimmed || !trimmed.startsWith('data: ')) continue;
					const data = trimmed.slice(6);
					if (data === '[DONE]') {
						controller.enqueue({ type: 'done', content: '' });
						controller.close();
						return;
					}
					try {
						const parsed = JSON.parse(data);
						const content = parsed.choices?.[0]?.delta?.content;
						if (content) {
							controller.enqueue({ type: 'text', content });
						}
					} catch {
						// skip malformed chunks
					}
				}
			}
		},
		cancel() {
			reader.cancel();
		}
	});
}

/**
 * Helper to build a standard OpenAI-compatible chat request.
 */
export function buildOpenAIChatBody(
	messages: import('$lib/types').Message[],
	model: string,
	temperature: number,
	maxTokens: number
): string {
	return JSON.stringify({
		model,
		messages,
		temperature,
		max_tokens: maxTokens,
		stream: true
	});
}

/**
 * Base fetch for OpenAI-compatible endpoints.
 * Throws on non-2xx responses.
 */
export async function fetchOpenAIStream(
	url: string,
	apiKey: string,
	body: string,
	extraHeaders?: Record<string, string>
): Promise<ReadableStream<Uint8Array>> {
	const response = await fetch(url, {
		method: 'POST',
		headers: {
			'Authorization': `Bearer ${apiKey}`,
			'Content-Type': 'application/json',
			...(extraHeaders || {})
		},
		body
	});

	if (!response.ok) {
		const errorText = await response.text();
		throw new Error(`API error (${response.status}): ${errorText}`);
	}

	return response.body!;
}
