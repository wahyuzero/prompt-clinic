// Smart AI Router — selects optimal provider per task
// Priority: CustomURL (when configured) > Groq > Gemini > OpenAI > OpenRouter
import type { AIProvider, Message, ChatOptions, StreamChunk } from '$lib/types';
import { GroqProvider } from './groq';
import { GeminiProvider } from './gemini';
import { OpenAIProvider } from './openai';
import { OpenRouterProvider } from './openrouter';
import { CustomURLProvider } from './custom-url';

export type TaskType = 'analyze' | 'dialog' | 'enhance' | 'explain';

// Priority order per task type (custom URL always first if available)
const TASK_PRIORITY: Record<TaskType, string[]> = {
	analyze: ['custom', 'groq', 'gemini', 'openai', 'openrouter'],
	dialog: ['custom', 'groq', 'gemini', 'openai', 'openrouter'],
	enhance: ['custom', 'gemini', 'openai', 'groq', 'openrouter'],
	explain: ['custom', 'gemini', 'openai', 'groq', 'openrouter']
};

class AIRouter {
	private providers: Map<string, AIProvider>;
	private customProvider: CustomURLProvider;

	constructor() {
		this.customProvider = new CustomURLProvider();
		this.providers = new Map([
			['custom', this.customProvider],
			['groq', new GroqProvider()],
			['gemini', new GeminiProvider()],
			['openai', new OpenAIProvider()],
			['openrouter', new OpenRouterProvider()]
		]);
	}

	/** Get the best available provider for a task type */
	private getProvider(task: TaskType): AIProvider {
		const priority = TASK_PRIORITY[task];
		for (const id of priority) {
			const provider = this.providers.get(id);
			if (provider?.available) return provider;
		}
		throw new Error(
			'Tidak ada AI provider yang tersedia. Pastikan minimal satu API key sudah diset di environment variables.'
		);
	}

	/** Chat with automatic provider and model selection */
	async chat(
		task: TaskType,
		messages: Message[],
		options?: ChatOptions
	): Promise<ReadableStream<StreamChunk>> {
		const provider = this.getProvider(task);

		// If using custom provider, use its task-aware model selection
		if (provider.id === 'custom' && !options?.model) {
			return this.customProvider.chatForTask(task, messages, options);
		}

		return provider.chat(messages, options);
	}

	/** Chat and collect full response (non-streaming) */
	async chatComplete(
		task: TaskType,
		messages: Message[],
		options?: ChatOptions
	): Promise<string> {
		const stream = await this.chat(task, messages, options);
		const reader = stream.getReader();
		let result = '';

		while (true) {
			const { done, value } = await reader.read();
			if (done) break;
			if (value.type === 'text') {
				result += value.content;
			} else if (value.type === 'error') {
				throw new Error(value.content);
			}
		}

		return result;
	}

	/** Get list of available providers */
	getAvailableProviders(): string[] {
		return Array.from(this.providers.values())
			.filter((p: AIProvider) => p.available)
			.map((p: AIProvider) => p.name);
	}
}

// Singleton
export const aiRouter = new AIRouter();
