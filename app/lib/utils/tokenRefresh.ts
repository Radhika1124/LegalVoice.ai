import tokenStorage from './tokenStorage';
import apiClient from '../apiClient';
import { auth } from './firebase';

// Time before token expiration when we should refresh (5 minutes)
const REFRESH_THRESHOLD_MS = 5 * 60 * 1000;

// Variable to track if a refresh is already in progress
let refreshInProgress = false;
let refreshPromise: Promise<string | null> | null = null;

/**
 * Check if token needs refreshing and refresh if necessary
 * @returns Promise that resolves to the current valid token
 */
export const ensureValidToken = async (): Promise<string | null> => {
  const currentToken = tokenStorage.getToken();
  
  // No token available
  if (!currentToken) {
    return null;
  }
  
  const expiryTime = tokenStorage.getTokenExpiryTime();
  
  // If token is valid and not close to expiration, return it
  if (expiryTime && expiryTime > (Date.now() + REFRESH_THRESHOLD_MS)) {
    return currentToken;
  }
  
  // Token is close to expiration or expired, refresh it
  return refreshToken(currentToken);
};

/**
 * Refresh the authentication token
 * @param currentToken The current token to refresh
 * @returns Promise that resolves to the new token or null if refresh failed
 */
export const refreshToken = async (currentToken: string): Promise<string | null> => {
  // If a refresh is already in progress, return the promise for that refresh
  if (refreshInProgress && refreshPromise) {
    return refreshPromise;
  }
  
  refreshInProgress = true;
  
  // Create a new promise for the refresh operation
  refreshPromise = new Promise<string | null>(async (resolve) => {
    try {
      // Call the refresh token endpoint
      const response = await apiClient.post<{ access_token: string; token_type: string }>('/auth/refresh', {}, {
        headers: {
          Authorization: `Bearer ${currentToken}`
        }
      });
      
      if (response.access_token) {
        // Store the new token
        tokenStorage.setToken(response.access_token);
        resolve(response.access_token);
      } else {
        // If the response doesn't contain a token, resolve with null
        console.error('Token refresh did not return a valid token');
        tokenStorage.removeToken();
        resolve(null);
      }
    } catch (error) {
      console.error('Error refreshing token:', error);
      // On error, clear the token and resolve with null
      tokenStorage.removeToken();
      resolve(null);
    } finally {
      // Reset the refresh in progress flag
      refreshInProgress = false;
      refreshPromise = null;
    }
  });
  
  return refreshPromise;
};

/**
 * Default refresh window in milliseconds (5 minutes before expiry)
 */
const REFRESH_WINDOW_MS = 5 * 60 * 1000;

/**
 * Set up a timer to refresh the authentication token before it expires
 * Returns a cleanup function to cancel the scheduler
 */
export function setupTokenRefreshScheduler(refreshWindowMs = REFRESH_WINDOW_MS): () => void {
  let timerId: NodeJS.Timeout | null = null;

  // Function to refresh token
  const refreshToken = async () => {
    try {
      const currentUser = auth.currentUser;
      
      if (currentUser) {
        // Force token refresh
        const newToken = await currentUser.getIdToken(true);
        
        // Update token in storage
        tokenStorage.setToken(newToken);
        
        // Set up next refresh
        scheduleNextRefresh();
      }
    } catch (error) {
      console.error('Error refreshing token:', error);
      // If refresh fails, try again in a minute
      timerId = setTimeout(refreshToken, 60 * 1000);
    }
  };

  // Function to schedule next refresh
  const scheduleNextRefresh = () => {
    // Clear any existing timer
    if (timerId) {
      clearTimeout(timerId);
      timerId = null;
    }
    
    const token = tokenStorage.getToken();
    
    if (!token) {
      return;
    }
    
    const expiration = tokenStorage.getTokenExpiration(token);
    
    if (!expiration) {
      return;
    }
    
    // Calculate time until refresh (expiry time - refresh window)
    const refreshTime = expiration - refreshWindowMs - Date.now();
    
    // If token is already close to expiration, refresh immediately
    if (refreshTime <= 0) {
      refreshToken();
      return;
    }
    
    // Otherwise, schedule refresh
    timerId = setTimeout(refreshToken, refreshTime);
  };

  // Start the scheduler
  scheduleNextRefresh();

  // Return cleanup function
  return () => {
    if (timerId) {
      clearTimeout(timerId);
      timerId = null;
    }
  };
}

/**
 * Manually refresh the authentication token
 */
export async function refreshAuthToken(): Promise<string | null> {
  try {
    const currentUser = auth.currentUser;
    
    if (!currentUser) {
      return null;
    }
    
    // Force token refresh
    const newToken = await currentUser.getIdToken(true);
    
    // Update token in storage
    tokenStorage.setToken(newToken);
    
    return newToken;
  } catch (error) {
    console.error('Error manually refreshing token:', error);
    return null;
  }
}

export default {
  ensureValidToken,
  refreshToken,
  setupTokenRefreshScheduler,
  refreshAuthToken
}; 