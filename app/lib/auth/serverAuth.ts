import { NextRequest } from 'next/server';
import { auth } from 'firebase-admin';
import { getApp } from 'firebase-admin/app';
import { initializeFirebaseAdmin } from '../firebase-admin';

// Ensure Firebase Admin is initialized
try {
  getApp();
} catch (error) {
  initializeFirebaseAdmin();
}

/**
 * Get the user from the request using Firebase token
 * @param request The Next.js request object
 * @returns The user object or null if not authenticated
 */
export async function getUserFromRequest(request: NextRequest) {
  try {
    // Extract the Authorization header
    const authHeader = request.headers.get('Authorization');
    
    // If no auth header is present, check for session cookie
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      const sessionCookie = request.cookies.get('session')?.value;
      
      if (!sessionCookie) {
        return null;
      }
      
      // Verify the session cookie
      const decodedClaims = await auth().verifySessionCookie(sessionCookie, true);
      return {
        uid: decodedClaims.uid,
        email: decodedClaims.email || '',
        name: decodedClaims.name || '',
        role: decodedClaims.role || 'user'
      };
    }
    
    // Extract the token from the Authorization header
    const token = authHeader.split('Bearer ')[1];
    
    if (!token) {
      return null;
    }
    
    // Verify the Firebase ID token
    try {
      const decodedToken = await auth().verifyIdToken(token);
      
      return {
        uid: decodedToken.uid,
        email: decodedToken.email || '',
        name: decodedToken.name || '',
        role: decodedToken.role || 'user'
      };
    } catch (error: any) {
      // Check if token is expired
      if (error.code === 'auth/id-token-expired') {
        console.log('Firebase token expired. User needs to re-authenticate.');
        // Return null so the client can handle re-authentication
        // It's better to handle this on the client side rather than trying to refresh here
        return null;
      }
      
      // Other authentication errors
      console.error('Firebase token verification error:', error);
      return null;
    }
  } catch (error) {
    console.error('Error in authentication process:', error);
    return null;
  }
} 