import React, { useState } from 'react';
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
import { ArrowRight, ShieldCheck } from 'lucide-react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { DriverBeeLogo } from '../components/DriverBeeLogo';
import { useAuth } from '../context/AuthContext';

export const DriverAuthScreen: React.FC = () => {
  const { signInWithPhone, verifyOtp } = useAuth();
  const [phone, setPhone] = useState('9849111223');
  const [otp, setOtp] = useState('');
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [fullName, setFullName] = useState('Ramesh Naidu');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSendOtp = async () => {
    if (phone.length < 10) {
      setErrorMsg('Enter a valid 10-digit mobile number');
      return;
    }
    setErrorMsg(null);
    setIsLoading(true);
    await signInWithPhone(phone);
    setIsLoading(false);
    setIsOtpSent(true);
  };

  const handleVerify = async () => {
    if (otp.length < 6) {
      setErrorMsg('Enter the 6-digit OTP code (use 123456 for demo)');
      return;
    }
    setErrorMsg(null);
    setIsLoading(true);
    const ok = await verifyOtp(phone, otp, fullName);
    setIsLoading(false);
    if (!ok) {
      setErrorMsg('Invalid verification code. Enter 123456.');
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

            <TouchableOpacity
              style={styles.changePhoneBtn}
              onPress={() => setIsOtpSent(false)}
            >
              <Text style={styles.changePhoneText}>Change Mobile Number</Text>
            </TouchableOpacity>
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
