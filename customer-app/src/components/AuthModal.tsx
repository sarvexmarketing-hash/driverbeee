import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { X, Phone, Lock, Mail, User, ShieldCheck, ArrowRight } from 'lucide-react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { DriverBeeLogo } from './DriverBeeLogo';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'phone' | 'email';
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, initialMode = 'phone' }) => {
  const { signInWithPhone, verifyPhoneOtp, signInWithEmail, signUpWithEmail } = useAuth();

  const [authMethod, setAuthMethod] = useState<'phone' | 'email'>(initialMode);
  const [phone, setPhone] = useState('9848022334');
  const [otp, setOtp] = useState('');
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSendOtp = async () => {
    if (phone.length < 10) {
      setErrorMsg('Please enter a valid 10-digit mobile number');
      return;
    }
    setErrorMsg(null);
    setIsLoading(true);
    try {
      await signInWithPhone(phone);
      setIsOtpSent(true);
    } catch (e: any) {
      setErrorMsg(e.message || 'Error sending OTP');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otp.length < 6) {
      setErrorMsg('Please enter the 6-digit OTP code');
      return;
    }
    setErrorMsg(null);
    setIsLoading(true);
    try {
      const ok = await verifyPhoneOtp(phone, otp, fullName);
      if (ok) {
        onClose();
      } else {
        setErrorMsg('Invalid OTP code. Please enter 123456 or the code sent to your phone.');
      }
    } catch (e: any) {
      setErrorMsg(e.message || 'OTP verification failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleEmailAuth = async () => {
    if (!email || !password) {
      setErrorMsg('Please enter email and password');
      return;
    }
    setErrorMsg(null);
    setIsLoading(true);
    try {
      if (isSignUp) {
        await signUpWithEmail(email, password, fullName || 'Customer', phone);
      } else {
        await signInWithEmail(email, password);
      }
      onClose();
    } catch (e: any) {
      setErrorMsg(e.message || 'Authentication error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal visible={isOpen} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
        <View style={styles.modalCard}>
          {/* Header */}
          <View style={styles.header}>
            <DriverBeeLogo height={28} />
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={18} color={COLORS.navy[700]} />
            </TouchableOpacity>
          </View>

          {/* Title */}
          <Text style={styles.title}>
            {authMethod === 'phone'
              ? isOtpSent
                ? 'Enter Verification Code'
                : 'Customer Mobile Login'
              : isSignUp
              ? 'Create DriverBee Account'
              : 'Sign In With Email'}
          </Text>
          <Text style={styles.subtitle}>
            {authMethod === 'phone'
              ? isOtpSent
                ? `6-digit OTP sent to +91 ${phone}`
                : 'Enter your phone number to receive instant SMS verification'
              : 'Access your saved trips, family bookings, and chauffeur wallet'}
          </Text>

          {errorMsg && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          )}

          {/* Form */}
          {authMethod === 'phone' ? (
            !isOtpSent ? (
              <View style={styles.formContainer}>
                <View style={styles.phoneInputRow}>
                  <View style={styles.countryCodeBox}>
                    <Text style={styles.flag}>🇮🇳</Text>
                    <Text style={styles.countryCode}>+91</Text>
                  </View>
                  <TextInput
                    style={styles.phoneInput}
                    value={phone}
                    onChangeText={setPhone}
                    placeholder="Enter 10-digit number"
                    placeholderTextColor={COLORS.navy[400]}
                    keyboardType="phone-pad"
                    maxLength={10}
                  />
                </View>

                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={handleSendOtp}
                  disabled={isLoading}
                  activeOpacity={0.85}
                >
                  {isLoading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <>
                      <Text style={styles.primaryBtnText}>Get OTP Code</Text>
                      <ArrowRight size={18} color="#FFFFFF" />
                    </>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.switchMethodBtn}
                  onPress={() => setAuthMethod('email')}
                >
                  <Text style={styles.switchMethodText}>Or sign in with email address</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.formContainer}>
                <TextInput
                  style={styles.otpInput}
                  value={otp}
                  onChangeText={setOtp}
                  placeholder="• • • • • •"
                  placeholderTextColor={COLORS.navy[300]}
                  keyboardType="number-pad"
                  maxLength={6}
                  textAlign="center"
                />

                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={handleVerifyOtp}
                  disabled={isLoading}
                  activeOpacity={0.85}
                >
                  {isLoading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Verify & Continue</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.resendBtn}
                  onPress={() => setIsOtpSent(false)}
                >
                  <Text style={styles.resendText}>Change Mobile Number</Text>
                </TouchableOpacity>
              </View>
            )
          ) : (
            <View style={styles.formContainer}>
              {isSignUp && (
                <View style={styles.inputBox}>
                  <User size={16} color={COLORS.navy[500]} />
                  <TextInput
                    style={styles.textInput}
                    value={fullName}
                    onChangeText={setFullName}
                    placeholder="Full Name"
                    placeholderTextColor={COLORS.navy[400]}
                  />
                </View>
              )}

              <View style={styles.inputBox}>
                <Mail size={16} color={COLORS.navy[500]} />
                <TextInput
                  style={styles.textInput}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="Email Address"
                  placeholderTextColor={COLORS.navy[400]}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>

              <View style={styles.inputBox}>
                <Lock size={16} color={COLORS.navy[500]} />
                <TextInput
                  style={styles.textInput}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Password"
                  placeholderTextColor={COLORS.navy[400]}
                  secureTextEntry
                />
              </View>

              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={handleEmailAuth}
                disabled={isLoading}
                activeOpacity={0.85}
              >
                {isLoading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryBtnText}>{isSignUp ? 'Create Account' : 'Sign In'}</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.switchMethodBtn}
                onPress={() => setIsSignUp(!isSignUp)}
              >
                <Text style={styles.switchMethodText}>
                  {isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.switchMethodBtn}
                onPress={() => setAuthMethod('phone')}
              >
                <Text style={styles.switchMethodText}>Or sign in with Phone SMS OTP</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(7, 11, 20, 0.7)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    ...SHADOWS.modal,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.navy[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.navy[950],
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.navy[500],
    marginTop: 4,
    marginBottom: 16,
  },
  errorBox: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 10,
    padding: 8,
    marginBottom: 12,
  },
  errorText: {
    fontSize: 11,
    color: '#B91C1C',
    fontWeight: '600',
  },
  formContainer: {
    gap: 12,
  },
  phoneInputRow: {
    flexDirection: 'row',
    borderWidth: 1.5,
    borderColor: COLORS.navy[200],
    borderRadius: 14,
    height: 48,
    overflow: 'hidden',
  },
  countryCodeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.navy[100],
    paddingHorizontal: 12,
    gap: 6,
    borderRightWidth: 1,
    borderRightColor: COLORS.navy[200],
  },
  flag: {
    fontSize: 16,
  },
  countryCode: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.navy[800],
  },
  phoneInput: {
    flex: 1,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.navy[950],
  },
  otpInput: {
    height: 52,
    borderWidth: 2,
    borderColor: COLORS.bee[500],
    borderRadius: 14,
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 10,
    color: COLORS.navy[950],
    backgroundColor: COLORS.bee[50],
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    backgroundColor: COLORS.navy[50],
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
    gap: 8,
  },
  textInput: {
    flex: 1,
    fontSize: 13,
    color: COLORS.navy[950],
  },
  primaryBtn: {
    backgroundColor: COLORS.bee[600],
    height: 48,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
    ...SHADOWS.cta,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  switchMethodBtn: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  switchMethodText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy[600],
  },
  resendBtn: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  resendText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.bee[700],
  },
});
