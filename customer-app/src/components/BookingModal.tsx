import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ScrollView,
  Image,
  Linking,
  ActivityIndicator,
} from 'react-native';
import {
  X,
  MapPin,
  Car,
  Clock,
  Navigation,
  CheckCircle2,
  Phone,
  ShieldCheck,
  User,
  AlertCircle,
  FileText,
} from 'lucide-react-native';
import { BookingState, FamilyMember, formatDisplayDate, Driver } from '../types';
import { COLORS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useBookings } from '../context/BookingContext';
import { RadarSearchVisual } from './RadarSearchVisual';
import { detectAccurateLocation } from '../utils/location';

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookingState: BookingState;
  onConfirmSuccess: (bookingId: string) => void;
  onOpenReceipt?: (bookingId: string) => void;
}

const WARANGAL_LANDMARKS = [
  'Hanamkonda Bus Station, Warangal',
  'Kazipet Railway Junction, Warangal',
  'Kakatiya University Main Gate, Hanamkonda',
  'Nakkalagutta Circle, Hanamkonda',
  'Hunter Road, Warangal',
  'Subedari, Hanamkonda',
  'Bheemaram, Hanamkonda',
  'Pochamma Maidan, Warangal',
  'Mandi Bazar, Warangal',
];

export const BookingModal: React.FC<BookingModalProps> = ({
  isOpen,
  onClose,
  bookingState,
  onConfirmSuccess,
  onOpenReceipt,
}) => {
  const { user, profile, familyMembers } = useAuth();
  const { createBooking, drivers } = useBookings();

  const [pickupAddress, setPickupAddress] = useState('Hanamkonda, Warangal');
  const [dropAddress, setDropAddress] = useState(
    bookingState.tripType === 'outside' && bookingState.outstationDestinationName
      ? `${bookingState.outstationDestinationName}, ${bookingState.outstationDistrict || ''}`
      : ''
  );
  const [passengerType, setPassengerType] = useState<'self' | 'family'>('self');
  const [selectedFamilyMember, setSelectedFamilyMember] = useState<string>(
    familyMembers.length > 0 ? familyMembers[0].name : ''
  );
  const [carModel, setCarModel] = useState('Honda City / Luxury Sedan');
  const [carPlate, setCarPlate] = useState('TS-03-MJ-4412');
  const [notes, setNotes] = useState('');
  const [isLocating, setIsLocating] = useState(false);
  const [agreedTerms, setAgreedTerms] = useState(true);

  // Flow states: 'form' | 'searching' | 'confirmed'
  const [step, setStep] = useState<'form' | 'searching' | 'confirmed'>('form');
  const [confirmedBookingId, setConfirmedBookingId] = useState<string | null>(null);
  const [assignedDriver, setAssignedDriver] = useState<Driver | null>(null);

  // Price Calculation
  const calculatePrice = (): number => {
    if (bookingState.tripType === 'outside') {
      return (bookingState.outstationPrice || 1500) * (bookingState.outstationDays || 1);
    }
    switch (bookingState.duration) {
      case 1:
        return 349;
      case 2:
        return 549;
      case 4:
        return 849;
      case 6:
        return 1199;
      case 8:
        return 1499;
      default:
        return 549;
    }
  };

  const fareAmount = calculatePrice();

  useEffect(() => {
    if (isOpen) {
      setStep('form');
      setConfirmedBookingId(null);
      setAssignedDriver(null);
      if (bookingState.tripType === 'outside' && bookingState.outstationDestinationName) {
        setDropAddress(`${bookingState.outstationDestinationName}, ${bookingState.outstationDistrict || ''}`);
      }
    }
  }, [isOpen, bookingState]);

  const handleGpsPickup = async () => {
    setIsLocating(true);
    try {
      const res = await detectAccurateLocation();
      if (res.formattedAddress) {
        setPickupAddress(res.formattedAddress);
      }
    } catch (e) {
      console.warn('GPS pick error:', e);
    } finally {
      setIsLocating(false);
    }
  };

  const handleStartBooking = async () => {
    if (!pickupAddress.trim()) return;

    setStep('searching');

    // Simulate real radar dispatch and backend driver assignment
    setTimeout(async () => {
      const bId = await createBooking({
        bookingState,
        customerName: profile?.full_name || 'Customer',
        customerPhone: profile?.phone || '+91 98480 22334',
        pickupAddress,
        dropAddress: dropAddress || undefined,
        carModel,
        carPlate,
        notes,
        amount: fareAmount,
      });

      setConfirmedBookingId(bId);
      setAssignedDriver(drivers[0]);
      setStep('confirmed');
      onConfirmSuccess(bId);
    }, 2800);
  };

  const handleCallDriver = () => {
    if (assignedDriver?.phone) {
      Linking.openURL(`tel:${assignedDriver.phone}`);
    }
  };

  return (
    <Modal visible={isOpen} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.modalContent}>
          {/* Modal Header */}
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>
                {step === 'form' && 'Confirm Driver Booking'}
                {step === 'searching' && 'Finding Your Chauffeur'}
                {step === 'confirmed' && 'Driver Assigned!'}
              </Text>
              <Text style={styles.modalSubtitle}>
                {step === 'form' && 'Professional chauffeur for your personal vehicle'}
                {step === 'searching' && 'Broadcasting request to nearby top-rated drivers'}
                {step === 'confirmed' && `Booking ID: ${confirmedBookingId}`}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color={COLORS.navy[700]} />
            </TouchableOpacity>
          </View>

          {/* STEP 1: FORM */}
          {step === 'form' && (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollForm}>
              {/* Summary Pill */}
              <View style={styles.summaryPill}>
                <View style={styles.pillItem}>
                  <Car size={13} color={COLORS.bee[700]} />
                  <Text style={styles.pillText}>
                    {bookingState.tripType === 'city' ? `${bookingState.duration}h City Ride` : 'Outstation Journey'}
                  </Text>
                </View>
                <View style={styles.pillItem}>
                  <Clock size={13} color={COLORS.navy[500]} />
                  <Text style={styles.pillText}>
                    {bookingState.scheduleType === 'now' ? 'Immediate' : `${formatDisplayDate(bookingState.date)} • ${bookingState.time}`}
                  </Text>
                </View>
              </View>

              {/* Pickup Address */}
              <View style={styles.fieldSection}>
                <View style={styles.fieldLabelRow}>
                  <Text style={styles.fieldLabel}>PICKUP LOCATION IN WARANGAL</Text>
                  <TouchableOpacity onPress={handleGpsPickup} style={styles.gpsPickupBtn}>
                    {isLocating ? (
                      <ActivityIndicator size="small" color={COLORS.bee[700]} />
                    ) : (
                      <>
                        <Navigation size={12} color={COLORS.bee[700]} />
                        <Text style={styles.gpsPickupText}>Current Location</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
                <View style={styles.inputBox}>
                  <MapPin size={16} color={COLORS.bee[600]} />
                  <TextInput
                    style={styles.textInput}
                    value={pickupAddress}
                    onChangeText={setPickupAddress}
                    placeholder="Enter pickup address, house or landmark"
                    placeholderTextColor={COLORS.navy[400]}
                  />
                </View>

                {/* Quick Warangal Landmarks */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.landmarkScroll}>
                  {WARANGAL_LANDMARKS.slice(0, 5).map((landmark) => (
                    <TouchableOpacity
                      key={landmark}
                      style={styles.landmarkChip}
                      onPress={() => setPickupAddress(landmark)}
                    >
                      <Text style={styles.landmarkText}>{landmark.split(',')[0]}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* Destination Address (for Outstation) */}
              {bookingState.tripType === 'outside' && (
                <View style={styles.fieldSection}>
                  <Text style={styles.fieldLabel}>DESTINATION ADDRESS</Text>
                  <View style={styles.inputBox}>
                    <MapPin size={16} color={COLORS.status.purple} />
                    <TextInput
                      style={styles.textInput}
                      value={dropAddress}
                      onChangeText={setDropAddress}
                      placeholder="Destination city, hotel, or address"
                      placeholderTextColor={COLORS.navy[400]}
                    />
                  </View>
                </View>
              )}

              {/* Passenger Selector */}
              <View style={styles.fieldSection}>
                <Text style={styles.fieldLabel}>RIDE PASSENGER</Text>
                <View style={styles.segmentedRow}>
                  <TouchableOpacity
                    style={[styles.segmentBtn, passengerType === 'self' && styles.segmentBtnActive]}
                    onPress={() => setPassengerType('self')}
                  >
                    <Text style={[styles.segmentText, passengerType === 'self' && styles.segmentTextActive]}>
                      For Myself ({profile?.full_name?.split(' ')[0] || 'Me'})
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.segmentBtn, passengerType === 'family' && styles.segmentBtnActive]}
                    onPress={() => setPassengerType('family')}
                  >
                    <Text style={[styles.segmentText, passengerType === 'family' && styles.segmentTextActive]}>
                      For Family Member
                    </Text>
                  </TouchableOpacity>
                </View>

                {passengerType === 'family' && familyMembers.length > 0 && (
                  <View style={styles.familyMembersRow}>
                    {familyMembers.map((fam) => (
                      <TouchableOpacity
                        key={fam.id}
                        style={[
                          styles.famChip,
                          selectedFamilyMember === fam.name && styles.famChipSelected,
                        ]}
                        onPress={() => setSelectedFamilyMember(fam.name)}
                      >
                        <User size={13} color={selectedFamilyMember === fam.name ? '#FFFFFF' : COLORS.navy[600]} />
                        <Text style={[styles.famChipText, selectedFamilyMember === fam.name && styles.famChipTextSelected]}>
                          {fam.name} ({fam.relation})
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>

              {/* Vehicle Info */}
              <View style={styles.fieldSection}>
                <Text style={styles.fieldLabel}>VEHICLE DETAILS</Text>
                <View style={styles.inputBox}>
                  <Car size={16} color={COLORS.navy[600]} />
                  <TextInput
                    style={styles.textInput}
                    value={carModel}
                    onChangeText={setCarModel}
                    placeholder="Car Model (e.g. Honda City, Innova, Swift)"
                    placeholderTextColor={COLORS.navy[400]}
                  />
                </View>
                <View style={[styles.inputBox, { marginTop: 8 }]}>
                  <Text style={styles.plateIcon}>#</Text>
                  <TextInput
                    style={styles.textInput}
                    value={carPlate}
                    onChangeText={setCarPlate}
                    placeholder="Vehicle Plate Number (e.g. TS-03-MJ-4412)"
                    placeholderTextColor={COLORS.navy[400]}
                    autoCapitalize="characters"
                  />
                </View>
              </View>

              {/* Special Instructions */}
              <View style={styles.fieldSection}>
                <Text style={styles.fieldLabel}>SPECIAL TRIP INSTRUCTIONS (OPTIONAL)</Text>
                <TextInput
                  style={[styles.textInputArea]}
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="e.g. Please arrive 10 minutes early; airport luggage assistance needed."
                  placeholderTextColor={COLORS.navy[400]}
                  multiline
                  numberOfLines={2}
                />
              </View>

              {/* Fare Breakdown */}
              <View style={styles.fareBox}>
                <View style={styles.fareRow}>
                  <Text style={styles.fareLabel}>Base Chauffeur Package</Text>
                  <Text style={styles.fareVal}>₹{fareAmount}</Text>
                </View>
                <View style={styles.fareRow}>
                  <Text style={styles.fareLabel}>Safety & Support Fee</Text>
                  <Text style={styles.fareFree}>FREE</Text>
                </View>
                <View style={[styles.fareRow, styles.fareTotalRow]}>
                  <Text style={styles.fareTotalLabel}>Total Amount Payable</Text>
                  <Text style={styles.fareTotalVal}>₹{fareAmount}</Text>
                </View>
              </View>

              {/* Submit CTA */}
              <TouchableOpacity
                style={styles.confirmCta}
                onPress={handleStartBooking}
                activeOpacity={0.85}
              >
                <Text style={styles.confirmCtaText}>Confirm & Find Driver</Text>
                <Text style={styles.confirmCtaPrice}>₹{fareAmount}</Text>
              </TouchableOpacity>
            </ScrollView>
          )}

          {/* STEP 2: RADAR SEARCH */}
          {step === 'searching' && (
            <View style={styles.searchingContainer}>
              <RadarSearchVisual />
              <View style={styles.searchStatusBox}>
                <Text style={styles.searchTitle}>Connecting to Chauffeurs...</Text>
                <Text style={styles.searchDesc}>
                  Broadcasting your pickup request to verified professional drivers nearby in Warangal.
                </Text>
                <View style={styles.driverSearchingPill}>
                  <ShieldCheck size={14} color={COLORS.status.success} />
                  <Text style={styles.driverSearchingText}>DriverBee Verified Drivers Only</Text>
                </View>
              </View>
            </View>
          )}

          {/* STEP 3: DRIVER ASSIGNED & CONFIRMED */}
          {step === 'confirmed' && assignedDriver && (
            <View style={styles.confirmedContainer}>
              <View style={styles.successCheckCircle}>
                <CheckCircle2 size={32} color="#FFFFFF" />
              </View>

              <Text style={styles.assignedTitle}>Chauffeur Assigned!</Text>
              <Text style={styles.assignedDesc}>
                Your verified driver is preparing to arrive at your pickup address.
              </Text>

              {/* Driver Profile Card */}
              <View style={styles.driverCard}>
                <Image source={{ uri: assignedDriver.photo }} style={styles.driverPhoto} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.driverName}>{assignedDriver.name}</Text>
                  <Text style={styles.driverBadge}>{assignedDriver.badge}</Text>
                  <View style={styles.driverMetaRow}>
                    <Text style={styles.driverRating}>★ {assignedDriver.rating}</Text>
                    <Text style={styles.driverTrips}>• {assignedDriver.tripsCount} trips</Text>
                    <Text style={styles.driverExp}>• {assignedDriver.experienceYears}y exp</Text>
                  </View>
                </View>

                {/* Call Button */}
                <TouchableOpacity
                  style={styles.callDriverBtn}
                  onPress={handleCallDriver}
                  activeOpacity={0.8}
                >
                  <Phone size={18} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              {/* Trip Summary Details */}
              <View style={styles.tripDetailsBox}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Pickup Location:</Text>
                  <Text style={styles.detailVal} numberOfLines={1}>{pickupAddress}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Assigned Car:</Text>
                  <Text style={styles.detailVal}>{carModel} ({carPlate})</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Fare:</Text>
                  <Text style={styles.detailValBold}>₹{fareAmount} (Cash / UPI on Trip End)</Text>
                </View>
              </View>

              {/* Action Buttons */}
              <View style={styles.confirmedActions}>
                {onOpenReceipt && confirmedBookingId && (
                  <TouchableOpacity
                    style={styles.receiptBtn}
                    onPress={() => onOpenReceipt(confirmedBookingId)}
                    activeOpacity={0.8}
                  >
                    <FileText size={16} color={COLORS.navy[800]} />
                    <Text style={styles.receiptBtnText}>View Receipt</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={styles.doneBtn}
                  onPress={onClose}
                  activeOpacity={0.85}
                >
                  <Text style={styles.doneBtnText}>Back to Home</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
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
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '92%',
    paddingBottom: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.navy[100],
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  modalSubtitle: {
    fontSize: 11,
    color: COLORS.navy[500],
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.navy[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollForm: {
    paddingHorizontal: 20,
    paddingTop: 14,
  },
  summaryPill: {
    flexDirection: 'row',
    backgroundColor: COLORS.bee[50],
    borderWidth: 1,
    borderColor: COLORS.bee[200],
    borderRadius: 12,
    padding: 10,
    justifyContent: 'space-around',
    marginBottom: 14,
  },
  pillItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy[900],
  },
  fieldSection: {
    marginBottom: 14,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.navy[400],
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  gpsPickupBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  gpsPickupText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.bee[700],
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.navy[50],
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  textInput: {
    flex: 1,
    fontSize: 13,
    color: COLORS.navy[950],
  },
  plateIcon: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.navy[400],
  },
  landmarkScroll: {
    marginTop: 6,
  },
  landmarkChip: {
    backgroundColor: COLORS.navy[100],
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginRight: 6,
  },
  landmarkText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.navy[700],
  },
  segmentedRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.navy[100],
    borderRadius: 10,
    padding: 2,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
  },
  segmentBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  segmentText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.navy[600],
  },
  segmentTextActive: {
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  familyMembersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  famChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.navy[100],
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
  },
  famChipSelected: {
    backgroundColor: COLORS.bee[600],
  },
  famChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.navy[800],
  },
  famChipTextSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  textInputArea: {
    backgroundColor: COLORS.navy[50],
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    borderRadius: 12,
    padding: 10,
    fontSize: 12,
    color: COLORS.navy[950],
    height: 60,
    textAlignVertical: 'top',
  },
  fareBox: {
    backgroundColor: COLORS.navy[50],
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    padding: 12,
    marginBottom: 14,
  },
  fareRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  fareLabel: {
    fontSize: 12,
    color: COLORS.navy[600],
  },
  fareVal: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy[900],
  },
  fareFree: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.status.success,
  },
  fareTotalRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.navy[200],
    marginTop: 6,
    paddingTop: 6,
  },
  fareTotalLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  fareTotalVal: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.bee[700],
  },
  confirmCta: {
    backgroundColor: COLORS.bee[600],
    borderRadius: 16,
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    ...SHADOWS.cta,
    marginBottom: 20,
  },
  confirmCtaText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  confirmCtaPrice: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
  },
  searchingContainer: {
    paddingVertical: 30,
    alignItems: 'center',
  },
  searchStatusBox: {
    alignItems: 'center',
    paddingHorizontal: 24,
    marginTop: 20,
  },
  searchTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy[950],
    marginBottom: 6,
  },
  searchDesc: {
    fontSize: 12,
    color: COLORS.navy[600],
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 12,
  },
  driverSearchingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  driverSearchingText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#065F46',
  },
  confirmedContainer: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    alignItems: 'center',
  },
  successCheckCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.status.success,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    ...SHADOWS.card,
  },
  assignedTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.navy[950],
  },
  assignedDesc: {
    fontSize: 12,
    color: COLORS.navy[500],
    marginTop: 4,
    textAlign: 'center',
  },
  driverCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bee[50],
    borderWidth: 1,
    borderColor: COLORS.bee[300],
    borderRadius: 18,
    padding: 14,
    width: '100%',
    marginTop: 16,
    gap: 12,
  },
  driverPhoto: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: COLORS.navy[200],
  },
  driverName: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  driverBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.bee[700],
    marginTop: 1,
  },
  driverMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  driverRating: {
    fontSize: 11,
    fontWeight: '800',
    color: '#D97706',
  },
  driverTrips: {
    fontSize: 11,
    color: COLORS.navy[500],
  },
  driverExp: {
    fontSize: 11,
    color: COLORS.navy[500],
  },
  callDriverBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.status.success,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.card,
  },
  tripDetailsBox: {
    width: '100%',
    backgroundColor: COLORS.navy[50],
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    padding: 12,
    marginTop: 14,
    gap: 6,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  detailLabel: {
    fontSize: 11,
    color: COLORS.navy[500],
  },
  detailVal: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.navy[900],
    maxWidth: '65%',
  },
  detailValBold: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.bee[700],
  },
  confirmedActions: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
    marginTop: 16,
  },
  receiptBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.navy[100],
    borderRadius: 14,
    height: 48,
    gap: 6,
  },
  receiptBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.navy[900],
  },
  doneBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.navy[950],
    borderRadius: 14,
    height: 48,
  },
  doneBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
});
