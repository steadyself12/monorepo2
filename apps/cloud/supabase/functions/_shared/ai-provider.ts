/**
 * AI Provider Abstraction Layer
 *
 * Vendor-agnostic interface for AI chat completions.
 * Supports Gemini (primary), OpenAI, and Anthropic as fallbacks.
 *
 * IMPORTANT: This abstraction allows switching AI providers without
 * changing application code. If Gemini goes down, switch to OpenAI
 * by changing the AI_PROVIDER env var.
 */

// ============================================
// TYPES
// ============================================

export interface AIMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface AICompletionOptions {
  model?: string;
  systemInstruction: string;
  messages: AIMessage[];
  maxOutputTokens?: number;
  temperature?: number;
  topP?: number;
  topK?: number;
}

export interface AICompletionResult {
  content: string;
  usage?: {
    inputTokens: number;
    outputTokens: number;
  };
  provider: string;
  model: string;
}

export interface AIProvider {
  name: string;
  complete(options: AICompletionOptions): Promise<AICompletionResult>;
  isAvailable(): boolean;
}

// ============================================
// GEMINI PROVIDER
// ============================================

class GeminiProvider implements AIProvider {
  name = "gemini";
  private apiKey: string | null = null;
  private GoogleGenerativeAI: any = null;

  constructor() {
    this.apiKey = Deno.env.get("GEMINI_API_KEY") || null;
  }

  isAvailable(): boolean {
    return !!this.apiKey;
  }

  async complete(options: AICompletionOptions): Promise<AICompletionResult> {
    if (!this.apiKey) {
      throw new Error("GEMINI_API_KEY not configured");
    }

    if (!options.messages || options.messages.length === 0) {
      throw new Error("At least one message is required");
    }

    try {
      // Lazy load the SDK
      if (!this.GoogleGenerativeAI) {
        const module = await import("npm:@google/generative-ai@0.21.0");
        this.GoogleGenerativeAI = module.GoogleGenerativeAI;
      }

      const genAI = new this.GoogleGenerativeAI(this.apiKey);
      const model = options.model || "gemini-2.0-flash";

      const geminiModel = genAI.getGenerativeModel({
        model,
        systemInstruction: options.systemInstruction,
        generationConfig: {
          temperature: options.temperature ?? 0.7,
          topK: options.topK ?? 40,
          topP: options.topP ?? 0.95,
          maxOutputTokens: options.maxOutputTokens ?? 256,
        },
      });

      // Convert messages to Gemini format
      // Handle case where there's only one message (no history)
      const history =
        options.messages.length > 1
          ? options.messages.slice(0, -1).map((msg) => ({
              role: msg.role === "assistant" ? "model" : "user",
              parts: [{ text: msg.content }],
            }))
          : [];

      const lastMessage = options.messages[options.messages.length - 1];

      const chat = geminiModel.startChat({ history });
      const result = await chat.sendMessage(lastMessage.content);
      const response = result.response;

      // Clean up markdown formatting
      let content = response.text();
      content = content
        .replace(/\*\*/g, "")
        .replace(/\*/g, "")
        .replace(/#/g, "");

      return {
        content,
        usage: {
          inputTokens: response.usageMetadata?.promptTokenCount || 0,
          outputTokens: response.usageMetadata?.candidatesTokenCount || 0,
        },
        provider: this.name,
        model,
      };
    } catch (error) {
      console.error("[GeminiProvider] Error:", error);
      throw error;
    }
  }
}

// ============================================
// OPENAI PROVIDER (Fallback)
// ============================================

class OpenAIProvider implements AIProvider {
  name = "openai";
  private apiKey: string | null = null;

  constructor() {
    this.apiKey = Deno.env.get("OPENAI_API_KEY") || null;
  }

  isAvailable(): boolean {
    return !!this.apiKey;
  }

  async complete(options: AICompletionOptions): Promise<AICompletionResult> {
    if (!this.apiKey) {
      throw new Error("OPENAI_API_KEY not configured");
    }

    const model = options.model || "gpt-4o-mini";

    const messages = [
      { role: "system", content: options.systemInstruction },
      ...options.messages.map((m) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.content,
      })),
    ];

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        max_tokens: options.maxOutputTokens ?? 256,
        temperature: options.temperature ?? 0.7,
        top_p: options.topP ?? 0.95,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(
        `OpenAI API error: ${error.error?.message || response.statusText}`,
      );
    }

    const data = await response.json();
    const content = data.choices[0]?.message?.content || "";

    return {
      content,
      usage: {
        inputTokens: data.usage?.prompt_tokens || 0,
        outputTokens: data.usage?.completion_tokens || 0,
      },
      provider: this.name,
      model,
    };
  }
}

// ============================================
// ANTHROPIC PROVIDER (Fallback)
// ============================================

class AnthropicProvider implements AIProvider {
  name = "anthropic";
  private apiKey: string | null = null;

  constructor() {
    this.apiKey = Deno.env.get("ANTHROPIC_API_KEY") || null;
  }

  isAvailable(): boolean {
    return !!this.apiKey;
  }

  async complete(options: AICompletionOptions): Promise<AICompletionResult> {
    if (!this.apiKey) {
      throw new Error("ANTHROPIC_API_KEY not configured");
    }

    const model = options.model || "claude-3-haiku-20240307";

    const messages = options.messages.map((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: m.content,
    }));

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        system: options.systemInstruction,
        messages,
        max_tokens: options.maxOutputTokens ?? 256,
        temperature: options.temperature ?? 0.7,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(
        `Anthropic API error: ${error.error?.message || response.statusText}`,
      );
    }

    const data = await response.json();
    const content = data.content[0]?.text || "";

    return {
      content,
      usage: {
        inputTokens: data.usage?.input_tokens || 0,
        outputTokens: data.usage?.output_tokens || 0,
      },
      provider: this.name,
      model,
    };
  }
}

// ============================================
// AI SERVICE (Main Entry Point)
// ============================================

export class AIService {
  private providers: AIProvider[] = [];
  private primaryProvider: string;

  constructor() {
    // Initialize all providers
    this.providers = [
      new GeminiProvider(),
      new OpenAIProvider(),
      new AnthropicProvider(),
    ];

    // Get primary provider from env, default to gemini
    this.primaryProvider = Deno.env.get("AI_PROVIDER") || "gemini";
  }

  /**
   * Get completion from AI with automatic fallback
   */
  async complete(options: AICompletionOptions): Promise<AICompletionResult> {
    // Try primary provider first
    const primary = this.providers.find((p) => p.name === this.primaryProvider);
    if (primary?.isAvailable()) {
      try {
        return await primary.complete(options);
      } catch (error) {
        console.warn(
          `Primary provider ${this.primaryProvider} failed:`,
          error.message,
        );
        // Fall through to try other providers
      }
    }

    // Try other available providers as fallback
    for (const provider of this.providers) {
      if (provider.name === this.primaryProvider) continue;
      if (!provider.isAvailable()) continue;

      try {
        console.log(`Falling back to ${provider.name}`);
        return await provider.complete(options);
      } catch (error) {
        console.warn(
          `Fallback provider ${provider.name} failed:`,
          error.message,
        );
      }
    }

    throw new Error("All AI providers failed or unavailable");
  }

  /**
   * Get list of available providers
   */
  getAvailableProviders(): string[] {
    return this.providers.filter((p) => p.isAvailable()).map((p) => p.name);
  }
}

// Export singleton instance
export const aiService = new AIService();
