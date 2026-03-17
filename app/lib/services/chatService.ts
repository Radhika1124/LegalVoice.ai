import apiClient from '../apiClient';

export interface ChatMessage {
  content: string;
  role: 'user' | 'assistant';
  timestamp: string;
  metadata?: any;
}

export interface ChatContext {
  language: string;
  userCredits: number;
  currentTopic?: string;
  documentType?: string;
  formType?: string;
  history?: ChatMessage[];
}

export interface ChatResponse {
  message: string;
  type: string;
  metadata: {
    documentType?: string;
    formFields?: any;
    legalTopic?: string;
    references?: string[];
    confidence?: number;
    source?: string;
    suggestedActions?: Array<{
      type: string;
      label: string;
      action: () => void;
    }>;
  };
  context: ChatContext;
}

class ChatService {
  async sendMessage(
    message: string,
    language: string = 'en',
    context: ChatContext = { language: 'en', userCredits: 0 }
  ): Promise<ChatResponse> {
    try {
      // Get user ID from stored profile or default to empty
      const userId = typeof window !== 'undefined' ? 
        JSON.parse(localStorage.getItem('userProfile') || '{}')?.id || '' : '';

      return await apiClient.post<ChatResponse>('/chat', {
        message,
        language,
        userId,
        context
      });
    } catch (error) {
      console.error('Send message error:', error);
      throw error;
    }
  }

  async getConversationHistory(): Promise<ChatMessage[]> {
    try {
      return await apiClient.get<ChatMessage[]>('/chat/history');
    } catch (error) {
      console.error('Get conversation history error:', error);
      throw error;
    }
  }

  async clearConversationHistory(): Promise<{ message: string }> {
    try {
      return await apiClient.delete<{ message: string }>('/chat/history');
    } catch (error) {
      console.error('Clear conversation history error:', error);
      throw error;
    }
  }

  async getChatSessions(): Promise<any[]> {
    try {
      return await apiClient.get<any[]>('/chat/sessions');
    } catch (error) {
      console.error('Get chat sessions error:', error);
      throw error;
    }
  }

  async getChatSession(sessionId: string): Promise<{
    id: string;
    title: string;
    messages: ChatMessage[];
    created_at: string;
  }> {
    try {
      return await apiClient.get(`/chat/sessions/${sessionId}`);
    } catch (error) {
      console.error('Get chat session error:', error);
      throw error;
    }
  }

  async createChatSession(title: string): Promise<{ id: string }> {
    try {
      return await apiClient.post('/chat/sessions', { title });
    } catch (error) {
      console.error('Create chat session error:', error);
      throw error;
    }
  }

  async deleteChatSession(sessionId: string): Promise<{ message: string }> {
    try {
      return await apiClient.delete(`/chat/sessions/${sessionId}`);
    } catch (error) {
      console.error('Delete chat session error:', error);
      throw error;
    }
  }
}

const chatService = new ChatService();
export default chatService; 