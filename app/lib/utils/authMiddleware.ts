import { NextRequest, NextResponse } from 'next/server';
import { getUserFromRequest, isAuthenticated } from './authHelpers';
import { verifyIdToken } from './firebaseAdmin';
import { apiErrorResponse } from './apiHelpers';

/**
 * Middleware to verify authentication for API routes
 * @param handler The API route handler function
 * @returns A function that wraps the handler with authentication
 */
export function withAuth(
  handler: (req: NextRequest, user: any) => Promise<NextResponse>
) {
  return async (req: NextRequest) => {
    try {
      // Extract auth token from Authorization header
      const authHeader = req.headers.get('Authorization');
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return apiErrorResponse(
          'auth_token_missing',
          'Authentication token is required',
          null,
          401
        );
      }
      
      const token = authHeader.split(' ')[1];
      
      // Verify token
      try {
        const decodedToken = await verifyIdToken(token);
        
        // Call original handler with user data
        return handler(req, decodedToken);
      } catch (error: any) {
        console.error('Token verification failed:', error);
        return apiErrorResponse(
          'invalid_token',
          'Invalid or expired authentication token',
          null,
          401
        );
      }
    } catch (error: any) {
      console.error('Authentication middleware error:', error);
      return apiErrorResponse(
        'auth_error',
        'Authentication failed',
        null,
        500
      );
    }
  };
}

/**
 * Middleware to verify role-based authorization for API routes
 * @param handler The API route handler function
 * @param allowedRoles Array of roles allowed to access this endpoint
 * @returns A function that wraps the handler with role-based authentication
 */
export function withRoles(
  handler: (req: NextRequest, user: any) => Promise<NextResponse>,
  allowedRoles: string[]
) {
  return withAuth(async (req: NextRequest, user: any) => {
    try {
      // Get user from database to check role
      const response = await fetch(`${req.nextUrl.origin}/api/users?uid=${user.uid}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': req.headers.get('Authorization') || '',
        },
      });
      
      if (!response.ok) {
        return apiErrorResponse(
          'user_fetch_failed',
          'Failed to retrieve user data',
          null,
          500
        );
      }
      
      const userData = await response.json();
      
      if (!userData || !userData.user) {
        return apiErrorResponse(
          'user_not_found',
          'User record not found',
          null,
          404
        );
      }
      
      // Check if user has allowed role
      if (!allowedRoles.includes(userData.user.role)) {
        return apiErrorResponse(
          'insufficient_permissions',
          'You do not have permission to access this resource',
          null,
          403
        );
      }
      
      // Call original handler with user data
      return handler(req, userData.user);
    } catch (error: any) {
      console.error('Role authorization error:', error);
      return apiErrorResponse(
        'authorization_error',
        'Authorization failed',
        null,
        500
      );
    }
  });
}

/**
 * Helper function to get authentication status and user for API routes
 * Similar to getServerSession but for Firebase auth
 * @param req The incoming request
 * @returns An object with isAuthenticated flag and user data if authenticated
 */
export async function getAuthStatus(req: NextRequest) {
  const user = await getUserFromRequest(req);
  
  return {
    isAuthenticated: !!user,
    user
  };
} 