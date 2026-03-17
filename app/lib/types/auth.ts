/**
 * Firebase User interface
 */
export interface FirebaseUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
}

/**
 * MongoDB User interface with additional fields
 */
export interface User extends FirebaseUser {
  _id?: string;
  role: UserRole;
  credits: number;
  createdAt: string | Date;
  updatedAt?: string | Date;
  lastLoginAt?: string | Date;
  subscription?: SubscriptionDetails;
}

/**
 * Enum for user roles
 */
export enum UserRole {
  USER = 'user',
  ADMIN = 'admin',
}

/**
 * Login credentials interface
 */
export interface LoginCredentials {
  email: string;
  password: string;
  remember?: boolean;
}

/**
 * Registration credentials interface
 */
export interface RegisterCredentials {
  email: string;
  password: string;
  displayName?: string;
}

/**
 * Password reset interface
 */
export interface ResetPasswordData {
  oobCode: string; // Firebase action code
  newPassword: string;
}

/**
 * Auth context interface
 */
export interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  loginWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  register: (credentials: RegisterCredentials) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<{ success: boolean; error?: string }>;
  resetPassword: (email: string) => Promise<{ success: boolean; error?: string }>;
  confirmPasswordReset: (oobCode: string, newPassword: string) => Promise<{ success: boolean; error?: string }>;
  updateUserProfile?: (data: Partial<UserProfile>) => Promise<{ success: boolean; error?: string }>;
}

/**
 * Auth provider props interface
 */
export interface AuthProviderProps {
  children: React.ReactNode;
}

/**
 * Subscription details interface
 */
export interface SubscriptionDetails {
  type: SubscriptionType;
  status: SubscriptionStatus;
  startDate: string | Date;
  endDate: string | Date;
  paymentMethod?: string;
  autoRenew: boolean;
}

/**
 * Enum for subscription types
 */
export enum SubscriptionType {
  FREE = 'free',
  BASIC = 'basic',
  PREMIUM = 'premium',
  ENTERPRISE = 'enterprise',
}

/**
 * Enum for subscription statuses
 */
export enum SubscriptionStatus {
  ACTIVE = 'active',
  CANCELED = 'canceled',
  EXPIRED = 'expired',
  PENDING = 'pending',
}

export interface UserProfile {
  _id: string;
  uid: string;
  email: string;
  displayName: string | null;
  photoURL: string | null;
  role: UserRole | string;
  isVerified: boolean;
  credits: number;
  subscription: any | null;
  createdAt: string;
  updatedAt: string;
  lastLogin: string;
} 