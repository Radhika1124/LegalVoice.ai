/**
 * Validation utilities for form data
 */

// Email validation
export const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  return emailRegex.test(email);
};

// Password strength validation
export const validatePasswordStrength = (password: string): {
  isValid: boolean;
  errors: string[];
} => {
  const errors: string[] = [];
  
  if (password.length < 8) {
    errors.push('Password must be at least 8 characters long');
  }
  
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }
  
  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }
  
  if (!/[0-9]/.test(password)) {
    errors.push('Password must contain at least one number');
  }
  
  if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password)) {
    errors.push('Password must contain at least one special character');
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
};

// Phone number validation (basic)
export const isValidPhoneNumber = (phone: string): boolean => {
  // Remove any non-digit characters
  const digitsOnly = phone.replace(/\D/g, '');
  
  // Check if the result has a valid length (for India, typically 10 digits)
  return digitsOnly.length >= 10 && digitsOnly.length <= 15;
};

// Date validation (checks if date is in YYYY-MM-DD format and is valid)
export const isValidDate = (dateString: string): boolean => {
  // First check if the format is correct
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    return false;
  }
  
  // Parse the date
  const parts = dateString.split('-');
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1; // Months are 0-indexed in JS
  const day = parseInt(parts[2], 10);
  
  // Create a date object and check if it's valid
  const date = new Date(year, month, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month &&
    date.getDate() === day
  );
};

// URL validation
export const isValidUrl = (url: string): boolean => {
  try {
    new URL(url);
    return true;
  } catch (e) {
    return false;
  }
};

// Required field validation
export const isRequired = (value: any): boolean => {
  if (typeof value === 'string') {
    return value.trim().length > 0;
  }
  if (typeof value === 'boolean') {
    return value === true;
  }
  return value !== null && value !== undefined;
};

// Form validation utility for multiple fields
export type Validator = (value: any, allValues?: any) => boolean;

export interface ValidationRule {
  validator: Validator;
  message: string;
}

export type ValidationRules = Record<string, ValidationRule[]>;

export const validateForm = (values: Record<string, any>, validationRules: ValidationRules) => {
  const errors: Record<string, string[]> = {};
  let isValid = true;

  Object.keys(validationRules).forEach((fieldName) => {
    const fieldValue = values[fieldName];
    const fieldErrors: string[] = [];

    validationRules[fieldName].forEach((rule) => {
      if (!rule.validator(fieldValue, values)) {
        fieldErrors.push(rule.message);
      }
    });

    if (fieldErrors.length > 0) {
      errors[fieldName] = fieldErrors;
      isValid = false;
    }
  });

  return { isValid, errors };
};

// Validates a strong password
export const isStrongPassword = (password: string): boolean => {
  // If we want to be very strict, use this more complex regex:
  // const strongPasswordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>])[A-Za-z\d!@#$%^&*(),.?":{}|<>]{8,}$/;
  
  // More lenient version - at least 8 chars, and contains at least 2 of: uppercase, lowercase, number, special char
  if (password.length < 8) {
    return false;
  }
  
  let complexity = 0;
  
  if (/[a-z]/.test(password)) complexity++;
  if (/[A-Z]/.test(password)) complexity++;
  if (/[0-9]/.test(password)) complexity++;
  if (/[^a-zA-Z0-9]/.test(password)) complexity++;
  
  return complexity >= 2;
}; 