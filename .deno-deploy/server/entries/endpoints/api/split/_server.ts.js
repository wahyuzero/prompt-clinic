import { json } from "@sveltejs/kit";
import { a as aiRouter } from "../../../../chunks/router.js";
const SPLIT_WORD_THRESHOLD = 120;
function shouldSplit(enhancedPrompt) {
  return enhancedPrompt.trim().split(/\s+/).length >= SPLIT_WORD_THRESHOLD;
}
const SPLITTABLE_DOMAINS = {
  coding: {
    label: "Kode",
    splitHint: "Pecah berdasarkan fase development: Setup/Arsitektur → Backend/API → Frontend/UI → Testing → Deploy. Setiap step bisa langsung dikerjakan dengan AI coding assistant."
  },
  writing: {
    label: "Tulisan",
    splitHint: "Pecah berdasarkan fase penulisan: Research & Outline → Draft Tiap Section → Revisi & Polish (SEO jika relevan). Setiap step menghasilkan konten yang bisa diteruskan ke step berikutnya."
  },
  marketing: {
    label: "Marketing",
    splitHint: "Pecah berdasarkan fase kampanye: Strategy Brief & Audience → Copy Creation (headline, body, CTA) → Channel Adaptation & Distribution Plan. Setiap step = deliverable yang konkret."
  },
  design: {
    label: "Desain",
    splitHint: "Pecah berdasarkan layer desain: Design System & Tokens (colors, typography, spacing) → Core Components → Page Layouts & Flows. Setiap step menghasilkan spec atau aset yang dilanjutkan."
  },
  video: {
    label: "Video",
    splitHint: "Untuk AI video generation: LANGKAH PERTAMA buat Visual Bible (style konsisten, color grade, subject description, lighting). Lalu pecah menjadi SCENE PROMPTS sequential (3-9 scene). SETIAP scene prompt HARUS menyertakan Visual Bible secara lengkap agar hasil konsisten antar scene. Untuk video script: pecah berdasarkan section: Hook → Intro → Main Sections → Outro/CTA."
  }
};
function isDomainSplittable(domain) {
  return domain in SPLITTABLE_DOMAINS;
}
function getAdaptiveStepCount(enhancedPrompt) {
  const words = enhancedPrompt.trim().split(/\s+/).length;
  if (words <= 300) return 4;
  if (words <= 500) return 5;
  if (words <= 800) return 6;
  return 7;
}
function trimForSplitter(text, maxChars = 3e3) {
  if (text.length <= maxChars) return text;
  return text.slice(0, maxChars) + "\n[...truncated, use dialog context for full spec]";
}
function recoverPartialJSON(raw) {
  try {
    const cleaned = raw.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    return JSON.parse(cleaned);
  } catch {
    const steps = [];
    const stepMatches = [...raw.matchAll(/"step"\s*:\s*(\d+)/g)];
    for (const match of stepMatches) {
      const startIdx = raw.lastIndexOf("{", match.index);
      if (startIdx === -1) continue;
      let depth = 0;
      let i = startIdx;
      while (i < raw.length) {
        if (raw[i] === "{") depth++;
        else if (raw[i] === "}") {
          depth--;
          if (depth === 0) break;
        }
        i++;
      }
      try {
        const obj = JSON.parse(raw.slice(startIdx, i + 1));
        if (obj.step && obj.title && obj.prompt) steps.push(obj);
      } catch {
      }
    }
    if (steps.length > 0) {
      const summaryMatch = raw.match(/"projectSummary"\s*:\s*"((?:[^"\\]|\\.)*)"/);
      return { projectSummary: summaryMatch ? summaryMatch[1] : "", totalSteps: steps.length, steps };
    }
    return null;
  }
}
const SPLITTER_SYSTEM_PROMPT = `Kamu adalah ahli prompt chaining. Tugasmu memecah prompt kompleks menjadi beberapa step prompt sequential yang bisa dikerjakan satu per satu dengan AI.

PRINSIP KRITIS:
1. Setiap step HARUS menyertakan [PROJECT CONTEXT] berisi role, stack, dan standards penting
2. Step 2+ HARUS menyebutkan output konkret dari step sebelumnya ("Asumsikan sudah ada: ...")
3. Setiap step SELF-CONTAINED — bisa langsung dipakai tanpa baca step lain
4. JANGAN hilangkan constraints penting — semua masuk ke Project Context
5. Cakup SEMUA bagian dari prompt original, tidak ada yang terlewat
6. Jumlah step dan pola split ditentukan oleh domain dan kompleksitas (lihat instruksi user message)

STRUKTUR SETIAP STEP:
---
[PROJECT CONTEXT]
Role: You are a [spesifik role].
Context: [Stack / Tools / Platform yang relevan]
Standards: [Constraints penting yang tidak boleh dilanggar]

[HANDOFF FROM PREVIOUS] (step 2+)
Asumsikan sudah ada: [output konkret step sebelumnya]

[TASK FOR THIS STEP]
[Instruksi detail, konkret, siap eksekusi]

[OUTPUT EXPECTED]
[Deliverable spesifik step ini]
---

FORMAT JSON (tanpa code fence, tanpa teks lain):
{
  "projectSummary": "<ringkasan max 30 kata>",
  "totalSteps": <jumlah aktual>,
  "steps": [
    {
      "step": 1,
      "title": "<judul max 5 kata>",
      "handoff": "<output step ini, max 20 kata>",
      "prompt": "<step prompt lengkap, max 300 kata>"
    }
  ]
}`;
async function splitIntoSteps(originalPrompt, enhancedPrompt, dialogHistory, domain = "coding") {
  const dialogContext = dialogHistory.length > 0 ? "Keputusan dari dialog:\n" + dialogHistory.map((d) => `- ${d.question.dimension}: ${d.answer}`).join("\n") : "";
  const maxSteps = getAdaptiveStepCount(enhancedPrompt);
  const trimmedEnhanced = trimForSplitter(enhancedPrompt);
  const domainInfo = SPLITTABLE_DOMAINS[domain];
  const splitHint = domainInfo?.splitHint ?? "Pecah berdasarkan fase yang paling logis untuk domain ini.";
  const userMessage = `Prompt asli user: "${originalPrompt}"
Domain: ${domain}

Prompt yang sudah di-enhance (baca seluruhnya sebelum membagi):
---
${trimmedEnhanced}
---
${dialogContext ? "\n" + dialogContext + "\n" : ""}
INSTRUKSI PEMBAGIAN:
- Pola split untuk domain ${domain}: ${splitHint}
- Maksimal ${maxSteps} step (gunakan sebanyak yang diperlukan — jangan dipaksakan sedikit jika task padat)
- Setiap step HARUS include Project Context (role, stack, standards)
- Pastikan SEMUA bagian prompt masuk ke salah satu step
- Step 2+ harus referensikan output step sebelumnya
- Kalau satu step > 4 sub-task besar, pecah jadi dua step`;
  const messages = [
    { role: "system", content: SPLITTER_SYSTEM_PROMPT },
    { role: "user", content: userMessage }
  ];
  const response = await aiRouter.chatComplete("enhance", messages, {
    temperature: 0.3,
    maxTokens: Math.min(2e3 + maxSteps * 900, 8e3)
  });
  const result = recoverPartialJSON(response);
  if (result && result.steps.length > 0) {
    result.steps = result.steps.map((s, i) => ({ ...s, step: i + 1 }));
    result.totalSteps = result.steps.length;
    return result;
  }
  console.error("Splitter: failed to parse, using fallback");
  return {
    projectSummary: originalPrompt.slice(0, 100),
    totalSteps: 1,
    steps: [{ step: 1, title: "Full Implementation", handoff: "Complete", prompt: enhancedPrompt }]
  };
}
const POST = async ({ request }) => {
  try {
    const payload = await request.json();
    if (!payload.prompt?.trim() || !payload.enhancedPrompt?.trim()) {
      return json({ error: "Prompt tidak boleh kosong." }, { status: 400 });
    }
    const domain = payload.domain ?? "general";
    if (!isDomainSplittable(domain)) {
      return json({
        skipped: true,
        reason: `Domain "${domain}" tidak memerlukan prompt chaining.`
      });
    }
    if (!shouldSplit(payload.enhancedPrompt)) {
      return json({
        skipped: true,
        reason: "Prompt sudah cukup singkat untuk dipakai langsung."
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
    console.error("Split error:", err);
    return json({ error: "Gagal memecah prompt. Coba lagi." }, { status: 500 });
  }
};
export {
  POST
};
