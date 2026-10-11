import { request, ApiResponse } from './client';

export interface DriverApplicationData {
  user_id: string;
  full_name: string;
  phone: string;
  email?: string;
  dob?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  experience_years?: number;
  vehicle_types?: string[];
  service_areas?: string;
  languages?: string[];
  emergency_contact?: string;
}

export async function submitDriverApplication(
  data: DriverApplicationData
): Promise<ApiResponse> {
  return request('/api/driver-applications', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function fetchDriverApplicationStatus(userId: string): Promise<ApiResponse> {
  return request(`/api/driver-applications?userId=${encodeURIComponent(userId)}`);
}

export async function uploadDriverDocument(payload: {
  applicationId?: string;
  driverId?: string;
  documentType: 'aadhaar' | 'pan' | 'dl' | 'pcc';
  documentNumber?: string;
  fileBase64?: string;
  fileName?: string;
}): Promise<ApiResponse> {
  return request('/api/driver-applications/upload-document', {
    method: 'POST',
    body: JSON.stringify({
      application_id: payload.applicationId,
      driver_id: payload.driverId,
      document_type: payload.documentType,
      document_number: payload.documentNumber,
      file_base64: payload.fileBase64,
      file_name: payload.fileName,
    }),
  });
}
