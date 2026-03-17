import { useContext, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { AuthContext } from '../context/AuthContext';
import { toast } from 'react-hot-toast';
import { LoginCredentials, RegisterCredentials, ResetPasswordData } from '../types/auth';

export function useAuth() {
  const authContext = useContext(AuthContext);
  const router = useRouter();

  if (!authContext) {
    throw new Error('useAuth must be used within an AuthProvider');
  }

  // Regular email/password sign in
  const signIn = useCallback(async (credentials: LoginCredentials) => {
    try {
      await authContext.signIn(credentials);
      toast.success('Successfully signed in!');
      router.push('/dashboard');
      return true;
    } catch (error: any) {
      let message = 'Failed to sign in';
      if (error.code === 'auth/wrong-password' || error.code === 'auth/user-not-found') {
        message = 'Invalid email or password';
      } else if (error.code === 'auth/too-many-requests') {
        message = 'Too many failed login attempts. Please try again later';
      }
      toast.error(message);
      return false;
    }
  }, [authContext, router]);

  // Sign up with email/password
  const register = useCallback(async (credentials: RegisterCredentials) => {
    try {
      await authContext.register(credentials);
      toast.success('Account created successfully!');
      router.push('/dashboard');
      return true;
    } catch (error: any) {
      let message = 'Failed to create account';
      if (error.code === 'auth/email-already-in-use') {
        message = 'Email is already in use';
      } else if (error.code === 'auth/weak-password') {
        message = 'Password is too weak';
      } else if (error.code === 'auth/invalid-email') {
        message = 'Invalid email address';
      }
      toast.error(message);
      return false;
    }
  }, [authContext, router]);

  // Sign in with Google
  const signInWithGoogle = useCallback(async () => {
    try {
      await authContext.signInWithGoogle();
      toast.success('Successfully signed in with Google!');
      router.push('/dashboard');
      return true;
    } catch (error: any) {
      let message = 'Failed to sign in with Google';
      if (error.code === 'auth/popup-closed-by-user') {
        message = 'Sign-in popup was closed';
      } else if (error.code === 'auth/cancelled-popup-request') {
        message = 'Sign-in popup request was cancelled';
      }
      toast.error(message);
      return false;
    }
  }, [authContext, router]);

  // Send password reset email
  const sendPasswordResetEmail = useCallback(async (email: string) => {
    try {
      await authContext.sendPasswordResetEmail(email);
      toast.success('Password reset email sent!');
      return true;
    } catch (error: any) {
      let message = 'Failed to send password reset email';
      if (error.code === 'auth/invalid-email') {
        message = 'Invalid email address';
      }
      toast.error(message);
      return false;
    }
  }, [authContext]);

  // Confirm password reset
  const confirmPasswordReset = useCallback(async (data: ResetPasswordData) => {
    try {
      await authContext.confirmPasswordReset(data);
      toast.success('Password has been reset successfully!');
      router.push('/login');
      return true;
    } catch (error: any) {
      let message = 'Failed to reset password';
      if (error.code === 'auth/expired-action-code') {
        message = 'Reset link has expired';
      } else if (error.code === 'auth/invalid-action-code') {
        message = 'Invalid reset link';
      } else if (error.code === 'auth/weak-password') {
        message = 'Password is too weak';
      }
      toast.error(message);
      return false;
    }
  }, [authContext, router]);

  // Sign out
  const signOut = useCallback(async () => {
    try {
      await authContext.signOut();
      toast.success('Successfully signed out!');
      router.push('/');
      return true;
    } catch (error) {
      toast.error('Failed to sign out');
      return false;
    }
  }, [authContext, router]);

  return {
    user: authContext.user,
    userLoading: authContext.loading,
    isAuthenticated: !!authContext.user,
    signIn,
    register,
    signInWithGoogle,
    sendPasswordResetEmail,
    confirmPasswordReset,
    signOut
  };
} 