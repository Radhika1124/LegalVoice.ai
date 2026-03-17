import apiClient from '../apiClient';
import tokenStorage from '../utils/tokenStorage';
import { ApiError } from '../apiClient';
import { ApiResponse } from '../types/apiTypes';

export interface UserLoginCredentials {
  email: string;
  password: string;
}

export interface UserRegistrationData {
  username: string;
  email: string;
  password: string;
  full_name: string;
}

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  full_name: string;
  role: string;
  profile_image?: string;
  disabled: boolean;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: UserProfile;
}

class AuthService {
  /**
   * Authenticate user with email and password
   */
  async login(credentials: UserLoginCredentials): Promise<ApiResponse<AuthTokenResponse>> {
    try {
      return await apiClient.login(credentials.email, credentials.password);
    } catch (error) {
      // No need to console.error here as apiClient already logs errors
      throw error;
    }
  }

  /**
   * Register a new user
   */
  async register(userData: UserRegistrationData): Promise<ApiResponse<UserProfile>> {
    try {
      return await apiClient.register(userData);
    } catch (error) {
      throw error;
    }
  }

  /**
   * Logout user and clear auth state
   */
  async logout(): Promise<void> {
    return apiClient.logout();
  }

  /**
   * Get current authenticated user profile
   */
  async getCurrentUser(): Promise<ApiResponse<UserProfile>> {
    try {
      return await apiClient.getCurrentUser();
    } catch (error) {
      throw error;
    }
  }

  /**
   * Request password reset for email
   */
  async forgotPassword(email: string): Promise<ApiResponse<{ message: string }>> {
    try {
      return await apiClient.post<ApiResponse<{ message: string }>>('/users/forgot-password', { email });
    } catch (error) {
      throw error;
    }
  }

  /**
   * Reset password with token
   */
  async resetPassword(token: string, password: string): Promise<ApiResponse<{ message: string }>> {
    try {
      return await apiClient.post<ApiResponse<{ message: string }>>('/users/reset-password', { token, password });
    } catch (error) {
      throw error;
    }
  }

  /**
   * Change password for authenticated user
   */
  async changePassword(currentPassword: string, newPassword: string): Promise<ApiResponse<{ message: string }>> {
    try {
      return await apiClient.post<ApiResponse<{ message: string }>>('/users/change-password', {
        current_password: currentPassword,
        new_password: newPassword,
      });
    } catch (error) {
      throw error;
    }
  }

  /**
   * Verify Firebase ID token
   */
  async verifyFirebaseToken(token: string): Promise<ApiResponse<AuthTokenResponse>> {
    try {
      return await apiClient.verifyFirebaseToken(token);
    } catch (error) {
      throw error;
    }
  }

  /**
   * Check if user is authenticated
   */
  isAuthenticated(): boolean {
    return !!tokenStorage.getToken() && !tokenStorage.isTokenExpired();
  }

  /**
   * Get current auth token
   */
  getToken(): string | null {
    return tokenStorage.getToken();
  }
}

const authService = new AuthService();
export default authService; 