import axios, { AxiosInstance, AxiosResponse, AxiosError, AxiosRequestConfig } from 'axios';
import tokenStorage from './utils/tokenStorage';
import { ensureValidToken } from './utils/tokenRefresh';
import { ApiResponse } from './types/apiTypes';

// Error class for API errors
export class ApiError extends Error {
  status: number;
  data: any;

  constructor(message: string, status: number, data: any) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

// Generate a CSRF token
const generateCSRFToken = (): string => {
  if (typeof window === 'undefined') return '';
  return Math.random().toString(36).substring(2, 15);
};

// Define API client class
class ApiClient {
  private client: AxiosInstance;
  private baseUrl: string;
  private csrfToken: string;

  constructor() {
    this.baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
    this.csrfToken = generateCSRFToken();
    
    this.client = axios.create({
      baseURL: this.baseUrl,
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': this.csrfToken,
      },
      withCredentials: true,
    });

    // Add response interceptor for error handling
    this.client.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => {
        if (error.response) {
          const status = error.response.status;
          
          // Handle authentication errors
          if (status === 401) {
            const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };
            
            // If this is not a retry and not a login/refresh request
            if (
              !originalRequest._retry && 
              !originalRequest.url?.includes('/token') && 
              !originalRequest.url?.includes('/refresh')
            ) {
              originalRequest._retry = true;
              
              // Try to refresh the token
              const newToken = await ensureValidToken();
              
              // If we got a new token, retry the request
              if (newToken) {
                originalRequest.headers = originalRequest.headers || {};
                originalRequest.headers.Authorization = `Bearer ${newToken}`;
                return this.client(originalRequest);
              }
              
              // Redirect to login if token refresh failed
              if (typeof window !== 'undefined') {
                window.location.href = '/login?session=expired';
              }
            }
          }
          
          throw new ApiError(
            error.message,
            status,
            error.response.data
          );
        }
        throw error;
      }
    );

    // Add request interceptor to include token
    this.client.interceptors.request.use(
      async (config) => {
        // Add CSRF token to all requests
        config.headers['X-CSRF-Token'] = this.csrfToken;
        
        // Only add Authorization header for non-auth endpoints
        if (!config.url?.includes('/token') && !config.url?.includes('/setToken')) {
          const token = await ensureValidToken();
          if (token) {
            config.headers.Authorization = `Bearer ${token}`;
          }
        }
        
        return config;
      },
      (error) => Promise.reject(error)
    );
  }

  // Generic request method
  private async request<T>(
    method: string,
    url: string,
    data?: any,
    options?: any
  ): Promise<T> {
    try {
      const response: AxiosResponse<T> = await this.client.request({
        method,
        url,
        data,
        ...options,
      });
      return response.data;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      if (axios.isAxiosError(error) && error.response) {
        throw new ApiError(
          error.message,
          error.response.status,
          error.response.data
        );
      }
      throw new Error('An unknown error occurred');
    }
  }

  // HTTP methods
  async get<T>(url: string, options?: any): Promise<T> {
    return this.request<T>('GET', url, undefined, options);
  }

  async post<T>(url: string, data?: any, options?: any): Promise<T> {
    return this.request<T>('POST', url, data, options);
  }

  async put<T>(url: string, data?: any, options?: any): Promise<T> {
    return this.request<T>('PUT', url, data, options);
  }

  async patch<T>(url: string, data?: any, options?: any): Promise<T> {
    return this.request<T>('PATCH', url, data, options);
  }

  async delete<T>(url: string, options?: any): Promise<T> {
    return this.request<T>('DELETE', url, undefined, options);
  }

  // File upload method
  async uploadFile<T>(
    url: string,
    file: File,
    onProgress?: (percentage: number) => void,
    additionalData?: Record<string, any>
  ): Promise<T> {
    const formData = new FormData();
    formData.append('file', file);

    if (additionalData) {
      Object.entries(additionalData).forEach(([key, value]) => {
        formData.append(key, value);
      });
    }

    const config = {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent: any) => {
        if (onProgress) {
          const percentCompleted = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          );
          onProgress(percentCompleted);
        }
      },
    };

    return this.request<T>('POST', url, formData, config);
  }

  // Authentication methods
  async login(email: string, password: string): Promise<ApiResponse<{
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
  }>> {
    const response = await this.post<ApiResponse<{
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
    }>>('/token', { username: email, password });
    
    if (response.status === 'success' && response.data?.access_token) {
      tokenStorage.setToken(response.data.access_token);
    }
    
    return response;
  }

  async register(userData: {
    username: string;
    email: string;
    password: string;
    full_name: string;
  }): Promise<ApiResponse<{
    id: string;
    username: string;
    email: string;
    full_name: string;
  }>> {
    return this.post<ApiResponse<{
      id: string;
      username: string;
      email: string;
      full_name: string;
    }>>('/users/register', userData);
  }

  async logout(): Promise<void> {
    try {
      // Call the backend logout endpoint to invalidate the token
      await this.post('/auth/logout');
    } catch (error) {
      console.error('Error during logout:', error);
    } finally {
      // Always clear local token storage
      tokenStorage.removeToken();
    }
  }

  async getCurrentUser(): Promise<ApiResponse<{
    id: string;
    username: string;
    email: string;
    full_name: string;
    role: string;
    profile_image?: string;
    disabled: boolean;
  }>> {
    return this.get<ApiResponse<{
      id: string;
      username: string;
      email: string;
      full_name: string;
      role: string;
      profile_image?: string;
      disabled: boolean;
    }>>('/users/me');
  }

  // Firebase token verification
  async verifyFirebaseToken(token: string): Promise<ApiResponse<{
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
  }>> {
    const response = await this.post<ApiResponse<{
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
    }>>('/firebase/verify-token', { token });
    
    if (response.status === 'success' && response.data?.access_token) {
      tokenStorage.setToken(response.data.access_token);
    }
    
    return response;
  }
}

// Export a singleton instance
const apiClient = new ApiClient();
export default apiClient; 