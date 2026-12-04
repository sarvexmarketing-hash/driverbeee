import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { X, Send, MessageCircle } from 'lucide-react-native';
import { COLORS } from '../constants/theme';
import { apiRequest } from '../services/apiClient';

interface RideChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookingId: string;
  currentUserId: string;
  peerUserId: string;
  peerName: string;
}

export const RideChatModal: React.FC<RideChatModalProps> = ({
  isOpen,
  onClose,
  bookingId,
  currentUserId,
  peerUserId,
  peerName,
}) => {
  const [messages, setMessages] = useState<any[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState('');

  const initAndLoad = async () => {
    try {
      const convRes = await apiRequest('/api/chat', {
        method: 'POST',
        body: JSON.stringify({
          action: 'get-or-create-conversation',
          bookingId,
          customerId: currentUserId,
          driverId: peerUserId,
          title: `Ride #${bookingId}`,
        }),
      });
      if (convRes.ok && convRes.data?.conversation?.id) {
        const cId = convRes.data.conversation.id;
        setConversationId(cId);
        const msgRes = await apiRequest(`/api/chat?conversationId=${encodeURIComponent(cId)}`);
        if (msgRes.ok && Array.isArray(msgRes.data?.messages)) {
          setMessages(msgRes.data.messages);
        }
      }
    } catch {}
  };

  useEffect(() => {
    if (!isOpen || !bookingId) return;
    initAndLoad();
    const t = setInterval(initAndLoad, 3000);
    return () => clearInterval(t);
  }, [isOpen, bookingId]);

  const handleSend = async () => {
    const txt = input.trim();
    if (!txt) return;
    setInput('');
    const optimistic = {
      id: `tmp_${Date.now()}`,
      sender_id: currentUserId,
      content: txt,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);
    if (conversationId) {
      await apiRequest('/api/chat', {
        method: 'POST',
        body: JSON.stringify({
          action: 'send-message',
          conversationId,
          senderId: currentUserId,
          recipientId: peerUserId,
          content: txt,
        }),
      });
      initAndLoad();
    }
  };

  return (
    <Modal visible={isOpen} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <MessageCircle size={18} color={COLORS.bee[600]} />
              <View>
                <Text style={styles.title}>Chat with {peerName}</Text>
                <Text style={styles.sub}>Booking #{bookingId}</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={18} color={COLORS.navy[700]} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.msgList} contentContainerStyle={{ padding: 14, gap: 8 }}>
            {messages.length === 0 ? (
              <Text style={styles.emptyText}>
                Send pickup landmarks or quick updates to {peerName}.
              </Text>
            ) : (
              messages.map((m) => {
                const isMine = m.sender_id === currentUserId;
                return (
                  <View
                    key={m.id}
                    style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubblePeer]}
                  >
                    <Text style={[styles.bubbleText, isMine && { color: '#FFFFFF' }]}>
                      {m.content}
                    </Text>
                  </View>
                );
              })
            )}
          </ScrollView>

          <View style={styles.quickReplies}>
            {['I am at the pickup point', 'Calling you now', 'On my way'].map((q) => (
              <TouchableOpacity key={q} style={styles.quickChip} onPress={() => setInput(q)}>
                <Text style={styles.quickChipText}>{q}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              value={input}
              onChangeText={setInput}
              placeholder="Type a message..."
              placeholderTextColor={COLORS.navy[400]}
            />
            <TouchableOpacity style={styles.sendBtn} onPress={handleSend}>
              <Send size={16} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(7,11,20,0.65)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '72%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.navy[100],
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  sub: {
    fontSize: 11,
    color: COLORS.navy[500],
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.navy[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  msgList: {
    flex: 1,
  },
  emptyText: {
    textAlign: 'center',
    color: COLORS.navy[400],
    fontSize: 12,
    marginTop: 40,
  },
  bubble: {
    maxWidth: '78%',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
  },
  bubbleMine: {
    alignSelf: 'flex-end',
    backgroundColor: COLORS.navy[900],
  },
  bubblePeer: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.navy[100],
  },
  bubbleText: {
    fontSize: 13,
    color: COLORS.navy[900],
  },
  quickReplies: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 6,
  },
  quickChip: {
    backgroundColor: COLORS.bee[50],
    borderWidth: 1,
    borderColor: COLORS.bee[200],
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  quickChipText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.bee[800],
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.navy[100],
  },
  input: {
    flex: 1,
    backgroundColor: COLORS.navy[50],
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 13.5,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.bee[500],
    alignItems: 'center',
    justifyContent: 'center',
  },
});
