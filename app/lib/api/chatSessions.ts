'use client';

import { useState } from 'react';

/**
 * Get chat sessions from the API
 * Note: This will send X-Refresh-Token header to trigger session refresh if needed
 */
export async function getChatSessions() {
  try {
    const response = await fetch('/api/chat/sessions', {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'X-Refresh-Token': 'true'
      }
    });
    
    if (!response.ok) {
      console.error('Failed to fetch chat sessions:', response.statusText);
      return { success: false, data: { sessions: [] } };
    }
    
    const data = await response.json();
    console.log(`Fetched ${data.data.sessions.length} chat sessions`);
    return data;
  } catch (error) {
    console.error('Error fetching chat sessions:', error);
    return { success: false, data: { sessions: [] } };
  }
}

/**
 * Create a new chat session
 * Note: This will send X-Refresh-Token header to trigger session refresh if needed
 */
export async function createChatSession(title: string = 'New Conversation') {
  try {
    const response = await fetch('/api/chat/sessions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Refresh-Token': 'true'
      },
      body: JSON.stringify({ title })
    });
    
    if (!response.ok) {
      console.error('Failed to create chat session:', response.statusText);
      return { success: false };
    }
    
    const data = await response.json();
    console.log(`Created chat session with ID: ${data.data.sessionId}`);
    return data;
  } catch (error) {
    console.error('Error creating chat session:', error);
    return { success: false };
  }
}

/**
 * Hook for using chat sessions
 * Provides methods to fetch and create sessions
 */
export function useChatSessions() {
  const [loading, setLoading] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [error, setError] = useState<string | null>(null);
  
  // Fetch chat sessions with optional refresh
  const fetchSessions = async (forceRefresh = true) => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch('/api/chat/sessions', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          ...(forceRefresh && { 'X-Refresh-Token': 'true' })
        }
      });
      
      if (!response.ok) {
        throw new Error(`Failed to fetch sessions: ${response.statusText}`);
      }
      
      const data = await response.json();
      setSessions(data.data.sessions);
      return data.data.sessions;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      console.error('Error fetching sessions:', errorMessage);
      return [];
    } finally {
      setLoading(false);
    }
  };
  
  // Create a new chat session
  const createSession = async (title: string = 'New Conversation') => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch('/api/chat/sessions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Refresh-Token': 'true'
        },
        body: JSON.stringify({ title })
      });
      
      if (!response.ok) {
        throw new Error(`Failed to create session: ${response.statusText}`);
      }
      
      const data = await response.json();
      
      // Refresh the sessions list
      await fetchSessions(false);
      
      return data.data.sessionId;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      console.error('Error creating session:', errorMessage);
      return null;
    } finally {
      setLoading(false);
    }
  };
  
  return {
    sessions,
    loading,
    error,
    fetchSessions,
    createSession,
    // Also expose non-state versions for direct use
    getChatSessions,
    createChatSession
  };
} 