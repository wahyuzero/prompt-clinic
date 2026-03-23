// PromptClinic — Shared Types

// AI Provider types
export interface Message {
	role: 'system' | 'user' | 'assistant';
	content: string;
}

export interface ChatOptions {
	temperature?: number;
	maxTokens?: number;
	model?: string;
}

export interface StreamChunk {
	type: 'text' | 'done' | 'error';
	content: string;
}

export interface AIProvider {
	id: string;
	name: string;
	available: boolean;
	chat(messages: Message[], options?: ChatOptions): Promise<ReadableStream<StreamChunk>>;
}

// Domain types
export type Domain =
	| 'coding'
	| 'design'
	| 'writing'
	| 'image-gen'
	| 'video'
	| 'marketing'
	| 'chatbot'
	| 'general';

export type VideoSubMode = 'video-gen' | 'video-script';

export type TargetModel =
	| 'chatgpt'
	| 'claude'
	| 'gemini'
	| 'midjourney'
	| 'stable-diffusion'
	| 'general';

export type EnhanceMode = 'quick' | 'guided';

// Pipeline types
export interface AnalysisResult {
	ambiguityScore: number; // 0-100
	detectedDomain: Domain;
	missingDimensions: string[];
	decision: 'needs_dialog' | 'ready_to_enhance';
	summary: string;
}

export interface DialogQuestion {
	question: string;
	options: string[];
	allowFreeText: boolean;
	dimension: string;
}

export interface DialogExchange {
	question: DialogQuestion;
	answer: string;
}

export interface EnhanceRequest {
	originalPrompt: string;
	domain: Domain;
	targetModel: TargetModel;
	mode: EnhanceMode;
	dialogHistory: DialogExchange[];
}

export interface EnhanceResult {
	enhancedPrompt: string;
	originalScore: number;
	enhancedScore: number;
	explanations: Explanation[];
}

export interface Explanation {
	change: string;
	reason: string;
}

// Prompt Chaining types — for splitting complex prompts into sequential steps
export interface PromptStep {
	/** Step number (1-indexed) */
	step: number;
	/** Short title, e.g. "Arsitektur & Tech Stack" */
	title: string;
	/** What this step produces / hands off to the next step */
	handoff: string;
	/** The actual prompt to use at this step */
	prompt: string;
}

export interface SplitResult {
	/** Total steps */
	totalSteps: number;
	/** Summary of the overall project goal */
	projectSummary: string;
	steps: PromptStep[];
}

// Conversation Continuation Coach types
export interface FollowUpSuggestion {
	/** Category label, e.g. "Lebih Dalam", "Sudut Berbeda" */
	label: string;
	/** Emoji/icon hint */
	icon: string;
	/** The ready-to-use follow-up prompt */
	prompt: string;
}

export interface ContinuePayload {
	enhancedPrompt: string;
	aiResponse: string;
	domain: Domain;
	targetModel: TargetModel;
	originalGoal: string;
}

// Session types
export interface SessionData {
	id: string;
	createdAt: number;
	enhancementCount: number;
	lastEnhancement: number;
}

// API request/response types
export interface AnalyzePayload {
	prompt: string;
	domain?: Domain;
}

export interface DialogPayload {
	prompt: string;
	domain: Domain;
	targetModel: TargetModel;
	dialogHistory: DialogExchange[];
}

export interface EnhancePayload {
	prompt: string;
	domain: Domain;
	targetModel: TargetModel;
	dialogHistory: DialogExchange[];
}
