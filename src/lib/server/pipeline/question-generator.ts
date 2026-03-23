// Adaptive Question Generator — domain-aware, depth-calibrated
import { aiRouter } from '$lib/server/ai/router';
import type { DialogQuestion, DialogExchange, Domain, TargetModel, Message } from '$lib/types';

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Domain complexity — berapa pertanyaan maksimum yang masuk akal per domain
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const DOMAIN_MAX_QUESTIONS: Record<Domain, number> = {
	coding:      9,  // banyak dimensi: tech stack, arsitektur, auth, DB, deploy, testing, dsb
	design:      8,  // style, tools, palette, audience, format, deliverable, dsb
	marketing:   8,  // channel, audience, tone, CTA, competitor, budget, dsb
	writing:     7,  // genre, audience, tone, panjang, referensi, POV, dsb
	'image-gen': 6,  // style, subject, mood, aspect ratio, detail, dsb
	video:       8,  // visual style, camera, motion, duration, scenes, mood, dsb
	chatbot:     6,  // persona, use case, bahasa, tone, batasan, dsb
	general:     5   // default
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Domain-specific dimension hints — dimensi apa yang relevan per domain
// Dipakai untuk membantu AI fokus pada hal yang benar-benar penting
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const DOMAIN_DIMENSIONS: Record<Domain, string[]> = {
	coding: [
		'tech_stack (bahasa, framework, library)',
		'architecture (monolith, microservice, serverless, dll)',
		'database (PostgreSQL, MySQL, MongoDB, Redis, dll)',
		'auth_method (JWT, OAuth, session, dll)',
		'deployment (Vercel, Docker, VPS, cloud provider)',
		'testing (unit, integration, e2e)',
		'code_style (TypeScript strict, linting, formatting)',
		'scale_requirement (MVP, production-ready, enterprise)',
		'existing_codebase (fresh start atau extend yang sudah ada)',
		'feature_scope (fitur utama apa saja yang harus ada)',
		'output_format (full code, snippet, step-by-step guide)',
	],
	design: [
		'design_tool (Figma, Framer, Webflow, Adobe XD)',
		'visual_style (minimalis, bold, playful, corporate, artsy)',
		'color_palette (dark mode, light, brand colors tertentu)',
		'audience (anak muda, profesional, konsumen umum)',
		'deliverable (wireframe, mockup, prototype, design system)',
		'platform (web, mobile iOS, Android, desktop)',
		'reference_style (website/app yang jadi inspirasi)',
		'brand_guideline (sudah ada atau dari nol)',
	],
	marketing: [
		'channel (Instagram, TikTok, Google Ads, email, SEO)',
		'target_audience (demografi, psikografi)',
		'tone (formal, casual, hype, edukasi)',
		'cta (purchase, signup, download, follow)',
		'budget_range (bootstrap, mid-range, enterprise)',
		'campaign_type (awareness, conversion, retention)',
		'competitor_context (benchmark atau differentiator)',
		'format (caption, thread, copy iklan, artikel SEO)',
	],
	writing: [
		'genre (artikel, cerita, email, laporan, script)',
		'audience (umum, profesional, anak-anak)',
		'tone (formal, casual, persuasif, informatif, naratif)',
		'word_length (pendek 200 kata, sedang 500+, panjang 1000+)',
		'pov (orang pertama, ketiga, naratif omniscient)',
		'structure (format tertentu, bullet, essay, Q&A)',
		'reference_style (contoh tulisan yang mirip)',
	],
	'image-gen': [
		'visual_style (photorealistic, ilustrasi, anime, oil painting, 3D render)',
		'subject_detail (describe subject secara spesifik)',
		'mood_lighting (cinematic, soft, dramatic, natural)',
		'color_palette (warna dominan, saturasi)',
		'aspect_ratio (landscape, portrait, square)',
		'detail_level (minimalis, normal, hyper-detailed)',
	],
	video: [
		'video_type (AI video generation atau script konten)',
		'visual_style (cinematic, editorial, anime, documentary, vlog)',
		'camera_movement (pan, tilt, dolly, zoom, static, handheld, drone)',
		'subject_motion (bagaimana objek utama bergerak)',
		'aspect_ratio (16:9 landscape, 9:16 portrait/TikTok, 1:1 square)',
		'duration (berapa detik/menit per scene dan total)',
		'mood_color (warm, cold, desaturated, neon, natural)',
		'scene_count (3-9 scene, tergantung kompleksitas)',
	],
	chatbot: [
		'persona (karakter, nama, sifat chatbot)',
		'use_case (customer service, tutor, asisten pribadi)',
		'language_style (formal, casual, campuran)',
		'knowledge_scope (topik apa yang boleh/tidak boleh dibahas)',
		'response_length (singkat padat, atau detail panjang)',
		'examples (contoh dialog yang diinginkan)',
	],
	general: [
		'context (latar belakang situasi)',
		'output_format (bentuk output yang diinginkan)',
		'audience (untuk siapa)',
		'tone (gaya bicara/penulisan)',
		'constraints (batasan panjang, teknologi, format)',
	],
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// System prompt — deep, domain-aware interviewer
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const SYSTEM_PROMPT = `Kamu adalah interviewer yang cerewet, penasaran, dan peduli banget sama hasilnya. Tugasmu menggali informasi dari user supaya promptnya bisa di-enhance jadi prompt yang SANGAT detail dan berkualitas tinggi.

FILOSOFI:
- Setiap jawaban user = modal buat nulis prompt yang makin kaya detail
- Jangan berhenti di permukaan. Kalau ada celah informasi yang penting, tanya.
- Pertanyaan yang bagus → prompt output yang panjang dan presisi

GAYA:
- Bahasa Indonesia santai, kayak teman ngobrol
- Boleh sedikit guyonan tapi tetap fokus
- Jangan over-formal, jangan robot

ATURAN KETAT:
1. Satu pertanyaan per putaran. Tidak lebih.
2. Selalu kasih 3-5 opsi pilihan yang SPESIFIK dan relevan (bukan generik)
3. Selalu izinkan jawaban bebas (allowFreeText: true)
4. JANGAN tanya hal yang sudah dijawab sebelumnya
5. JANGAN tanya hal yang sudah jelas dari prompt awal
6. Opsi pilihan harus ACTIONABLE — bukan "ya/tidak", tapi opsi konkret
7. Urutan prioritas: dimensi yang paling berdampak pada kualitas prompt dulu

FORMAT RESPONS — wajib JSON valid, tanpa code fence:
{
  "question": "<pertanyaan>",
  "options": ["<opsi 1>", "<opsi 2>", "<opsi 3>", "<opsi 4>"],
  "allowFreeText": true,
  "dimension": "<dimensi yang ditarget>"
}`;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Main function
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
export async function generateQuestion(
	originalPrompt: string,
	domain: Domain,
	targetModel: TargetModel,
	missingDimensions: string[],
	dialogHistory: DialogExchange[]
): Promise<DialogQuestion> {
	const historyText =
		dialogHistory.length > 0
			? '\n\nPercakapan yang sudah terjadi:\n' +
			  dialogHistory.map(d => `Q: ${d.question.question}\nA: ${d.answer}`).join('\n\n')
			: '';

	const coveredDimensions = dialogHistory.map(d => d.question.dimension);
	const remainingFromAnalysis = missingDimensions.filter(d => !coveredDimensions.includes(d));

	// Domain-specific dimensions yang belum dicovered
	const domainDims = DOMAIN_DIMENSIONS[domain] || DOMAIN_DIMENSIONS.general;
	const allPossibleDimensions = [...new Set([...remainingFromAnalysis, ...domainDims])];

	const userMessage = `Prompt awal user: "${originalPrompt}"
Domain: ${domain}
Target model AI: ${targetModel}
Jumlah pertanyaan yang sudah diajukan: ${dialogHistory.length}
Pertanyaan ke-${dialogHistory.length + 1} dari maks ~${DOMAIN_MAX_QUESTIONS[domain]}

Dimensi yang relevan untuk domain ${domain}:
${domainDims.join('\n')}

Dimensi yang sudah dicovered (JANGAN tanya lagi):
${coveredDimensions.length > 0 ? coveredDimensions.join(', ') : '(belum ada)'}
${historyText}

Pilih dimensi yang BELUM dicovered dan paling berdampak pada kualitas prompt. Buat pertanyaan yang spesifik dan relevan.`;

	const messages: Message[] = [
		{ role: 'system', content: SYSTEM_PROMPT },
		{ role: 'user', content: userMessage }
	];

	const response = await aiRouter.chatComplete('dialog', messages, { temperature: 0.7 });

	try {
		const cleaned = response.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
		const question = JSON.parse(cleaned) as DialogQuestion;
		question.allowFreeText = true;
		return question;
	} catch {
		// Fallback
		return {
			question: 'Bisa ceritain lebih spesifik apa yang kamu bayangkan hasilnya nanti?',
			options: ['Kasih contoh konkret', 'Gambarkan skenario penggunaannya', 'Sebutkan fitur utama yang harus ada'],
			allowFreeText: true,
			dimension: remainingFromAnalysis[0] || 'specificity'
		};
	}
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Determine if we should keep asking or proceed to enhance
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
export function shouldContinueDialog(
	dialogHistory: DialogExchange[],
	missingDimensions: string[],
	domain: Domain = 'general'
): boolean {
	const maxQ = DOMAIN_MAX_QUESTIONS[domain] ?? 5;

	// Hit the domain-specific cap
	if (dialogHistory.length >= maxQ) return false;

	// All missing dimensions are covered
	const coveredDimensions = dialogHistory.map(d => d.question.dimension);
	const remaining = missingDimensions.filter(d => !coveredDimensions.includes(d));
	if (remaining.length === 0 && dialogHistory.length >= 3) return false;

	// User wants to skip
	const lastAnswer = dialogHistory[dialogHistory.length - 1]?.answer?.toLowerCase() || '';
	const skipPhrases = ['cukup', 'langsung', 'udah', 'skip', 'racik', 'gas', 'lanjut', 'done', 'selesai'];
	if (skipPhrases.some(p => lastAnswer.includes(p))) return false;

	return true;
}

/** Helper: get domain max questions (used by API route) */
export function getDomainMaxQuestions(domain: Domain): number {
	return DOMAIN_MAX_QUESTIONS[domain] ?? 5;
}
