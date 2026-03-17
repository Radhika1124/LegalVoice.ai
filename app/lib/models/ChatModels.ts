/**
 * Types for chat session and messages
 */

export interface ChatSessionModel {
  _id?: string;
  userId: string;
  title: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MessageModel {
  _id?: string;
  sessionId: string;
  userId: string;
  sender: 'user' | 'assistant';
  message: string;
  attachments?: {
    fileId: string;
    name: string;
    type: string;
    url: string;
  }[];
  createdAt: Date;
}

export interface ChatMetadata {
  country: string;
  language: string;
  suggestedDocument?: {
    type: string;
    confidence: number;
  } | null;
} 