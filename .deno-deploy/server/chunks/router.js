import { b as private_env } from "./shared-server.js";
function parseOpenAISSEStream(body) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  return new ReadableStream({
    async pull(controller) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          controller.enqueue({ type: "done", content: "" });
          controller.close();
          return;
        }
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith("data: ")) continue;
          const data = trimmed.slice(6);
          if (data === "[DONE]") {
            controller.enqueue({ type: "done", content: "" });
            controller.close();
            return;
          }
          try {
            const parsed = JSON.parse(data);
            const content = parsed.choices?.[0]?.delta?.content;
            if (content) {
              controller.enqueue({ type: "text", content });
            }
          } catch {
          }
        }
      }
    },
    cancel() {
      reader.cancel();
    }
  });
}
function buildOpenAIChatBody(messages, model, temperature, maxTokens) {
  return JSON.stringify({
    model,
    messages,
    temperature,
    max_tokens: maxTokens,
    stream: true
  });
}
async function fetchOpenAIStream(url, apiKey, body, extraHeaders) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      ...extraHeaders || {}
    },
    body
  });
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`API error (${response.status}): ${errorText}`);
  }
  return response.body;
}
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_MODEL$3 = "llama-3.3-70b-versatile";
class GroqProvider {
  id = "groq";
  name = "Groq";
  get available() {
    return !!private_env.GROQ_API_KEY;
  }
  async chat(messages, options) {
    const apiKey = private_env.GROQ_API_KEY;
    if (!apiKey) throw new Error("GROQ_API_KEY not configured");
    const body = buildOpenAIChatBody(messages, options?.model || DEFAULT_MODEL$3, options?.temperature ?? 0.7, options?.maxTokens ?? 2048);
    const rawStream = await fetchOpenAIStream(GROQ_API_URL, apiKey, body);
    return parseOpenAISSEStream(rawStream);
  }
}
const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models";
const DEFAULT_MODEL$2 = "gemini-2.0-flash";
class GeminiProvider {
  id = "gemini";
  name = "Gemini";
  get available() {
    return !!private_env.GEMINI_API_KEY;
  }
  async chat(messages, options) {
    const apiKey = private_env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY not configured");
    const model = options?.model || DEFAULT_MODEL$2;
    const url = `${GEMINI_API_URL}/${model}:streamGenerateContent?alt=sse&key=${apiKey}`;
    const systemInstruction = messages.find((m) => m.role === "system");
    const contents = messages.filter((m) => m.role !== "system").map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }]
    }));
    const body = {
      contents,
      generationConfig: {
        temperature: options?.temperature ?? 0.7,
        maxOutputTokens: options?.maxTokens ?? 2048
      }
    };
    if (systemInstruction) {
      body.systemInstruction = { parts: [{ text: systemInstruction.content }] };
    }
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Gemini API error (${response.status}): ${errorText}`);
    }
    return this.parseGeminiSSEStream(response.body);
  }
  /** Gemini uses a different SSE format from OpenAI */
  parseGeminiSSEStream(body) {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    return new ReadableStream({
      async pull(controller) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            controller.enqueue({ type: "done", content: "" });
            controller.close();
            return;
          }
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || !trimmed.startsWith("data: ")) continue;
            const data = trimmed.slice(6);
            try {
              const parsed = JSON.parse(data);
              const text = parsed.candidates?.[0]?.content?.parts?.[0]?.text;
              if (text) {
                controller.enqueue({ type: "text", content: text });
              }
            } catch {
            }
          }
        }
      },
      cancel() {
        reader.cancel();
      }
    });
  }
}
const OPENAI_API_URL = "https://api.openai.com/v1/chat/completions";
const DEFAULT_MODEL$1 = "gpt-4o-mini";
class OpenAIProvider {
  id = "openai";
  name = "OpenAI";
  get available() {
    return !!private_env.OPENAI_API_KEY;
  }
  async chat(messages, options) {
    const apiKey = private_env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("OPENAI_API_KEY not configured");
    const body = buildOpenAIChatBody(messages, options?.model || DEFAULT_MODEL$1, options?.temperature ?? 0.7, options?.maxTokens ?? 2048);
    const rawStream = await fetchOpenAIStream(OPENAI_API_URL, apiKey, body);
    return parseOpenAISSEStream(rawStream);
  }
}
const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_MODEL = "google/gemini-2.0-flash-001";
class OpenRouterProvider {
  id = "openrouter";
  name = "OpenRouter";
  get available() {
    return !!private_env.OPENROUTER_API_KEY;
  }
  async chat(messages, options) {
    const apiKey = private_env.OPENROUTER_API_KEY;
    if (!apiKey) throw new Error("OPENROUTER_API_KEY not configured");
    const body = buildOpenAIChatBody(messages, options?.model || DEFAULT_MODEL, options?.temperature ?? 0.7, options?.maxTokens ?? 2048);
    const rawStream = await fetchOpenAIStream(OPENROUTER_API_URL, apiKey, body, {
      "HTTP-Referer": "https://promptclinic.deno.dev",
      "X-Title": "PromptClinic"
    });
    return parseOpenAISSEStream(rawStream);
  }
}
const CUSTOM_AI_MODELS = {
  dialog: "gemini-3-flash-preview",
  // Ultra-fast, low latency for dialog
  enhance: "claude-sonnet-4-5",
  // Strongest reasoning for prompt enhancement
  explain: "claude-sonnet-4-5",
  // Same — nuanced explanations
  analyze: "gemini-3-flash-preview",
  // Fast enough for classification/analysis
  fallback: "claude-haiku-4-5"
  // Lightweight fallback
};
class CustomURLProvider {
  id = "custom";
  name = "Custom AI";
  get available() {
    return !!(private_env.CUSTOM_AI_BASE_URL && private_env.CUSTOM_AI_API_KEY);
  }
  get baseUrl() {
    const url = private_env.CUSTOM_AI_BASE_URL || "";
    return url.replace(/\/$/, "");
  }
  get chatUrl() {
    return `${this.baseUrl}/v1/chat/completions`;
  }
  /**
   * Get the optimal model for a given task type.
   * Can be overridden via CUSTOM_AI_MODEL_<TASK> env vars for flexibility.
   */
  getModelForTask(task) {
    const envKey = `CUSTOM_AI_MODEL_${task.toUpperCase()}`;
    const override = private_env[envKey];
    if (override) return override;
    return CUSTOM_AI_MODELS[task] ?? CUSTOM_AI_MODELS.enhance;
  }
  async chat(messages, options) {
    if (!this.available) throw new Error("CUSTOM_AI_BASE_URL or CUSTOM_AI_API_KEY not configured");
    const model = options?.model || CUSTOM_AI_MODELS.enhance;
    const body = buildOpenAIChatBody(
      messages,
      model,
      options?.temperature ?? 0.7,
      options?.maxTokens ?? 2048
    );
    const rawStream = await fetchOpenAIStream(
      this.chatUrl,
      private_env.CUSTOM_AI_API_KEY,
      body
    );
    return parseOpenAISSEStream(rawStream);
  }
  /**
   * Chat with automatic optimal model selection based on task type.
   */
  async chatForTask(task, messages, options) {
    const model = this.getModelForTask(task);
    return this.chat(messages, { ...options, model });
  }
}
const TASK_PRIORITY = {
  analyze: ["custom", "groq", "gemini", "openai", "openrouter"],
  dialog: ["custom", "groq", "gemini", "openai", "openrouter"],
  enhance: ["custom", "gemini", "openai", "groq", "openrouter"],
  explain: ["custom", "gemini", "openai", "groq", "openrouter"]
};
class AIRouter {
  providers;
  customProvider;
  constructor() {
    this.customProvider = new CustomURLProvider();
    this.providers = /* @__PURE__ */ new Map([
      ["custom", this.customProvider],
      ["groq", new GroqProvider()],
      ["gemini", new GeminiProvider()],
      ["openai", new OpenAIProvider()],
      ["openrouter", new OpenRouterProvider()]
    ]);
  }
  /** Get the best available provider for a task type */
  getProvider(task) {
    const priority = TASK_PRIORITY[task];
    for (const id of priority) {
      const provider = this.providers.get(id);
      if (provider?.available) return provider;
    }
    throw new Error(
      "Tidak ada AI provider yang tersedia. Pastikan minimal satu API key sudah diset di environment variables."
    );
  }
  /** Chat with automatic provider and model selection */
  async chat(task, messages, options) {
    const provider = this.getProvider(task);
    if (provider.id === "custom" && !options?.model) {
      return this.customProvider.chatForTask(task, messages, options);
    }
    return provider.chat(messages, options);
  }
  /** Chat and collect full response (non-streaming) */
  async chatComplete(task, messages, options) {
    const stream = await this.chat(task, messages, options);
    const reader = stream.getReader();
    let result = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.type === "text") {
        result += value.content;
      } else if (value.type === "error") {
        throw new Error(value.content);
      }
    }
    return result;
  }
  /** Get list of available providers */
  getAvailableProviders() {
    return Array.from(this.providers.values()).filter((p) => p.available).map((p) => p.name);
  }
}
const aiRouter = new AIRouter();
export {
  aiRouter as a
};
