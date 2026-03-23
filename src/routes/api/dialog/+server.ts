// API: Adaptive dialog — generate follow-up question
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { generateQuestion, shouldContinueDialog } from '$lib/server/pipeline/question-generator';
import type { DialogPayload } from '$lib/types';

export const POST: RequestHandler = async ({ request }) => {
	try {
		const payload = (await request.json()) as DialogPayload & { missingDimensions: string[] };

		if (!payload.prompt?.trim()) {
			return json({ error: 'Prompt tidak boleh kosong.' }, { status: 400 });
		}

		// Check if we should continue dialog (domain-aware question cap)
		if (!shouldContinueDialog(payload.dialogHistory || [], payload.missingDimensions || [], payload.domain || 'general')) {
			return json({ done: true, message: 'Dialog selesai, siap enhance!' });
		}

		const question = await generateQuestion(
			payload.prompt,
			payload.domain || 'general',
			payload.targetModel || 'general',
			payload.missingDimensions || [],
			payload.dialogHistory || []
		);

		return json({ done: false, question });
	} catch (err) {
		console.error('Dialog error:', err);
		return json(
			{ error: 'Gagal membuat pertanyaan. Coba lagi.' },
			{ status: 500 }
		);
	}
};
