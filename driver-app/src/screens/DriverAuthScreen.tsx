import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { ArrowRight, RefreshCw } from 'lucide-react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { DriverBeeLogo } from '../components/DriverBeeLogo';
import { useAuth } from '../context/AuthContext';

export const DriverAuthScreen: React.FC = () => {
  const { signInWithPhone, verifyOtp } = useAuth();
  const [phone, setPhone] = useState('9849111223');
  const [otp, setOtp] = useState('');
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [fullName, setFullName] = useState('Ramesh Naidu');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = setTimeout(() => setResendTimer((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendTimer]);

  const handleSendOtp = async () => {
    if (phone.replace(/\D/g, '').length < 10) {
      setErrorMsg('Enter a valid 10-digit mobile number');
      return;
    }
    setErrorMsg(null);
    setIsLoading(true);
    const res = await signInWithPhone(phone);
    setIsLoading(false);
    if (!res.success) {
      setErrorMsg(res.error || 'Could not send OTP.');
      return;
    }
    setResendTimer(res.resendAfterSeconds || 30);
    setIsOtpSent(true);
  };

  const handleVerify = async () => {
    if (otp.trim().length !== 6) {
      setErrorMsg('Enter the 6-digit OTP code (demo: 123456)');
      return;
    }
    setErrorMsg(null);
    setIsLoading(true);
    const res = await verifyOtp(phone, otp.trim(), fullName);
    setIsLoading(false);
    if (!res.success) {
      setErrorMsg(res.error || 'Invalid verification code.');
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <View style={styles.card}>
        <View style={styles.logoRow}>
          <DriverBeeLogo height={32} />
        </View>

        <Text style={styles.title}>
          {isOtpSent ? 'Verify Driver Partner OTP' : 'Chauffeur Partner Portal'}
        </Text>
        <Text style={styles.subtitle}>
          {isOtpSent
            ? `Enter 6-digit code sent to +91 ${phone}`
            : 'Login with your registered commercial driver mobile number'}
        </Text>

        {errorMsg && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        )}

        {!isOtpSent ? (
          <View style={styles.form}>
            <TextInput
              style={styles.nameInput}
              value={fullName}
              onChangeText={setFullName}
              placeholder="Your Full Name (per Driving License)"
              placeholderTextColor={COLORS.navy[400]}
            />

            <View style={styles.phoneRow}>
              <View style={styles.countryBox}>
                <Text style={styles.flag}>🇮🇳</Text>
                <Text style={styles.code}>+91</Text>
              </View>
              <TextInput
                style={styles.phoneInput}
                value={phone}
                onChangeText={setPhone}
                placeholder="10-digit mobile"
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
                  <Text style={styles.btnText}>Send Partner OTP</Text>
                  <ArrowRight size={18} color="#FFFFFF" />
                </>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.form}>
            <TextInput
              style={styles.otpInput}
              value={otp}
              onChangeText={setOtp}
              placeholder="• • • • • •"
              keyboardType="number-pad"
              maxLength={6}
              textAlign="center"
            />

            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={handleVerify}
              disabled={isLoading}
              activeOpacity={0.85}
            >
              {isLoading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.btnText}>Verify & Go Online</Text>
              )}
            </TouchableOpacity>

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
              <TouchableOpacity
                style={styles.changePhoneBtn}
                onPress={() => setIsOtpSent(false)}
              >
                <Text style={styles.changePhoneText}>Change Number</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSendOtp}
                disabled={resendTimer > 0 || isLoading}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
              >
                <RefreshCw size={12} color={resendTimer > 0 ? COLORS.navy[400] : COLORS.bee[700]} />
                <Text style={[styles.changePhoneText, resendTimer > 0 && { color: COLORS.navy[400] }]}>
                  {resendTimer > 0 ? `Resend (${resendTimer}s)` : 'Resend OTP'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.navy[950],
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    ...SHADOWS.modal,
  },
  logoRow: {
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.navy[950],
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.navy[500],
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 20,
    lineHeight: 16,
  },
  errorBox: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 10,
    padding: 8,
    marginBottom: 14,
  },
  errorText: {
    fontSize: 11,
    color: '#B91C1C',
    fontWeight: '600',
  },
  form: {
    gap: 12,
  },
  nameInput: {
    backgroundColor: COLORS.navy[50],
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
    fontSize: 13,
    color: COLORS.navy[950],
  },
  phoneRow: {
    flexDirection: 'row',
    borderWidth: 1.5,
    borderColor: COLORS.navy[200],
    borderRadius: 14,
    height: 48,
    overflow: 'hidden',
  },
  countryBox: {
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
  code: {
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
  primaryBtn: {
    backgroundColor: COLORS.bee[600],
    height: 50,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 6,
    ...SHADOWS.cta,
  },
  btnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  changePhoneBtn: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  changePhoneText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.bee[700],
  },
});
