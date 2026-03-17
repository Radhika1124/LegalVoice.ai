import apiClient from '../apiClient';

export interface CreditTransaction {
  _id?: string;
  user_id: string;
  amount: number;
  transaction_type: string;
  description: string;
  timestamp: string;
}

export interface SubscriptionTier {
  id: string;
  name: string;
  monthly_price: number;
  document_credits: number;
  features: {
    [key: string]: boolean;
  };
}

export interface UserCredit {
  _id: string;
  user_id: string;
  subscription_tier: string;
  total_credits: number;
  used_credits: number;
  available_credits: number;
  next_renewal_date: string;
  credit_history: CreditTransaction[];
}

class CreditService {
  async getUserCredits(): Promise<UserCredit> {
    try {
      return await apiClient.get<UserCredit>('/credits/my');
    } catch (error) {
      console.error('Get user credits error:', error);
      throw error;
    }
  }

  async getCreditHistory(): Promise<CreditTransaction[]> {
    try {
      return await apiClient.get<CreditTransaction[]>('/credits/history');
    } catch (error) {
      console.error('Get credit history error:', error);
      throw error;
    }
  }

  async getSubscriptionTiers(): Promise<SubscriptionTier[]> {
    try {
      return await apiClient.get<SubscriptionTier[]>('/credits/subscription-tiers');
    } catch (error) {
      console.error('Get subscription tiers error:', error);
      throw error;
    }
  }

  async upgradeSubscription(tierId: string, paymentMethod: string): Promise<{ message: string }> {
    try {
      return await apiClient.post<{ message: string }>('/credits/upgrade-subscription', {
        tier_id: tierId,
        payment_method: paymentMethod,
      });
    } catch (error) {
      console.error('Upgrade subscription error:', error);
      throw error;
    }
  }

  async purchaseCredits(amount: number, paymentMethod: string): Promise<{ message: string }> {
    try {
      return await apiClient.post<{ message: string }>('/credits/purchase', {
        amount,
        payment_method: paymentMethod,
      });
    } catch (error) {
      console.error('Purchase credits error:', error);
      throw error;
    }
  }

  async checkCreditRequirement(operation: string): Promise<{ 
    required: number, 
    available: number, 
    sufficient: boolean 
  }> {
    try {
      return await apiClient.get<{ required: number, available: number, sufficient: boolean }>(
        `/credits/check-requirement?operation=${operation}`
      );
    } catch (error) {
      console.error('Check credit requirement error:', error);
      throw error;
    }
  }

  async addFreeTrial(): Promise<{ message: string }> {
    try {
      return await apiClient.post<{ message: string }>('/credits/add-free-trial');
    } catch (error) {
      console.error('Add free trial error:', error);
      throw error;
    }
  }
}

const creditService = new CreditService();
export default creditService; 