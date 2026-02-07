/**
 * useSamsaraText Hook
 *
 * React hook for text-to-text interaction with Samsara AI
 */
import { useState, useCallback } from 'react';
import { SessionStatus, SamsaraMessage, SamsaraTextState } from './types';
import { samsaraTextService } from './samsaraTextService';

export interface UseSamsaraTextReturn {
  state: SamsaraTextState;
  sendMessage: (message: string) => Promise<void>;
  resetConversation: () => void;
}

export const useSamsaraText = (): UseSamsaraTextReturn => {
  const [state, setState] = useState<SamsaraTextState>({
    status: SessionStatus.IDLE,
    messages: [],
    isTyping: false,
    error: null,
  });

  const sendMessage = useCallback(async (message: string) => {
    if (!message.trim()) return;

    // Add user message immediately
    const userMessage: SamsaraMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: message.trim(),
      timestamp: Date.now(),
    };

    setState((prev) => ({
      ...prev,
      status: SessionStatus.ACTIVE,
      messages: [...prev.messages, userMessage],
      isTyping: true,
      error: null,
    }));

    try {
      // Get AI response
      const response = await samsaraTextService.sendMessage(message.trim());

      // Add model response
      const modelMessage: SamsaraMessage = {
        id: `model-${Date.now()}`,
        role: 'model',
        content: response,
        timestamp: Date.now(),
      };

      setState((prev) => ({
        ...prev,
        messages: [...prev.messages, modelMessage],
        isTyping: false,
      }));
    } catch (error) {
      console.error('Error sending message:', error);
      setState((prev) => ({
        ...prev,
        status: SessionStatus.ERROR,
        isTyping: false,
        error: error instanceof Error ? error.message : 'Failed to get response',
      }));
    }
  }, []);

  const resetConversation = useCallback(() => {
    samsaraTextService.resetConversation();
    setState({
      status: SessionStatus.IDLE,
      messages: [],
      isTyping: false,
      error: null,
    });
  }, []);

  return {
    state,
    sendMessage,
    resetConversation,
  };
};

export default useSamsaraText;
