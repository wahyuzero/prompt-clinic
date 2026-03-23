import { a4 as store_get, e as escape_html, a5 as attr, a6 as ensure_array_like, a7 as attr_class, a8 as attr_style, a9 as stringify, aa as unsubscribe_stores } from "../../chunks/index.js";
import { w as writable } from "../../chunks/index2.js";
import { I as Icon } from "../../chunks/Icon.js";
const id = {
  nav: {
    title: "PromptClinic",
    tagline: "Klinik Prompt-mu"
  },
  hero: {
    title: "Prompt-mu masih mentah?",
    titleAccent: "Sini, kita benerin.",
    subtitle: "Tulis apa yang kamu mau, biar AI bantu rapihin jadi prompt yang beneran works.",
    placeholder: 'Contoh: "buatin landing page yang bagus" atau "tulisin email ke bos minta cuti"...'
  },
  domain: {
    label: "Ini buat apa?",
    coding: "Coding",
    design: "Desain",
    writing: "Nulis",
    "image-gen": "Bikin Gambar",
    marketing: "Marketing",
    video: "Video",
    chatbot: "Chat AI",
    general: "Umum"
  },
  model: {
    label: "Mau dipake di mana?",
    chatgpt: "ChatGPT",
    claude: "Claude",
    gemini: "Gemini",
    midjourney: "Midjourney",
    "stable-diffusion": "Stable Diffusion",
    general: "Mana aja"
  },
  videoMode: {
    "video-gen": "🎬 AI Video",
    "video-gen-desc": "Sora, Runway, Kling, Pika",
    "video-script": "📝 Script Konten",
    "video-script-desc": "YouTube, TikTok, Reels"
  },
  mode: {
    quick: "Langsung Racik",
    quickDesc: "AI langsung enhance, tanpa basa-basi",
    guided: "Tanya Dulu",
    guidedDesc: "AI tanya beberapa hal biar hasilnya lebih pas"
  },
  actions: {
    submit: "Perbaiki Prompt Ini",
    copy: "Salin",
    copied: "Tersalin!",
    retry: "Coba Lagi",
    refine: "Perbaiki Lagi",
    share: "Bagikan",
    skip: "Udah cukup, racik sekarang",
    sendAnswer: "Kirim"
  },
  result: {
    before: "Prompt Asli",
    after: "Prompt Ter-enhance",
    score: "Skor Kualitas",
    scoreOriginal: "Asli",
    scoreEnhanced: "Setelah",
    explanation: "Apa yang berubah & kenapa",
    generating: "Ngeracik prompt-mu...",
    scoring: "Ngitung skor..."
  },
  dialog: {
    progress: "Pertanyaan {current} dari ~{total}",
    thinking: "Mikir bentar...",
    typing: "Ngetik..."
  },
  errors: {
    empty: "Ketik dulu prompt-nya, baru bisa dibenerin.",
    tooLong: "Prompt-nya kepanjangan. Maks 5000 karakter ya.",
    rateLimit: "Sabar, kamu terlalu cepet. Coba lagi nanti.",
    generic: "Ada yang error nih. Coba lagi ya."
  }
};
const locales = { id };
const currentLocale = writable("id");
function createI18nStore() {
  const { subscribe, set } = writable(id);
  return {
    subscribe,
    setLocale(locale) {
      currentLocale.set(locale);
      set(locales[locale]);
    }
  };
}
const t = createI18nStore();
const initial = {
  phase: "input",
  prompt: "",
  domain: "general",
  videoSubMode: "video-gen",
  targetModel: "general",
  mode: "guided",
  analysis: null,
  dialogHistory: [],
  enhancedPrompt: "",
  originalScore: 0,
  enhancedScore: 0,
  explanations: [],
  splitResult: null,
  followUps: [],
  error: null,
  isStreaming: false
};
function createAppStore() {
  const { subscribe, set, update } = writable({ ...initial });
  return {
    subscribe,
    setPhase(phase) {
      update((s) => ({ ...s, phase, error: null }));
    },
    setPrompt(prompt) {
      update((s) => ({ ...s, prompt }));
    },
    setDomain(domain) {
      update((s) => ({ ...s, domain }));
    },
    setVideoSubMode(videoSubMode) {
      update((s) => ({ ...s, videoSubMode }));
    },
    setTargetModel(targetModel) {
      update((s) => ({ ...s, targetModel }));
    },
    setMode(mode) {
      update((s) => ({ ...s, mode }));
    },
    setAnalysis(analysis) {
      update((s) => ({ ...s, analysis }));
    },
    addDialogExchange(exchange) {
      update((s) => ({ ...s, dialogHistory: [...s.dialogHistory, exchange] }));
    },
    setEnhancedPrompt(prompt) {
      update((s) => ({ ...s, enhancedPrompt: prompt }));
    },
    appendEnhancedPrompt(chunk) {
      update((s) => ({ ...s, enhancedPrompt: s.enhancedPrompt + chunk }));
    },
    setScores(originalScore, enhancedScore, explanations) {
      update((s) => ({ ...s, originalScore, enhancedScore, explanations }));
    },
    setSplitResult(splitResult) {
      update((s) => ({ ...s, splitResult }));
    },
    setFollowUps(followUps) {
      update((s) => ({ ...s, followUps }));
    },
    setError(error) {
      update((s) => ({ ...s, error, phase: ["analyzing", "enhancing", "splitting"].includes(s.phase) ? "input" : s.phase }));
    },
    setStreaming(isStreaming) {
      update((s) => ({ ...s, isStreaming }));
    },
    reset() {
      set({ ...initial });
    }
  };
}
const appStore = createAppStore();
function _page($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    var $$store_subs;
    const domains = [
      { key: "coding", icon: "monitor" },
      { key: "design", icon: "paintbrush" },
      { key: "writing", icon: "pen" },
      { key: "image-gen", icon: "image" },
      { key: "marketing", icon: "megaphone" },
      { key: "video", icon: "clapperboard" },
      { key: "chatbot", icon: "bot" },
      { key: "general", icon: "globe" }
    ];
    const models = [
      { key: "general", label: "Mana aja" },
      { key: "chatgpt", label: "ChatGPT" },
      { key: "claude", label: "Claude" },
      { key: "gemini", label: "Gemini" },
      { key: "midjourney", label: "Midjourney" },
      { key: "stable-diffusion", label: "SD" }
    ];
    let promptText = "";
    let toast = { message: "", visible: false };
    let copiedStep = null;
    let isSplitting = false;
    let isCopied = false;
    function getScoreColor(score) {
      if (score >= 75) return "var(--color-success)";
      if (score >= 50) return "var(--color-warning)";
      return "var(--color-error)";
    }
    if (store_get($$store_subs ??= {}, "$appStore", appStore).phase === "input") {
      $$renderer2.push("<!--[0-->");
      $$renderer2.push(`<section class="input-section anim-fade-in svelte-1uha8ag"><div class="hero anim-slide-up svelte-1uha8ag" style="--anim-delay: 0ms"><h1 class="svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$t", t).hero.title)}<br/><span class="hero-accent svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$t", t).hero.titleAccent)}</span></h1> <p class="hero-subtitle svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$t", t).hero.subtitle)}</p></div> <div class="input-card card anim-slide-up svelte-1uha8ag" style="--anim-delay: 120ms"><textarea class="textarea-prompt"${attr("placeholder", store_get($$store_subs ??= {}, "$t", t).hero.placeholder)} rows="4"${attr("aria-label", store_get($$store_subs ??= {}, "$t", t).hero.placeholder)}>`);
      const $$body = escape_html(promptText);
      if ($$body) {
        $$renderer2.push(`${$$body}`);
      }
      $$renderer2.push(`</textarea> <div class="selector-group svelte-1uha8ag" role="group"${attr("aria-label", store_get($$store_subs ??= {}, "$t", t).domain.label)}><span class="selector-label svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$t", t).domain.label)}</span> <div class="chips svelte-1uha8ag"><!--[-->`);
      const each_array = ensure_array_like(domains);
      for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
        let d = each_array[$$index];
        $$renderer2.push(`<button${attr_class("chip svelte-1uha8ag", void 0, {
          "active": store_get($$store_subs ??= {}, "$appStore", appStore).domain === d.key
        })}>`);
        Icon($$renderer2, { name: d.icon, size: 14 });
        $$renderer2.push(`<!----> ${escape_html(store_get($$store_subs ??= {}, "$t", t).domain[d.key])}</button>`);
      }
      $$renderer2.push(`<!--]--></div></div> `);
      if (store_get($$store_subs ??= {}, "$appStore", appStore).domain === "video") {
        $$renderer2.push("<!--[0-->");
        $$renderer2.push(`<div class="selector-group video-submode svelte-1uha8ag" role="group" aria-label="Jenis video"><span class="selector-label svelte-1uha8ag">Jenis Video</span> <div class="chips svelte-1uha8ag"><button${attr_class("chip svelte-1uha8ag", void 0, {
          "active": store_get($$store_subs ??= {}, "$appStore", appStore).videoSubMode === "video-gen"
        })}>${escape_html(store_get($$store_subs ??= {}, "$t", t).videoMode["video-gen"])} <span class="chip-desc svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$t", t).videoMode["video-gen-desc"])}</span></button> <button${attr_class("chip svelte-1uha8ag", void 0, {
          "active": store_get($$store_subs ??= {}, "$appStore", appStore).videoSubMode === "video-script"
        })}>${escape_html(store_get($$store_subs ??= {}, "$t", t).videoMode["video-script"])} <span class="chip-desc svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$t", t).videoMode["video-script-desc"])}</span></button></div></div>`);
      } else {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--> <div class="selector-group svelte-1uha8ag" role="group"${attr("aria-label", store_get($$store_subs ??= {}, "$t", t).model.label)}><span class="selector-label svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$t", t).model.label)}</span> <div class="chips svelte-1uha8ag"><!--[-->`);
      const each_array_1 = ensure_array_like(models);
      for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
        let m = each_array_1[$$index_1];
        $$renderer2.push(`<button${attr_class("chip svelte-1uha8ag", void 0, {
          "active": store_get($$store_subs ??= {}, "$appStore", appStore).targetModel === m.key
        })}>${escape_html(m.label)}</button>`);
      }
      $$renderer2.push(`<!--]--></div></div> <div class="mode-toggle svelte-1uha8ag"><button${attr_class("mode-option svelte-1uha8ag", void 0, {
        "active": store_get($$store_subs ??= {}, "$appStore", appStore).mode === "guided"
      })}><span class="mode-icon svelte-1uha8ag">`);
      Icon($$renderer2, { name: "message-circle", size: 18 });
      $$renderer2.push(`<!----></span> <span class="mode-label svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$t", t).mode.guided)}</span> <span class="mode-desc svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$t", t).mode.guidedDesc)}</span></button> <button${attr_class("mode-option svelte-1uha8ag", void 0, {
        "active": store_get($$store_subs ??= {}, "$appStore", appStore).mode === "quick"
      })}><span class="mode-icon svelte-1uha8ag">`);
      Icon($$renderer2, { name: "zap", size: 18 });
      $$renderer2.push(`<!----></span> <span class="mode-label svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$t", t).mode.quick)}</span> <span class="mode-desc svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$t", t).mode.quickDesc)}</span></button></div> <button class="btn-primary submit-btn svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$t", t).actions.submit)}</button></div> `);
      if (store_get($$store_subs ??= {}, "$appStore", appStore).error) {
        $$renderer2.push("<!--[0-->");
        $$renderer2.push(`<div class="error-msg svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$appStore", appStore).error)}</div>`);
      } else {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--></section>`);
    } else if (store_get($$store_subs ??= {}, "$appStore", appStore).phase === "analyzing") {
      $$renderer2.push("<!--[1-->");
      $$renderer2.push(`<section class="loading-section phase-enter svelte-1uha8ag" role="status" aria-label="Analyzing prompt"><div class="spinner" aria-hidden="true"></div> <p class="loading-text svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$t", t).dialog.thinking)}</p></section>`);
    } else if (store_get($$store_subs ??= {}, "$appStore", appStore).phase === "dialog") {
      $$renderer2.push("<!--[2-->");
      $$renderer2.push(`<section class="dialog-section phase-enter svelte-1uha8ag"><div class="dialog-header svelte-1uha8ag"><button class="btn-secondary svelte-1uha8ag">← Kembali</button> <span class="dialog-progress svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$t", t).dialog.progress.replace("{current}", String(store_get($$store_subs ??= {}, "$appStore", appStore).dialogHistory.length + 1)).replace("{total}", String(Math.min((store_get($$store_subs ??= {}, "$appStore", appStore).analysis?.missingDimensions?.length || 3) + 1, 5))))}</span></div> <div class="dialog-history svelte-1uha8ag"><!--[-->`);
      const each_array_2 = ensure_array_like(store_get($$store_subs ??= {}, "$appStore", appStore).dialogHistory);
      for (let $$index_2 = 0, $$length = each_array_2.length; $$index_2 < $$length; $$index_2++) {
        let exchange = each_array_2[$$index_2];
        $$renderer2.push(`<div class="dialog-exchange svelte-1uha8ag"><div class="dialog-q svelte-1uha8ag">`);
        Icon($$renderer2, { name: "stethoscope", size: 14 });
        $$renderer2.push(`<!----> ${escape_html(exchange.question.question)}</div> <div class="dialog-a svelte-1uha8ag">`);
        Icon($$renderer2, { name: "user", size: 14 });
        $$renderer2.push(`<!----> ${escape_html(exchange.answer)}</div></div>`);
      }
      $$renderer2.push(`<!--]--></div> `);
      {
        $$renderer2.push("<!--[-1-->");
        $$renderer2.push(`<div class="loading-section svelte-1uha8ag" style="padding: var(--space-8) 0;" role="status" aria-label="Loading question"><div class="spinner" aria-hidden="true"></div> <p class="loading-text svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$t", t).dialog.thinking)}</p></div>`);
      }
      $$renderer2.push(`<!--]--> <button class="btn-secondary skip-btn svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$t", t).actions.skip)}</button></section>`);
    } else if (store_get($$store_subs ??= {}, "$appStore", appStore).phase === "enhancing") {
      $$renderer2.push("<!--[3-->");
      $$renderer2.push(`<section class="enhancing-section phase-enter svelte-1uha8ag"><h2 class="svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$t", t).result.generating)}</h2> <div class="streaming-bar"></div> <div class="result-prompt card svelte-1uha8ag"><pre class="prompt-text svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$appStore", appStore).enhancedPrompt)}<span class="cursor-blink"></span></pre></div></section>`);
    } else if (store_get($$store_subs ??= {}, "$appStore", appStore).phase === "result") {
      $$renderer2.push("<!--[4-->");
      $$renderer2.push(`<section class="result-section phase-enter svelte-1uha8ag"><div class="comparison anim-slide-up svelte-1uha8ag" style="--anim-delay: 0ms"><div class="comparison-col svelte-1uha8ag"><h3 class="comparison-label svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$t", t).result.before)}</h3> <div class="comparison-box original svelte-1uha8ag"><pre class="prompt-text svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$appStore", appStore).prompt)}</pre></div></div> <div class="comparison-divider svelte-1uha8ag">→</div> <div class="comparison-col svelte-1uha8ag"><h3 class="comparison-label svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$t", t).result.after)}</h3> <div class="comparison-box enhanced svelte-1uha8ag"><div${attr_class("prompt-box-content svelte-1uha8ag", void 0, { "collapsed": true })}><pre class="prompt-text svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$appStore", appStore).enhancedPrompt)}</pre></div> <button class="expand-toggle svelte-1uha8ag">${escape_html("▼ Tampilkan semua")}</button></div></div></div> <div class="result-actions anim-slide-up svelte-1uha8ag" style="--anim-delay: 100ms"><button${attr_class("btn-primary svelte-1uha8ag", void 0, { "btn-copied": isCopied })}>`);
      {
        $$renderer2.push("<!--[-1-->");
        Icon($$renderer2, { name: "clipboard", size: 14 });
        $$renderer2.push(`<!----> ${escape_html(store_get($$store_subs ??= {}, "$t", t).actions.copy)}`);
      }
      $$renderer2.push(`<!--]--></button> <button class="btn-secondary svelte-1uha8ag">`);
      Icon($$renderer2, { name: "refresh", size: 14 });
      $$renderer2.push(`<!----> ${escape_html(store_get($$store_subs ??= {}, "$t", t).actions.refine)}</button> <button class="btn-secondary svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$t", t).actions.retry)}</button> `);
      if (["coding", "writing", "marketing", "design", "video"].includes(store_get($$store_subs ??= {}, "$appStore", appStore).domain)) {
        $$renderer2.push("<!--[0-->");
        $$renderer2.push(`<button class="btn-secondary split-btn svelte-1uha8ag"${attr("disabled", isSplitting, true)}>`);
        if (store_get($$store_subs ??= {}, "$appStore", appStore).splitResult) {
          $$renderer2.push("<!--[1-->");
          $$renderer2.push(`🧩 Buat Ulang Step`);
        } else {
          $$renderer2.push("<!--[-1-->");
          $$renderer2.push(`🧩 Buat Step Prompts`);
        }
        $$renderer2.push(`<!--]--></button>`);
      } else {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--></div> `);
      if (store_get($$store_subs ??= {}, "$appStore", appStore).enhancedScore > 0) {
        $$renderer2.push("<!--[0-->");
        $$renderer2.push(`<div class="score-section card anim-slide-up svelte-1uha8ag" style="--anim-delay: 200ms"><h3>${escape_html(store_get($$store_subs ??= {}, "$t", t).result.score)}</h3> <div class="score-row svelte-1uha8ag"><span class="score-label svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$t", t).result.scoreOriginal)}</span> <div class="score-bar"><div class="score-bar-fill"${attr_style(`transform: scaleX(${stringify(store_get($$store_subs ??= {}, "$appStore", appStore).originalScore / 100)}); background-color: ${stringify(getScoreColor(store_get($$store_subs ??= {}, "$appStore", appStore).originalScore))};`)}></div></div> <span class="score-value svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$appStore", appStore).originalScore)}</span></div> <div class="score-row svelte-1uha8ag"><span class="score-label svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$t", t).result.scoreEnhanced)}</span> <div class="score-bar"><div class="score-bar-fill"${attr_style(`transform: scaleX(${stringify(store_get($$store_subs ??= {}, "$appStore", appStore).enhancedScore / 100)}); background-color: ${stringify(getScoreColor(store_get($$store_subs ??= {}, "$appStore", appStore).enhancedScore))};`)}></div></div> <span class="score-value svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$appStore", appStore).enhancedScore)}</span></div></div>`);
      } else {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--> `);
      if (store_get($$store_subs ??= {}, "$appStore", appStore).explanations.length > 0) {
        $$renderer2.push("<!--[0-->");
        $$renderer2.push(`<div class="explanations card anim-slide-up svelte-1uha8ag" style="--anim-delay: 300ms"><h3>${escape_html(store_get($$store_subs ??= {}, "$t", t).result.explanation)}</h3> <!--[-->`);
        const each_array_4 = ensure_array_like(store_get($$store_subs ??= {}, "$appStore", appStore).explanations);
        for (let $$index_4 = 0, $$length = each_array_4.length; $$index_4 < $$length; $$index_4++) {
          let exp = each_array_4[$$index_4];
          $$renderer2.push(`<div class="explanation-item svelte-1uha8ag"><div class="explanation-change svelte-1uha8ag">`);
          Icon($$renderer2, { name: "pin", size: 14 });
          $$renderer2.push(`<!----> ${escape_html(exp.change)}</div> <div class="explanation-reason svelte-1uha8ag">${escape_html(exp.reason)}</div></div>`);
        }
        $$renderer2.push(`<!--]--></div>`);
      } else {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--> `);
      if (store_get($$store_subs ??= {}, "$appStore", appStore).splitResult && store_get($$store_subs ??= {}, "$appStore", appStore).splitResult.steps.length > 1) {
        $$renderer2.push("<!--[0-->");
        $$renderer2.push(`<div class="steps-section svelte-1uha8ag"><div class="steps-header svelte-1uha8ag"><div><h3 class="svelte-1uha8ag">Prompt Chain — ${escape_html(store_get($$store_subs ??= {}, "$appStore", appStore).splitResult.totalSteps)} Step</h3> <p class="steps-summary svelte-1uha8ag">${escape_html(store_get($$store_subs ??= {}, "$appStore", appStore).splitResult.projectSummary)}</p></div> <button class="btn-secondary svelte-1uha8ag">Salin Semua Step</button></div> <div class="steps-list svelte-1uha8ag"><!--[-->`);
        const each_array_5 = ensure_array_like(store_get($$store_subs ??= {}, "$appStore", appStore).splitResult.steps);
        for (let si = 0, $$length = each_array_5.length; si < $$length; si++) {
          let step = each_array_5[si];
          $$renderer2.push(`<div class="step-card svelte-1uha8ag"${attr_style(`--step-idx: ${stringify(si)}`)}><div class="step-header svelte-1uha8ag"><div class="step-badge svelte-1uha8ag">${escape_html(step.step)}</div> <div class="step-meta svelte-1uha8ag"><h4 class="step-title svelte-1uha8ag">${escape_html(step.title)}</h4> <p class="step-handoff svelte-1uha8ag">→ Menghasilkan: ${escape_html(step.handoff)}</p></div> <button class="btn-secondary step-copy-btn svelte-1uha8ag">${escape_html(copiedStep === step.step ? "✓ Tersalin" : "Salin")}</button></div> <pre class="step-prompt svelte-1uha8ag">${escape_html(step.prompt)}</pre></div>`);
        }
        $$renderer2.push(`<!--]--></div></div>`);
      } else {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--> `);
      if (["coding", "writing", "marketing", "design", "video"].includes(store_get($$store_subs ??= {}, "$appStore", appStore).domain)) {
        $$renderer2.push("<!--[0-->");
        $$renderer2.push(`<div class="coach-section card svelte-1uha8ag"><button class="coach-toggle svelte-1uha8ag"><h3 class="svelte-1uha8ag">💬 Lanjut Percakapan</h3> <span class="coach-toggle-hint svelte-1uha8ag">${escape_html("▼")} Punya respons AI? Biar dibuatin follow-up</span></button> `);
        {
          $$renderer2.push("<!--[-1-->");
        }
        $$renderer2.push(`<!--]--></div>`);
      } else {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--></section>`);
    } else {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]--> <div${attr_class("toast", void 0, { "visible": toast.visible })} role="alert" aria-live="assertive">`);
    Icon($$renderer2, { name: "check", size: 14 });
    $$renderer2.push(`<!----> ${escape_html(toast.message)}</div>`);
    if ($$store_subs) unsubscribe_stores($$store_subs);
  });
}
export {
  _page as default
};
