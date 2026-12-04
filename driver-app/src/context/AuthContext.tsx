import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../services/supabase';
import { apiRequest } from '../services/apiClient';
import { DriverProfile, DriverApplication, DocumentType } from '../types';

interface AuthResult {
  success: boolean;
  resendAfterSeconds?: number;
  error?: string;
}

interface AuthContextType {
  user: any | null;
  driverProfile: DriverProfile | null;
  application: DriverApplication | null;
  isLoading: boolean;
  signInWithPhone: (phone: string) => Promise<AuthResult>;
  verifyOtp: (phone: string, otp: string, name?: string) => Promise<AuthResult>;
  submitApplication: (appData: Omit<DriverApplication, 'id' | 'status' | 'submittedAt'>) => Promise<void>;
  resubmitDocument: (docType: DocumentType, docNumber: string, uri: string, base64DataUrl?: string) => Promise<void>;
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
  tripsCount: 0,
  experienceYears: 9,
  vehicleType: 'Sedan / Chauffeur',
  vehicleModel: 'Swift Dzire / Multi-Car',
  vehicleNumber: 'TS-03-DB-4412',
  verificationStatus: 'APPROVED',
  isOnDuty: true,
  area: 'Warangal & Telangana',
  photoUrl: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=200&auto=format&fit=crop&q=80',
  todayEarnings: 0,
  totalEarnings: 0,
  acceptanceRate: 98,
};

function mapServerApplication(serverApp: any): DriverApplication {
  return {
    id: serverApp.id,
    userId: serverApp.user_id,
    fullName: serverApp.full_name,
    phone: serverApp.phone,
    email: serverApp.email,
    dob: serverApp.dob || '',
    address: serverApp.address || '',
    city: serverApp.city || 'Warangal',
    state: serverApp.state || 'Telangana',
    pincode: serverApp.pincode || '',
    experienceYears: Number(serverApp.experience_years || 1),
    vehicleTypes: Array.isArray(serverApp.vehicle_types) ? serverApp.vehicle_types : ['sedan'],
    serviceAreas: serverApp.service_areas || 'Telangana & AP',
    languages: Array.isArray(serverApp.languages) ? serverApp.languages : ['Telugu', 'English'],
    driveCustomerCars: serverApp.drive_customer_cars !== false,
    hasOwnVehicle: Boolean(serverApp.has_own_vehicle),
    emergencyContact: serverApp.emergency_contact || '',
    status: serverApp.status || 'PENDING',
    rejectionReason: serverApp.rejection_reason || undefined,
    submittedAt: serverApp.submitted_at || serverApp.created_at || new Date().toISOString(),
    documents: Array.isArray(serverApp.documents)
      ? serverApp.documents.map((d: any) => ({
          id: d.id,
          type: d.document_type,
          documentNumber: d.document_number_masked || d.documentNumber || 'Submitted',
          uri: d.thumbnail_url || d.signed_url || d.uri,
          status: d.verification_status || 'PENDING',
          rejectionNote: d.rejection_note || undefined,
        }))
      : [],
  };
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<any | null>(null);
  const [driverProfile, setDriverProfile] = useState<DriverProfile | null>(null);
  const [application, setApplication] = useState<DriverApplication | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadLocalDriverData = async () => {
    try {
      const [storedUser, storedProfile, storedApp] = await Promise.all([
        AsyncStorage.getItem('driverbee_partner_user'),
        AsyncStorage.getItem('driverbee_partner_profile'),
        AsyncStorage.getItem('driverbee_partner_application'),
      ]);

      if (storedProfile) {
        setDriverProfile(JSON.parse(storedProfile));
      } else {
        setDriverProfile(DEFAULT_PROFILE);
        await AsyncStorage.setItem('driverbee_partner_profile', JSON.stringify(DEFAULT_PROFILE));
      }

      if (storedApp) {
        const parsedApp = JSON.parse(storedApp);
        if (parsedApp?.id !== 'app-demo-1') {
          setApplication(parsedApp);
        }
      }

      const activeUserId = storedUser ? JSON.parse(storedUser)?.id : DEFAULT_PROFILE.id;
      if (activeUserId) {
        try {
          const { ok, data } = await apiRequest(`/api/driver-applications?userId=${encodeURIComponent(activeUserId)}`);
          if (ok && data?.application) {
            const mapped = mapServerApplication(data.application);
            setApplication(mapped);
            await AsyncStorage.setItem('driverbee_partner_application', JSON.stringify(mapped));
          }
        } catch {}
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
      const { ok, data: apiRes } = await apiRequest(`/api/drivers?id=${encodeURIComponent(driverProfile.id)}`);
      if (ok && apiRes?.driver) {
        const d = apiRes.driver;
        const updated: DriverProfile = {
          ...driverProfile,
          name: d.name || driverProfile.name,
          phone: d.phone || driverProfile.phone,
          area: d.area || driverProfile.area,
          isOnDuty: d.is_on_duty ?? driverProfile.isOnDuty,
          rating: Number(d.rating) || driverProfile.rating,
          tripsCount: typeof d.trips_count === 'number' ? d.trips_count : driverProfile.tripsCount,
          todayEarnings: typeof d.today_earnings === 'number' ? Number(d.today_earnings) : driverProfile.todayEarnings,
          photoUrl: d.photo_url || driverProfile.photoUrl,
        };
        setDriverProfile(updated);
        await AsyncStorage.setItem('driverbee_partner_profile', JSON.stringify(updated));
        return;
      }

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
          tripsCount: data.trips_count ?? driverProfile.tripsCount,
          todayEarnings: Number(data.today_earnings) || driverProfile.todayEarnings,
        };
        setDriverProfile(updated);
        await AsyncStorage.setItem('driverbee_partner_profile', JSON.stringify(updated));
      }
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
          error: data?.error || 'Could not send OTP',
        };
      }
      return { success: true, resendAfterSeconds: data.resendAfterSeconds || 30 };
    } catch {
      return { success: false, error: 'Network error requesting OTP.' };
    }
  };

  const verifyOtp = async (phone: string, otp: string, name?: string): Promise<AuthResult> => {
    try {
      const { ok, data } = await apiRequest('/api/auth/phone-otp', {
        method: 'POST',
        body: JSON.stringify({
          action: 'verify',
          phone,
          otp,
          role: 'driver',
          fullName: name?.trim() || undefined,
        }),
      });
      if (!ok || !data?.success || !data?.user) {
        return { success: false, error: data?.error || 'Invalid or expired OTP code' };
      }

      const clean = phone.replace(/\D/g, '').slice(-10);
      const u = { id: data.user.id, phone: data.user.phone || '+91 ' + clean };
      setUser(u);
      await AsyncStorage.setItem('driverbee_partner_user', JSON.stringify(u));

      const prof: DriverProfile = {
        ...DEFAULT_PROFILE,
        id: data.user.id,
        name: data.user.full_name || name || DEFAULT_PROFILE.name,
        phone: u.phone,
        isOnDuty: true,
      };
      setDriverProfile(prof);
      await AsyncStorage.setItem('driverbee_partner_profile', JSON.stringify(prof));
      if (data.accessToken) {
        await AsyncStorage.setItem('driverbee_partner_tokens', JSON.stringify({ accessToken: data.accessToken, refreshToken: data.refreshToken }));
      }
      return { success: true };
    } catch {
      return { success: false, error: 'Network error verifying OTP.' };
    }
  };

  const submitApplication = async (
    appData: Omit<DriverApplication, 'id' | 'status' | 'submittedAt'>
  ) => {
    let appId = '';
    let finalApp: DriverApplication | null = null;

    try {
      const appRes = await apiRequest('/api/driver-applications', {
        method: 'POST',
        body: JSON.stringify({
          user_id: appData.userId,
          full_name: appData.fullName,
          phone: appData.phone,
          email: appData.email,
          dob: appData.dob,
          address: appData.address,
          city: appData.city,
          state: appData.state,
          pincode: appData.pincode,
          experience_years: appData.experienceYears,
          vehicle_types: appData.vehicleTypes,
          service_areas: appData.serviceAreas,
          languages: appData.languages,
          drive_customer_cars: appData.driveCustomerCars,
          has_own_vehicle: appData.hasOwnVehicle,
          emergency_contact: appData.emergencyContact,
          availability_status: 'AVAILABLE',
        }),
      });
      if (appRes.ok && appRes.data?.application?.id) {
        appId = appRes.data.application.id;
      }
    } catch {}

    if (!appId) {
      appId = `app_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    }

    const uploadedDocs = [...appData.documents];
    for (let i = 0; i < uploadedDocs.length; i++) {
      const doc = uploadedDocs[i];
      if (!doc.base64) continue;
      try {
        const upRes = await apiRequest('/api/driver-applications/upload-document', {
          method: 'POST',
          body: JSON.stringify({
            applicationId: appId,
            documentType: doc.type,
            fileBase64: doc.base64,
            originalFilename: `${doc.type.toLowerCase()}.jpg`,
            documentNumber: doc.documentNumber,
          }),
        });
        if (upRes.ok && upRes.data?.document) {
          uploadedDocs[i] = {
            ...doc,
            id: upRes.data.document.id,
            documentNumber: upRes.data.document.document_number_masked || doc.documentNumber,
            uri: upRes.data.document.thumbnail_url || doc.uri,
            status: upRes.data.document.verification_status || 'PENDING',
          };
        }
      } catch {}
    }

    try {
      const fetchRes = await apiRequest(`/api/driver-applications?userId=${encodeURIComponent(appData.userId)}`);
      if (fetchRes.ok && fetchRes.data?.application) {
        finalApp = mapServerApplication(fetchRes.data.application);
      }
    } catch {}

    if (!finalApp) {
      finalApp = {
        ...appData,
        documents: uploadedDocs,
        id: appId,
        status: 'PENDING',
        submittedAt: new Date().toISOString(),
      };
    }

    setApplication(finalApp);
    await AsyncStorage.setItem('driverbee_partner_application', JSON.stringify(finalApp));
  };

  const resubmitDocument = async (
    docType: DocumentType,
    docNumber: string,
    uri: string,
    base64DataUrl?: string
  ) => {
    if (!application) return;
    if (base64DataUrl) {
      try {
        await apiRequest('/api/driver-applications/upload-document', {
          method: 'POST',
          body: JSON.stringify({
            applicationId: application.id,
            documentType: docType,
            fileBase64: base64DataUrl,
            originalFilename: `${docType.toLowerCase()}.jpg`,
            documentNumber: docNumber,
          }),
        });
      } catch {}
    }
    const updatedDocs = application.documents.map((d) =>
      d.type === docType
        ? { ...d, documentNumber: docNumber, uri, status: 'PENDING' as const, rejectionNote: undefined }
        : d
    );
    const updatedApp: DriverApplication = { ...application, documents: updatedDocs, status: 'PENDING' };
    setApplication(updatedApp);
    await AsyncStorage.setItem('driverbee_partner_application', JSON.stringify(updatedApp));
  };

  const toggleDuty = async (isOnDuty: boolean) => {
    if (!driverProfile) return;
    const updated: DriverProfile = { ...driverProfile, isOnDuty };
    setDriverProfile(updated);
    await AsyncStorage.setItem('driverbee_partner_profile', JSON.stringify(updated));

    try {
      await apiRequest('/api/drivers', {
        method: 'PATCH',
        body: JSON.stringify({ id: driverProfile.id, action: 'toggle-duty', is_on_duty: isOnDuty }),
      });
    } catch {}
  };

  const signOut = async () => {
    try {
      await supabase.auth.signOut();
      await AsyncStorage.multiRemove([
        'driverbee_partner_user',
        'driverbee_partner_profile',
        'driverbee_partner_application',
        'driverbee_partner_tokens',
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
