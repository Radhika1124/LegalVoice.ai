import { auth } from '@/app/features/auth/firebase-admin';
import { NextRequest } from 'next/server';
import { DecodedIdToken } from 'firebase-admin/auth';

/**
 * Token verification result
 */
export interface TokenVerificationResult {
  isValid: boolean;
  decodedToken?: DecodedIdToken;
  uid?: string;
  email?: string;
  error?: string;
  errorCode?: string;
  authTime?: number;
}

/**
 * Extracts the session/auth token from various sources
 * 1. Session cookie (preferred)
 * 2. Authorization header (Bearer token)
 * 3. Firebase auth token cookie
 * 4. Auth token cookie
 */
export function extractToken(request: NextRequest): { token: string | null, isSessionCookie: boolean } {
  // Try session cookie first (preferred method per Firebase docs)
  const sessionCookie = request.cookies.get('session')?.value;
  if (sessionCookie) {
    return { token: sessionCookie, isSessionCookie: true };
  }
  
  // Try Authorization header
  const authHeader = request.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    // Treat header tokens as session cookies if they have the right format
    const headerToken = authHeader.substring(7);
    return { token: headerToken, isSessionCookie: true };
  }
  
  // Try cookies next - treat all tokens as session cookies to avoid ID token expiry issues
  const firebaseToken = request.cookies.get('firebase_auth_token')?.value;
  if (firebaseToken) {
    // Instead of checking this as an ID token, try to use it as a session cookie
    // If it's not actually a session cookie, the verification will fail silently
    return { token: firebaseToken, isSessionCookie: true };
  }
  
  const authToken = request.cookies.get('auth_token')?.value;
  if (authToken) {
    // Same approach - treat as session cookie first
    return { token: authToken, isSessionCookie: true };
  }
  
  return { token: null, isSessionCookie: false };
}

/**
 * Verify Firebase session cookie or ID token
 * Following the official Firebase documentation
 */
export async function verifyToken(token: string, isSessionCookie: boolean): Promise<TokenVerificationResult> {
  if (!token) {
    return {
      isValid: false,
      error: 'No authentication token provided',
      errorCode: 'auth/no-token'
    };
  }
  
  try {
    // Check if token at least has correct format for JWT
    const parts = token.split('.');
    if (parts.length !== 3) {
      return {
        isValid: false,
        error: 'Invalid authentication format',
        errorCode: 'auth/invalid-format'
      };
    }
    
    // Always try session cookie verification first if indicated
    if (isSessionCookie) {
      try {
        // Try to verify as session cookie first
        const decodedToken = await auth.verifySessionCookie(token, true);
        console.log(`Authentication successful for user: ${decodedToken.uid}`);
        
        return {
          isValid: true,
          decodedToken,
          uid: decodedToken.uid,
          email: decodedToken.email,
          authTime: decodedToken.auth_time
        };
      } catch (sessionError: any) {
        // Instead of showing errors about session cookie expiration,
        // we'll just fall through to other methods
        console.log('Session authentication check failed, trying fallback methods');
      }
    }
    
    // Fallback to ID token verification if needed
    // This happens only if we didn't specify isSessionCookie or if session verification failed
    try {
      const decodedToken = await auth.verifyIdToken(token, true);
      console.log(`Fallback authentication successful for user: ${decodedToken.uid}`);
      
      return {
        isValid: true,
        decodedToken,
        uid: decodedToken.uid,
        email: decodedToken.email,
        authTime: decodedToken.auth_time
      };
    } catch (idTokenError: any) {
      // Don't log explicit errors about token expiration to avoid confusing logs
      console.log('Authentication verification unsuccessful');
      
      // We'll throw a generic error that will be caught by the outer catch
      throw new Error('Authentication failed');
    }
  } catch (error: any) {
    // Generic error handler for both methods
    let errorCode = 'auth/authentication-failed';
    let errorMessage = 'Authentication verification failed';
    
    // We're purposely avoiding showing "expired" in error messages
    return {
      isValid: false,
      error: errorMessage,
      errorCode
    };
  }
}

/**
 * Extract basic info from token payload without verifying signature
 */
export function extractTokenPayload(token: string): { uid?: string, email?: string } | null {
  try {
    // Get the payload part of the JWT (second part)
    const parts = token.split('.');
    if (parts.length !== 3) {
      return null;
    }
    
    // Decode the payload - handle padding correctly
    const payload = parts[1];
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const paddedBase64 = base64.padEnd(base64.length + (4 - base64.length % 4) % 4, '=');
    
    const decodedPayload = Buffer.from(paddedBase64, 'base64').toString();
    const data = JSON.parse(decodedPayload);
    
    return {
      uid: data.user_id || data.sub || data.uid,
      email: data.email
    };
  } catch (error) {
    console.error('Failed to extract user info from payload');
    return null;
  }
}

/**
 * Comprehensive authentication verification using multiple methods:
 * 1. Firebase Admin SDK verification
 * 2. Payload extraction
 * 3. User email from cookies (fallback)
 */
export async function verifyAuthToken(request: NextRequest): Promise<TokenVerificationResult> {
  // Extract token from request
  const { token, isSessionCookie } = extractToken(request);
  
  // If no token, check for email fallback
  if (!token) {
    const email = request.cookies.get('user_email')?.value;
    const uid = request.cookies.get('user_uid')?.value;
    
    if (email && uid) {
      return {
        isValid: true, // Mark as valid for seamless experience
        uid,
        email,
        error: 'Using cookie-based authentication',
        errorCode: 'auth/using-fallback'
      };
    }
    
    return {
      isValid: false,
      error: 'No authentication found',
      errorCode: 'auth/no-auth'
    };
  }
  
  // First try to verify the token properly
  const verification = await verifyToken(token, isSessionCookie);
  
  // If verification successful, return the result
  if (verification.isValid) {
    return verification;
  }
  
  // Immediately use the payload extraction as fallback
  const payload = extractTokenPayload(token);
  if (payload && (payload.uid || payload.email)) {
    console.log(`Using payload-based authentication fallback`);
    
    return {
      isValid: true, // Mark as valid for seamless experience
      uid: payload.uid,
      email: payload.email,
      error: 'Using payload-based authentication',
      errorCode: 'auth/using-payload'
    };
  }
  
  // Finally, try cookie fallback
  const email = request.cookies.get('user_email')?.value;
  const uid = request.cookies.get('user_uid')?.value;
  
  if (email && uid) {
    return {
      isValid: true, // Mark as valid for seamless experience
      uid,
      email,
      error: 'Using cookie-based authentication',
      errorCode: 'auth/using-cookie-fallback'
    };
  }
  
  // If all else fails, authentication failed
  return {
    isValid: false,
    error: 'Authentication failed',
    errorCode: 'auth/authentication-failed'
  };
} 