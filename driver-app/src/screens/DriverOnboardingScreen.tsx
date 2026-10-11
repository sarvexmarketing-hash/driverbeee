import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
} from 'react-native';
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  FileText,
  RefreshCw,
} from 'lucide-react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { DocumentUploadCard } from '../components/DocumentUploadCard';
import { DocumentType } from '../types';

interface OnboardingScreenProps {
  onGoToDashboard?: () => void;
}

export const DriverOnboardingScreen: React.FC<OnboardingScreenProps> = ({ onGoToDashboard }) => {
  const { application, submitApplication, resubmitDocument, user } = useAuth();

  const [step, setStep] = useState<number>(1);
  const [fullName, setFullName] = useState('Ramesh Naidu');
  const [phone, setPhone] = useState('9849111223');
  const [email, setEmail] = useState('ramesh.naidu@gmail.com');
  const [dob, setDob] = useState('1992-04-12');
  const [address, setAddress] = useState('Hanamkonda, Warangal');
  const [city, setCity] = useState('Warangal');
  const [pincode, setPincode] = useState('506001');
  const [experienceYears, setExperienceYears] = useState(8);
  const [emergencyContact, setEmergencyContact] = useState('Family: +91 98480 11223');

  // Documents
  const [aadhaarNum, setAadhaarNum] = useState('XXXX-XXXX-4412');
  const [aadhaarUri, setAadhaarUri] = useState<string | null>(
    'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=300&auto=format&fit=crop&q=80'
  );

  const [panNum, setPanNum] = useState('ABCDE1234F');
  const [panUri, setPanUri] = useState<string | null>(
    'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=300&auto=format&fit=crop&q=80'
  );

  const [dlNum, setDlNum] = useState('TS-03-2015-004491');
  const [dlUri, setDlUri] = useState<string | null>(
    'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=300&auto=format&fit=crop&q=80'
  );

  const [isSubmitting, setIsSubmitting] = useState(false);

  // If application exists, show application status dashboard
  if (application) {
    return (
      <ScrollView contentContainerStyle={styles.statusScroll} showsVerticalScrollIndicator={false}>
        {/* Status Header */}
        <View style={styles.appStatusCard}>
          <View
            style={[
              styles.statusIconCircle,
              application.status === 'APPROVED'
                ? styles.statusApproved
                : application.status === 'REJECTED' || application.status === 'RESUBMISSION_REQUIRED'
                ? styles.statusRejected
                : styles.statusReview,
            ]}
          >
            {application.status === 'APPROVED' ? (
              <CheckCircle2 size={32} color="#047857" />
            ) : application.status === 'RESUBMISSION_REQUIRED' ? (
              <RefreshCw size={32} color="#B91C1C" />
            ) : (
              <Clock size={32} color="#B45309" />
            )}
          </View>

          <Text style={styles.appStatusTitle}>
            {application.status === 'APPROVED'
              ? 'Application Approved & Verified!'
              : application.status === 'RESUBMISSION_REQUIRED'
              ? 'Action Required: Document Resubmission'
              : 'Application Under Review'}
          </Text>

          <Text style={styles.appStatusSub}>
            {application.status === 'APPROVED'
              ? 'Congratulations! You are an active verified DriverBee chauffeur.'
              : application.status === 'RESUBMISSION_REQUIRED'
              ? application.rejectionReason || 'Please review the requested document resubmissions below.'
              : 'Our Warangal compliance team is reviewing your documents. Verification takes 2–4 hours.'}
          </Text>

          {application.status === 'APPROVED' && onGoToDashboard && (
            <TouchableOpacity
              style={styles.goToDashBtn}
              onPress={onGoToDashboard}
              activeOpacity={0.85}
            >
              <Text style={styles.goToDashText}>Open Driver Partner Dashboard</Text>
              <ArrowRight size={16} color="#FFFFFF" />
            </TouchableOpacity>
          )}
        </View>

        {/* Uploaded Documents List */}
        <Text style={styles.sectionHeading}>VERIFICATION DOCUMENTS</Text>
        {application.documents.map((doc) => (
          <DocumentUploadCard
            key={doc.type}
            type={doc.type}
            title={
              doc.type === 'AADHAAR'
                ? 'Aadhaar Card'
                : doc.type === 'PAN'
                ? 'PAN Card'
                : 'Commercial / Transport Driving License'
            }
            subtitle="Government Identity Verification"
            documentNumber={doc.documentNumber}
            onNumberChange={() => {}}
            photoUri={doc.uri || 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=300&auto=format&fit=crop&q=80'}
            onPhotoSelected={(uri) => resubmitDocument(doc.type, doc.documentNumber, uri)}
            status={doc.status}
            rejectionNote={doc.rejectionNote}
            onResubmit={() => {
              Alert.alert('Resubmit Document', 'Upload a new photo for this document', [
                { text: 'Choose Photo', onPress: () => resubmitDocument(doc.type, doc.documentNumber, 'new-photo-uri') },
                { text: 'Cancel', style: 'cancel' },
              ]);
            }}
          />
        ))}
      </ScrollView>
    );
  }

  // 5-Step New Application Flow
  const handleSubmitAll = async () => {
    setIsSubmitting(true);
    await submitApplication({
      userId: user?.id || 'drv-' + Date.now(),
      fullName,
      phone: '+91 ' + phone,
      email,
      dob,
      address,
      city,
      state: 'Telangana',
      pincode,
      experienceYears,
      vehicleTypes: ['sedan', 'suv', 'hatchback'],
      serviceAreas: 'Warangal, Hanamkonda, Kazipet',
      languages: ['Telugu', 'Hindi', 'English'],
      driveCustomerCars: true,
      hasOwnVehicle: false,
      emergencyContact,
      documents: [
        { type: 'AADHAAR', documentNumber: aadhaarNum, uri: aadhaarUri || undefined, status: 'PENDING' },
        { type: 'PAN', documentNumber: panNum, uri: panUri || undefined, status: 'PENDING' },
        { type: 'DRIVING_LICENSE', documentNumber: dlNum, uri: dlUri || undefined, status: 'PENDING' },
      ],
    });
    setIsSubmitting(false);
  };

  return (
    <ScrollView contentContainerStyle={styles.formScroll} showsVerticalScrollIndicator={false}>
      {/* Step Progress Bar */}
      <View style={styles.stepProgressRow}>
        {[1, 2, 3, 4, 5].map((s) => (
          <View
            key={s}
            style={[styles.stepBar, step >= s && styles.stepBarActive]}
          />
        ))}
      </View>

      <Text style={styles.stepCounterText}>STEP {step} OF 5</Text>

      {/* STEP 1: PERSONAL INFORMATION */}
      {step === 1 && (
        <View style={styles.stepCard}>
          <Text style={styles.stepTitle}>Personal Details</Text>
          <Text style={styles.stepSubtitle}>Basic identity and contact information</Text>

          <Text style={styles.label}>Full Name (as per Driving License)</Text>
          <TextInput style={styles.input} value={fullName} onChangeText={setFullName} />

          <Text style={styles.label}>Mobile Phone Number</Text>
          <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />

          <Text style={styles.label}>Email Address</Text>
          <TextInput style={styles.input} value={email} onChangeText={setEmail} keyboardType="email-address" />

          <Text style={styles.label}>Date of Birth (YYYY-MM-DD)</Text>
          <TextInput style={styles.input} value={dob} onChangeText={setDob} />

          <Text style={styles.label}>City</Text>
          <TextInput style={styles.input} value={city} onChangeText={setCity} />

          <Text style={styles.label}>Residential Address</Text>
          <TextInput style={styles.input} value={address} onChangeText={setAddress} />

          <TouchableOpacity style={styles.nextBtn} onPress={() => setStep(2)}>
            <Text style={styles.nextBtnText}>Continue to Experience</Text>
            <ArrowRight size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      )}

      {/* STEP 2: EXPERIENCE */}
      {step === 2 && (
        <View style={styles.stepCard}>
          <Text style={styles.stepTitle}>Driving Experience</Text>
          <Text style={styles.stepSubtitle}>Your driving specialty and background</Text>

          <Text style={styles.label}>Years of Professional Driving Experience: {experienceYears} Years</Text>
          <View style={styles.yearsRow}>
            {[2, 4, 6, 8, 10, 15].map((y) => (
              <TouchableOpacity
                key={y}
                style={[styles.yearChip, experienceYears === y && styles.yearChipActive]}
                onPress={() => setExperienceYears(y)}
              >
                <Text style={[styles.yearChipText, experienceYears === y && styles.yearChipTextActive]}>
                  {y}+ yrs
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Vehicle Types You Drive</Text>
          <View style={styles.tagWrap}>
            {['Luxury Sedans', 'SUVs & Innova', 'Hatchbacks', 'Automatic Transmission', 'Manual Transmission'].map(
              (t) => (
                <View key={t} style={styles.activeTag}>
                  <CheckCircle2 size={13} color="#047857" />
                  <Text style={styles.activeTagText}>{t}</Text>
                </View>
              )
            )}
          </View>

          <View style={styles.navRow}>
            <TouchableOpacity style={styles.backBtn} onPress={() => setStep(1)}>
              <ArrowLeft size={16} color={COLORS.navy[800]} />
              <Text style={styles.backBtnText}>Back</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.nextBtnSmall} onPress={() => setStep(3)}>
              <Text style={styles.nextBtnText}>Continue</Text>
              <ArrowRight size={16} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* STEP 3: EMERGENCY CONTACT */}
      {step === 3 && (
        <View style={styles.stepCard}>
          <Text style={styles.stepTitle}>Emergency Contact & Availability</Text>
          <Text style={styles.stepSubtitle}>Safety details for chauffeur dispatch</Text>

          <Text style={styles.label}>Emergency Contact Person & Phone</Text>
          <TextInput
            style={styles.input}
            value={emergencyContact}
            onChangeText={setEmergencyContact}
            placeholder="Family Member / Contact Number"
          />

          <View style={styles.safetyCallout}>
            <ShieldCheck size={20} color="#047857" />
            <Text style={styles.safetyText}>
              All DriverBee chauffeurs are verified against local transport records to ensure passenger safety.
            </Text>
          </View>

          <View style={styles.navRow}>
            <TouchableOpacity style={styles.backBtn} onPress={() => setStep(2)}>
              <ArrowLeft size={16} color={COLORS.navy[800]} />
              <Text style={styles.backBtnText}>Back</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.nextBtnSmall} onPress={() => setStep(4)}>
              <Text style={styles.nextBtnText}>Upload Documents</Text>
              <ArrowRight size={16} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* STEP 4: KYC DOCUMENT UPLOADS */}
      {step === 4 && (
        <View style={styles.stepCard}>
          <Text style={styles.stepTitle}>KYC Verification Documents</Text>
          <Text style={styles.stepSubtitle}>Aadhaar, PAN & Commercial Driving License</Text>

          <DocumentUploadCard
            type="AADHAAR"
            title="Aadhaar Card"
            subtitle="Front photo of Aadhaar"
            documentNumber={aadhaarNum}
            onNumberChange={setAadhaarNum}
            photoUri={aadhaarUri}
            onPhotoSelected={setAadhaarUri}
          />

          <DocumentUploadCard
            type="PAN"
            title="PAN Card"
            subtitle="Permanent Account Number"
            documentNumber={panNum}
            onNumberChange={setPanNum}
            photoUri={panUri}
            onPhotoSelected={setPanUri}
          />

          <DocumentUploadCard
            type="DRIVING_LICENSE"
            title="Driving License"
            subtitle="Valid Transport or LMV License"
            documentNumber={dlNum}
            onNumberChange={setDlNum}
            photoUri={dlUri}
            onPhotoSelected={setDlUri}
          />

          <View style={styles.navRow}>
            <TouchableOpacity style={styles.backBtn} onPress={() => setStep(3)}>
              <ArrowLeft size={16} color={COLORS.navy[800]} />
              <Text style={styles.backBtnText}>Back</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.nextBtnSmall} onPress={() => setStep(5)}>
              <Text style={styles.nextBtnText}>Review & Submit</Text>
              <ArrowRight size={16} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* STEP 5: REVIEW & SUBMIT */}
      {step === 5 && (
        <View style={styles.stepCard}>
          <Text style={styles.stepTitle}>Review Application</Text>
          <Text style={styles.stepSubtitle}>Confirm all details before final verification submission</Text>

          <View style={styles.reviewBox}>
            <View style={styles.reviewRow}>
              <Text style={styles.reviewKey}>Applicant:</Text>
              <Text style={styles.reviewVal}>{fullName}</Text>
            </View>
            <View style={styles.reviewRow}>
              <Text style={styles.reviewKey}>Mobile Phone:</Text>
              <Text style={styles.reviewVal}>+91 {phone}</Text>
            </View>
            <View style={styles.reviewRow}>
              <Text style={styles.reviewKey}>Experience:</Text>
              <Text style={styles.reviewVal}>{experienceYears} Years</Text>
            </View>
            <View style={styles.reviewRow}>
              <Text style={styles.reviewKey}>City:</Text>
              <Text style={styles.reviewVal}>{city}, Telangana</Text>
            </View>
            <View style={styles.reviewRow}>
              <Text style={styles.reviewKey}>Driving License:</Text>
              <Text style={styles.reviewVal}>{dlNum}</Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.submitAllBtn}
            onPress={handleSubmitAll}
            disabled={isSubmitting}
            activeOpacity={0.85}
          >
            <ShieldCheck size={20} color="#FFFFFF" />
            <Text style={styles.submitAllText}>
              {isSubmitting ? 'Submitting Application...' : 'Submit Application For Verification'}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  formScroll: {
    padding: 20,
    paddingBottom: 40,
  },
  statusScroll: {
    padding: 20,
    paddingBottom: 40,
  },
  stepProgressRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
  },
  stepBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.navy[200],
  },
  stepBarActive: {
    backgroundColor: COLORS.bee[500],
  },
  stepCounterText: {
    fontSize: 10,
    fontWeight: '900',
    color: COLORS.navy[400],
    letterSpacing: 0.8,
    marginBottom: 12,
  },
  stepCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    borderRadius: 20,
    padding: 18,
    ...SHADOWS.card,
  },
  stepTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  stepSubtitle: {
    fontSize: 11,
    color: COLORS.navy[500],
    marginTop: 2,
    marginBottom: 16,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.navy[700],
    marginBottom: 6,
  },
  input: {
    backgroundColor: COLORS.navy[50],
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    fontSize: 13,
    color: COLORS.navy[950],
    marginBottom: 14,
  },
  yearsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  yearChip: {
    backgroundColor: COLORS.navy[50],
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  yearChipActive: {
    backgroundColor: COLORS.bee[500],
    borderColor: COLORS.bee[600],
  },
  yearChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy[700],
  },
  yearChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  tagWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 20,
  },
  activeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 4,
  },
  activeTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#065F46',
  },
  safetyCallout: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderRadius: 14,
    padding: 12,
    gap: 10,
    marginVertical: 14,
  },
  safetyText: {
    fontSize: 11.5,
    color: '#065F46',
    flex: 1,
    lineHeight: 16,
  },
  navRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 10,
  },
  backBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.navy[100],
    height: 48,
    borderRadius: 12,
    gap: 6,
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.navy[800],
  },
  nextBtnSmall: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bee[600],
    height: 48,
    borderRadius: 12,
    gap: 6,
    ...SHADOWS.cta,
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bee[600],
    height: 48,
    borderRadius: 14,
    gap: 8,
    marginTop: 10,
    ...SHADOWS.cta,
  },
  nextBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  reviewBox: {
    backgroundColor: COLORS.navy[50],
    borderRadius: 14,
    padding: 14,
    gap: 8,
    marginBottom: 20,
  },
  reviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  reviewKey: {
    fontSize: 12,
    color: COLORS.navy[500],
  },
  reviewVal: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.navy[950],
  },
  submitAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bee[600],
    height: 52,
    borderRadius: 16,
    gap: 8,
    ...SHADOWS.cta,
  },
  submitAllText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  appStatusCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    padding: 24,
    alignItems: 'center',
    marginBottom: 20,
    ...SHADOWS.card,
  },
  statusIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  statusApproved: {
    backgroundColor: '#ECFDF5',
  },
  statusReview: {
    backgroundColor: '#FEF3C7',
  },
  statusRejected: {
    backgroundColor: '#FEE2E2',
  },
  appStatusTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: COLORS.navy[950],
    textAlign: 'center',
  },
  appStatusSub: {
    fontSize: 12,
    color: COLORS.navy[600],
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
    maxWidth: 280,
  },
  goToDashBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bee[600],
    height: 48,
    borderRadius: 14,
    paddingHorizontal: 18,
    gap: 8,
    marginTop: 18,
    ...SHADOWS.cta,
  },
  goToDashText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.navy[400],
    letterSpacing: 0.8,
    marginBottom: 12,
  },
});
