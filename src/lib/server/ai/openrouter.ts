// AI Provider abstraction — OpenRouter (fallback, access to 300+ models)
import type { AIProvider, Message, ChatOptions, StreamChunk } from '$lib/types';
import { env } from '$env/dynamic/private';
import { parseOpenAISSEStream, buildOpenAIChatBody, fetchOpenAIStream } from './openai-compat';

const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';
const DEFAULT_MODEL = 'google/gemini-2.0-flash-001';

export class OpenRouterProvider implements AIProvider {
	id = 'openrouter';
	name = 'OpenRouter';

	get available(): boolean {
		return !!env.OPENROUTER_API_KEY;
	}

	async chat(messages: Message[], options?: ChatOptions): Promise<ReadableStream<StreamChunk>> {
		const apiKey = env.OPENROUTER_API_KEY;
		if (!apiKey) throw new Error('OPENROUTER_API_KEY not configured');

		const body = buildOpenAIChatBody(messages, options?.model || DEFAULT_MODEL, options?.temperature ?? 0.7, options?.maxTokens ?? 2048);
		const rawStream = await fetchOpenAIStream(OPENROUTER_API_URL, apiKey, body, {
			'HTTP-Referer': 'https://promptclinic.deno.dev',
			'X-Title': 'PromptClinic'
		});
		return parseOpenAISSEStream(rawStream);
	}
}
