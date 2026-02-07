/**
 * Samsara Text Service
 *
 * Text-to-text AI service using backend Supabase Edge Function
 * Calls /samsara-chat endpoint for AI responses
 * Falls back to offline responses when backend is unavailable
 */
import { supabaseUrl, supabaseAnonKey } from '../../../constants/supabase';
import { SamsaraMessage } from './types';

// Fallback responses when backend is unavailable
const FALLBACK_RESPONSES = [
  "I hear you. Take a moment to breathe deeply. You're safe here.",
  "Thank you for sharing that with me. Remember, it's okay to feel what you're feeling.",
  "I'm here with you. Let's take this one step at a time.",
  "That sounds challenging. You're showing strength by expressing yourself.",
  "I understand. Sometimes just acknowledging our feelings is the first step.",
  "You're not alone in this. I'm here to listen.",
  "Take a deep breath with me. In... and out. You're doing great.",
  "It's okay to not have all the answers right now. Just being present is enough.",
];

class SamsaraTextService {
  private sessionId: string | null = null;
  private chatHistory: { role: 'user' | 'model'; content: string }[] = [];
  private responseIndex = 0;

  /**
   * Get a fallback response when backend is unavailable
   */
  private getFallbackResponse(): string {
    const response = FALLBACK_RESPONSES[this.responseIndex];
    this.responseIndex = (this.responseIndex + 1) % FALLBACK_RESPONSES.length;
    return response;
  }

  /**
   * Send a message and get a response from the backend
   */
  async sendMessage(userMessage: string): Promise<string> {
    // Add user message to local history
    this.chatHistory.push({
      role: 'user',
      content: userMessage,
    });

    try {
      // Call the backend API
      const response = await fetch(`${supabaseUrl}/functions/v1/samsara-chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${supabaseAnonKey}`,
        },
        body: JSON.stringify({
          message: userMessage,
          sessionId: this.sessionId,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.error || `Request failed with status ${response.status}`
        );
      }

      const data = await response.json();

      // Store session ID for conversation continuity
      if (data.sessionId) {
        this.sessionId = data.sessionId;
      }

      const modelResponse = data.response || "I'm here with you. Take a breath.";

      // Add model response to local history
      this.chatHistory.push({
        role: 'model',
        content: modelResponse,
      });

      return modelResponse;
    } catch (error) {
      console.warn('Samsara backend unavailable, using fallback response');

      // Use fallback response when backend is unavailable
      const fallbackResponse = this.getFallbackResponse();

      this.chatHistory.push({
        role: 'model',
        content: fallbackResponse,
      });

      return fallbackResponse;
    }
  }

  /**
   * Reset the conversation history
   */
  resetConversation() {
    this.chatHistory = [];
    this.sessionId = null;
    this.responseIndex = 0;
  }

  /**
   * Get the conversation history as SamsaraMessages
   */
  getConversationHistory(): SamsaraMessage[] {
    return this.chatHistory.map((entry, index) => ({
      id: `msg-${index}`,
      role: entry.role,
      content: entry.content,
      timestamp: Date.now(),
    }));
  }
}

// Export singleton instance
export const samsaraTextService = new SamsaraTextService();
export default samsaraTextService;
