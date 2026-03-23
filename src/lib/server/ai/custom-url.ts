// Generic OpenAI-compatible Custom URL Provider
// Configurable via CUSTOM_AI_BASE_URL and CUSTOM_AI_API_KEY env vars
// Works with any OpenAI-compatible endpoint (no vendor lock-in)
import type { AIProvider, Message, ChatOptions, StreamChunk } from '$lib/types';
import { env } from '$env/dynamic/private';
import { parseOpenAISSEStream, buildOpenAIChatBody, fetchOpenAIStream } from './openai-compat';

// Optimally selected models after testing — fast for dialog, powerful for enhancement
export const CUSTOM_AI_MODELS = {
	dialog: 'gemini-3-flash-preview',    // Ultra-fast, low latency for dialog
	enhance: 'claude-sonnet-4-5',        // Strongest reasoning for prompt enhancement
	explain: 'claude-sonnet-4-5',        // Same — nuanced explanations
	analyze: 'gemini-3-flash-preview',   // Fast enough for classification/analysis
	fallback: 'claude-haiku-4-5'         // Lightweight fallback
} as const;

export type CustomModelTask = keyof typeof CUSTOM_AI_MODELS;

export class CustomURLProvider implements AIProvider {
	id = 'custom';
	name = 'Custom AI';

	get available(): boolean {
		return !!(env.CUSTOM_AI_BASE_URL && env.CUSTOM_AI_API_KEY);
	}

	private get baseUrl(): string {
		const url = env.CUSTOM_AI_BASE_URL || '';
		// Strip trailing slash for consistency
		return url.replace(/\/$/, '');
	}

	private get chatUrl(): string {
		return `${this.baseUrl}/v1/chat/completions`;
	}

	/**
	 * Get the optimal model for a given task type.
	 * Can be overridden via CUSTOM_AI_MODEL_<TASK> env vars for flexibility.
	 */
	private getModelForTask(task: string): string {
		const envKey = `CUSTOM_AI_MODEL_${task.toUpperCase()}` as keyof typeof env;
		const override = env[envKey] as string | undefined;
		if (override) return override;
		return CUSTOM_AI_MODELS[task as CustomModelTask] ?? CUSTOM_AI_MODELS.enhance;
	}

	async chat(messages: Message[], options?: ChatOptions): Promise<ReadableStream<StreamChunk>> {
		if (!this.available) throw new Error('CUSTOM_AI_BASE_URL or CUSTOM_AI_API_KEY not configured');

		const model = options?.model || CUSTOM_AI_MODELS.enhance;
		const body = buildOpenAIChatBody(
			messages,
			model,
			options?.temperature ?? 0.7,
			options?.maxTokens ?? 2048
		);

		const rawStream = await fetchOpenAIStream(
			this.chatUrl,
			env.CUSTOM_AI_API_KEY!,
			body
		);

		return parseOpenAISSEStream(rawStream);
	}

	/**
	 * Chat with automatic optimal model selection based on task type.
	 */
	async chatForTask(
		task: string,
		messages: Message[],
		options?: Omit<ChatOptions, 'model'>
	): Promise<ReadableStream<StreamChunk>> {
		const model = this.getModelForTask(task);
		return this.chat(messages, { ...options, model });
	}
}
