import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
  Alert,
} from 'react-native';
import { X, UserPlus, Trash2, Shield, Phone, User } from 'lucide-react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { FamilyMember } from '../types';

interface FamilyManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const FamilyManagerModal: React.FC<FamilyManagerModalProps> = ({ isOpen, onClose }) => {
  const { familyMembers, addFamilyMember, removeFamilyMember } = useAuth();
  const [isAdding, setIsAdding] = useState(false);
  const [name, setName] = useState('');
  const [relation, setRelation] = useState<'Parent' | 'Grandparent' | 'Spouse' | 'Child' | 'Other'>('Parent');
  const [phone, setPhone] = useState('');
  const [isEmergency, setIsEmergency] = useState(true);

  const handleSave = async () => {
    if (!name.trim()) return;
    await addFamilyMember({
      name,
      relation,
      phone: phone || '+91 98480 00000',
      emergencyContact: isEmergency,
      avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=120&auto=format&fit=crop&q=80',
    });
    setName('');
    setPhone('');
    setIsAdding(false);
  };

  const handleDelete = (id: string, memberName: string) => {
    Alert.alert('Remove Family Member', `Remove ${memberName} from your family safety contacts?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => removeFamilyMember(id) },
    ]);
  };

  return (
    <Modal visible={isOpen} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Family Members & Safety</Text>
              <Text style={styles.subtitle}>Book verified chauffeurs on behalf of your family</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={18} color={COLORS.navy[700]} />
            </TouchableOpacity>
          </View>

          {/* List */}
          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            {familyMembers.map((member) => (
              <View key={member.id} style={styles.memberCard}>
                <View style={styles.avatarCircle}>
                  <Text style={styles.avatarInitial}>{member.name[0]}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.nameRow}>
                    <Text style={styles.memberName}>{member.name}</Text>
                    {member.emergencyContact && (
                      <View style={styles.sosBadge}>
                        <Shield size={10} color="#047857" />
                        <Text style={styles.sosText}>SOS CONTACT</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.memberMeta}>
                    {member.relation} • {member.phone}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => handleDelete(member.id, member.name)}
                  style={styles.deleteBtn}
                >
                  <Trash2 size={16} color={COLORS.status.error} />
                </TouchableOpacity>
              </View>
            ))}

            {isAdding ? (
              <View style={styles.addForm}>
                <Text style={styles.formTitle}>Add New Family Member</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Full Name (e.g. Ramesh Varma)"
                  placeholderTextColor={COLORS.navy[400]}
                  value={name}
                  onChangeText={setName}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Mobile Phone Number (+91)"
                  placeholderTextColor={COLORS.navy[400]}
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                />

                {/* Relation Pills */}
                <Text style={styles.relationLabel}>RELATIONSHIP</Text>
                <View style={styles.relationRow}>
                  {(['Parent', 'Spouse', 'Child', 'Grandparent', 'Other'] as const).map((rel) => (
                    <TouchableOpacity
                      key={rel}
                      style={[styles.relChip, relation === rel && styles.relChipActive]}
                      onPress={() => setRelation(rel)}
                    >
                      <Text style={[styles.relChipText, relation === rel && styles.relChipTextActive]}>
                        {rel}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Emergency Contact Toggle */}
                <TouchableOpacity
                  style={styles.sosToggle}
                  onPress={() => setIsEmergency(!isEmergency)}
                >
                  <Shield size={16} color={isEmergency ? COLORS.status.success : COLORS.navy[400]} />
                  <Text style={styles.sosToggleText}>Set as primary emergency safety contact</Text>
                </TouchableOpacity>

                {/* Buttons */}
                <View style={styles.formBtns}>
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={() => setIsAdding(false)}
                  >
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.saveBtn}
                    onPress={handleSave}
                  >
                    <Text style={styles.saveBtnText}>Save Member</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.addBtn}
                onPress={() => setIsAdding(true)}
                activeOpacity={0.8}
              >
                <UserPlus size={18} color={COLORS.bee[700]} />
                <Text style={styles.addBtnText}>Add Another Family Member</Text>
              </TouchableOpacity>
            )}
          </ScrollView>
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
    maxHeight: '85%',
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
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
  content: {
    paddingHorizontal: 20,
    paddingTop: 14,
    gap: 10,
  },
  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    borderRadius: 16,
    padding: 12,
    gap: 12,
  },
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.bee[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.bee[800],
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  memberName: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  sosBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    gap: 3,
  },
  sosText: {
    fontSize: 8,
    fontWeight: '900',
    color: '#047857',
  },
  memberMeta: {
    fontSize: 11,
    color: COLORS.navy[500],
    marginTop: 2,
  },
  deleteBtn: {
    padding: 6,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bee[50],
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.bee[300],
    borderRadius: 16,
    paddingVertical: 14,
    gap: 8,
    marginTop: 6,
  },
  addBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.bee[800],
  },
  addForm: {
    backgroundColor: COLORS.navy[50],
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    marginTop: 6,
    gap: 10,
  },
  formTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
    fontSize: 13,
    color: COLORS.navy[950],
  },
  relationLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.navy[400],
    letterSpacing: 0.6,
  },
  relationRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  relChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  relChipActive: {
    backgroundColor: COLORS.bee[600],
    borderColor: COLORS.bee[600],
  },
  relChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.navy[700],
  },
  relChipTextActive: {
    color: '#FFFFFF',
  },
  sosToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  sosToggleText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.navy[700],
  },
  formBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.navy[200],
    borderRadius: 10,
    height: 42,
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.navy[800],
  },
  saveBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bee[600],
    borderRadius: 10,
    height: 42,
  },
  saveBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
