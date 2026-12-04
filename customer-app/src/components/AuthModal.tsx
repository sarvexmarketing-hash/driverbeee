import React, { useState, useEffect } from 'react';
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
import { X, Mail, User, ShieldCheck, ArrowRight, Gift, RefreshCw } from 'lucide-react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { DriverBeeLogo } from './DriverBeeLogo';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'phone' | 'google';
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose }) => {
  const { signInWithPhone, verifyPhoneOtp, signInWithGoogle, completeOnboarding } = useAuth();

  const [step, setStep] = useState<'phone' | 'otp' | 'google' | 'onboarding'>('phone');
  const [phone, setPhone] = useState('9848022334');
  const [otp, setOtp] = useState('');
  const [resendTimer, setResendTimer] = useState(0);
  const [googleEmail, setGoogleEmail] = useState('');
  const [googleName, setGoogleName] = useState('');
  const [fullName, setFullName] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = setTimeout(() => setResendTimer((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendTimer]);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      setOtp('');
      setStep('phone');
    }
  }, [isOpen]);

  const handleSendOtp = async () => {
    const clean = phone.replace(/\D/g, '');
    if (clean.length < 10) {
      setErrorMsg('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    setErrorMsg(null);
    setIsLoading(true);
    const res = await signInWithPhone(clean);
    setIsLoading(false);

    if (!res.success) {
      setErrorMsg(res.error || 'Unable to send OTP.');
      return;
    }
    setResendTimer(res.resendAfterSeconds || 30);
    setStep('otp');
  };

  const handleVerifyOtp = async () => {
    const cleanOtp = otp.trim();
    if (cleanOtp.length !== 6) {
      setErrorMsg('Please enter the 6-digit OTP code (demo: 123456).');
      return;
    }
    setErrorMsg(null);
    setIsLoading(true);
    const res = await verifyPhoneOtp(phone, cleanOtp, fullName || undefined);
    setIsLoading(false);

    if (!res.success) {
      setErrorMsg(res.error || 'Invalid OTP code.');
      return;
    }
    if (res.isNewUser) {
      setStep('onboarding');
    } else {
      onClose();
    }
  };

  const handleGoogleSignIn = async () => {
    const cleanEmail = googleEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg('Please enter a valid Google email address.');
      return;
    }
    setErrorMsg(null);
    setIsLoading(true);
    const res = await signInWithGoogle({
      email: cleanEmail,
      fullName: googleName.trim() || cleanEmail.split('@')[0],
    });
    setIsLoading(false);
    if (!res.success) {
      setErrorMsg(res.error || 'Google Sign-In failed.');
      return;
    }
    if (res.isNewUser) {
      setFullName(googleName.trim() || cleanEmail.split('@')[0]);
      setStep('onboarding');
    } else {
      onClose();
    }
  };

  const handleFinishOnboarding = async () => {
    if (!fullName.trim()) {
      setErrorMsg('Please enter your name so drivers can identify you.');
      return;
    }
    setErrorMsg(null);
    setIsLoading(true);
    const res = await completeOnboarding(fullName, referralCode);
    setIsLoading(false);
    if (!res.success) {
      setErrorMsg(res.error || 'Could not complete setup.');
      return;
    }
    onClose();
  };

  return (
    <Modal visible={isOpen} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
        <View style={styles.modalCard}>
          <View style={styles.header}>
            <DriverBeeLogo height={28} />
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={18} color={COLORS.navy[700]} />
            </TouchableOpacity>
          </View>

          <Text style={styles.title}>
            {step === 'phone' && 'Welcome to DriverBee'}
            {step === 'otp' && 'Verify Mobile Number'}
            {step === 'google' && 'Continue with Google'}
            {step === 'onboarding' && 'Complete Quick Setup'}
          </Text>
          <Text style={styles.subtitle}>
            {step === 'phone' && 'Fast OTP login — no duplicate accounts, instant booking'}
            {step === 'otp' && `Enter 6-digit OTP sent to +91 ${phone} (Staging PIN: 123456)`}
            {step === 'google' && 'Sign in securely with your Google account'}
            {step === 'onboarding' && 'Tell us your name & apply a referral code if you have one'}
          </Text>

          {errorMsg && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          )}

          {step === 'phone' && (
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
                  placeholder="Enter 10-digit mobile"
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
                    <Text style={styles.primaryBtnText}>Send OTP</Text>
                    <ArrowRight size={18} color="#FFFFFF" />
                  </>
                )}
              </TouchableOpacity>

              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>OR</Text>
                <View style={styles.dividerLine} />
              </View>

              <TouchableOpacity
                style={styles.googleBtn}
                onPress={() => {
                  setErrorMsg(null);
                  setStep('google');
                }}
                activeOpacity={0.85}
              >
                <View style={styles.googleBadge}>
                  <Text style={styles.googleG}>G</Text>
                </View>
                <Text style={styles.googleBtnText}>Continue with Google</Text>
              </TouchableOpacity>
            </View>
          )}

          {step === 'otp' && (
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

              <View style={styles.otpFooterRow}>
                <TouchableOpacity onPress={() => setStep('phone')}>
                  <Text style={styles.resendText}>Change Number</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleSendOtp}
                  disabled={resendTimer > 0 || isLoading}
                  style={styles.resendTimerBtn}
                >
                  <RefreshCw size={12} color={resendTimer > 0 ? COLORS.navy[400] : COLORS.bee[700]} />
                  <Text style={[styles.resendText, resendTimer > 0 && { color: COLORS.navy[400] }]}>
                    {resendTimer > 0 ? `Resend in ${resendTimer}s` : 'Resend OTP'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {step === 'google' && (
            <View style={styles.formContainer}>
              <View style={styles.inputBox}>
                <User size={16} color={COLORS.navy[500]} />
                <TextInput
                  style={styles.textInput}
                  value={googleName}
                  onChangeText={setGoogleName}
                  placeholder="Full Name (optional)"
                  placeholderTextColor={COLORS.navy[400]}
                />
              </View>

              <View style={styles.inputBox}>
                <Mail size={16} color={COLORS.navy[500]} />
                <TextInput
                  style={styles.textInput}
                  value={googleEmail}
                  onChangeText={setGoogleEmail}
                  placeholder="your.name@gmail.com"
                  placeholderTextColor={COLORS.navy[400]}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>

              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={handleGoogleSignIn}
                disabled={isLoading}
                activeOpacity={0.85}
              >
                {isLoading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryBtnText}>Sign In with Google</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity style={styles.switchMethodBtn} onPress={() => setStep('phone')}>
                <Text style={styles.switchMethodText}>Back to Mobile OTP Login</Text>
              </TouchableOpacity>
            </View>
          )}

          {step === 'onboarding' && (
            <View style={styles.formContainer}>
              <View style={styles.inputBox}>
                <User size={16} color={COLORS.navy[500]} />
                <TextInput
                  style={styles.textInput}
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Your Full Name"
                  placeholderTextColor={COLORS.navy[400]}
                />
              </View>

              <View style={styles.inputBox}>
                <Gift size={16} color={COLORS.bee[600]} />
                <TextInput
                  style={styles.textInput}
                  value={referralCode}
                  onChangeText={setReferralCode}
                  placeholder="Referral Code (Optional)"
                  placeholderTextColor={COLORS.navy[400]}
                  autoCapitalize="characters"
                />
              </View>

              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={handleFinishOnboarding}
                disabled={isLoading}
                activeOpacity={0.85}
              >
                {isLoading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryBtnText}>Start Booking Rides</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity style={styles.switchMethodBtn} onPress={onClose}>
                <Text style={styles.switchMethodText}>Skip for now</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.trustBar}>
            <ShieldCheck size={14} color={COLORS.status.success} />
            <Text style={styles.trustText}>Encrypted JWT Session • Zero Duplicate Accounts</Text>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(7, 11, 20, 0.7)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    paddingBottom: 34,
    ...SHADOWS.modal,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.navy[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.navy[950],
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.navy[500],
    marginTop: 4,
    marginBottom: 18,
    lineHeight: 17,
  },
  errorBox: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 12,
    padding: 10,
    marginBottom: 14,
  },
  errorText: {
    fontSize: 12,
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
    overflow: 'hidden',
    height: 50,
  },
  countryCodeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.navy[100],
    paddingHorizontal: 14,
    gap: 6,
    borderRightWidth: 1,
    borderRightColor: COLORS.navy[200],
  },
  flag: {
    fontSize: 16,
  },
  countryCode: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.navy[800],
  },
  phoneInput: {
    flex: 1,
    paddingHorizontal: 14,
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.navy[950],
  },
  otpInput: {
    height: 56,
    borderWidth: 2,
    borderColor: COLORS.bee[500],
    borderRadius: 14,
    fontSize: 24,
    fontWeight: '900',
    color: COLORS.navy[950],
    letterSpacing: 8,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.navy[50],
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    gap: 10,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.navy[950],
  },
  primaryBtn: {
    backgroundColor: COLORS.bee[500],
    height: 50,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 2,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.navy[200],
  },
  dividerText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.navy[400],
  },
  googleBtn: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.navy[200],
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  googleBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleG: {
    fontSize: 14,
    fontWeight: '900',
    color: '#2563EB',
  },
  googleBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.navy[900],
  },
  otpFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  resendTimerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  resendText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.bee[700],
  },
  switchMethodBtn: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  switchMethodText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy[600],
  },
  trustBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 20,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.navy[100],
  },
  trustText: {
    fontSize: 11,
    color: COLORS.navy[400],
    fontWeight: '600',
  },
});
