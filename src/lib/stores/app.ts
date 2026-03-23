// App state store
import { writable } from 'svelte/store';
import type { Domain, TargetModel, EnhanceMode, AnalysisResult, DialogExchange, SplitResult, FollowUpSuggestion, VideoSubMode } from '$lib/types';

export type AppPhase = 'input' | 'analyzing' | 'dialog' | 'enhancing' | 'splitting' | 'result';

interface AppState {
	phase: AppPhase;
	prompt: string;
	domain: Domain;
	videoSubMode: VideoSubMode;
	targetModel: TargetModel;
	mode: EnhanceMode;
	analysis: AnalysisResult | null;
	dialogHistory: DialogExchange[];
	enhancedPrompt: string;
	originalScore: number;
	enhancedScore: number;
	explanations: Array<{ change: string; reason: string }>;
	splitResult: SplitResult | null;
	followUps: FollowUpSuggestion[];
	error: string | null;
	isStreaming: boolean;
}

const initial: AppState = {
	phase: 'input',
	prompt: '',
	domain: 'general',
	videoSubMode: 'video-gen',
	targetModel: 'general',
	mode: 'guided',
	analysis: null,
	dialogHistory: [],
	enhancedPrompt: '',
	originalScore: 0,
	enhancedScore: 0,
	explanations: [],
	splitResult: null,
	followUps: [],
	error: null,
	isStreaming: false
};

function createAppStore() {
	const { subscribe, set, update } = writable<AppState>({ ...initial });

	return {
		subscribe,
		setPhase(phase: AppPhase) {
			update(s => ({ ...s, phase, error: null }));
		},
		setPrompt(prompt: string) {
			update(s => ({ ...s, prompt }));
		},
		setDomain(domain: Domain) {
			update(s => ({ ...s, domain }));
		},
		setVideoSubMode(videoSubMode: VideoSubMode) {
			update(s => ({ ...s, videoSubMode }));
		},
		setTargetModel(targetModel: TargetModel) {
			update(s => ({ ...s, targetModel }));
		},
		setMode(mode: EnhanceMode) {
			update(s => ({ ...s, mode }));
		},
		setAnalysis(analysis: AnalysisResult) {
			update(s => ({ ...s, analysis }));
		},
		addDialogExchange(exchange: DialogExchange) {
			update(s => ({ ...s, dialogHistory: [...s.dialogHistory, exchange] }));
		},
		setEnhancedPrompt(prompt: string) {
			update(s => ({ ...s, enhancedPrompt: prompt }));
		},
		appendEnhancedPrompt(chunk: string) {
			update(s => ({ ...s, enhancedPrompt: s.enhancedPrompt + chunk }));
		},
		setScores(originalScore: number, enhancedScore: number, explanations: Array<{ change: string; reason: string }>) {
			update(s => ({ ...s, originalScore, enhancedScore, explanations }));
		},
		setSplitResult(splitResult: SplitResult | null) {
			update(s => ({ ...s, splitResult }));
		},
		setFollowUps(followUps: FollowUpSuggestion[]) {
			update(s => ({ ...s, followUps }));
		},
		setError(error: string) {
			update(s => ({ ...s, error, phase: ['analyzing', 'enhancing', 'splitting'].includes(s.phase) ? 'input' : s.phase }));
		},
		setStreaming(isStreaming: boolean) {
			update(s => ({ ...s, isStreaming }));
		},
		reset() {
			set({ ...initial });
		}
	};
}

export const appStore = createAppStore();
