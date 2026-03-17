'use client';

import React, { createContext, useState, useContext, useCallback, ReactNode } from 'react';
import { ApiResponse } from '../types/apiTypes';
import { formatValidationErrors, showErrorToast } from '../utils/errorHandler';

// Define form field validation types
export interface FormField {
  value: string;
  error?: string;
  touched?: boolean;
  required?: boolean;
  validate?: (value: string) => string | undefined;
}

export interface FormState {
  [key: string]: FormField;
}

export interface FormContextType {
  // Form state and handlers
  forms: Record<string, FormState>;
  initializeForm: (formId: string, initialState: FormState) => void;
  resetForm: (formId: string) => void;
  updateField: (formId: string, fieldName: string, value: string) => void;
  setError: (formId: string, fieldName: string, error: string) => void;
  clearErrors: (formId: string) => void;
  markFieldAsTouched: (formId: string, fieldName: string) => void;
  validateForm: (formId: string) => boolean;
  
  // Form submission helpers
  isSubmitting: Record<string, boolean>;
  setSubmitting: (formId: string, isSubmitting: boolean) => void;
  success: Record<string, string | null>;
  setSuccess: (formId: string, message: string | null) => void;
  error: Record<string, string | null>;
  setError: (formId: string, message: string | null) => void;
  clearFormStatus: (formId: string) => void;
  
  // Helper methods
  handleApiResponse: <T>(
    formId: string, 
    response: ApiResponse<T>, 
    onSuccess?: (data: T) => void
  ) => void;
  getFormValues: (formId: string) => Record<string, string>;
}

const FormContext = createContext<FormContextType | undefined>(undefined);

interface FormProviderProps {
  children: ReactNode;
}

export const FormProvider: React.FC<FormProviderProps> = ({ children }) => {
  // State to track multiple forms
  const [forms, setForms] = useState<Record<string, FormState>>({});
  const [isSubmitting, setIsSubmittingState] = useState<Record<string, boolean>>({});
  const [success, setSuccessState] = useState<Record<string, string | null>>({});
  const [error, setErrorState] = useState<Record<string, string | null>>({});

  // Initialize a form with initial state
  const initializeForm = useCallback((formId: string, initialState: FormState) => {
    setForms(prev => {
      // Only initialize if not already initialized
      if (!prev[formId]) {
        return {
          ...prev,
          [formId]: initialState
        };
      }
      return prev;
    });
    
    // Initialize status states
    setIsSubmittingState(prev => ({
      ...prev,
      [formId]: false
    }));
    
    setSuccessState(prev => ({
      ...prev,
      [formId]: null
    }));
    
    setErrorState(prev => ({
      ...prev,
      [formId]: null
    }));
  }, []);

  // Reset form to initial state
  const resetForm = useCallback((formId: string) => {
    // Only reset fields to empty values but maintain the structure
    setForms(prev => {
      if (!prev[formId]) return prev;
      
      const resetFields: FormState = {};
      
      // Reset each field's value while keeping validation rules
      Object.entries(prev[formId]).forEach(([fieldName, field]) => {
        resetFields[fieldName] = {
          ...field,
          value: '',
          error: undefined,
          touched: false
        };
      });
      
      return {
        ...prev,
        [formId]: resetFields
      };
    });
    
    // Also reset form status
    clearFormStatus(formId);
  }, []);

  // Update a field value
  const updateField = useCallback((formId: string, fieldName: string, value: string) => {
    setForms(prev => {
      if (!prev[formId] || !prev[formId][fieldName]) return prev;
      
      const field = prev[formId][fieldName];
      let error: string | undefined = undefined;
      
      // Run field validation if defined
      if (field.validate) {
        error = field.validate(value);
      } else if (field.required && !value.trim()) {
        error = 'This field is required';
      }
      
      return {
        ...prev,
        [formId]: {
          ...prev[formId],
          [fieldName]: {
            ...field,
            value,
            error,
            touched: true
          }
        }
      };
    });
  }, []);

  // Set error on a field
  const setFieldError = useCallback((formId: string, fieldName: string, error: string) => {
    setForms(prev => {
      if (!prev[formId] || !prev[formId][fieldName]) return prev;
      
      return {
        ...prev,
        [formId]: {
          ...prev[formId],
          [fieldName]: {
            ...prev[formId][fieldName],
            error
          }
        }
      };
    });
  }, []);

  // Clear all errors in a form
  const clearErrors = useCallback((formId: string) => {
    setForms(prev => {
      if (!prev[formId]) return prev;
      
      const updatedForm = { ...prev[formId] };
      
      // Clear error for each field
      Object.keys(updatedForm).forEach(fieldName => {
        updatedForm[fieldName] = {
          ...updatedForm[fieldName],
          error: undefined
        };
      });
      
      return {
        ...prev,
        [formId]: updatedForm
      };
    });
    
    // Also clear form-level error
    setErrorState(prev => ({
      ...prev,
      [formId]: null
    }));
  }, []);

  // Mark a field as touched (for validation on blur)
  const markFieldAsTouched = useCallback((formId: string, fieldName: string) => {
    setForms(prev => {
      if (!prev[formId] || !prev[formId][fieldName]) return prev;
      
      const field = prev[formId][fieldName];
      let error = field.error;
      
      // Validate on blur if not already validated
      if (!error && field.validate) {
        error = field.validate(field.value);
      } else if (!error && field.required && !field.value.trim()) {
        error = 'This field is required';
      }
      
      return {
        ...prev,
        [formId]: {
          ...prev[formId],
          [fieldName]: {
            ...field,
            touched: true,
            error
          }
        }
      };
    });
  }, []);

  // Validate entire form
  const validateForm = useCallback((formId: string): boolean => {
    let isValid = true;
    
    setForms(prev => {
      if (!prev[formId]) return prev;
      
      const updatedForm = { ...prev[formId] };
      
      // Validate each field
      Object.entries(updatedForm).forEach(([fieldName, field]) => {
        let error: string | undefined = undefined;
        
        if (field.validate) {
          error = field.validate(field.value);
        } else if (field.required && !field.value.trim()) {
          error = 'This field is required';
        }
        
        if (error) {
          isValid = false;
        }
        
        updatedForm[fieldName] = {
          ...field,
          error,
          touched: true
        };
      });
      
      return {
        ...prev,
        [formId]: updatedForm
      };
    });
    
    return isValid;
  }, []);

  // Set submitting state for a form
  const setSubmitting = useCallback((formId: string, submitting: boolean) => {
    setIsSubmittingState(prev => ({
      ...prev,
      [formId]: submitting
    }));
  }, []);

  // Set success message for a form
  const setSuccess = useCallback((formId: string, message: string | null) => {
    setSuccessState(prev => ({
      ...prev,
      [formId]: message
    }));
  }, []);

  // Set error message for a form
  const setFormError = useCallback((formId: string, message: string | null) => {
    setErrorState(prev => ({
      ...prev,
      [formId]: message
    }));
  }, []);

  // Clear all form status (submitting, success, error)
  const clearFormStatus = useCallback((formId: string) => {
    setIsSubmittingState(prev => ({
      ...prev,
      [formId]: false
    }));
    
    setSuccessState(prev => ({
      ...prev,
      [formId]: null
    }));
    
    setErrorState(prev => ({
      ...prev,
      [formId]: null
    }));
  }, []);

  // Handle API response for form submission
  const handleApiResponse = useCallback(<T,>(
    formId: string,
    response: ApiResponse<T>,
    onSuccess?: (data: T) => void
  ) => {
    if (response.status === 'success') {
      if (response.message) {
        setSuccess(formId, response.message);
      } else {
        setSuccess(formId, 'Operation completed successfully');
      }
      
      if (response.data && onSuccess) {
        onSuccess(response.data);
      }
      
      return true;
    } else {
      // Set general form error
      if (response.message) {
        setFormError(formId, response.message);
      } else {
        setFormError(formId, 'An error occurred. Please try again.');
      }
      
      // Set field-specific errors if available
      if (response.errors && response.errors.length > 0) {
        const fieldErrors = formatValidationErrors(response);
        
        Object.entries(fieldErrors).forEach(([fieldName, errorMsg]) => {
          setFieldError(formId, fieldName, errorMsg);
        });
      }
      
      // Show a toast with the error
      showErrorToast(response.message || 'Form submission failed');
      
      return false;
    }
  }, [setSuccess, setFormError, setFieldError]);

  // Extract form values as a simple object
  const getFormValues = useCallback((formId: string): Record<string, string> => {
    const formState = forms[formId];
    if (!formState) return {};
    
    const values: Record<string, string> = {};
    Object.entries(formState).forEach(([fieldName, field]) => {
      values[fieldName] = field.value;
    });
    
    return values;
  }, [forms]);

  const value = {
    forms,
    initializeForm,
    resetForm,
    updateField,
    setError: setFieldError,
    clearErrors,
    markFieldAsTouched,
    validateForm,
    isSubmitting,
    setSubmitting,
    success,
    setSuccess,
    error,
    setError: setFormError,
    clearFormStatus,
    handleApiResponse,
    getFormValues
  };

  return (
    <FormContext.Provider value={value}>
      {children}
    </FormContext.Provider>
  );
};

export const useForm = () => {
  const context = useContext(FormContext);
  if (context === undefined) {
    throw new Error('useForm must be used within a FormProvider');
  }
  return context;
};

// Utility hook to use a specific form
export const useFormById = (formId: string, initialState?: FormState) => {
  const {
    forms,
    initializeForm,
    resetForm,
    updateField,
    setError,
    clearErrors,
    markFieldAsTouched,
    validateForm,
    isSubmitting,
    setSubmitting,
    success,
    setSuccess,
    error,
    setError: setFormError,
    clearFormStatus,
    handleApiResponse,
    getFormValues
  } = useForm();
  
  // Initialize form if not already initialized and initialState is provided
  React.useEffect(() => {
    if (initialState && !forms[formId]) {
      initializeForm(formId, initialState);
    }
  }, [formId, initialState, forms, initializeForm]);
  
  return {
    // Form state
    form: forms[formId] || {},
    
    // Field handlers
    updateField: (fieldName: string, value: string) => updateField(formId, fieldName, value),
    setFieldError: (fieldName: string, error: string) => setError(formId, fieldName, error),
    markTouched: (fieldName: string) => markFieldAsTouched(formId, fieldName),
    
    // Form handlers
    resetForm: () => resetForm(formId),
    clearErrors: () => clearErrors(formId),
    validate: () => validateForm(formId),
    getValues: () => getFormValues(formId),
    
    // Status
    isSubmitting: isSubmitting[formId] || false,
    success: success[formId] || null,
    error: error[formId] || null,
    
    // Status handlers
    setSubmitting: (submitting: boolean) => setSubmitting(formId, submitting),
    setSuccess: (message: string | null) => setSuccess(formId, message),
    setError: (message: string | null) => setFormError(formId, message),
    clearStatus: () => clearFormStatus(formId),
    
    // API response handler
    handleApiResponse: <T,>(response: ApiResponse<T>, onSuccess?: (data: T) => void) => 
      handleApiResponse(formId, response, onSuccess)
  };
}; 