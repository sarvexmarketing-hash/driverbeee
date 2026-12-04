import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../services/supabase';
import { apiRequest } from '../services/apiClient';
import { FamilyMember } from '../types';

export interface UserProfile {
  id: string;
  full_name: string;
  phone: string;
  email: string;
  role: 'customer' | 'driver' | 'admin';
  city: string;
  wallet_balance: number;
  avatar_url?: string;
  referral_code?: string;
}

interface AuthResult {
  success: boolean;
  isNewUser?: boolean;
  resendAfterSeconds?: number;
  error?: string;
}

interface AuthContextType {
  user: any | null;
  profile: UserProfile | null;
  accessToken: string | null;
  isLoading: boolean;
  familyMembers: FamilyMember[];
  signInWithPhone: (phone: string) => Promise<AuthResult>;
  verifyPhoneOtp: (phone: string, otp: string, fullName?: string) => Promise<AuthResult>;
  signInWithGoogle: (params: { email: string; fullName?: string; googleId?: string; avatarUrl?: string }) => Promise<AuthResult>;
  completeOnboarding: (fullName: string, referralCode?: string) => Promise<AuthResult>;
  signInWithEmail: (email: string, pass: string) => Promise<boolean>;
  signUpWithEmail: (email: string, pass: string, fullName: string, phone: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  addFamilyMember: (member: Omit<FamilyMember, 'id'>) => Promise<void>;
  removeFamilyMember: (id: string) => Promise<void>;
  updateWalletBalance: (delta: number) => Promise<void>;
}

const INITIAL_FAMILY: FamilyMember[] = [
  {
    id: 'fam-1',
    name: 'Lakshmi Rao',
    relation: 'Parent',
    phone: '+91 98480 12345',
    emergencyContact: true,
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=120&auto=format&fit=crop&q=80',
  },
  {
    id: 'fam-2',
    name: 'Suresh Kumar',
    relation: 'Spouse',
    phone: '+91 98480 67890',
    emergencyContact: true,
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&auto=format&fit=crop&q=80',
  },
];

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

const PROFILE_KEY = 'driverbee_customer_profile';
const TOKEN_KEY = 'driverbee_customer_tokens';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<any | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>(INITIAL_FAMILY);

  const loadLocalProfile = async () => {
    try {
      const [stored, storedTokens, famStored] = await Promise.all([
        AsyncStorage.getItem(PROFILE_KEY),
        AsyncStorage.getItem(TOKEN_KEY),
        AsyncStorage.getItem('driverbee_family_members'),
      ]);

      if (storedTokens) {
        const parsedTokens = JSON.parse(storedTokens);
        if (parsedTokens?.accessToken) setAccessToken(parsedTokens.accessToken);
      }

      if (stored) {
        const parsed = JSON.parse(stored);
        setProfile(parsed);
        setUser({ id: parsed.id, email: parsed.email, phone: parsed.phone });
      } else {
        // Initial guest/demo active profile for zero-friction first launch
        const defaultProf: UserProfile = {
          id: 'cust-demo-1',
          full_name: 'Rajesh Varma',
          phone: '+91 98480 22334',
          email: 'rajesh.varma@gmail.com',
          role: 'customer',
          city: 'Warangal',
          wallet_balance: 1450,
          referral_code: 'RAJ2026',
          avatar_url: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
        };
        setProfile(defaultProf);
        setUser({ id: defaultProf.id, email: defaultProf.email, phone: defaultProf.phone });
        await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(defaultProf));
      }

      if (famStored) {
        setFamilyMembers(JSON.parse(famStored));
      }
    } catch (e) {
      console.warn('[Auth] Error loading profile:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadLocalProfile();
  }, []);

  const persistSession = async (p: UserProfile, tokens?: { accessToken?: string; refreshToken?: string }) => {
    setProfile(p);
    setUser({ id: p.id, phone: p.phone, email: p.email });
    await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(p));
    if (tokens?.accessToken) {
      setAccessToken(tokens.accessToken);
      await AsyncStorage.setItem(TOKEN_KEY, JSON.stringify(tokens));
    }
  };

  const refreshProfile = async () => {
    if (!profile?.id) return;
    try {
      const { ok, data } = await apiRequest(`/api/referrals?userId=${encodeURIComponent(profile.id)}`);
      const refCode = ok && data?.referralCode ? data.referralCode : profile.referral_code;

      const walRes = await apiRequest(`/api/wallet?userId=${encodeURIComponent(profile.id)}`);
      const walletBalance = walRes.ok && walRes.data?.wallet?.balance !== undefined
        ? Number(walRes.data.wallet.balance)
        : profile.wallet_balance;

      const updated: UserProfile = {
        ...profile,
        referral_code: refCode,
        wallet_balance: walletBalance,
      };
      setProfile(updated);
      await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(updated));
    } catch {}
  };

  const signInWithPhone = async (phone: string): Promise<AuthResult> => {
    try {
      const { ok, data } = await apiRequest('/api/auth/phone-otp', {
        method: 'POST',
        body: JSON.stringify({ action: 'request', phone }),
      });
      if (!ok || !data?.success) {
        return {
          success: false,
          resendAfterSeconds: data?.resendAfterSeconds,
          error: data?.error || 'Could not send OTP. Please check your mobile number.',
        };
      }
      return { success: true, resendAfterSeconds: data.resendAfterSeconds || 30 };
    } catch (err: any) {
      return { success: false, error: 'Network error while requesting OTP. Check backend connection.' };
    }
  };

  const verifyPhoneOtp = async (phone: string, otp: string, fullName?: string): Promise<AuthResult> => {
    try {
      const { ok, data } = await apiRequest('/api/auth/phone-otp', {
        method: 'POST',
        body: JSON.stringify({
          action: 'verify',
          phone,
          otp,
          role: 'customer',
          fullName: fullName?.trim() || undefined,
        }),
      });
      if (!ok || !data?.success || !data?.user) {
        return {
          success: false,
          error: data?.error || 'Invalid or expired OTP code.',
        };
      }
      const u = data.user;
      const newProfile: UserProfile = {
        id: u.id,
        full_name: u.full_name || fullName || 'DriverBee Customer',
        phone: u.phone || `+91${phone.replace(/\D/g, '').slice(-10)}`,
        email: u.email || `${phone.replace(/\D/g, '').slice(-10)}@driverbee.in`,
        role: u.role || 'customer',
        city: profile?.city || 'Warangal',
        wallet_balance: profile?.wallet_balance ?? 100,
        referral_code: u.referral_code || profile?.referral_code,
        avatar_url: u.avatar_url || profile?.avatar_url,
      };
      await persistSession(newProfile, { accessToken: data.accessToken, refreshToken: data.refreshToken });
      return { success: true, isNewUser: Boolean(data.isNewUser) };
    } catch (err: any) {
      return { success: false, error: 'Network error during OTP verification.' };
    }
  };

  const signInWithGoogle = async (params: {
    email: string;
    fullName?: string;
    googleId?: string;
    avatarUrl?: string;
  }): Promise<AuthResult> => {
    try {
      const { ok, data } = await apiRequest('/api/auth/google', {
        method: 'POST',
        body: JSON.stringify({ ...params, role: 'customer' }),
      });
      if (!ok || !data?.success || !data?.user) {
        return { success: false, error: data?.error || 'Google Sign-In failed' };
      }
      const u = data.user;
      const newProfile: UserProfile = {
        id: u.id,
        full_name: u.full_name || params.fullName || params.email.split('@')[0],
        phone: u.phone || profile?.phone || '+91 98480 22334',
        email: u.email || params.email,
        role: 'customer',
        city: profile?.city || 'Warangal',
        wallet_balance: profile?.wallet_balance ?? 100,
        referral_code: u.referral_code,
        avatar_url: u.avatar_url || params.avatarUrl || profile?.avatar_url,
      };
      await persistSession(newProfile, { accessToken: data.accessToken, refreshToken: data.refreshToken });
      return { success: true, isNewUser: Boolean(data.isNewUser) };
    } catch {
      return { success: false, error: 'Network error during Google Sign-In.' };
    }
  };

  const completeOnboarding = async (fullName: string, referralCode?: string): Promise<AuthResult> => {
    if (!profile) return { success: false, error: 'No active session' };
    try {
      await apiRequest('/api/profiles', {
        method: 'POST',
        body: JSON.stringify({
          action: 'update',
          id: profile.id,
          updates: { full_name: fullName.trim() },
        }),
      });

      let updatedBalance = profile.wallet_balance;
      if (referralCode && referralCode.trim()) {
        const refRes = await apiRequest('/api/referrals', {
          method: 'POST',
          body: JSON.stringify({ userId: profile.id, referralCode: referralCode.trim() }),
        });
        if (!refRes.ok || !refRes.data?.success) {
          return { success: false, error: refRes.data?.error || 'Invalid referral code' };
        }
        updatedBalance += Number(refRes.data.refereeDiscountCredited || 0);
      }

      const updated: UserProfile = {
        ...profile,
        full_name: fullName.trim(),
        wallet_balance: updatedBalance,
      };
      await persistSession(updated);
      return { success: true };
    } catch {
      return { success: false, error: 'Failed to save onboarding details.' };
    }
  };

  const signInWithEmail = async (email: string, pass: string): Promise<boolean> => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password: pass });
      if (data.user && !error) {
        const res = await signInWithGoogle({ email, fullName: email.split('@')[0] });
        return res.success;
      }
    } catch {}
    const res = await signInWithGoogle({ email, fullName: email.split('@')[0] });
    return res.success;
  };

  const signUpWithEmail = async (email: string, _pass: string, fullName: string, phone: string): Promise<boolean> => {
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    const { ok, data } = await apiRequest('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify({ email, fullName, phone: cleanPhone, role: 'customer' }),
    });
    if (ok && data?.success && data?.user) {
      await persistSession(
        {
          id: data.user.id,
          full_name: data.user.full_name || fullName,
          phone: data.user.phone || `+91${cleanPhone}`,
          email: data.user.email || email,
          role: 'customer',
          city: 'Warangal',
          wallet_balance: 0,
          referral_code: data.user.referral_code,
        },
        { accessToken: data.accessToken, refreshToken: data.refreshToken }
      );
      return true;
    }
    return false;
  };

  const signOut = async () => {
    try {
      const rawTokens = await AsyncStorage.getItem(TOKEN_KEY);
      if (rawTokens) {
        const parsed = JSON.parse(rawTokens);
        if (parsed?.refreshToken) {
          await apiRequest('/api/auth/token', {
            method: 'POST',
            body: JSON.stringify({ action: 'logout', refreshToken: parsed.refreshToken }),
          }).catch(() => {});
        }
      }
      await supabase.auth.signOut();
      await AsyncStorage.multiRemove([PROFILE_KEY, TOKEN_KEY]);
      setProfile(null);
      setUser(null);
      setAccessToken(null);
    } catch (e) {
      console.warn('Sign out error:', e);
    }
  };

  const addFamilyMember = async (member: Omit<FamilyMember, 'id'>) => {
    const newMember: FamilyMember = {
      ...member,
      id: 'fam-' + Date.now(),
    };
    const updated = [...familyMembers, newMember];
    setFamilyMembers(updated);
    await AsyncStorage.setItem('driverbee_family_members', JSON.stringify(updated));
  };

  const removeFamilyMember = async (id: string) => {
    const updated = familyMembers.filter((m) => m.id !== id);
    setFamilyMembers(updated);
    await AsyncStorage.setItem('driverbee_family_members', JSON.stringify(updated));
  };

  const updateWalletBalance = async (delta: number) => {
    if (!profile) return;
    const updated: UserProfile = {
      ...profile,
      wallet_balance: Math.max(0, (profile.wallet_balance || 0) + delta),
    };
    setProfile(updated);
    await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(updated));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        accessToken,
        isLoading,
        familyMembers,
        signInWithPhone,
        verifyPhoneOtp,
        signInWithGoogle,
        completeOnboarding,
        signInWithEmail,
        signUpWithEmail,
        signOut,
        refreshProfile,
        addFamilyMember,
        removeFamilyMember,
        updateWalletBalance,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
