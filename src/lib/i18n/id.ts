// i18n — Indonesian (default)
export default {
	nav: {
		title: 'PromptClinic',
		tagline: 'Klinik Prompt-mu'
	},
	hero: {
		title: 'Prompt-mu masih mentah?',
		titleAccent: 'Sini, kita benerin.',
		subtitle: 'Tulis apa yang kamu mau, biar AI bantu rapihin jadi prompt yang beneran works.',
		placeholder: 'Contoh: "buatin landing page yang bagus" atau "tulisin email ke bos minta cuti"...'
	},
	domain: {
		label: 'Ini buat apa?',
		coding: 'Coding',
		design: 'Desain',
		writing: 'Nulis',
		'image-gen': 'Bikin Gambar',
		marketing: 'Marketing',
		video: 'Video',
		chatbot: 'Chat AI',
		general: 'Umum'
	},
	model: {
		label: 'Mau dipake di mana?',
		chatgpt: 'ChatGPT',
		claude: 'Claude',
		gemini: 'Gemini',
		midjourney: 'Midjourney',
		'stable-diffusion': 'Stable Diffusion',
		general: 'Mana aja'
	},
	videoMode: {
		'video-gen': '🎬 AI Video',
		'video-gen-desc': 'Sora, Runway, Kling, Pika',
		'video-script': '📝 Script Konten',
		'video-script-desc': 'YouTube, TikTok, Reels'
	},
	mode: {
		quick: 'Langsung Racik',
		quickDesc: 'AI langsung enhance, tanpa basa-basi',
		guided: 'Tanya Dulu',
		guidedDesc: 'AI tanya beberapa hal biar hasilnya lebih pas'
	},
	actions: {
		submit: 'Perbaiki Prompt Ini',
		copy: 'Salin',
		copied: 'Tersalin!',
		retry: 'Coba Lagi',
		refine: 'Perbaiki Lagi',
		share: 'Bagikan',
		skip: 'Udah cukup, racik sekarang',
		sendAnswer: 'Kirim'
	},
	result: {
		before: 'Prompt Asli',
		after: 'Prompt Ter-enhance',
		score: 'Skor Kualitas',
		scoreOriginal: 'Asli',
		scoreEnhanced: 'Setelah',
		explanation: 'Apa yang berubah & kenapa',
		generating: 'Ngeracik prompt-mu...',
		scoring: 'Ngitung skor...'
	},
	dialog: {
		progress: 'Pertanyaan {current} dari ~{total}',
		thinking: 'Mikir bentar...',
		typing: 'Ngetik...'
	},
	errors: {
		empty: 'Ketik dulu prompt-nya, baru bisa dibenerin.',
		tooLong: 'Prompt-nya kepanjangan. Maks 5000 karakter ya.',
		rateLimit: 'Sabar, kamu terlalu cepet. Coba lagi nanti.',
		generic: 'Ada yang error nih. Coba lagi ya.'
	}
} as const;
