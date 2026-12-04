import React, { useEffect, useState } from 'react';
import { View, Text, Modal, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { X, Bell, CheckCircle2 } from 'lucide-react-native';
import { COLORS } from '../constants/theme';
import { InAppNotificationItem } from '../types';
import { apiRequest } from '../services/apiClient';

interface NotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId?: string;
  role?: 'customer' | 'driver';
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  isOpen,
  onClose,
  userId,
  role = 'customer',
}) => {
  const [items, setItems] = useState<InAppNotificationItem[]>([]);

  const load = async () => {
    try {
      const qs = new URLSearchParams();
      if (userId) qs.set('userId', userId);
      qs.set('role', role);
      const { ok, data } = await apiRequest(`/api/notifications?${qs.toString()}`);
      if (ok && data?.success && Array.isArray(data.notifications)) {
        setItems(data.notifications);
      }
    } catch {}
  };

  useEffect(() => {
    if (isOpen) load();
  }, [isOpen]);

  const handleMarkRead = async (id: string) => {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    await apiRequest('/api/notifications', {
      method: 'PATCH',
      body: JSON.stringify({ id }),
    }).catch(() => {});
  };

  return (
    <Modal visible={isOpen} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Bell size={18} color={COLORS.bee[600]} />
              <Text style={styles.title}>Notifications</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={18} color={COLORS.navy[700]} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.list}>
            {items.length === 0 ? (
              <View style={styles.emptyBox}>
                <Bell size={32} color={COLORS.navy[300]} />
                <Text style={styles.emptyText}>No ride alerts yet.</Text>
              </View>
            ) : (
              items.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.card, !item.is_read && styles.cardUnread]}
                  onPress={() => handleMarkRead(item.id)}
                >
                  <CheckCircle2 size={16} color={item.is_read ? COLORS.navy[400] : COLORS.bee[600]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle}>{item.title}</Text>
                    <Text style={styles.itemMsg}>{item.message}</Text>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(7,11,20,0.65)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '78%' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: 16, borderBottomWidth: 1, borderBottomColor: COLORS.navy[100],
  },
  title: { fontSize: 16, fontWeight: '900', color: COLORS.navy[950] },
  closeBtn: {
    width: 32, height: 32, borderRadius: 16, backgroundColor: COLORS.navy[100],
    alignItems: 'center', justifyContent: 'center',
  },
  list: { padding: 16, gap: 10 },
  emptyBox: { alignItems: 'center', paddingVertical: 40, gap: 8 },
  emptyText: { fontSize: 13, color: COLORS.navy[400] },
  card: {
    flexDirection: 'row', gap: 10, padding: 12, borderRadius: 14,
    backgroundColor: COLORS.navy[50], borderWidth: 1, borderColor: COLORS.navy[200],
  },
  cardUnread: {
    backgroundColor: '#FFFBEB', borderColor: '#FDE68A',
  },
  itemTitle: { fontSize: 13, fontWeight: '800', color: COLORS.navy[950] },
  itemMsg: { fontSize: 12, color: COLORS.navy[600], marginTop: 2, lineHeight: 16 },
});
