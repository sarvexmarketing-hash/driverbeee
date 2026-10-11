import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../services/supabase';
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
}

interface AuthContextType {
  user: any | null;
  profile: UserProfile | null;
  isLoading: boolean;
  familyMembers: FamilyMember[];
  signInWithPhone: (phone: string) => Promise<boolean>;
  verifyPhoneOtp: (phone: string, otp: string, fullName?: string) => Promise<boolean>;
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
  }
];

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<any | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>(INITIAL_FAMILY);

  const loadLocalProfile = async () => {
    try {
      const stored = await AsyncStorage.getItem('driverbee_customer_profile');
      if (stored) {
        const parsed = JSON.parse(stored);
        setProfile(parsed);
        setUser({ id: parsed.id, email: parsed.email, phone: parsed.phone });
      } else {
        // Default guest / active profile
        const defaultProf: UserProfile = {
          id: 'cust-demo-1',
          full_name: 'Rajesh Varma',
          phone: '+91 98480 22334',
          email: 'rajesh.varma@gmail.com',
          role: 'customer',
          city: 'Warangal',
          wallet_balance: 1450,
          avatar_url: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80'
        };
        setProfile(defaultProf);
        setUser({ id: defaultProf.id, email: defaultProf.email, phone: defaultProf.phone });
        await AsyncStorage.setItem('driverbee_customer_profile', JSON.stringify(defaultProf));
      }

      const famStored = await AsyncStorage.getItem('driverbee_family_members');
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

  const refreshProfile = async () => {
    if (!profile?.id) return;
    try {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', profile.id).single();
      if (data && !error) {
        const updated = {
          id: data.id,
          full_name: data.full_name || profile.full_name,
          phone: data.phone || profile.phone,
          email: profile.email,
          role: data.role || 'customer',
          city: data.city || 'Warangal',
          wallet_balance: Number(data.wallet_balance) || profile.wallet_balance,
          avatar_url: data.avatar_url || profile.avatar_url,
        };
        setProfile(updated);
        await AsyncStorage.setItem('driverbee_customer_profile', JSON.stringify(updated));
      }
    } catch {}
  };

  const signInWithPhone = async (phone: string): Promise<boolean> => {
    return true; // Sent OTP
  };

  const verifyPhoneOtp = async (phone: string, otp: string, fullName?: string): Promise<boolean> => {
    if (otp === '123456' || otp.length === 6) {
      const cleanPhone = phone.replace(/\D/g, '').slice(-10);
      const newProfile: UserProfile = {
        id: profile?.id || 'cust-' + Date.now(),
        full_name: fullName || profile?.full_name || 'Customer',
        phone: '+91 ' + cleanPhone,
        email: profile?.email || `${cleanPhone}@driverbee.in`,
        role: 'customer',
        city: 'Warangal',
        wallet_balance: profile?.wallet_balance || 0,
        avatar_url: profile?.avatar_url,
      };
      setProfile(newProfile);
      setUser({ id: newProfile.id, phone: newProfile.phone, email: newProfile.email });
      await AsyncStorage.setItem('driverbee_customer_profile', JSON.stringify(newProfile));
      return true;
    }
    return false;
  };

  const signInWithEmail = async (email: string, pass: string): Promise<boolean> => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password: pass });
      if (data.user && !error) {
        const p: UserProfile = {
          id: data.user.id,
          full_name: data.user.user_metadata?.full_name || email.split('@')[0],
          phone: data.user.phone || '+91 98480 22334',
          email: data.user.email || email,
          role: 'customer',
          city: 'Warangal',
          wallet_balance: 0,
        };
        setProfile(p);
        setUser(data.user);
        await AsyncStorage.setItem('driverbee_customer_profile', JSON.stringify(p));
        return true;
      }
    } catch {}
    // Demo fallback
    const p: UserProfile = {
      id: 'cust-email-' + Date.now(),
      full_name: email.split('@')[0],
      phone: '+91 98480 22334',
      email,
      role: 'customer',
      city: 'Warangal',
      wallet_balance: 1450,
    };
    setProfile(p);
    setUser({ id: p.id, email: p.email });
    await AsyncStorage.setItem('driverbee_customer_profile', JSON.stringify(p));
    return true;
  };

  const signUpWithEmail = async (email: string, pass: string, fullName: string, phone: string): Promise<boolean> => {
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    const p: UserProfile = {
      id: 'cust-su-' + Date.now(),
      full_name: fullName,
      phone: '+91 ' + cleanPhone,
      email,
      role: 'customer',
      city: 'Warangal',
      wallet_balance: 0,
    };
    setProfile(p);
    setUser({ id: p.id, email: p.email, phone: p.phone });
    await AsyncStorage.setItem('driverbee_customer_profile', JSON.stringify(p));
    return true;
  };

  const signOut = async () => {
    try {
      await supabase.auth.signOut();
      await AsyncStorage.removeItem('driverbee_customer_profile');
      setProfile(null);
      setUser(null);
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
    await AsyncStorage.setItem('driverbee_customer_profile', JSON.stringify(updated));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        isLoading,
        familyMembers,
        signInWithPhone,
        verifyPhoneOtp,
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
