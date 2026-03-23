import { json } from "@sveltejs/kit";
import { a as aiRouter } from "../../../../chunks/router.js";
const COACHABLE_DOMAINS = ["coding", "writing", "marketing", "design", "video"];
function isDomainCoachable(domain) {
  return COACHABLE_DOMAINS.includes(domain);
}
const DOMAIN_ANGLES = {
  coding: `Angle untuk coding:
- "Drill deeper": minta detail implementasi teknis, error handling, edge cases
- "Challenge": tanya kelemahan, security holes, performance bottleneck
- "Extend": minta fitur tambahan, integrasi, testing strategy
- "Simplify": minta penyederhanaan, refactoring, alternatif yang lebih clean
- "Next step": apa yang harus dikerjakan setelah ini (deploy, CI/CD, monitoring)`,
  writing: `Angle untuk writing:
- "Kembangkan": minta bagian tertentu diperluas atau diperdalam
- "Tone shift": minta versi berbeda (formal → kasual, serius → ringan)
- "Strengthen": minta argumen lebih kuat, data/bukti pendukung
- "Cut & polish": minta versi lebih ringkas tanpa kehilangan inti
- "SEO/Distribution": optimasi untuk platform tertentu`,
  marketing: `Angle untuk marketing:
- "A/B variant": minta versi alternatif untuk testing
- "Audience pivot": adaptasi untuk segment berbeda
- "Channel specific": optimasi untuk platform tertentu (Instagram, email, dll)
- "Objection handling": antisipasi keberatan audience
- "Metrics": bagaimana mengukur keberhasilan campaign ini`,
  design: `Angle untuk design:
- "Iterate": minta variasi visual, layout alternatif
- "Accessibility": cek contrast, screen reader, keyboard nav
- "Responsive": adaptasi untuk device berbeda
- "Component breakdown": pecah design jadi komponen reusable
- "Handoff": prepare developer handoff (specs, tokens, assets)`,
  video: `Angle untuk video:
- "Extend scene": minta perpanjangan atau scene tambahan
- "Alt camera": coba sudut kamera atau gerakan berbeda
- "Adjust pacing": ubah timing, kecepatan, atau ritme
- "Visual Bible tweak": ubah style, color grade, atau lighting
- "Add detail": tambahkan detail subject, environment, atau prop`
};
const COACH_SYSTEM_PROMPT = `Kamu adalah Conversation Continuation Coach — ahli prompting yang membantu user melanjutkan percakapan dengan AI.

KONTEKS:
User sudah mendapat respons dari AI, tapi bingung mau jawab/tanya apa selanjutnya. Tugasmu: berikan 4 opsi follow-up prompt yang SIAP PAKAI, masing-masing dengan angle berbeda.

ATURAN:
1. Setiap follow-up harus LANGSUNG bisa dipaste ke AI — bukan saran abstrak
2. Setiap follow-up harus punya angle/tujuan yang BERBEDA satu sama lain
3. Follow-up SADAR KONTEKS: tahu tujuan awal user DAN isi respons AI
4. Gunakan bahasa yang sama dengan respons AI (kalau AI jawab Inggris, follow-up Inggris)
5. Follow-up harus spesifik — reference bagian konkret dari respons AI
6. Panjang setiap prompt: 30-80 kata — cukup detail tapi tidak berlebihan

FORMAT JSON (tanpa code fence, tanpa teks lain):
[
  {
    "label": "<nama angle singkat, max 3 kata>",
    "icon": "<satu emoji yang cocok>",
    "prompt": "<follow-up prompt siap pakai, 30-80 kata>"
  }
]`;
function trimForCoach(text, maxChars = 2e3) {
  if (text.length <= maxChars) return text;
  return text.slice(0, maxChars) + "\n[...dipotong]";
}
async function generateFollowUps(enhancedPrompt, aiResponse, domain, targetModel, originalGoal) {
  const domainAngles = DOMAIN_ANGLES[domain] || "";
  const trimmedResponse = trimForCoach(aiResponse);
  const trimmedPrompt = trimForCoach(enhancedPrompt, 800);
  const userMessage = `Domain: ${domain}
Target AI: ${targetModel}
Tujuan awal user: "${originalGoal}"

Prompt yang user kirim ke AI:
---
${trimmedPrompt}
---

Respons AI yang user terima:
---
${trimmedResponse}
---

${domainAngles ? "\n" + domainAngles + "\n" : ""}
Berikan 4 follow-up prompt siap pakai, masing-masing angle berbeda.`;
  const messages = [
    { role: "system", content: COACH_SYSTEM_PROMPT },
    { role: "user", content: userMessage }
  ];
  const response = await aiRouter.chatComplete("dialog", messages, {
    temperature: 0.6,
    maxTokens: 1500
  });
  try {
    const cleaned = response.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const suggestions = JSON.parse(cleaned);
    if (!Array.isArray(suggestions) || suggestions.length === 0) {
      throw new Error("Invalid response format");
    }
    return suggestions.slice(0, 5).map((s) => ({
      label: s.label || "Follow-up",
      icon: s.icon || "💬",
      prompt: s.prompt || ""
    })).filter((s) => s.prompt.length > 0);
  } catch (err) {
    console.error("Continuation coach parse error:", err);
    return [
      { label: "Lebih Detail", icon: "🔍", prompt: "Bisa jelaskan lebih detail bagian yang tadi? Terutama untuk implementasinya." },
      { label: "Alternatif", icon: "🔄", prompt: "Ada pendekatan alternatif yang bisa dicoba? Apa kelebihan dan kekurangannya?" },
      { label: "Langkah Berikutnya", icon: "⏭️", prompt: "Setelah ini, apa langkah selanjutnya yang harus saya kerjakan?" }
    ];
  }
}
const POST = async ({ request }) => {
  try {
    const payload = await request.json();
    if (!payload.aiResponse?.trim()) {
      return json({ error: "Respons AI tidak boleh kosong." }, { status: 400 });
    }
    if (!payload.enhancedPrompt?.trim()) {
      return json({ error: "Enhanced prompt kosong." }, { status: 400 });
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
      payload.targetModel || "general",
      payload.originalGoal || payload.enhancedPrompt.slice(0, 100)
    );
    return json({ suggestions });
  } catch (err) {
    console.error("Continue error:", err);
    return json({ error: "Gagal membuat follow-up. Coba lagi." }, { status: 500 });
  }
};
export {
  POST
};
