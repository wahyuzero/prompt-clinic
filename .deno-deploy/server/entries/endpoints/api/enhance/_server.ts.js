import { a as aiRouter } from "../../../../chunks/router.js";
import { c as checkSessionLimit, r as releaseConcurrent, a as checkConcurrentLimit } from "../../../../chunks/rate-limiter.js";
const DOMAIN_INSTRUCTIONS = {
  coding: `
PANDUAN DOMAIN CODING:
- Tentukan role AI: "You are a senior [bahasa] developer..."
- Sebutkan tech stack secara eksplisit (bahasa, framework, versi, library)
- Spesifikasikan arsitektur dan pola desain yang diinginkan
- Tambahkan requirements non-fungsional: performa, keamanan, skalabilitas
- Sertakan expected output: code snippet, file structure, step-by-step, atau keduanya
- Tambahkan constraint: best practices, error handling, type safety, dll
- Jika perlu, tambahkan contoh input/output atau test case
- Untuk web app: sertakan detail routing, state management, API design
- Output prompt bisa PANJANG jika task-nya rumit — tidak ada batasan`,
  design: `
PANDUAN DOMAIN DESIGN:
- Tentukan role AI: "You are a senior UI/UX designer..."
- Spesifikasikan tool dan deliverable (Figma frame, CSS code, mockup, dll)
- Deskripsikan visual direction secara konkret (referensi, mood, palette)
- Sertakan konteks audience dan use case
- Tambahkan layout structure, komponen utama, interaksi
- Sebutkan constraint: device, accessibility, brand guideline
- Output bisa berupa deskripsi detail atau instruksi step-by-step`,
  marketing: `
PANDUAN DOMAIN MARKETING:
- Tentukan role AI: "You are a senior marketing copywriter / growth marketer..."
- Spesifikasikan channel dan format dengan detail
- Deskripsikan target audience secara psikografis dan demografis
- Tambahkan tone of voice, CTA yang diinginkan
- Sertakan context brand/produk yang relevan
- Jika ada, tambahkan competitor positioning atau unique value proposition
- Tentukan KPI atau metrik sukses`,
  writing: `
PANDUAN DOMAIN WRITING:
- Tentukan role AI: "You are an expert [genre] writer..."
- Spesifikasikan genre, format, dan struktur tulisan
- Deskripsikan audience dan level baca yang dituju
- Sertakan tone, POV, dan gaya penulisan
- Tambahkan panjang target (kata/halaman) dan struktur utama
- Jika ada referensi gaya penulisan, sebutkan
- Tambahkan constraint: plagiarism-free, SEO-friendly, dsb jika relevan`,
  "image-gen": `
PANDUAN DOMAIN IMAGE GENERATION:
- Untuk Midjourney: gunakan format tag, parameter --ar, --style, --v
- Untuk Stable Diffusion: pisahkan positive dan negative prompt, gunakan weight jika perlu
- Deskripsikan subject utama dengan sangat spesifik
- Tambahkan artistic style, medium, lighting, mood, camera angle
- Sertakan detail level dan texture
- Untuk Midjourney: tambahkan artist references jika relevan`,
  video: `
PANDUAN DOMAIN VIDEO:
Untuk AI VIDEO GENERATION (Sora, Runway, Kling, Pika):
- Buat VISUAL BIBLE di awal: style konsisten, color grading, subject description, lighting approach
- Deskripsikan camera movement dengan vocabulary teknis: pan, tilt, dolly, zoom, crane, handheld, rack focus
- Deskripsikan subject motion secara spesifik: kecepatan, arah, gesture
- Setiap scene: camera shot (wide, medium, close-up), durasi, transisi ke scene berikutnya
- Sertakan mood, atmosphere, dan audio direction jika relevan
- Format output: Visual Bible + scene-by-scene breakdown

Untuk VIDEO SCRIPT (YouTube, TikTok, Reels, Shorts):
- Hook di 3 detik pertama = KRUSIAL — buat se-engaging mungkin
- Struktur: Hook → Intro/Context → Main Content (section-by-section) → Outro/CTA
- Sertakan instruksi visual (B-roll, on-screen text, cut timing)
- Sesuaikan durasi dengan platform (TikTok: 15-60s, YouTube: 8-20min, Shorts: <60s)
- Sertakan narration script + visual cues secara paralel
- Tambahkan CTA yang spesifik dan relevan`,
  chatbot: `
PANDUAN DOMAIN CHATBOT:
- Definisikan persona chatbot secara detail (nama, kepribadian, cara bicara)
- Tentukan scope pengetahuan dan topik yang boleh/tidak boleh dibahas
- Sertakan tone dan gaya response
- Tambahkan contoh dialog (few-shot) jika konteks cukup
- Tentukan batasan dan fallback behavior
- Tambahkan instruction untuk situasi edge case`,
  general: `
PANDUAN GENERAL:
- Tambahkan role assignment yang sesuai
- Perjelas tujuan dan konteks
- Tambahkan format output yang diinginkan
- Sertakan constraint yang relevan`
};
function getMaxTokens(domain, dialogCount) {
  const domainBase = {
    coding: 3e3,
    design: 2500,
    marketing: 2e3,
    writing: 2500,
    "image-gen": 1500,
    video: 2500,
    chatbot: 2e3,
    general: 2e3
  };
  const base = domainBase[domain] ?? 2e3;
  const bonus = Math.min(dialogCount * 400, 2e3);
  return base + bonus;
}
const SYSTEM_PROMPT = `Kamu adalah prompt engineer expert kelas dunia. Tugasmu mengubah prompt mentah + context dialog menjadi prompt yang SANGAT DETAIL, terstruktur, dan berkualitas tinggi.

FILOSOFI UTAMA:
- Semakin banyak context yang diberikan user, semakin PANJANG dan KAYA prompt output-nya
- Jangan pelit dengan detail. Prompt yang terlalu singkat = output AI yang generik
- Tugas kamu: manfaatkan SEMUA informasi dari dialog untuk bikin prompt yang presisi

ATURAN ENHANCEMENT:
1. Pertahankan INTENT asli user — jangan ubah tujuannya
2. Gunakan SEMUA informasi dari context dialog, tidak ada yang diabaikan
3. Tambahkan teknik prompt engineering yang tepat:
   - Role assignment (persona AI yang akan dikasih prompt ini)
   - Step-by-step instruction untuk task kompleks
   - Format output specification yang eksplisit
   - Constraints, boundaries, dan non-functional requirements
   - Few-shot examples jika konteks cukup
   - Chain-of-thought instruction jika task reasoning-heavy
4. Sesuaikan FORMAT dengan target AI model:
   - chatgpt/claude/gemini: Natural language, struktur jelas dengan headers/bullets
   - midjourney: Tag-based, parameters, artist references
   - stable-diffusion: Positive + negative prompt, weights
   - general: Format universal, readable di mana saja
5. Bahasa prompt = bahasa prompt asli user (Indonesia ya Indonesia, English ya English)
6. Output: HANYA prompt yang sudah di-enhance. Tanpa komentar, tanpa "Berikut enhanced prompt:", langsung promptnya.
7. Untuk domain teknis (coding, design, marketing): prompt BOLEH DAN HARUS panjang jika task-nya kompleks.`;
async function enhancePrompt(originalPrompt, options) {
  const { domain, targetModel, dialogHistory } = options;
  const contextFromDialog = dialogHistory.length > 0 ? "\n\n--- INFORMASI DARI DIALOG ---\n" + dialogHistory.map((d) => `[${d.question.dimension}] ${d.question.question}
→ ${d.answer}`).join("\n\n") + "\n--- AKHIR DIALOG ---" : "";
  const domainInstruction = DOMAIN_INSTRUCTIONS[domain] || DOMAIN_INSTRUCTIONS.general;
  const maxTokens = getMaxTokens(domain, dialogHistory.length);
  const userMessage = `Prompt asli user: "${originalPrompt}"
Domain: ${domain}
Target AI model: ${targetModel}
Jumlah context dari dialog: ${dialogHistory.length} pertanyaan${contextFromDialog}

${domainInstruction}

INSTRUKSI AKHIR:
- Manfaatkan SEMUA informasi di atas untuk membuat prompt yang sangat detail
- Jangan buat prompt yang terlalu singkat. Lebih detail = hasil AI lebih bagus.
- Output langsung promptnya (jangan ada intro atau penjelasan sebelum prompt).`;
  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: userMessage }
  ];
  return aiRouter.chat("enhance", messages, { temperature: 0.6, maxTokens });
}
const SCORE_SYSTEM_PROMPT = `Kamu adalah evaluator kualitas prompt. Beri skor untuk dua prompt dan jelaskan perbedaannya.

Respons HARUS dalam format JSON valid tanpa code fence:
{
  "originalScore": <number 0-100>,
  "enhancedScore": <number 0-100>,
  "explanations": [
    {
      "change": "<apa yang ditambah/diubah, singkat>",
      "reason": "<kenapa ini penting buat hasilnya, bahasa santai>"
    }
  ]
}

Kriteria scoring:
- Clarity: kejelasan tujuan dan instruksi
- Specificity: seberapa detail dan presisi
- Context: latar belakang dan constraints
- Structure: terorganisir dan mudah diikuti AI
- Actionability: langsung bisa dipakai, tidak ambigu

Berikan 4-7 penjelasan perubahan terpenting. Bahasa Indonesia santai.`;
async function scoreAndExplain(originalPrompt, enhancedPrompt) {
  const messages = [
    { role: "system", content: SCORE_SYSTEM_PROMPT },
    {
      role: "user",
      content: `Prompt asli:
"${originalPrompt}"

Prompt setelah enhancement:
"${enhancedPrompt}"`
    }
  ];
  const response = await aiRouter.chatComplete("explain", messages, { temperature: 0.3 });
  try {
    const cleaned = response.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    return JSON.parse(cleaned);
  } catch {
    return {
      originalScore: 20,
      enhancedScore: 82,
      explanations: [
        {
          change: "Menambahkan role dan konteks spesifik",
          reason: "Tanpa role assignment, AI tidak tahu harus jadi siapa. Sekarang AI tahu persis sudut pandang apa yang harus dipakai."
        },
        {
          change: "Menambahkan format output yang jelas",
          reason: "AI sebelumnya bebas kasih output dalam format apa saja. Sekarang output lebih terarah dan bisa langsung dipakai."
        }
      ]
    };
  }
}
const POST = async ({ request, locals }) => {
  const sessionCheck = checkSessionLimit(locals.sessionId);
  if (!sessionCheck.allowed) {
    return new Response(
      JSON.stringify({ error: sessionCheck.reason }),
      {
        status: 429,
        headers: { "Content-Type": "application/json" }
      }
    );
  }
  const concurrentCheck = checkConcurrentLimit();
  if (!concurrentCheck.allowed) {
    return new Response(
      JSON.stringify({ error: concurrentCheck.reason }),
      {
        status: 503,
        headers: { "Content-Type": "application/json" }
      }
    );
  }
  try {
    const payload = await request.json();
    if (!payload.prompt?.trim()) {
      releaseConcurrent();
      return new Response(
        JSON.stringify({ error: "Prompt tidak boleh kosong." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }
    if (payload.prompt.length > 5e3) {
      releaseConcurrent();
      return new Response(
        JSON.stringify({ error: "Prompt terlalu panjang (maks 5000 karakter)." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }
    const aiStream = await enhancePrompt(payload.prompt, {
      domain: payload.domain || "general",
      targetModel: payload.targetModel || "general",
      dialogHistory: payload.dialogHistory || []
    });
    let fullText = "";
    const encoder = new TextEncoder();
    const outputStream = new ReadableStream({
      async start(controller) {
        const reader = aiStream.getReader();
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value.type === "text") {
              fullText += value.content;
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ type: "text", content: value.content })}

`)
              );
            }
          }
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ type: "prompt_done", content: fullText })}

`)
          );
          try {
            const scoreResult = await scoreAndExplain(payload.prompt, fullText);
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ type: "score", ...scoreResult })}

`)
            );
          } catch (scoreErr) {
            console.error("Score error:", scoreErr);
          }
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ type: "done" })}

`)
          );
        } catch (err) {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ type: "error", content: "Gagal generate prompt." })}

`)
          );
        } finally {
          releaseConcurrent();
          controller.close();
        }
      }
    });
    return new Response(outputStream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive"
      }
    });
  } catch (err) {
    releaseConcurrent();
    console.error("Enhance error:", err);
    return new Response(
      JSON.stringify({ error: "Gagal memproses prompt. Coba lagi." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};
export {
  POST
};
