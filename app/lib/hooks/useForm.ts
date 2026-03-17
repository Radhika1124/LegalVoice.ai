import { useState, useCallback, ChangeEvent, FormEvent } from 'react';
import { ValidationRules, validateForm } from '../utils/validation';

interface UseFormOptions<T> {
  initialValues: T;
  validationRules?: ValidationRules;
  onSubmit: (values: T) => void | Promise<void>;
}

interface UseFormReturn<T> {
  values: T;
  errors: Record<string, string[]>;
  touched: Record<string, boolean>;
  isSubmitting: boolean;
  isValid: boolean;
  handleChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
  handleBlur: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
  handleSubmit: (e: FormEvent<HTMLFormElement>) => void;
  setFieldValue: (field: keyof T, value: any) => void;
  setFieldTouched: (field: keyof T, isTouched?: boolean) => void;
  resetForm: () => void;
}

function useForm<T extends Record<string, any>>({
  initialValues,
  validationRules = {},
  onSubmit,
}: UseFormOptions<T>): UseFormReturn<T> {
  const [values, setValues] = useState<T>(initialValues);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Validate a single field
  const validateField = useCallback(
    (name: string, value: any) => {
      if (!validationRules[name]) {
        return [];
      }

      const fieldErrors: string[] = [];
      validationRules[name].forEach((rule) => {
        if (!rule.validator(value)) {
          fieldErrors.push(rule.message);
        }
      });

      return fieldErrors;
    },
    [validationRules]
  );

  // Validate the entire form
  const validateAllFields = useCallback(() => {
    const { isValid, errors } = validateForm(values, validationRules);
    setErrors(errors);
    return isValid;
  }, [values, validationRules]);

  // Handle input changes
  const handleChange = useCallback(
    (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const { name, value, type } = e.target;
      
      // Special handling for checkbox inputs
      const inputValue = type === 'checkbox' 
        ? (e.target as HTMLInputElement).checked 
        : value;
      
      setValues((prevValues) => ({
        ...prevValues,
        [name]: inputValue,
      }));

      // Validate the field if it's been touched
      if (touched[name]) {
        const fieldErrors = validateField(name, inputValue);
        setErrors((prevErrors) => ({
          ...prevErrors,
          [name]: fieldErrors,
        }));
      }
    },
    [touched, validateField]
  );

  // Handle input blur (mark field as touched and validate)
  const handleBlur = useCallback(
    (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const { name, value } = e.target;
      
      setTouched((prevTouched) => ({
        ...prevTouched,
        [name]: true,
      }));

      const fieldErrors = validateField(name, value);
      setErrors((prevErrors) => ({
        ...prevErrors,
        [name]: fieldErrors,
      }));
    },
    [validateField]
  );

  // Set a field value programmatically
  const setFieldValue = useCallback((field: keyof T, value: any) => {
    setValues((prevValues) => ({
      ...prevValues,
      [field]: value,
    }));

    // Validate the field if it's been touched
    if (touched[field as string]) {
      const fieldErrors = validateField(field as string, value);
      setErrors((prevErrors) => ({
        ...prevErrors,
        [field]: fieldErrors,
      }));
    }
  }, [touched, validateField]);

  // Set a field as touched programmatically
  const setFieldTouched = useCallback((field: keyof T, isTouched: boolean = true) => {
    setTouched((prevTouched) => ({
      ...prevTouched,
      [field]: isTouched,
    }));

    if (isTouched) {
      const fieldErrors = validateField(field as string, values[field as string]);
      setErrors((prevErrors) => ({
        ...prevErrors,
        [field]: fieldErrors,
      }));
    }
  }, [validateField, values]);

  // Handle form submission
  const handleSubmit = useCallback(
    async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      
      // Mark all fields as touched
      const allTouched = Object.keys(values).reduce(
        (acc, key) => ({ ...acc, [key]: true }),
        {}
      );
      setTouched(allTouched);

      // Validate all fields
      const isValid = validateAllFields();
      
      if (isValid) {
        setIsSubmitting(true);
        try {
          await onSubmit(values);
        } catch (error) {
          console.error('Form submission error:', error);
        } finally {
          setIsSubmitting(false);
        }
      }
    },
    [values, validateAllFields, onSubmit]
  );

  // Reset form to initial values
  const resetForm = useCallback(() => {
    setValues(initialValues);
    setErrors({});
    setTouched({});
  }, [initialValues]);

  // Calculate if the form is valid
  const isValid = Object.keys(errors).length === 0;

  return {
    values,
    errors,
    touched,
    isSubmitting,
    isValid,
    handleChange,
    handleBlur,
    handleSubmit,
    setFieldValue,
    setFieldTouched,
    resetForm,
  };
}

export default useForm; 