// API: Split enhanced prompt into step-by-step prompt chain
// Supports: coding, writing, marketing, design
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { splitIntoSteps, shouldSplit, isDomainSplittable } from '$lib/server/pipeline/splitter';
import type { EnhancePayload, Domain } from '$lib/types';

interface SplitPayload extends EnhancePayload {
	enhancedPrompt: string;
}

export const POST: RequestHandler = async ({ request }) => {
	try {
		const payload = (await request.json()) as SplitPayload;

		if (!payload.prompt?.trim() || !payload.enhancedPrompt?.trim()) {
			return json({ error: 'Prompt tidak boleh kosong.' }, { status: 400 });
		}

		const domain = (payload.domain ?? 'general') as Domain;

		if (!isDomainSplittable(domain)) {
			return json({
				skipped: true,
				reason: `Domain "${domain}" tidak memerlukan prompt chaining.`
			});
		}

		if (!shouldSplit(payload.enhancedPrompt)) {
			return json({
				skipped: true,
				reason: 'Prompt sudah cukup singkat untuk dipakai langsung.'
			});
		}

		const result = await splitIntoSteps(
			payload.prompt,
			payload.enhancedPrompt,
			payload.dialogHistory || [],
			domain
		);

		return json(result);
	} catch (err) {
		console.error('Split error:', err);
		return json({ error: 'Gagal memecah prompt. Coba lagi.' }, { status: 500 });
	}
};
