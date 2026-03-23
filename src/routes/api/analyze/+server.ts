// API: Analyze prompt ambiguity
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { analyzePrompt } from '$lib/server/pipeline/analyzer';
import type { AnalyzePayload } from '$lib/types';

export const POST: RequestHandler = async ({ request, locals }) => {
	try {
		const payload = (await request.json()) as AnalyzePayload;

		if (!payload.prompt || payload.prompt.trim().length === 0) {
			return json({ error: 'Prompt tidak boleh kosong.' }, { status: 400 });
		}

		if (payload.prompt.length > 5000) {
			return json({ error: 'Prompt terlalu panjang (maks 5000 karakter).' }, { status: 400 });
		}

		const result = await analyzePrompt(payload.prompt, payload.domain);
		return json(result);
	} catch (err) {
		console.error('Analyze error:', err);
		return json(
			{ error: 'Gagal menganalisis prompt. Coba lagi.' },
			{ status: 500 }
		);
	}
};
