/**
 * Standard API response types for consistent handling of API responses
 */

// Base API Response interface
export interface ApiResponse<T = any> {
  status: 'success' | 'error' | 'warning' | 'info';
  message?: string;
  data?: T;
  errors?: ApiError[];
  statusCode?: number;
  timestamp?: string;
  meta?: PaginationMeta;
}

// API Error interface
export interface ApiError {
  code?: string;
  field?: string;
  message: string;
}

// Pagination metadata
export interface PaginationMeta {
  page: number;
  perPage: number;
  totalPages: number;
  totalItems: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

// Paginated API Response interface
export interface PaginatedApiResponse<T = any> extends Omit<ApiResponse<T[]>, 'data'> {
  data?: T[];
  meta: PaginationMeta;
}

// API Status interface used for health checks
export interface ApiStatus {
  status: 'operational' | 'degraded_performance' | 'partial_outage' | 'major_outage';
  message: string;
  uptime: number;
  timestamp: string;
  version: string;
}

// Authentication Responses
export interface LoginResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: {
    id: string;
    username: string;
    email: string;
    full_name: string;
    role: string;
  };
}

export interface RegisterResponse {
  message: string;
  user: {
    id: string;
    username: string;
    email: string;
    full_name: string;
  };
}

// Error Response Types
export interface ValidationErrorDetail {
  loc: (string | number)[];
  msg: string;
  type: string;
}

export interface ValidationError {
  detail: ValidationErrorDetail[];
}

// HTTP Methods Type
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

// Helper functions to create standard responses
export const createSuccessResponse = <T>(data: T, message?: string): ApiResponse<T> => ({
  status: 'success',
  data,
  message
});

export const createErrorResponse = (
  code: string,
  message: string,
  details?: any
): ApiResponse => ({
  status: 'error',
  error: {
    code,
    message,
    details
  }
});

export const createPaginatedResponse = <T>(
  data: T[],
  meta: PaginationMeta,
  message?: string
): PaginatedApiResponse<T> => ({
  status: 'success',
  data,
  meta,
  message
});

// User Data Types
export interface User {
  _id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  profileImageUrl?: string;
  createdAt: string;
  updatedAt: string;
  emailVerified: boolean;
  phone?: string;
  address?: UserAddress;
  subscription?: Subscription;
  credits: number;
}

export type UserRole = 'user' | 'admin' | 'lawyer';

export interface UserAddress {
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
}

// Authentication Types
export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

// Subscription Types
export interface Subscription {
  _id: string;
  planId: string;
  status: SubscriptionStatus;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  createdAt: string;
  updatedAt: string;
}

export type SubscriptionStatus = 'active' | 'canceled' | 'past_due' | 'unpaid' | 'trialing';

export interface SubscriptionPlan {
  _id: string;
  name: string;
  description: string;
  price: number;
  interval: 'month' | 'year';
  features: string[];
  creditsPerMonth: number;
  isActive: boolean;
}

// Payment Types
export interface PaymentMethod {
  _id: string;
  type: 'card' | 'bank_account';
  brand?: string;
  last4: string;
  expMonth?: number;
  expYear?: number;
  isDefault: boolean;
  bankName?: string;
  createdAt: string;
}

export interface Invoice {
  _id: string;
  amount: number;
  status: 'paid' | 'unpaid' | 'canceled';
  date: string;
  dueDate: string;
  paidAt?: string;
  description: string;
  items: InvoiceItem[];
  pdf?: string;
}

export interface InvoiceItem {
  description: string;
  amount: number;
  quantity: number;
}

// Document Types
export interface Document {
  _id: string;
  userId: string;
  title: string;
  description?: string;
  type: DocumentType;
  status: DocumentStatus;
  content?: string;
  fileUrl?: string;
  size?: number;
  createdAt: string;
  updatedAt: string;
  tags?: string[];
  sharedWith?: string[];
}

export type DocumentType = 'contract' | 'agreement' | 'letter' | 'form' | 'other';
export type DocumentStatus = 'draft' | 'final' | 'archived' | 'shared';

// Chat Types
export interface ChatMessage {
  _id: string;
  userId: string;
  content: string;
  role: 'user' | 'assistant' | 'system';
  timestamp: string;
  conversationId: string;
}

export interface ChatConversation {
  _id: string;
  userId: string;
  title: string;
  lastMessagePreview: string;
  updatedAt: string;
  createdAt: string;
}

// Research Types
export interface ResearchQuery {
  _id: string;
  userId: string;
  query: string;
  timestamp: string;
}

export interface ResearchResult {
  _id: string;
  queryId: string;
  title: string;
  snippet: string;
  url: string;
  source: string;
  relevanceScore: number;
  timestamp: string;
}

// Appointment Types
export interface Appointment {
  _id: string;
  userId: string;
  lawyerId?: string;
  title: string;
  description?: string;
  date: string;
  duration: number;
  status: AppointmentStatus;
  type: AppointmentType;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type AppointmentStatus = 'scheduled' | 'completed' | 'canceled' | 'rescheduled';
export type AppointmentType = 'consultation' | 'review' | 'followup'; 