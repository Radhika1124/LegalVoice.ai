'use client';

import { jwtDecode } from 'jwt-decode';
import axios from 'axios';

/**
 * Checks if a JWT token is expired or about to expire
 * @param token The JWT token to check
 * @param bufferTime Time in seconds before expiration to consider the token as expired (default: 300s = 5min)
 * @returns boolean indicating whether the token is expired or about to expire
 */
export const isTokenExpired = (token: string, bufferTime = 300): boolean => {
  try {
    const decoded = jwtDecode<{ exp: number }>(token);
    const currentTime = Math.floor(Date.now() / 1000);
    
    // Check if token is expired or will expire within buffer time
    return !decoded.exp || decoded.exp < currentTime + bufferTime;
  } catch (error) {
    console.error('Error decoding token:', error);
    return true; // Consider invalid tokens as expired
  }
};

/**
 * Refreshes the authentication token by calling the API
 * @returns Promise that resolves when the token is refreshed
 */
export const refreshToken = async (): Promise<boolean> => {
  try {
    // Call the refresh token endpoint
    const response = await fetch('/api/auth/refresh', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
    });
    
    if (!response.ok) {
      throw new Error('Failed to refresh token');
    }
    
    const data = await response.json();
    
    // Update localStorage with the new token if it was returned
    if (data.success && data.token) {
      localStorage.setItem('authToken', data.token);
      // Update axios default headers
      axios.defaults.headers.common['Authorization'] = `Bearer ${data.token}`;
    }
    
    return data.success;
  } catch (error) {
    console.error('Error refreshing token:', error);
    return false;
  }
};

/**
 * Sets up a periodic check to refresh the auth token before it expires
 */
export const handleTokenExpiration = (): void => {
  // Initial check
  checkAndRefreshToken();
  
  // Set up interval to check every 5 minutes
  setInterval(checkAndRefreshToken, 5 * 60 * 1000);
  
  // Set up axios interceptors for automatic token refresh on 401 errors
  setupAxiosInterceptors();
  
  console.log('Token expiration handler initialized');
};

/**
 * Helper function to check and refresh token if needed
 */
const checkAndRefreshToken = async (): Promise<void> => {
  try {
    // Get the token from localStorage
    const token = localStorage.getItem('authToken');
    
    if (!token) {
      return; // No token to refresh
    }
    
    // Check if token is expired or about to expire
    if (isTokenExpired(token)) {
      console.log('Token is expired or about to expire, refreshing...');
      const success = await refreshToken();
      
      if (!success) {
        console.warn('Token refresh failed, user may need to re-authenticate');
        // You might want to redirect to login or show a notification
      }
    }
  } catch (error) {
    console.error('Error in token refresh check:', error);
  }
};

/**
 * Utility to set up axios interceptors for handling token expiration
 */
export const setupAxiosInterceptors = (): void => {
  // Response interceptor to handle 401 errors
  axios.interceptors.response.use(
    (response) => response,
    async (error) => {
      const originalRequest = error.config;
      
      // If error is 401 and we haven't tried to refresh the token yet
      if (error.response?.status === 401 && !originalRequest._retry) {
        originalRequest._retry = true;
        
        try {
          // Try to refresh the token
          const refreshed = await refreshToken();
          
          if (refreshed) {
            // Update the Authorization header with the new token
            const newToken = localStorage.getItem('authToken');
            if (newToken) {
              originalRequest.headers['Authorization'] = `Bearer ${newToken}`;
            }
            
            // Retry the original request
            return axios(originalRequest);
          }
        } catch (refreshError) {
          console.error('Error refreshing token in interceptor:', refreshError);
        }
      }
      
      return Promise.reject(error);
    }
  );
}; 