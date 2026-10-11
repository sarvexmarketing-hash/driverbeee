import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
} from 'react-native';
import { X, Wallet, Plus, ArrowUpRight, ShieldCheck, Check } from 'lucide-react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';

interface WalletModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const WalletModal: React.FC<WalletModalProps> = ({ isOpen, onClose }) => {
  const { profile, updateWalletBalance } = useAuth();
  const [customAmount, setCustomAmount] = useState('500');
  const [isProcessing, setIsProcessing] = useState(false);

  const balance = profile?.wallet_balance || 0;

  const handleRecharge = async (amt: number) => {
    setIsProcessing(true);
    setTimeout(async () => {
      await updateWalletBalance(amt);
      setIsProcessing(false);
      Alert.alert('Recharge Successful', `₹${amt} credited to your DriverBee Wallet!`);
    }, 1000);
  };

  return (
    <Modal visible={isOpen} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>DriverBee Wallet</Text>
              <Text style={styles.subtitle}>Instant contactless chauffeur payments</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={18} color={COLORS.navy[700]} />
            </TouchableOpacity>
          </View>

          {/* Balance Card */}
          <View style={styles.balanceCard}>
            <Text style={styles.balanceLabel}>CURRENT BALANCE</Text>
            <Text style={styles.balanceAmount}>₹{balance.toLocaleString('en-IN')}</Text>
            <View style={styles.securePill}>
              <ShieldCheck size={12} color="#047857" />
              <Text style={styles.secureText}>100% Secure RBI compliant wallet</Text>
            </View>
          </View>

          {/* Quick Recharge Amounts */}
          <Text style={styles.sectionLabel}>QUICK TOP-UP AMOUNT</Text>
          <View style={styles.quickRow}>
            {[500, 1000, 2000].map((amt) => (
              <TouchableOpacity
                key={amt}
                style={styles.quickChip}
                onPress={() => handleRecharge(amt)}
                activeOpacity={0.8}
                disabled={isProcessing}
              >
                <Plus size={12} color={COLORS.bee[700]} />
                <Text style={styles.quickText}>₹{amt}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Custom Amount */}
          <View style={styles.customBox}>
            <Text style={styles.rupeeSymbol}>₹</Text>
            <TextInput
              style={styles.customInput}
              value={customAmount}
              onChangeText={setCustomAmount}
              placeholder="Enter amount"
              keyboardType="number-pad"
            />
            <TouchableOpacity
              style={styles.addCustomBtn}
              onPress={() => handleRecharge(Number(customAmount) || 500)}
              disabled={isProcessing}
            >
              <Text style={styles.addCustomText}>Top Up</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.footerNote}>
            • Wallet balance can be used for both City & Outstation driver bookings.
          </Text>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(7, 11, 20, 0.65)',
    justifyContent: 'flex-end',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    paddingBottom: 30,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.navy[100],
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  subtitle: {
    fontSize: 11,
    color: COLORS.navy[500],
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.navy[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  balanceCard: {
    backgroundColor: COLORS.navy[950],
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 20,
  },
  balanceLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.bee[400],
    letterSpacing: 0.8,
  },
  balanceAmount: {
    fontSize: 32,
    fontWeight: '900',
    color: '#FFFFFF',
    marginVertical: 4,
  },
  securePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
    marginTop: 4,
  },
  secureText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#065F46',
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.navy[400],
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  quickChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bee[50],
    borderWidth: 1.5,
    borderColor: COLORS.bee[300],
    borderRadius: 12,
    paddingVertical: 12,
    gap: 4,
  },
  quickText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.bee[900],
  },
  customBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    backgroundColor: COLORS.navy[50],
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    gap: 8,
    marginBottom: 14,
  },
  rupeeSymbol: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy[600],
  },
  customInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.navy[950],
  },
  addCustomBtn: {
    backgroundColor: COLORS.bee[600],
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addCustomText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  footerNote: {
    fontSize: 11,
    color: COLORS.navy[500],
    lineHeight: 16,
  },
});
