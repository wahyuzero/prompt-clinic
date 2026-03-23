// API: Conversation Continuation Coach — generate follow-up prompts
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { generateFollowUps, isDomainCoachable } from '$lib/server/pipeline/continuation-coach';
import type { ContinuePayload } from '$lib/types';

export const POST: RequestHandler = async ({ request }) => {
	try {
		const payload = (await request.json()) as ContinuePayload;

		if (!payload.aiResponse?.trim()) {
			return json({ error: 'Respons AI tidak boleh kosong.' }, { status: 400 });
		}

		if (!payload.enhancedPrompt?.trim()) {
			return json({ error: 'Enhanced prompt kosong.' }, { status: 400 });
		}

		if (!isDomainCoachable(payload.domain)) {
			return json({
				error: `Domain "${payload.domain}" belum mendukung fitur ini.`
			}, { status: 400 });
		}

		const suggestions = await generateFollowUps(
			payload.enhancedPrompt,
			payload.aiResponse,
			payload.domain,
			payload.targetModel || 'general',
			payload.originalGoal || payload.enhancedPrompt.slice(0, 100)
		);

		return json({ suggestions });
	} catch (err) {
		console.error('Continue error:', err);
		return json({ error: 'Gagal membuat follow-up. Coba lagi.' }, { status: 500 });
	}
};
