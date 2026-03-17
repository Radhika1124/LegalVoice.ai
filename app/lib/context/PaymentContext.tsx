'use client';

import React, { createContext, useState, useContext, useCallback, useEffect, useMemo } from 'react';
import { useAuthContext } from '../../features/auth/AuthContext';
import { toast } from 'react-hot-toast';
import { PaymentMethod, SubscriptionPlan, Subscription, ApiResponse } from '../types/apiTypes';
import { asyncHandler } from '../utils/errorHandler';

interface PaymentContextType {
  // Payment methods
  paymentMethods: PaymentMethod[];
  isLoadingPaymentMethods: boolean;
  addPaymentMethod: (paymentMethod: Omit<PaymentMethod, '_id' | 'isDefault' | 'createdAt'>) => Promise<boolean>;
  removePaymentMethod: (paymentMethodId: string) => Promise<boolean>;
  setDefaultPaymentMethod: (paymentMethodId: string) => Promise<boolean>;
  
  // Subscription plans
  subscriptionPlans: SubscriptionPlan[];
  isLoadingPlans: boolean;
  
  // User subscription
  subscription: Subscription | null;
  isLoadingSubscription: boolean;
  updateSubscription: (planId: string) => Promise<boolean>;
  cancelSubscription: () => Promise<boolean>;
}

const PaymentContext = createContext<PaymentContextType | undefined>(undefined);

// Mock data for development
const MOCK_PAYMENT_METHODS: PaymentMethod[] = [
  {
    _id: 'pm_1',
    type: 'card',
    brand: 'visa',
    last4: '4242',
    expMonth: 12,
    expYear: 2024,
    isDefault: true,
    createdAt: new Date().toISOString()
  },
  {
    _id: 'pm_2',
    type: 'card',
    brand: 'mastercard',
    last4: '5555',
    expMonth: 10,
    expYear: 2025,
    isDefault: false,
    createdAt: new Date().toISOString()
  }
];

const MOCK_SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    _id: 'plan_basic',
    name: 'Basic',
    description: 'Get started with essential legal tools',
    price: 9.99,
    interval: 'month',
    features: [
      '50 credits per month',
      'Basic document analysis',
      'Standard chat assistance',
      'Email support'
    ],
    creditsPerMonth: 50,
    isActive: true
  },
  {
    _id: 'plan_pro',
    name: 'Professional',
    description: 'Perfect for individuals and small businesses',
    price: 29.99,
    interval: 'month',
    features: [
      '200 credits per month',
      'Advanced document analysis',
      'Priority chat assistance',
      'Phone and email support',
      'Custom document templates'
    ],
    creditsPerMonth: 200,
    isActive: true
  },
  {
    _id: 'plan_enterprise',
    name: 'Enterprise',
    description: 'Complete solution for legal departments',
    price: 99.99,
    interval: 'month',
    features: [
      'Unlimited credits',
      'Premium document analysis',
      'Priority chat with law experts',
      'Dedicated account manager',
      'Custom integrations',
      'Team collaboration features'
    ],
    creditsPerMonth: 999999,
    isActive: true
  }
];

const MOCK_SUBSCRIPTION: Subscription = {
  _id: 'sub_1',
  planId: 'plan_pro',
  status: 'active',
  currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
  cancelAtPeriodEnd: false,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};

export const PaymentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading: isAuthLoading } = useAuthContext();
  const isAuthenticated = !!user;
  
  // Payment methods state
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [isLoadingPaymentMethods, setIsLoadingPaymentMethods] = useState(true);
  
  // Subscription plans state
  const [subscriptionPlans, setSubscriptionPlans] = useState<SubscriptionPlan[]>([]);
  const [isLoadingPlans, setIsLoadingPlans] = useState(true);
  
  // User subscription state
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [isLoadingSubscription, setIsLoadingSubscription] = useState(true);

  // Load payment data when the user is authenticated
  useEffect(() => {
    if (isAuthenticated) {
      // In a real app, we would load data from the server
      // For now, we're using mock data
      setPaymentMethods(MOCK_PAYMENT_METHODS);
      setIsLoadingPaymentMethods(false);
      
      setSubscriptionPlans(MOCK_SUBSCRIPTION_PLANS);
      setIsLoadingPlans(false);
      
      setSubscription(MOCK_SUBSCRIPTION);
      setIsLoadingSubscription(false);
    } else {
      // Reset state when not authenticated
      setPaymentMethods([]);
      setSubscriptionPlans([]);
      setSubscription(null);
    }
  }, [isAuthenticated]);

  // Add a new payment method
  const addPaymentMethod = asyncHandler(async (
    paymentMethod: Omit<PaymentMethod, '_id' | 'isDefault' | 'createdAt'>
  ): Promise<boolean> => {
    // In a real app, we would call the API to add the payment method
    // For now, we're just updating the state with mock data
    
    const newPaymentMethod: PaymentMethod = {
      _id: `pm_${Date.now()}`,
      ...paymentMethod,
      isDefault: paymentMethods.length === 0, // Make default if it's the first one
      createdAt: new Date().toISOString()
    };
    
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 500));
    
    setPaymentMethods(prev => [...prev, newPaymentMethod]);
    toast.success('Payment method added successfully');
    
    return true;
  });

  // Remove a payment method
  const removePaymentMethod = asyncHandler(async (paymentMethodId: string): Promise<boolean> => {
    // In a real app, we would call the API to remove the payment method
    
    // Find the payment method
    const paymentMethod = paymentMethods.find(pm => pm._id === paymentMethodId);
    
    if (!paymentMethod) {
      toast.error('Payment method not found');
      return false;
    }
    
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // Update state
    setPaymentMethods(prev => prev.filter(pm => pm._id !== paymentMethodId));
    
    // If the removed payment method was the default, set a new default
    if (paymentMethod.isDefault && paymentMethods.length > 1) {
      const newDefault = paymentMethods.find(pm => pm._id !== paymentMethodId);
      
      if (newDefault) {
        setPaymentMethods(prev => 
          prev.map(pm => 
            pm._id === newDefault._id 
              ? { ...pm, isDefault: true } 
              : pm
          )
        );
      }
    }
    
    toast.success('Payment method removed successfully');
    return true;
  });

  // Set a payment method as the default
  const setDefaultPaymentMethod = asyncHandler(async (paymentMethodId: string): Promise<boolean> => {
    // In a real app, we would call the API to set the default payment method
    
    // Check if the payment method exists
    if (!paymentMethods.some(pm => pm._id === paymentMethodId)) {
      toast.error('Payment method not found');
      return false;
    }
    
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // Update state
    setPaymentMethods(prev => 
      prev.map(pm => ({
        ...pm,
        isDefault: pm._id === paymentMethodId
      }))
    );
    
    toast.success('Default payment method updated');
    return true;
  });

  // Update subscription
  const updateSubscription = asyncHandler(async (planId: string): Promise<boolean> => {
    // In a real app, we would call the API to update the subscription
    
    // Check if the plan exists
    const plan = subscriptionPlans.find(p => p._id === planId);
    
    if (!plan) {
      toast.error('Subscription plan not found');
      return false;
    }
    
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Update subscription state
    const updatedSubscription: Subscription = {
      _id: subscription?._id || `sub_${Date.now()}`,
      planId,
      status: 'active',
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      cancelAtPeriodEnd: false,
      createdAt: subscription?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    setSubscription(updatedSubscription);
    toast.success(`You are now subscribed to the ${plan.name} plan`);
    
    return true;
  });

  // Cancel subscription
  const cancelSubscription = asyncHandler(async (): Promise<boolean> => {
    // In a real app, we would call the API to cancel the subscription
    
    if (!subscription) {
      toast.error('No active subscription');
      return false;
    }
    
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Update subscription state
    setSubscription(prev => {
      if (!prev) return null;
      
      return {
        ...prev,
        cancelAtPeriodEnd: true,
        updatedAt: new Date().toISOString()
      };
    });
    
    toast.success('Your subscription will be canceled at the end of the current billing period');
    return true;
  });

  // Memoize context value to prevent unnecessary re-renders
  const value = useMemo(() => ({
    paymentMethods,
    isLoadingPaymentMethods,
    addPaymentMethod,
    removePaymentMethod,
    setDefaultPaymentMethod,
    
    subscriptionPlans,
    isLoadingPlans,
    
    subscription,
    isLoadingSubscription,
    updateSubscription,
    cancelSubscription
  }), [
    paymentMethods,
    isLoadingPaymentMethods,
    addPaymentMethod,
    removePaymentMethod,
    setDefaultPaymentMethod,
    subscriptionPlans,
    isLoadingPlans,
    subscription,
    isLoadingSubscription,
    updateSubscription,
    cancelSubscription
  ]);

  return (
    <PaymentContext.Provider value={value}>
      {children}
    </PaymentContext.Provider>
  );
};

export const usePayment = () => {
  const context = useContext(PaymentContext);
  
  if (context === undefined) {
    throw new Error('usePayment must be used within a PaymentProvider');
  }
  
  return context;
}; 