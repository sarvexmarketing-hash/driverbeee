import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
  FlatList,
} from 'react-native';
import { Clock, ChevronDown } from 'lucide-react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { ScheduleType, formatDisplayDate } from '../types';
import { COLORS } from '../constants/theme';

interface ScheduleSelectorProps {
  scheduleType: ScheduleType;
  onSelectSchedule: (type: ScheduleType) => void;
  date: string;
  setDate: (d: string) => void;
  time: string;
  setTime: (t: string) => void;
}

const hoursList = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
const minutesList = ['00', '15', '30', '45'];
const quickTimes = ['08:00 AM', '10:30 AM', '02:00 PM', '05:30 PM', '08:00 PM'];

export const ScheduleSelector: React.FC<ScheduleSelectorProps> = ({
  scheduleType,
  onSelectSchedule,
  date,
  setDate,
  time,
  setTime,
}) => {
  const todayStr = new Date().toISOString().split('T')[0];
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split('T')[0];

  // Parse time into hour, minute, ampm
  const match = (time || '10:30 AM').match(/(\d{1,2})[:.](\d{2})\s*(AM|PM)?/i);
  const currentHour = match ? match[1].padStart(2, '0') : '10';
  const currentMinute = match ? match[2] : '30';
  const currentAmpm = match && match[3] ? match[3].toUpperCase() : 'AM';

  // Picker modal state
  const [pickerModal, setPickerModal] = useState<'hour' | 'minute' | 'ampm' | null>(null);

  const handleUpdateHour = (h: string) => {
    setTime(`${h}:${currentMinute} ${currentAmpm}`);
    setPickerModal(null);
  };

  const handleUpdateMinute = (m: string) => {
    setTime(`${currentHour}:${m} ${currentAmpm}`);
    setPickerModal(null);
  };

  const handleUpdateAmpm = (ap: string) => {
    setTime(`${currentHour}:${currentMinute} ${ap}`);
    setPickerModal(null);
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.sectionTitle}>Schedule Your Driver</Text>
        <Text style={styles.sectionSubtitle}>Choose when you want the driver for.</Text>
      </View>

      {/* 2 Cards side-by-side */}
      <View style={styles.cardRow}>
        {/* CARD 1: Schedule for Right Now */}
        <TouchableOpacity
          style={[styles.scheduleCard, scheduleType === 'now' ? styles.cardSelected : styles.cardUnselected]}
          onPress={() => onSelectSchedule('now')}
          activeOpacity={0.85}
        >
          <View style={styles.topCardRow}>
            {/* Stopwatch SVG */}
            <Svg width={24} height={24} viewBox="0 0 28 28" fill="none">
              <Circle cx="14" cy="15" r="9" stroke="#070B14" strokeWidth="2.2" />
              <Line x1="14" y1="10" x2="14" y2="15" stroke="#070B14" strokeWidth="2.2" strokeLinecap="round" />
              <Line x1="14" y1="15" x2="17" y2="15" stroke="#070B14" strokeWidth="2.2" strokeLinecap="round" />
              <Line x1="14" y1="3" x2="14" y2="6" stroke="#070B14" strokeWidth="2.5" strokeLinecap="round" />
              <Line x1="11" y1="3" x2="17" y2="3" stroke="#070B14" strokeWidth="2" strokeLinecap="round" />
            </Svg>

            {scheduleType === 'now' ? (
              <View style={styles.solidDot} />
            ) : (
              <View style={styles.emptyCircle} />
            )}
          </View>

          <View style={styles.bottomCardText}>
            <Text style={styles.cardTextPrimary}>Schedule for</Text>
            <View style={styles.nowInlineRow}>
              <Text style={styles.cardTextPrimary}>Right Now</Text>
              <Clock size={13} color="#475569" strokeWidth={2} />
            </View>
          </View>
        </TouchableOpacity>

        {/* CARD 2: Schedule for Later */}
        <TouchableOpacity
          style={[styles.scheduleCard, scheduleType === 'later' ? styles.cardSelected : styles.cardUnselected]}
          onPress={() => onSelectSchedule('later')}
          activeOpacity={0.85}
        >
          <View style={styles.topCardRow}>
            {/* Calendar Plus SVG */}
            <Svg width={24} height={24} viewBox="0 0 28 28" fill="none">
              <Rect x="4" y="6" width="20" height="18" rx="4" stroke="#070B14" strokeWidth="2.2" />
              <Line x1="4" y1="12" x2="24" y2="12" stroke="#070B14" strokeWidth="2" />
              <Line x1="9" y1="3" x2="9" y2="7" stroke="#070B14" strokeWidth="2.2" strokeLinecap="round" />
              <Line x1="19" y1="3" x2="19" y2="7" stroke="#070B14" strokeWidth="2.2" strokeLinecap="round" />
              <Circle cx="18" cy="18" r="4.5" fill="#E89218" />
              <Line x1="18" y1="15.5" x2="18" y2="20.5" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
              <Line x1="15.5" y1="18" x2="20.5" y2="18" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
            </Svg>

            {scheduleType === 'later' ? (
              <View style={styles.solidDot} />
            ) : (
              <View style={styles.emptyCircle} />
            )}
          </View>

          <View style={styles.bottomCardText}>
            <Text style={styles.cardTextPrimary}>Schedule for Later</Text>
            <Text style={styles.cardTextSecondary}>Add date and time.</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Inline Date & Time Picker Container when Schedule for Later is active */}
      {scheduleType === 'later' && (
        <View style={styles.laterPickerBox}>
          {/* Header Row: Pickup Date & Timing + Badge */}
          <View style={styles.pickerHeaderRow}>
            <Text style={styles.pickerHeaderLabel}>Pickup Date & Timing:</Text>
            <View style={styles.timingBadge}>
              <Clock size={12} color="#D97706" />
              <Text style={styles.timingBadgeText}>
                {formatDisplayDate(date)} at {time}
              </Text>
            </View>
          </View>

          {/* Date Segmented Buttons */}
          <View style={styles.dateButtonsRow}>
            <TouchableOpacity
              style={[styles.dateBtn, date === todayStr ? styles.dateBtnActive : styles.dateBtnInactive]}
              onPress={() => setDate(todayStr)}
              activeOpacity={0.8}
            >
              <Text style={[styles.dateBtnText, date === todayStr && styles.dateBtnTextActive]}>
                Today
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.dateBtn, date === tomorrowStr ? styles.dateBtnActive : styles.dateBtnInactive]}
              onPress={() => setDate(tomorrowStr)}
              activeOpacity={0.8}
            >
              <Text style={[styles.dateBtnText, date === tomorrowStr && styles.dateBtnTextActive]}>
                Tomorrow
              </Text>
            </TouchableOpacity>
          </View>

          {/* Time Picker Dropdowns Row */}
          <View style={styles.timeRow}>
            <View style={styles.timeLabelWrap}>
              <Clock size={13} color="#E89218" />
              <Text style={styles.timeLabelText}>TIME:</Text>
            </View>

            <View style={styles.dropdownsGroup}>
              {/* Hour Button */}
              <TouchableOpacity
                style={styles.dropdownBtn}
                onPress={() => setPickerModal('hour')}
                activeOpacity={0.7}
              >
                <Text style={styles.dropdownVal}>{currentHour}</Text>
                <ChevronDown size={11} color="#64748B" />
              </TouchableOpacity>

              <Text style={styles.colonText}>:</Text>

              {/* Minute Button */}
              <TouchableOpacity
                style={styles.dropdownBtn}
                onPress={() => setPickerModal('minute')}
                activeOpacity={0.7}
              >
                <Text style={styles.dropdownVal}>{currentMinute}</Text>
                <ChevronDown size={11} color="#64748B" />
              </TouchableOpacity>

              {/* AM/PM Button */}
              <TouchableOpacity
                style={styles.dropdownAmpmBtn}
                onPress={() => setPickerModal('ampm')}
                activeOpacity={0.7}
              >
                <Text style={styles.dropdownAmpmVal}>{currentAmpm}</Text>
                <ChevronDown size={11} color="#B45309" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Quick Preset Pills Row */}
          <View style={styles.quickRow}>
            <Text style={styles.quickLabel}>QUICK:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickScroll}>
              {quickTimes.map((slot) => {
                const isSelected = time === slot;
                return (
                  <TouchableOpacity
                    key={slot}
                    style={[styles.quickPill, isSelected && styles.quickPillSelected]}
                    onPress={() => setTime(slot)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.quickPillText, isSelected && styles.quickPillTextSelected]}>
                      {slot}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* Track Bar Underneath */}
          <View style={styles.trackBar} />
        </View>
      )}

      {/* Modal Dropdown Picker */}
      <Modal
        visible={pickerModal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerModal(null)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setPickerModal(null)}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              Select {pickerModal === 'hour' ? 'Hour' : pickerModal === 'minute' ? 'Minute' : 'Period'}
            </Text>

            {pickerModal === 'hour' && (
              <FlatList
                data={hoursList}
                keyExtractor={(item) => item}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={[styles.modalItem, currentHour === item && styles.modalItemSelected]}
                    onPress={() => handleUpdateHour(item)}
                  >
                    <Text style={[styles.modalItemText, currentHour === item && styles.modalItemTextSelected]}>
                      {item}
                    </Text>
                  </TouchableOpacity>
                )}
              />
            )}

            {pickerModal === 'minute' && (
              <FlatList
                data={minutesList}
                keyExtractor={(item) => item}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={[styles.modalItem, currentMinute === item && styles.modalItemSelected]}
                    onPress={() => handleUpdateMinute(item)}
                  >
                    <Text style={[styles.modalItemText, currentMinute === item && styles.modalItemTextSelected]}>
                      {item}
                    </Text>
                  </TouchableOpacity>
                )}
              />
            )}

            {pickerModal === 'ampm' && (
              <View>
                {['AM', 'PM'].map((item) => (
                  <TouchableOpacity
                    key={item}
                    style={[styles.modalItem, currentAmpm === item && styles.modalItemSelected]}
                    onPress={() => handleUpdateAmpm(item)}
                  >
                    <Text style={[styles.modalItemText, currentAmpm === item && styles.modalItemTextSelected]}>
                      {item}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 6,
  },
  header: {
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#070B14',
    letterSpacing: -0.3,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  cardRow: {
    flexDirection: 'row',
    gap: 8,
  },
  scheduleCard: {
    flex: 1,
    borderRadius: 18,
    padding: 12,
    minHeight: 90,
    justifyContent: 'space-between',
  },
  cardSelected: {
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#E89218',
    shadowColor: '#E89218',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  cardUnselected: {
    backgroundColor: '#F6F4EE',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  topCardRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  solidDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#E89218',
  },
  emptyCircle: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#94A3B8',
  },
  bottomCardText: {
    marginTop: 8,
  },
  cardTextPrimary: {
    fontSize: 13,
    fontWeight: '800',
    color: '#070B14',
    letterSpacing: -0.2,
  },
  nowInlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 1,
  },
  cardTextSecondary: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  laterPickerBox: {
    backgroundColor: '#FAFBFD',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 16,
    padding: 12,
    marginTop: 10,
  },
  pickerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  pickerHeaderLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  timingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  timingBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#92400E',
  },
  dateButtonsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  dateBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateBtnActive: {
    backgroundColor: '#E89218',
  },
  dateBtnInactive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  dateBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  dateBtnTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 10,
  },
  timeLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  timeLabelText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  dropdownsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  dropdownVal: {
    fontSize: 12,
    fontWeight: '800',
    color: '#070B14',
  },
  colonText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#94A3B8',
  },
  dropdownAmpmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  dropdownAmpmVal: {
    fontSize: 12,
    fontWeight: '800',
    color: '#B45309',
  },
  quickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(11, 16, 32, 0.06)',
  },
  quickLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.5,
  },
  quickScroll: {
    flexDirection: 'row',
    gap: 6,
    paddingRight: 10,
  },
  quickPill: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  quickPillSelected: {
    backgroundColor: '#E89218',
    borderColor: '#E89218',
  },
  quickPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  quickPillTextSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  trackBar: {
    height: 3,
    backgroundColor: '#CBD5E1',
    borderRadius: 1.5,
    marginTop: 8,
    width: '40%',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    width: 220,
    maxHeight: 300,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 8,
  },
  modalTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#070B14',
    marginBottom: 10,
    textAlign: 'center',
  },
  modalItem: {
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  modalItemSelected: {
    backgroundColor: '#FEF3C7',
  },
  modalItemText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
  },
  modalItemTextSelected: {
    color: '#B45309',
    fontWeight: '800',
  },
});
