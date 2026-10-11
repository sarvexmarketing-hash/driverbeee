import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../services/supabase';
import { DriverProfile, DriverApplication, ApplicationStatus, DocumentType } from '../types';

interface AuthContextType {
  user: any | null;
  driverProfile: DriverProfile | null;
  application: DriverApplication | null;
  isLoading: boolean;
  signInWithPhone: (phone: string) => Promise<boolean>;
  verifyOtp: (phone: string, otp: string, name?: string) => Promise<boolean>;
  submitApplication: (appData: Omit<DriverApplication, 'id' | 'status' | 'submittedAt'>) => Promise<void>;
  resubmitDocument: (docType: DocumentType, docNumber: string, uri: string) => Promise<void>;
  toggleDuty: (isOnDuty: boolean) => Promise<void>;
  signOut: () => Promise<void>;
  refreshDriverData: () => Promise<void>;
}

const DEFAULT_PROFILE: DriverProfile = {
  id: 'drv-demo-1',
  name: 'Ramesh Naidu',
  phone: '+91 98491 11223',
  badge: 'Master Chauffeur',
  rating: 4.95,
  tripsCount: 1420,
  isOnDuty: true,
  area: 'Warangal Local',
  photoUrl: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=200&auto=format&fit=crop&q=80',
  todayEarnings: 1850,
  totalEarnings: 48900,
  acceptanceRate: 98,
};

const DEFAULT_APPLICATION: DriverApplication = {
  id: 'app-demo-1',
  userId: 'drv-demo-1',
  fullName: 'Ramesh Naidu',
  phone: '+91 98491 11223',
  email: 'ramesh.naidu@gmail.com',
  dob: '1992-04-12',
  address: 'Hanamkonda, Warangal',
  city: 'Warangal',
  state: 'Telangana',
  pincode: '506001',
  experienceYears: 8,
  vehicleTypes: ['sedan', 'suv', 'hatchback', 'luxury'],
  serviceAreas: 'Hanamkonda, Kazipet, Warangal Local',
  languages: ['Telugu', 'Hindi', 'English'],
  driveCustomerCars: true,
  hasOwnVehicle: false,
  emergencyContact: 'Family: +91 98480 11223',
  status: 'APPROVED',
  submittedAt: '2026-09-15',
  documents: [
    { type: 'AADHAAR', documentNumber: 'XXXX-XXXX-4412', status: 'APPROVED' },
    { type: 'PAN', documentNumber: 'ABCDE1234F', status: 'APPROVED' },
    { type: 'DRIVING_LICENSE', documentNumber: 'TS-03-2015-004491', status: 'APPROVED' },
  ],
};

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<any | null>(null);
  const [driverProfile, setDriverProfile] = useState<DriverProfile | null>(null);
  const [application, setApplication] = useState<DriverApplication | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadLocalDriverData = async () => {
    try {
      const storedUser = await AsyncStorage.getItem('driverbee_partner_user');
      const storedProfile = await AsyncStorage.getItem('driverbee_partner_profile');
      const storedApp = await AsyncStorage.getItem('driverbee_partner_application');

      if (storedProfile) {
        setDriverProfile(JSON.parse(storedProfile));
      } else {
        setDriverProfile(DEFAULT_PROFILE);
        await AsyncStorage.setItem('driverbee_partner_profile', JSON.stringify(DEFAULT_PROFILE));
      }

      if (storedApp) {
        setApplication(JSON.parse(storedApp));
      } else {
        setApplication(DEFAULT_APPLICATION);
        await AsyncStorage.setItem('driverbee_partner_application', JSON.stringify(DEFAULT_APPLICATION));
      }

      if (storedUser) {
        setUser(JSON.parse(storedUser));
      } else {
        const u = { id: DEFAULT_PROFILE.id, phone: DEFAULT_PROFILE.phone };
        setUser(u);
        await AsyncStorage.setItem('driverbee_partner_user', JSON.stringify(u));
      }
    } catch (e) {
      console.warn('Error loading driver partner data:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadLocalDriverData();
  }, []);

  const refreshDriverData = async () => {
    if (!driverProfile?.id) return;
    try {
      const { data, error } = await supabase
        .from('driver_profiles')
        .select('*')
        .eq('id', driverProfile.id)
        .single();

      if (data && !error) {
        const updated: DriverProfile = {
          ...driverProfile,
          isOnDuty: data.is_on_duty ?? driverProfile.isOnDuty,
          rating: Number(data.rating) || driverProfile.rating,
          tripsCount: data.trips_count || driverProfile.tripsCount,
          todayEarnings: Number(data.today_earnings) || driverProfile.todayEarnings,
        };
        setDriverProfile(updated);
        await AsyncStorage.setItem('driverbee_partner_profile', JSON.stringify(updated));
      }
    } catch {}
  };

  const signInWithPhone = async (phone: string): Promise<boolean> => {
    return true; // Sent OTP
  };

  const verifyOtp = async (phone: string, otp: string, name?: string): Promise<boolean> => {
    if (otp === '123456' || otp.length === 6) {
      const clean = phone.replace(/\D/g, '').slice(-10);
      const u = { id: 'drv-' + clean, phone: '+91 ' + clean };
      setUser(u);
      await AsyncStorage.setItem('driverbee_partner_user', JSON.stringify(u));

      if (!driverProfile) {
        const p: DriverProfile = {
          id: u.id,
          name: name || 'Driver Partner',
          phone: u.phone,
          badge: 'DriverBee Verified',
          rating: 5.0,
          tripsCount: 0,
          isOnDuty: true,
          area: 'Warangal Local',
          photoUrl: DEFAULT_PROFILE.photoUrl,
          todayEarnings: 0,
          totalEarnings: 0,
          acceptanceRate: 100,
        };
        setDriverProfile(p);
        await AsyncStorage.setItem('driverbee_partner_profile', JSON.stringify(p));
      }
      return true;
    }
    return false;
  };

  const submitApplication = async (
    appData: Omit<DriverApplication, 'id' | 'status' | 'submittedAt'>
  ) => {
    const newApp: DriverApplication = {
      ...appData,
      id: 'app-' + Date.now(),
      status: 'UNDER_REVIEW',
      submittedAt: new Date().toISOString(),
    };
    setApplication(newApp);
    await AsyncStorage.setItem('driverbee_partner_application', JSON.stringify(newApp));

    // Try posting to backend
    try {
      await supabase.from('driver_applications').insert({
        id: newApp.id,
        user_id: newApp.userId,
        full_name: newApp.fullName,
        phone: newApp.phone,
        email: newApp.email,
        dob: newApp.dob,
        address: newApp.address,
        city: newApp.city,
        state: newApp.state,
        pincode: newApp.pincode,
        experience_years: newApp.experienceYears,
        vehicle_types: newApp.vehicleTypes,
        service_areas: newApp.serviceAreas,
        languages: newApp.languages,
        drive_customer_cars: newApp.driveCustomerCars,
        has_own_vehicle: newApp.hasOwnVehicle,
        emergency_contact: newApp.emergencyContact,
        status: 'UNDER_REVIEW',
      });
    } catch {}
  };

  const resubmitDocument = async (docType: DocumentType, docNumber: string, uri: string) => {
    if (!application) return;

    const updatedDocs = application.documents.map((d) =>
      d.type === docType
        ? { ...d, documentNumber: docNumber, uri, status: 'PENDING' as const, rejectionNote: undefined }
        : d
    );

    const updatedApp: DriverApplication = {
      ...application,
      documents: updatedDocs,
      status: 'UNDER_REVIEW',
    };
    setApplication(updatedApp);
    await AsyncStorage.setItem('driverbee_partner_application', JSON.stringify(updatedApp));
  };

  const toggleDuty = async (isOnDuty: boolean) => {
    if (!driverProfile) return;
    const updated: DriverProfile = {
      ...driverProfile,
      isOnDuty,
    };
    setDriverProfile(updated);
    await AsyncStorage.setItem('driverbee_partner_profile', JSON.stringify(updated));

    try {
      await supabase
        .from('driver_profiles')
        .update({ is_on_duty: isOnDuty })
        .eq('id', driverProfile.id);
    } catch {}
  };

  const signOut = async () => {
    try {
      await supabase.auth.signOut();
      await AsyncStorage.multiRemove([
        'driverbee_partner_user',
        'driverbee_partner_profile',
        'driverbee_partner_application',
      ]);
      setUser(null);
      setDriverProfile(null);
      setApplication(null);
    } catch (e) {
      console.warn('Sign out error:', e);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        driverProfile,
        application,
        isLoading,
        signInWithPhone,
        verifyOtp,
        submitApplication,
        resubmitDocument,
        toggleDuty,
        signOut,
        refreshDriverData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
