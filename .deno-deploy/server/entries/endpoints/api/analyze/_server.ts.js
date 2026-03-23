import { json } from "@sveltejs/kit";
import { a as aiRouter } from "../../../../chunks/router.js";
const SYSTEM_PROMPT = `Kamu adalah analis prompt yang ahli. Tugasmu menganalisis prompt dari user dan menentukan seberapa ambigu prompt tersebut.

Kamu HARUS merespons dalam format JSON yang valid, tanpa markdown code fence, tanpa teks tambahan.

Format output:
{
  "ambiguityScore": <number 0-100, 0=sangat jelas dan detail, 100=sangat vague>,
  "detectedDomain": "<coding|design|writing|image-gen|marketing|chatbot|general>",
  "missingDimensions": ["<dimensi yang kurang>"],
  "decision": "<needs_dialog|ready_to_enhance>",
  "summary": "<ringkasan singkat dalam bahasa Indonesia tentang apa yang user mau>"
}

PANDUAN SCORING — bersikaplah KETAT. Jika ada keraguan, berikan skor tinggi:
- 0-20: Prompt sangat detail dan spesifik (teknologi, tujuan, audience, format semua sudah jelas)
        CONTOH: "Buatkan REST API dengan Go dan Gin untuk manajemen user, JWT auth, PostgreSQL, response format JSON"
        → decision: "ready_to_enhance"
- 21-100: Semua prompt lainnya (singkat, ambigu, kurang detail, atau bisa dimaknai macam-macam)
        CONTOH: "buatkan web", "tulis email", "bikin gambar kucing"
        → decision: "needs_dialog"

PRINSIP UTAMA:
- Mengetahui DOMAIN saja TIDAK cukup untuk langsung enhance. Harus tahu juga: tujuan spesifik, audience, format, constraints, tools/stack, tone, dsb.
- Prompt pendek (kurang dari 10 kata) SELALU "needs_dialog" karena pasti ada dimensi penting yang hilang.
- Jangan bias terhadap domain tertentu — coding, design, writing, marketing, semuanya bisa ambigu jika prompt terlalu singkat.

PANDUAN missingDimensions (pilih yang relevan dan BELUM ada di prompt):
- audience: untuk siapa output ini?
- tone: formal/casual/teknis/dll
- format: bentuk output (list, paragraf, kode, file, dll)
- constraints: batasan (panjang, teknologi, budget, dll)
- context: latar belakang atau situasi spesifik
- specificity: fitur atau detail spesifik yang diinginkan
- output_length: seberapa panjang/besar output yang diinginkan
- style: gaya visual/penulisan
- language: bahasa pemrograman atau bahasa komunikasi
- tools: tools/framework/platform spesifik
- purpose: tujuan akhir penggunaan output ini`;
async function analyzePrompt(prompt, domainHint) {
  const userMessage = domainHint ? `Domain hint: ${domainHint}

Prompt yang perlu dianalisis:
"${prompt}"` : `Prompt yang perlu dianalisis:
"${prompt}"`;
  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: userMessage }
  ];
  const response = await aiRouter.chatComplete("analyze", messages, { temperature: 0.3 });
  try {
    const cleaned = response.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const result = JSON.parse(cleaned);
    result.ambiguityScore = Math.max(0, Math.min(100, result.ambiguityScore));
    result.decision = result.ambiguityScore <= 20 ? "ready_to_enhance" : "needs_dialog";
    const wordCount = prompt.trim().split(/\s+/).length;
    if (wordCount <= 10 || prompt.trim().length <= 60) {
      result.decision = "needs_dialog";
      result.ambiguityScore = Math.max(result.ambiguityScore, 55);
    }
    return result;
  } catch {
    return {
      ambiguityScore: 60,
      detectedDomain: domainHint || "general",
      missingDimensions: ["context", "specificity", "format"],
      decision: "needs_dialog",
      summary: prompt
    };
  }
}
const POST = async ({ request, locals }) => {
  try {
    const payload = await request.json();
    if (!payload.prompt || payload.prompt.trim().length === 0) {
      return json({ error: "Prompt tidak boleh kosong." }, { status: 400 });
    }
    if (payload.prompt.length > 5e3) {
      return json({ error: "Prompt terlalu panjang (maks 5000 karakter)." }, { status: 400 });
    }
    const result = await analyzePrompt(payload.prompt, payload.domain);
    return json(result);
  } catch (err) {
    console.error("Analyze error:", err);
    return json(
      { error: "Gagal menganalisis prompt. Coba lagi." },
      { status: 500 }
    );
  }
};
export {
  POST
};
