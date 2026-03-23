// AI Provider abstraction — Groq (ultra-fast, for dialog)
import type { AIProvider, Message, ChatOptions, StreamChunk } from '$lib/types';
import { env } from '$env/dynamic/private';
import { parseOpenAISSEStream, buildOpenAIChatBody, fetchOpenAIStream } from './openai-compat';

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_MODEL = 'llama-3.3-70b-versatile';

export class GroqProvider implements AIProvider {
	id = 'groq';
	name = 'Groq';

	get available(): boolean {
		return !!env.GROQ_API_KEY;
	}

	async chat(messages: Message[], options?: ChatOptions): Promise<ReadableStream<StreamChunk>> {
		const apiKey = env.GROQ_API_KEY;
		if (!apiKey) throw new Error('GROQ_API_KEY not configured');

		const body = buildOpenAIChatBody(messages, options?.model || DEFAULT_MODEL, options?.temperature ?? 0.7, options?.maxTokens ?? 2048);
		const rawStream = await fetchOpenAIStream(GROQ_API_URL, apiKey, body);
		return parseOpenAISSEStream(rawStream);
	}
}
