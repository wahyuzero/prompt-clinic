// AI Provider abstraction — Google Gemini (native API)
// Converts OpenAI message format → Gemini format internally
import type { AIProvider, Message, ChatOptions, StreamChunk } from '$lib/types';
import { env } from '$env/dynamic/private';

const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_MODEL = 'gemini-2.0-flash';

export class GeminiProvider implements AIProvider {
	id = 'gemini';
	name = 'Gemini';

	get available(): boolean {
		return !!env.GEMINI_API_KEY;
	}

	async chat(messages: Message[], options?: ChatOptions): Promise<ReadableStream<StreamChunk>> {
		const apiKey = env.GEMINI_API_KEY;
		if (!apiKey) throw new Error('GEMINI_API_KEY not configured');

		const model = options?.model || DEFAULT_MODEL;
		const url = `${GEMINI_API_URL}/${model}:streamGenerateContent?alt=sse&key=${apiKey}`;

		const systemInstruction = messages.find(m => m.role === 'system');
		const contents = messages
			.filter(m => m.role !== 'system')
			.map((m: Message) => ({
				role: m.role === 'assistant' ? 'model' : 'user',
				parts: [{ text: m.content }]
			}));

		const body: Record<string, unknown> = {
			contents,
			generationConfig: {
				temperature: options?.temperature ?? 0.7,
				maxOutputTokens: options?.maxTokens ?? 2048
			}
		};

		if (systemInstruction) {
			body.systemInstruction = { parts: [{ text: systemInstruction.content }] };
		}

		const response = await fetch(url, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(body)
		});

		if (!response.ok) {
			const errorText = await response.text();
			throw new Error(`Gemini API error (${response.status}): ${errorText}`);
		}

		return this.parseGeminiSSEStream(response.body!);
	}

	/** Gemini uses a different SSE format from OpenAI */
	private parseGeminiSSEStream(body: ReadableStream<Uint8Array>): ReadableStream<StreamChunk> {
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
						try {
							const parsed = JSON.parse(data);
							const text = parsed.candidates?.[0]?.content?.parts?.[0]?.text;
							if (text) {
								controller.enqueue({ type: 'text', content: text });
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
}
