// AI Provider abstraction — OpenAI
import type { AIProvider, Message, ChatOptions, StreamChunk } from '$lib/types';
import { env } from '$env/dynamic/private';
import { parseOpenAISSEStream, buildOpenAIChatBody, fetchOpenAIStream } from './openai-compat';

const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';
const DEFAULT_MODEL = 'gpt-4o-mini';

export class OpenAIProvider implements AIProvider {
	id = 'openai';
	name = 'OpenAI';

	get available(): boolean {
		return !!env.OPENAI_API_KEY;
	}

	async chat(messages: Message[], options?: ChatOptions): Promise<ReadableStream<StreamChunk>> {
		const apiKey = env.OPENAI_API_KEY;
		if (!apiKey) throw new Error('OPENAI_API_KEY not configured');

		const body = buildOpenAIChatBody(messages, options?.model || DEFAULT_MODEL, options?.temperature ?? 0.7, options?.maxTokens ?? 2048);
		const rawStream = await fetchOpenAIStream(OPENAI_API_URL, apiKey, body);
		return parseOpenAISSEStream(rawStream);
	}
}
