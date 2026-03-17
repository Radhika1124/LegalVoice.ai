import { ApiError } from '../apiClient';
import { ApiResponse } from '../types/apiTypes';
import { toast } from 'react-hot-toast';

interface ErrorDetails {
  code?: string;
  field?: string;
  message: string;
}

// Map of error codes to user-friendly messages
const ERROR_MESSAGES: Record<string, string> = {
  'auth/invalid-email': 'The email address is not valid.',
  'auth/user-disabled': 'This account has been disabled.',
  'auth/user-not-found': 'No account found with this email address.',
  'auth/wrong-password': 'The password is incorrect.',
  'auth/email-already-in-use': 'This email address is already in use.',
  'auth/weak-password': 'The password is too weak.',
  'auth/invalid-credential': 'The provided credentials are invalid.',
  'auth/requires-recent-login': 'This action requires you to re-authenticate. Please log in again.',
  'auth/unauthorized': 'You do not have permission to perform this action.',
  'auth/session-expired': 'Your session has expired. Please log in again.',
  'credit/insufficient': 'You do not have enough credits for this action.',
  'payment/card-declined': 'Your card was declined. Please try a different card.',
  'payment/invalid-card': 'The card information is invalid.',
  'payment/processing-error': 'An error occurred while processing your payment.',
  'server/internal-error': 'A server error occurred. Please try again later.',
  'validation/invalid-input': 'The provided input is invalid.',
  'validation/required-field': 'This field is required.',
  'validation/invalid-format': 'The format of this field is invalid.',
  'file/too-large': 'The file is too large.',
  'file/invalid-type': 'The file type is not supported.',
  'file/upload-failed': 'Failed to upload the file.',
  'rate-limit/exceeded': 'You have made too many requests. Please try again later.',
  'network/connection-error': 'Connection error. Please check your internet connection.',
  'network/request-timeout': 'The request timed out. Please try again.',
  'document/not-found': 'The requested document was not found.',
  'document/access-denied': 'You do not have access to this document.',
  'subscription/payment-required': 'A subscription is required for this action.',
  'subscription/expired': 'Your subscription has expired.',
  'csrf/invalid-token': 'Invalid security token. Please refresh the page and try again.',
};

/**
 * Returns a user-friendly error message for a given error code
 */
export function getUserFriendlyErrorMessage(error: any): string {
  if (!error) {
    return 'An unknown error occurred.';
  }
  
  // If error has a code we recognize
  if (error.code && ERROR_MESSAGES[error.code]) {
    return ERROR_MESSAGES[error.code];
  }
  
  // If custom API error with message
  if (error instanceof ApiError && error.message) {
    return error.message;
  }
  
  // For field validation errors
  if (error.field && error.message) {
    return `${error.field}: ${error.message}`;
  }
  
  // If it's a string
  if (typeof error === 'string') {
    return error;
  }
  
  // If it has a message property
  if (error.message) {
    return error.message;
  }
  
  // Last resort
  return 'An unexpected error occurred. Please try again.';
}

/**
 * Handles API errors systematically, returning a properly formatted error response
 */
export function handleApiError(error: any): ApiResponse<never> {
  console.error('API Error:', error);
  
  let statusCode = 500;
  let errorMessage = getUserFriendlyErrorMessage(error);
  let errorDetails: ErrorDetails[] = [];
  
  // Process ApiError instances
  if (error instanceof ApiError) {
    statusCode = error.statusCode || 500;
    
    // Add detailed errors if available
    if (error.details && Array.isArray(error.details)) {
      errorDetails = error.details;
    }
  }
  
  // Process validation errors
  if (error.name === 'ValidationError' && error.errors) {
    statusCode = 400;
    errorDetails = Object.keys(error.errors).map(field => ({
      field,
      message: error.errors[field].message,
      code: 'validation/invalid-input'
    }));
  }
  
  // Handle network errors
  if (error.name === 'NetworkError' || error.message?.includes('network')) {
    statusCode = 0; // No HTTP status for network errors
    errorMessage = ERROR_MESSAGES['network/connection-error'];
  }
  
  return {
    status: 'error',
    message: errorMessage,
    errors: errorDetails.length > 0 ? errorDetails : undefined,
    statusCode
  };
}

/**
 * Shows toast notifications for error responses
 */
export function showErrorToast(error: any): void {
  const message = getUserFriendlyErrorMessage(error);
  toast.error(message);
}

/**
 * Higher-order function that wraps async functions with error handling
 */
export function asyncHandler<T, A extends any[]>(
  fn: (...args: A) => Promise<T>,
  onError?: (error: any) => void
): (...args: A) => Promise<T> {
  return async (...args: A): Promise<T> => {
    try {
      return await fn(...args);
    } catch (error) {
      if (onError) {
        onError(error);
      } else {
        showErrorToast(error);
      }
      throw error;
    }
  };
}

/**
 * Formats validation errors for form fields
 */
export function formatValidationErrors(error: any): Record<string, string> {
  const formErrors: Record<string, string> = {};
  
  // Handle ApiError with details array
  if (error instanceof ApiError && error.details && Array.isArray(error.details)) {
    error.details.forEach(detail => {
      if (detail.field) {
        formErrors[detail.field] = detail.message;
      }
    });
    return formErrors;
  }
  
  // Handle validation error object
  if (error && error.errors) {
    Object.keys(error.errors).forEach(field => {
      formErrors[field] = error.errors[field].message;
    });
    return formErrors;
  }
  
  return formErrors;
}

/**
 * Format error message for form display
 */
export const formatErrorMessage = (error: any): string => {
  if (typeof error === 'string') {
    return error;
  }
  
  if (error instanceof Error) {
    return error.message;
  }
  
  if (error?.data?.detail) {
    return error.data.detail;
  }
  
  return 'An error occurred';
};

/**
 * Safely handle asynchronous operations with proper error handling
 */
export const safeAsyncOperation = async <T>(
  operation: () => Promise<T>,
  errorHandler: (error: unknown) => void = handleApiError
): Promise<T | null> => {
  try {
    return await operation();
  } catch (error) {
    errorHandler(error);
    return null;
  }
}; 