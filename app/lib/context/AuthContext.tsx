'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import {
  User,
  AuthContextType,
  AuthProviderProps,
  LoginCredentials,
  RegisterCredentials,
  ResetPasswordData,
  UserRole,
  UserProfile
} from '../types/auth';
import { auth } from '../utils/firebase';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  sendPasswordResetEmail as firebaseSendPasswordResetEmail,
  confirmPasswordReset as firebaseConfirmPasswordReset,
  User as FirebaseAuthUser,
  updateProfile
} from 'firebase/auth';
import tokenStorage from '../utils/tokenStorage';
import { setupTokenRefreshScheduler } from '../utils/tokenRefresh';

// Create the context with a default value
export const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  // Fetch user profile from MongoDB
  const fetchUserProfile = useCallback(async (user: User) => {
    try {
      setError(null);
      const response = await fetch(`/api/users?uid=${user.uid}&email=${encodeURIComponent(user.email || '')}&displayName=${encodeURIComponent(user.displayName || '')}`);
      
      if (!response.ok) {
        console.warn(`Failed to fetch user profile: ${response.status} ${response.statusText}`);
        // Use fallback profile if MongoDB fetch fails
        const fallbackProfile: UserProfile = {
          _id: 'fallback-id',
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || user.email?.split('@')[0] || 'User',
          photoURL: user.photoURL || null,
          role: 'user',
          isVerified: false,
          credits: 10,
          subscription: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          lastLogin: new Date().toISOString()
        };
        setProfile(fallbackProfile);
        return;
      }
      
      const data = await response.json();
      
      if (data.user) {
        setProfile(data.user);
      } else {
        console.warn("No user data returned from API");
        // Use fallback profile if no data returned
        const fallbackProfile: UserProfile = {
          _id: 'fallback-id',
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || user.email?.split('@')[0] || 'User',
          photoURL: user.photoURL || null,
          role: 'user',
          isVerified: false,
          credits: 10,
          subscription: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          lastLogin: new Date().toISOString()
        };
        setProfile(fallbackProfile);
      }
    } catch (err) {
      console.error('Error fetching user profile:', err);
      // Use fallback profile on error
      const fallbackProfile: UserProfile = {
        _id: 'fallback-id',
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || user.email?.split('@')[0] || 'User',
        photoURL: user.photoURL || null,
        role: 'user',
        isVerified: false,
        credits: 10,
        subscription: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        lastLogin: new Date().toISOString()
      };
      setProfile(fallbackProfile);
      setError('Failed to fetch user profile. Using local data.');
    }
  }, []);

  // Create user in MongoDB after Firebase Auth
  const createUserInMongoDB = useCallback(async (user: User) => {
    try {
      setError(null);
      const userData = {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        photoURL: user.photoURL,
        createdAt: user.metadata?.creationTime || new Date().toISOString()
      };
      
      const response = await fetch('/api/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(userData),
      });
      
      if (!response.ok) {
        console.warn(`Failed to create user in MongoDB: ${response.status} ${response.statusText}`);
        // Use fallback profile if MongoDB creation fails
        const fallbackProfile: UserProfile = {
          _id: 'fallback-id',
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || user.email?.split('@')[0] || 'User',
          photoURL: user.photoURL || null,
          role: 'user',
          isVerified: false,
          credits: 10,
          subscription: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          lastLogin: new Date().toISOString()
        };
        setProfile(fallbackProfile);
        return;
      }
      
      const data = await response.json();
      
      if (data.user) {
        setProfile(data.user);
      } else {
        console.warn("No user data returned from API");
        // Use fallback profile if no data returned
        const fallbackProfile: UserProfile = {
          _id: 'fallback-id',
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || user.email?.split('@')[0] || 'User',
          photoURL: user.photoURL || null,
          role: 'user',
          isVerified: false,
          credits: 10,
          subscription: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          lastLogin: new Date().toISOString()
        };
        setProfile(fallbackProfile);
      }
    } catch (err) {
      console.error('Error creating user in MongoDB:', err);
      // Use fallback profile on error
      const fallbackProfile: UserProfile = {
        _id: 'fallback-id',
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || user.email?.split('@')[0] || 'User',
        photoURL: user.photoURL || null,
        role: 'user',
        isVerified: false,
        credits: 10,
        subscription: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        lastLogin: new Date().toISOString()
      };
      setProfile(fallbackProfile);
      setError('Failed to save user data. Using local data.');
    }
  }, []);

  // Firebase user to MongoDB user mapping
  const createOrUpdateMongoDBUser = useCallback(async (firebaseUser: FirebaseAuthUser) => {
    try {
      if (!firebaseUser.email) {
        throw new Error('User email is required');
      }

      const token = await firebaseUser.getIdToken();
      
      const response = await fetch('/api/users', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName,
          photoURL: firebaseUser.photoURL,
        })
      });

      if (!response.ok) {
        throw new Error('Failed to create user in MongoDB');
      }

      const { data } = await response.json();
      return data.user;
    } catch (error) {
      console.error('Error creating/updating MongoDB user:', error);
      throw error;
    }
  }, []);

  // Create or update MongoDB user for Google sign in
  const handleGoogleUser = useCallback(async (firebaseUser: FirebaseAuthUser) => {
    try {
      if (!firebaseUser.email) {
        throw new Error('User email is required');
      }

      const token = await firebaseUser.getIdToken();
      
      const response = await fetch('/api/users/google-auth', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName,
          photoURL: firebaseUser.photoURL,
          createdAt: new Date().toISOString()
        })
      });

      if (!response.ok) {
        throw new Error('Failed to process Google user');
      }

      const { data } = await response.json();
      return data.user;
    } catch (error) {
      console.error('Error handling Google user:', error);
      throw error;
    }
  }, []);

  // Fetch user from MongoDB
  const fetchMongoDBUser = useCallback(async (firebaseUser: FirebaseAuthUser) => {
    try {
      const token = await firebaseUser.getIdToken();
      
      const response = await fetch(`/api/users?uid=${firebaseUser.uid}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        console.error('Failed to fetch user from MongoDB:', response.statusText);
        return null;
      }
      
      const { data } = await response.json();
      return data.user;
    } catch (error) {
      console.error('Error fetching MongoDB user:', error);
      return null;
    }
  }, []);

  // Listen for Firebase auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setLoading(true);
      
      if (firebaseUser) {
        // User is signed in
        setUser(firebaseUser);
        
        // Fetch or create user profile in MongoDB
        await fetchUserProfile(firebaseUser);
      } else {
        // User is signed out
        setUser(null);
        setProfile(null);
      }
      
      setLoading(false);
    });
    
    // Cleanup subscription
    return () => unsubscribe();
  }, [fetchUserProfile]);

  // Login with email/password
  const login = async (email: string, password: string) => {
    setLoading(true);
    setError(null);
    
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      
      // Fetch user profile from MongoDB
      await fetchUserProfile(userCredential.user);
      
      router.push('/dashboard');
      return { success: true };
    } catch (err: any) {
      console.error('Login error:', err);
      setError(getAuthErrorMessage(err));
      return { 
        success: false, 
        error: getAuthErrorMessage(err) 
      };
    } finally {
      setLoading(false);
    }
  };

  // Login with Google
  const loginWithGoogle = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const provider = new GoogleAuthProvider();
      const userCredential = await signInWithPopup(auth, provider);
      
      // Check if new user
      const isNewUser = userCredential.user.metadata.creationTime === userCredential.user.metadata.lastSignInTime;
      
      if (isNewUser) {
        // Create user in MongoDB if new
        await createUserInMongoDB(userCredential.user);
      } else {
        // Fetch existing user profile
        await fetchUserProfile(userCredential.user);
      }
      
      router.push('/dashboard');
      return { success: true };
    } catch (err: any) {
      console.error('Google login error:', err);
      setError(getAuthErrorMessage(err));
      return { 
        success: false, 
        error: getAuthErrorMessage(err) 
      };
    } finally {
      setLoading(false);
    }
  };

  // Register new user
  const register = async ({ email, password, displayName }: RegisterCredentials) => {
    setLoading(true);
    setError(null);
    
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      
      // Update display name if provided
      if (displayName) {
        await updateProfile(userCredential.user, {
          displayName: displayName
        });
      }
      
      // Create user in MongoDB
      await createUserInMongoDB(userCredential.user);
      
      router.push('/dashboard');
      return { success: true };
    } catch (err: any) {
      console.error('Registration error:', err);
      setError(getAuthErrorMessage(err));
      return { 
        success: false, 
        error: getAuthErrorMessage(err) 
      };
    } finally {
      setLoading(false);
    }
  };

  // Logout user
  const logout = async () => {
    setError(null);
    
    try {
      await firebaseSignOut(auth);
      router.push('/');
      return { success: true };
    } catch (err: any) {
      console.error('Logout error:', err);
      setError(getAuthErrorMessage(err));
      return { 
        success: false, 
        error: getAuthErrorMessage(err) 
      };
    }
  };

  // Send password reset email
  const sendPasswordResetEmail = useCallback(async (email: string) => {
    await firebaseSendPasswordResetEmail(auth, email);
  }, []);

  // Reset password
  const resetPassword = async (email: string) => {
    setLoading(true);
    setError(null);
    
    try {
      await sendPasswordResetEmail(auth, email);
      return { success: true };
    } catch (err: any) {
      console.error('Password reset error:', err);
      setError(getAuthErrorMessage(err));
      return { 
        success: false, 
        error: getAuthErrorMessage(err) 
      };
    } finally {
      setLoading(false);
    }
  };

  // Confirm password reset
  const confirmPasswordReset = async (oobCode: string, newPassword: string) => {
    setLoading(true);
    setError(null);
    
    try {
      await firebaseConfirmPasswordReset(auth, oobCode, newPassword);
      return { success: true };
    } catch (err: any) {
      console.error('Confirm password reset error:', err);
      setError(getAuthErrorMessage(err));
      return { 
        success: false, 
        error: getAuthErrorMessage(err) 
      };
    } finally {
      setLoading(false);
    }
  };

  // Update user profile
  const updateUserProfile = async (data: Partial<UserProfile>) => {
    setLoading(true);
    setError(null);
    
    try {
      // Ensure we have a user and profile
      if (!user || !profile) {
        throw new Error('User not authenticated');
      }
      
      // Update Firebase profile if applicable
      if (data.displayName || data.photoURL) {
        await updateProfile(user, {
          displayName: data.displayName || user.displayName || '',
          photoURL: data.photoURL || user.photoURL || ''
        });
      }
      
      // Update MongoDB profile
      const response = await fetch(`/api/users/${profile.uid}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });
      
      if (!response.ok) {
        console.warn(`Failed to update user profile: ${response.status} ${response.statusText}`);
        // Use fallback - update local profile only
        setProfile({
          ...profile,
          ...data,
          updatedAt: new Date().toISOString()
        });
        return {
          success: true,
          notice: 'Profile updated locally only. Changes may not persist.'
        };
      }
      
      const result = await response.json();
      
      if (result.user) {
        setProfile(result.user);
      } else {
        // Update local profile if API didn't return updated user
        setProfile({
          ...profile,
          ...data,
          updatedAt: new Date().toISOString()
        });
      }
      
      return { success: true };
    } catch (err: any) {
      console.error('Update profile error:', err);
      setError(getAuthErrorMessage(err));
      return { 
        success: false, 
        error: getAuthErrorMessage(err) 
      };
    } finally {
      setLoading(false);
    }
  };

  // Helper function to get user-friendly auth error messages
  const getAuthErrorMessage = (error: any): string => {
    const errorCode = error.code || '';
    
    switch (errorCode) {
      case 'auth/invalid-email':
        return 'Invalid email address format.';
      case 'auth/user-disabled':
        return 'This account has been disabled.';
      case 'auth/user-not-found':
        return 'No account found with this email.';
      case 'auth/wrong-password':
        return 'Incorrect password.';
      case 'auth/email-already-in-use':
        return 'This email is already in use by another account.';
      case 'auth/weak-password':
        return 'Password is too weak. Please use a stronger password.';
      case 'auth/invalid-credential':
        return 'Invalid login credentials.';
      case 'auth/operation-not-allowed':
        return 'This operation is not allowed.';
      case 'auth/account-exists-with-different-credential':
        return 'An account already exists with the same email but different sign-in credentials.';
      case 'auth/invalid-verification-code':
        return 'Invalid verification code.';
      case 'auth/invalid-verification-id':
        return 'Invalid verification ID.';
      case 'auth/expired-action-code':
        return 'The action code has expired. Please request a new one.';
      case 'auth/popup-closed-by-user':
        return 'Sign-in popup was closed before completing the sign-in.';
      default:
        return error.message || 'An unknown error occurred.';
    }
  };

  // Context value
  const contextValue: AuthContextType = {
    user,
    profile,
    loading,
    error,
    login,
    loginWithGoogle,
    register,
    logout,
    resetPassword,
    confirmPasswordReset,
    updateUserProfile
  };

  // Show loading spinner during initial authentication check
  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center">
        <LoadingSpinner size="large" color="primary" text="Loading authentication..." />
      </div>
    );
  }

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

// Hook to use the auth context
export function useAuthContext(): AuthContextType {
  const context = useContext(AuthContext);
  
  if (!context) {
    throw new Error('useAuthContext must be used within an AuthProvider');
  }
  
  return context;
} 