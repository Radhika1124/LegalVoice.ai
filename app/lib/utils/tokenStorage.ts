/**
 * Utility for managing authentication tokens securely in the client
 */

// Key for storing the auth token
const TOKEN_KEY = 'auth_token';

/**
 * Store a token in localStorage
 */
const setToken = (token: string): void => {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(TOKEN_KEY, token);
  }
};

/**
 * Get the stored token
 */
const getToken = (): string | null => {
  if (typeof window !== 'undefined') {
    return window.localStorage.getItem(TOKEN_KEY);
  }
  return null;
};

/**
 * Remove the stored token
 */
const removeToken = (): void => {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(TOKEN_KEY);
  }
};

/**
 * Check if a token exists
 */
const hasToken = (): boolean => {
  return !!getToken();
};

/**
 * Parse token to get expiration time
 */
const getTokenExpiration = (token: string): number | null => {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = JSON.parse(atob(base64));
    
    if (jsonPayload.exp) {
      return jsonPayload.exp * 1000; // Convert to milliseconds
    }
    
    return null;
  } catch (error) {
    console.error('Error parsing token:', error);
    return null;
  }
};

/**
 * Check if the current token is expired
 */
const isTokenExpired = (): boolean => {
  const token = getToken();
  
  if (!token) {
    return true;
  }
  
  const expiration = getTokenExpiration(token);
  
  if (!expiration) {
    return true;
  }
  
  return Date.now() >= expiration;
};

const tokenStorage = {
  setToken,
  getToken,
  removeToken,
  hasToken,
  getTokenExpiration,
  isTokenExpired
};

export default tokenStorage; 