import { NextResponse } from 'next/server';
import type { PaginationMeta } from '../types/apiTypes';

/**
 * Standard API success response
 * 
 * @param data - Response payload
 * @param message - Optional message
 * @param status - HTTP status code (default: 200)
 * @returns NextResponse with standardized format
 */
export function createSuccessApiResponse<T>(
  data: T,
  message?: string,
  status: number = 200
): NextResponse {
  return NextResponse.json({ 
    success: true,
    data,
    message
  }, { status });
}

/**
 * Standard API error response
 * 
 * @param code - Error code for client identification
 * @param message - Human-readable error message
 * @param details - Additional error details (optional)
 * @param status - HTTP status code (default: 400)
 * @returns NextResponse with standardized error format
 */
export function createErrorApiResponse(
  code: string,
  message: string,
  details: any = null,
  status: number = 400
): NextResponse {
  return NextResponse.json({ 
    success: false,
    error: {
      code,
      message,
      details
    }
  }, { status });
}

/**
 * Standard paginated API response
 * 
 * @param data - Collection of items
 * @param meta - Pagination metadata
 * @param message - Optional message
 * @param status - HTTP status code (default: 200)
 * @returns NextResponse with standardized paginated format
 */
export function createPaginatedApiResponse<T>(
  data: T[],
  meta: PaginationMeta,
  message?: string,
  status: number = 200
): NextResponse {
  return NextResponse.json({
    success: true,
    data,
    meta,
    message
  }, { status });
}

/**
 * Helper to create pagination metadata
 */
export function createPaginationMetadata(
  page: number,
  perPage: number,
  total: number
): PaginationMeta {
  const totalPages = Math.ceil(total / perPage);
  
  return {
    page,
    perPage,
    totalPages,
    totalItems: total,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1
  };
}

/**
 * Handles API request execution with consistent error handling
 */
export async function handleApiRequest<T>(
  requestFn: () => Promise<T>
): Promise<NextResponse> {
  try {
    const result = await requestFn();
    return createSuccessApiResponse(result);
  } catch (error: any) {
    console.error('API Error:', error);
    
    const errorCode = error.code || 'internal_error';
    const errorMessage = error.message || 'An unexpected error occurred';
    const statusCode = error.status || 500;
    
    return createErrorApiResponse(errorCode, errorMessage, error.details, statusCode);
  }
}

/**
 * Convert snake_case response to camelCase
 */
export function toCamelCase<T>(data: any): T {
  if (data === null || data === undefined) {
    return data;
  }
  
  if (Array.isArray(data)) {
    return data.map(item => toCamelCase(item)) as unknown as T;
  }
  
  if (typeof data === 'object') {
    const result: any = {};
    
    for (const key in data) {
      if (Object.prototype.hasOwnProperty.call(data, key)) {
        const camelKey = key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
        result[camelKey] = toCamelCase(data[key]);
      }
    }
    
    return result as T;
  }
  
  return data as T;
}

/**
 * Convert camelCase to snake_case
 */
export function toSnakeCase<T>(data: any): T {
  if (data === null || data === undefined) {
    return data;
  }
  
  if (Array.isArray(data)) {
    return data.map(item => toSnakeCase(item)) as unknown as T;
  }
  
  if (typeof data === 'object') {
    const result: any = {};
    
    for (const key in data) {
      if (Object.prototype.hasOwnProperty.call(data, key)) {
        const snakeKey = key.replace(/([A-Z])/g, '_$1').toLowerCase();
        result[snakeKey] = toSnakeCase(data[key]);
      }
    }
    
    return result as T;
  }
  
  return data as T;
}

/**
 * Handles common API errors and returns appropriate responses
 */
export function handleApiError(error: any) {
  console.error('API Error:', error);

  // Handle MongoDB validation errors
  if (error.name === 'ValidationError') {
    return createErrorApiResponse(
      'validation_error',
      'Validation failed',
      error.errors,
      400
    );
  }

  // Handle MongoDB duplicate key errors
  if (error.code === 11000) {
    return createErrorApiResponse(
      'duplicate_key',
      'A record with this key already exists',
      error.keyValue,
      409
    );
  }

  // Handle authentication errors
  if (error.name === 'UnauthorizedError' || error.message?.includes('unauthorized')) {
    return createErrorApiResponse(
      'unauthorized',
      'Authentication is required to access this resource',
      null,
      401
    );
  }

  // Handle not found errors
  if (error.message?.includes('not found') || error.message?.includes('Not found')) {
    return createErrorApiResponse(
      'not_found',
      'The requested resource was not found',
      null,
      404
    );
  }

  // Generic server error
  return createErrorApiResponse(
    'internal_error',
    'An unexpected error occurred',
    process.env.NODE_ENV === 'development' ? error.message : null,
    500
  );
}

/**
 * Validate required fields in request body
 * 
 * @param body - Request body to validate
 * @param requiredFields - Array of required field names
 * @returns Object with validation result and any missing fields
 */
export function validateRequiredFields(body: any, requiredFields: string[]): { 
  valid: boolean; 
  missingFields: string[] 
} {
  const missingFields = requiredFields.filter(field => {
    // Handle nested fields with dot notation (e.g., 'user.name')
    if (field.includes('.')) {
      const parts = field.split('.');
      let value = body;
      
      for (const part of parts) {
        if (!value || value[part] === undefined || value[part] === null) {
          return true; // Field is missing
        }
        value = value[part];
      }
      
      return false; // Field exists
    }
    
    return body[field] === undefined || body[field] === null;
  });
  
  return {
    valid: missingFields.length === 0,
    missingFields
  };
}

/**
 * Helper to create a validation error response
 * 
 * @param missingFields - Array of missing field names
 * @returns NextResponse with validation error
 */
export function createValidationErrorResponse(missingFields: string[]): NextResponse {
  return createErrorApiResponse(
    'validation_error',
    'Missing required fields',
    { missingFields },
    400
  );
}

// For backward compatibility
export const apiResponse = createSuccessApiResponse;
export const apiErrorResponse = createErrorApiResponse;
export const apiPaginatedResponse = createPaginatedApiResponse;
export const createPaginationMeta = createPaginationMetadata;
export const validationErrorResponse = createValidationErrorResponse; 