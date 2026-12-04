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
  const { application, driverProfile, submitApplication, resubmitDocument, user } = useAuth();

  const [step, setStep] = useState<number>(1);
  const [fullName, setFullName] = useState(driverProfile?.name || '');
  const [phone, setPhone] = useState((driverProfile?.phone || '').replace(/\D/g, '').slice(-10));
  const [email, setEmail] = useState('');
  const [dob, setDob] = useState('1994-05-15');
  const [address, setAddress] = useState('Hanamkonda, Warangal');
  const [city, setCity] = useState('Warangal');
  const [pincode, setPincode] = useState('506001');
  const [experienceYears, setExperienceYears] = useState(4);
  const [emergencyContact, setEmergencyContact] = useState('');

  // Mandatory Aadhaar & Driving License (+ optional PAN)
  const [aadhaarNum, setAadhaarNum] = useState('');
  const [aadhaarUri, setAadhaarUri] = useState<string | null>(null);
  const [aadhaarBase64, setAadhaarBase64] = useState<string | undefined>(undefined);

  const [panNum, setPanNum] = useState('');
  const [panUri, setPanUri] = useState<string | null>(null);
  const [panBase64, setPanBase64] = useState<string | undefined>(undefined);

  const [dlNum, setDlNum] = useState('');
  const [dlUri, setDlUri] = useState<string | null>(null);
  const [dlBase64, setDlBase64] = useState<string | undefined>(undefined);

  const [docError, setDocError] = useState<string | null>(null);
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
            photoUri={doc.uri || null}
            onPhotoSelected={(uri, b64) => resubmitDocument(doc.type, doc.documentNumber, uri, b64)}
            status={doc.status}
            rejectionNote={doc.rejectionNote}
          />
        ))}
      </ScrollView>
    );
  }

  // 5-Step New Application Flow
  const handleValidateDocsAndNext = () => {
    const cleanAadhaar = aadhaarNum.replace(/\s|-/g, '');
    if (cleanAadhaar.length < 12) {
      setDocError('Enter your valid 12-digit Aadhaar Card number.');
      return;
    }
    if (!aadhaarUri) {
      setDocError('Please upload a clear photo of your Aadhaar Card.');
      return;
    }
    if (dlNum.trim().length < 6) {
      setDocError('Enter your valid Driving License number.');
      return;
    }
    if (!dlUri) {
      setDocError('Please upload a clear photo of your Driving License.');
      return;
    }
    setDocError(null);
    setStep(5);
  };

  const handleSubmitAll = async () => {
    if (!aadhaarUri || !dlUri) {
      setStep(4);
      setDocError('Aadhaar Card and Driving License photos are mandatory.');
      return;
    }
    setIsSubmitting(true);
    const docsPayload: any[] = [
      {
        type: 'AADHAAR',
        documentNumber: aadhaarNum.trim(),
        uri: aadhaarUri,
        base64: aadhaarBase64,
        status: 'PENDING',
      },
      {
        type: 'DRIVING_LICENSE',
        documentNumber: dlNum.trim(),
        uri: dlUri,
        base64: dlBase64,
        status: 'PENDING',
      },
    ];
    if (panNum.trim() || panUri) {
      docsPayload.push({
        type: 'PAN',
        documentNumber: panNum.trim() || 'PENDING',
        uri: panUri || undefined,
        base64: panBase64,
        status: 'PENDING',
      });
    }

    await submitApplication({
      userId: user?.id || driverProfile?.id || 'drv-' + Date.now(),
      fullName: fullName.trim() || driverProfile?.name || 'Driver Applicant',
      phone: '+91 ' + phone.replace(/\D/g, '').slice(-10),
      email: email.trim() || `${phone.replace(/\D/g, '').slice(-10) || 'driver'}@driverbee.in`,
      dob,
      address,
      city,
      state: 'Telangana',
      pincode,
      experienceYears,
      vehicleTypes: ['sedan', 'suv', 'hatchback'],
      serviceAreas: `${city}, Telangana & AP`,
      languages: ['Telugu', 'Hindi', 'English'],
      driveCustomerCars: true,
      hasOwnVehicle: false,
      emergencyContact,
      documents: docsPayload,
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
          <Text style={styles.stepSubtitle}>Submit Aadhaar Card & Driving License for Admin Portal verification</Text>

          {docError && (
            <View style={{ backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FCA5A5', borderRadius: 12, padding: 10, marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <AlertCircle size={15} color="#DC2626" />
              <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: '#B91C1C' }}>{docError}</Text>
            </View>
          )}

          <DocumentUploadCard
            type="AADHAAR"
            title="Aadhaar Card"
            subtitle="12-digit Aadhaar number & front photo"
            required={true}
            documentNumber={aadhaarNum}
            onNumberChange={(v) => {
              setAadhaarNum(v);
              setDocError(null);
            }}
            photoUri={aadhaarUri}
            onPhotoSelected={(uri, b64) => {
              setAadhaarUri(uri);
              setAadhaarBase64(b64);
              setDocError(null);
            }}
          />

          <DocumentUploadCard
            type="DRIVING_LICENSE"
            title="Driving License"
            subtitle="Valid Transport or LMV License number & photo"
            required={true}
            documentNumber={dlNum}
            onNumberChange={(v) => {
              setDlNum(v);
              setDocError(null);
            }}
            photoUri={dlUri}
            onPhotoSelected={(uri, b64) => {
              setDlUri(uri);
              setDlBase64(b64);
              setDocError(null);
            }}
          />

          <DocumentUploadCard
            type="PAN"
            title="PAN Card"
            subtitle="Permanent Account Number (optional)"
            required={false}
            documentNumber={panNum}
            onNumberChange={setPanNum}
            photoUri={panUri}
            onPhotoSelected={(uri, b64) => {
              setPanUri(uri);
              setPanBase64(b64);
            }}
          />

          <View style={styles.navRow}>
            <TouchableOpacity style={styles.backBtn} onPress={() => setStep(3)}>
              <ArrowLeft size={16} color={COLORS.navy[800]} />
              <Text style={styles.backBtnText}>Back</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.nextBtnSmall} onPress={handleValidateDocsAndNext}>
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
              <Text style={styles.reviewKey}>Aadhaar Card:</Text>
              <Text style={styles.reviewVal}>{aadhaarNum}</Text>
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
