import { Injectable } from '@nestjs/common';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

interface Session {
  id: string;
  topic?: string;
  createdAt: string;
  rollingSummary?: string;
  messages: Message[];
}

@Injectable()
export class ConversationsService {
  private sessions: Map<string, Session> = new Map();

  createSession(topic?: string) {
    const session: Session = {
      id: `session_${Date.now()}`,
      topic,
      createdAt: new Date().toISOString(),
      messages: [],
    };
    this.sessions.set(session.id, session);
    return { id: session.id };
  }

  addMessage(sessionId: string, role: 'user' | 'assistant', content: string) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error('Session not found');
    }

    const message: Message = {
      id: `msg_${Date.now()}`,
      role,
      content,
      timestamp: new Date().toISOString(),
    };

    session.messages.push(message);
    this.sessions.set(sessionId, session);
    return { success: true };
  }

  getSession(sessionId: string) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error('Session not found');
    }
    return session;
  }

  summarizeSession(sessionId: string) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error('Session not found');
    }

    // Mock summary generation
    session.rollingSummary = `Session about ${session.topic || 'general topics'} with ${session.messages.length} messages`;
    this.sessions.set(sessionId, session);
    return { success: true };
  }

  getSessions(limit?: number) {
    const sessions = Array.from(this.sessions.values())
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    
    return limit ? sessions.slice(0, limit) : sessions;
  }
}
