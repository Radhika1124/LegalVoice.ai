import { getApps, initializeApp, cert, App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

// Firebase Admin SDK singleton
let firebaseAdminApp: App | undefined;

/**
 * Initialize Firebase Admin SDK if not already initialized
 */
export function getFirebaseAdmin() {
  if (firebaseAdminApp) {
    return firebaseAdminApp;
  }
  
  const apps = getApps();
  
  if (apps.length === 0) {
    try {
      // Check if we're using service account or default credentials      
      if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
        // Using service account JSON file
        firebaseAdminApp = initializeApp({
          credential: cert(process.env.FIREBASE_SERVICE_ACCOUNT_KEY),
        });
      } else {
        // Using default app configuration (works for deployment environments)
        firebaseAdminApp = initializeApp({
          projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
        });
      }
      
      console.log('Firebase Admin SDK initialized');
    } catch (error) {
      console.error('Firebase Admin SDK initialization error:', error);
      throw error;
    }
  } else {
    firebaseAdminApp = apps[0];
  }
  
  return firebaseAdminApp;
}

/**
 * Get Firebase Auth instance
 */
export function getFirebaseAuth() {
  const app = getFirebaseAdmin();
  return getAuth(app);
}

/**
 * Get Firebase Firestore instance
 */
export function getFirebaseFirestore() {
  const app = getFirebaseAdmin();
  return getFirestore(app);
}

/**
 * Verify Firebase auth token
 * @param token - The ID token to verify
 * @returns The decoded token
 */
export async function verifyIdToken(token: string) {
  const auth = getFirebaseAuth();
  try {
    const decodedToken = await auth.verifyIdToken(token);
    return decodedToken;
  } catch (error) {
    console.error('Error verifying ID token:', error);
    throw error;
  }
}

/**
 * Get user by UID
 * @param uid - The user ID
 * @returns The user record
 */
export async function getUserByUID(uid: string) {
  const auth = getFirebaseAuth();
  try {
    const userRecord = await auth.getUser(uid);
    return userRecord;
  } catch (error) {
    console.error('Error fetching user by UID:', error);
    throw error;
  }
}

/**
 * Create a custom token for a user
 * @param uid - The user ID
 * @param additionalClaims - Additional claims to include in the token
 * @returns A custom token
 */
export async function createCustomToken(uid: string, additionalClaims?: Record<string, any>) {
  const auth = getFirebaseAuth();
  try {
    const customToken = await auth.createCustomToken(uid, additionalClaims);
    return customToken;
  } catch (error) {
    console.error('Error creating custom token:', error);
    throw error;
  }
} 