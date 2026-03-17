import { NextRequest } from 'next/server';
import { cookies } from 'next/headers';
import { ObjectId } from 'mongodb';
import { connectToDatabase } from '../db/mongodb';
import jwt from 'jsonwebtoken';
import { auth } from '../../features/auth/firebase-admin';
import { getUserFromRequest as getUser } from '../auth/serverAuth';

// User interface for auth helpers
export interface AuthUser {
  id: string;
  email: string;
  role: string;
  twoFactorAuthenticated?: boolean;
}

export interface User {
  id: string;
  email: string;
  name?: string;
  role: string;
  isVerified: boolean;
}

/**
 * Compatibility wrapper to forward to the new auth location
 * @param request The Next.js request object
 * @returns The user object or null if not authenticated
 */
export async function getUserFromRequest(request: NextRequest) {
  return await getUser(request);
}

/**
 * Check if a user is authenticated
 */
export async function isAuthenticated(request: NextRequest): Promise<boolean> {
  const user = await getUserFromRequest(request);
  return !!user;
}

/**
 * Check if a user has the required role
 */
export async function hasRole(request: NextRequest, requiredRole: string | string[]): Promise<boolean> {
  const user = await getUserFromRequest(request);
  
  if (!user) {
    return false;
  }
  
  if (Array.isArray(requiredRole)) {
    return requiredRole.includes(user.role);
  }
  
  return user.role === requiredRole;
}

/**
 * Check if a user has completed 2FA if required
 */
export async function checkTwoFactorAuth(request: NextRequest): Promise<{ 
  authenticated: boolean, 
  requiresTwoFactor: boolean 
}> {
  const user = await getUserFromRequest(request);
  
  if (!user) {
    return { authenticated: false, requiresTwoFactor: false };
  }
  
  // Connect to database to check if user has 2FA enabled
  const { db } = await connectToDatabase();
  const dbUser = await db.collection('users').findOne({ _id: new ObjectId(user.id) });
  
  if (!dbUser) {
    return { authenticated: false, requiresTwoFactor: false };
  }
  
  // If user has 2FA enabled but hasn't completed authentication
  if (dbUser.twoFactorEnabled && !user.twoFactorAuthenticated) {
    return { authenticated: false, requiresTwoFactor: true };
  }
  
  return { authenticated: true, requiresTwoFactor: false };
}

/**
 * Generate signed auth token for a user
 */
export function generateAuthToken(
  userId: string, 
  email: string, 
  role: string,
  options: { 
    requiresTwoFactor?: boolean,
    twoFactorAuthenticated?: boolean,
    expiresIn?: string
  } = {}
): string {
  return jwt.sign(
    { 
      userId,
      email,
      role,
      requiresTwoFactor: options.requiresTwoFactor || false,
      twoFactorAuthenticated: options.twoFactorAuthenticated || false,
    },
    process.env.JWT_SECRET || 'fallback_secret',
    { expiresIn: options.expiresIn || '7d' }
  );
}

/**
 * Set auth token cookie
 */
export function setAuthCookie(token: string, remember: boolean = false): void {
  cookies().set({
    name: 'firebase_auth_token',
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: remember ? 30 * 24 * 60 * 60 : 24 * 60 * 60 // 30 days if remember, else 1 day
  });
}

/**
 * Clear auth token cookie
 */
export function clearAuthCookie(): void {
  cookies().delete('firebase_auth_token');
}

/**
 * Check if user has admin role
 */
export function isAdmin(user: User | null): boolean {
  return user?.role === 'admin';
}

/**
 * Check if user has specific permission
 */
export async function hasPermission(userId: string, action: string, resourceType: string, resourceId?: string): Promise<boolean> {
  try {
    // Connect to database
    const { db } = await connectToDatabase();
    
    // Get user details
    const user = await db.collection('users').findOne({ 
      _id: new ObjectId(userId) 
    });
    
    if (!user) {
      return false;
    }
    
    // Admin always has permission
    if (user.role === 'admin') {
      return true;
    }
    
    // If checking permission for a specific resource
    if (resourceId) {
      // Check if user owns the resource
      const resource = await db.collection(resourceType).findOne({
        _id: new ObjectId(resourceId),
        userId: userId
      });
      
      if (resource) {
        return true;
      }
      
      // Check if resource is shared with user
      const sharedResource = await db.collection(resourceType).findOne({
        _id: new ObjectId(resourceId),
        sharedWith: { $elemMatch: { userId: userId } }
      });
      
      if (sharedResource) {
        // Check if user has the specific permission in the sharing settings
        const sharing = sharedResource.sharedWith.find((s: any) => s.userId === userId);
        if (sharing && sharing.permissions && sharing.permissions.includes(action)) {
          return true;
        }
      }
    }
    
    // Check user permissions
    const permission = await db.collection('permissions').findOne({
      userId: userId,
      resourceType: resourceType,
      action: action
    });
    
    return !!permission;
  } catch (error) {
    console.error('Error checking permissions:', error);
    return false;
  }
} 