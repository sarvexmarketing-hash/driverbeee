import React from 'react';
import { View, Text, TouchableOpacity, TextInput, StyleSheet, Image, Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Camera, Upload, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react-native';
import { COLORS } from '../constants/theme';
import { DocumentType } from '../types';

interface DocumentUploadCardProps {
  type: DocumentType;
  title: string;
  subtitle: string;
  required?: boolean;
  documentNumber: string;
  onNumberChange: (num: string) => void;
  photoUri: string | null;
  onPhotoSelected: (uri: string, base64DataUrl?: string) => void;
  status?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'RESUBMISSION_REQUIRED';
  rejectionNote?: string;
  onResubmit?: () => void;
}

export const DocumentUploadCard: React.FC<DocumentUploadCardProps> = ({
  type,
  title,
  subtitle,
  required = true,
  documentNumber,
  onNumberChange,
  photoUri,
  onPhotoSelected,
  status,
  rejectionNote,
  onResubmit,
}) => {
  const handlePickImage = async () => {
    Alert.alert('Upload Document', 'Take photo or choose from library', [
      {
        text: 'Camera',
        onPress: async () => {
          const perm = await ImagePicker.requestCameraPermissionsAsync();
          if (perm.granted) {
            const res = await ImagePicker.launchCameraAsync({
              quality: 0.7,
              allowsEditing: true,
              base64: true,
            });
            if (!res.canceled && res.assets && res.assets[0].uri) {
              const asset = res.assets[0];
              const b64 = asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : undefined;
              onPhotoSelected(asset.uri, b64);
            }
          }
        },
      },
      {
        text: 'Photo Gallery',
        onPress: async () => {
          const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (perm.granted) {
            const res = await ImagePicker.launchImageLibraryAsync({
              quality: 0.7,
              allowsEditing: true,
              base64: true,
            });
            if (!res.canceled && res.assets && res.assets[0].uri) {
              const asset = res.assets[0];
              const b64 = asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : undefined;
              onPhotoSelected(asset.uri, b64);
            }
          }
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>
            {title}{' '}
            {!status && (
              <Text style={{ color: required ? '#DC2626' : COLORS.navy[400], fontSize: 11 }}>
                {required ? '*' : '(Optional)'}
              </Text>
            )}
          </Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>

        {status && (
          <View
            style={[
              styles.statusPill,
              status === 'APPROVED'
                ? styles.pillApproved
                : status === 'REJECTED' || status === 'RESUBMISSION_REQUIRED'
                ? styles.pillRejected
                : styles.pillPending,
            ]}
          >
            <Text
              style={[
                styles.statusText,
                status === 'APPROVED'
                  ? styles.textApproved
                  : status === 'REJECTED' || status === 'RESUBMISSION_REQUIRED'
                  ? styles.textRejected
                  : styles.textPending,
              ]}
            >
              {status}
            </Text>
          </View>
        )}
      </View>

      {/* Document Number Input */}
      <TextInput
        style={styles.numberInput}
        placeholder={`Enter ${title} Number`}
        placeholderTextColor={COLORS.navy[400]}
        value={documentNumber}
        onChangeText={onNumberChange}
        autoCapitalize="characters"
      />

      {/* Photo Preview or Upload Button */}
      {photoUri ? (
        <View style={styles.previewContainer}>
          <Image source={{ uri: photoUri }} style={styles.previewImg} />
          <TouchableOpacity style={styles.changePhotoBtn} onPress={handlePickImage}>
            <RefreshCw size={14} color={COLORS.navy[800]} />
            <Text style={styles.changePhotoText}>Retake Photo</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity style={styles.uploadPlaceholder} onPress={handlePickImage} activeOpacity={0.8}>
          <Camera size={24} color={COLORS.bee[700]} />
          <Text style={styles.uploadText}>Capture or Upload Photo</Text>
          <Text style={styles.uploadSub}>Clear front image of document</Text>
        </TouchableOpacity>
      )}

      {/* Rejection Note Alert */}
      {rejectionNote && (
        <View style={styles.rejectionBox}>
          <AlertCircle size={14} color="#B91C1C" />
          <Text style={styles.rejectionText}>Reason: {rejectionNote}</Text>
        </View>
      )}

      {/* Resubmit button if needed */}
      {status === 'RESUBMISSION_REQUIRED' && onResubmit && (
        <TouchableOpacity style={styles.resubmitBtn} onPress={onResubmit} activeOpacity={0.85}>
          <RefreshCw size={14} color="#FFFFFF" />
          <Text style={styles.resubmitBtnText}>Resubmit Document For Approval</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  title: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.navy[950],
  },
  subtitle: {
    fontSize: 11,
    color: COLORS.navy[500],
    marginTop: 1,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  pillApproved: {
    backgroundColor: '#ECFDF5',
  },
  pillPending: {
    backgroundColor: '#FEF3C7',
  },
  pillRejected: {
    backgroundColor: '#FEE2E2',
  },
  statusText: {
    fontSize: 9,
    fontWeight: '900',
  },
  textApproved: {
    color: '#047857',
  },
  textPending: {
    color: '#B45309',
  },
  textRejected: {
    color: '#B91C1C',
  },
  numberInput: {
    backgroundColor: COLORS.navy[50],
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.navy[950],
    marginBottom: 10,
  },
  uploadPlaceholder: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.bee[300],
    backgroundColor: COLORS.bee[50],
    borderRadius: 14,
    paddingVertical: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  uploadText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.bee[900],
  },
  uploadSub: {
    fontSize: 10.5,
    color: COLORS.bee[800],
  },
  previewContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.navy[50],
    borderRadius: 12,
    padding: 8,
  },
  previewImg: {
    width: 60,
    height: 44,
    borderRadius: 8,
    backgroundColor: COLORS.navy[200],
  },
  changePhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.navy[200],
    borderRadius: 8,
  },
  changePhotoText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.navy[800],
  },
  rejectionBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    borderRadius: 10,
    padding: 8,
    gap: 6,
    marginTop: 8,
  },
  rejectionText: {
    fontSize: 11,
    color: '#B91C1C',
    fontWeight: '600',
    flex: 1,
  },
  resubmitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bee[600],
    height: 40,
    borderRadius: 10,
    gap: 6,
    marginTop: 10,
  },
  resubmitBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
});
