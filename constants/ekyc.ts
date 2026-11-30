/**
 * Quick eKYC Configuration and API Helpers for Aadhaar Verification
 */

export const QUICK_EKYC_BASE_URL =
  process.env.EXPO_PUBLIC_QUICK_EKYC_BASE_URL ||
  process.env.QUICK_EKYC_BASE_URL ||
  'https://api.quickekyc.com/api/v1';

export const QUICK_EKYC_API_KEY =
  process.env.EXPO_PUBLIC_QUICK_EKYC_API_KEY ||
  process.env.QUICK_EKYC_API_KEY ||
  'a3618ea4-b789-468c-b485-2a75a0f7ddca';

export interface AadhaarOtpResponse {
  success: boolean;
  message: string;
  requestId?: number | string;
  statusCode?: number;
  data?: any;
}

export interface AadhaarVerifyResponse {
  success: boolean;
  message: string;
  statusCode?: number;
  data?: {
    full_name?: string;
    name?: string;
    dob?: string;
    gender?: string;
    address?: any;
    profile_image?: string;
    zip?: string;
    [key: string]: any;
  };
}

/**
 * Step 1: Send OTP to mobile linked with Aadhaar number
 */
export async function sendAadhaarOtp(aadhaarNumber: string): Promise<AadhaarOtpResponse> {
  const cleanNumber = aadhaarNumber.replace(/\D/g, '');
  if (cleanNumber.length !== 12) {
    return {
      success: false,
      message: 'Please enter a valid 12-digit Aadhaar number',
    };
  }

  try {
    const response = await fetch(`${QUICK_EKYC_BASE_URL}/aadhaar-v2/generate-otp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        key: QUICK_EKYC_API_KEY,
        id_number: cleanNumber,
      }),
    });

    const resJson = await response.json();

    if (
      (resJson.status_code === 200 || resJson.status === 'success') &&
      (resJson.request_id || resJson.data?.request_id)
    ) {
      return {
        success: true,
        message: resJson.message || 'OTP sent successfully to your Aadhaar-linked mobile number',
        requestId: resJson.request_id || resJson.data?.request_id,
        statusCode: resJson.status_code,
        data: resJson.data,
      };
    }

    return {
      success: false,
      message: resJson.message || 'Unable to generate Aadhaar OTP. Please check the Aadhaar number.',
      statusCode: resJson.status_code,
      data: resJson.data,
    };
  } catch (error: any) {
    console.error('[Quick eKYC] generate-otp error:', error);
    return {
      success: false,
      message: error?.message || 'Network error while connecting to Aadhaar verification service',
    };
  }
}

/**
 * Step 2: Verify the 6-digit OTP received on mobile
 */
export async function verifyAadhaarOtp(
  requestId: number | string,
  otp: string
): Promise<AadhaarVerifyResponse> {
  const cleanOtp = otp.trim().replace(/\D/g, '');
  if (!cleanOtp || cleanOtp.length < 4) {
    return {
      success: false,
      message: 'Please enter the valid OTP received on your mobile',
    };
  }

  try {
    const numRequestId = Number(requestId);
    const response = await fetch(`${QUICK_EKYC_BASE_URL}/aadhaar-v2/submit-otp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        key: QUICK_EKYC_API_KEY,
        request_id: isNaN(numRequestId) ? requestId : numRequestId,
        otp: cleanOtp,
      }),
    });

    const resJson = await response.json();

    if (resJson.status_code === 200 || resJson.status === 'success') {
      return {
        success: true,
        message: resJson.message || 'Aadhaar eKYC verified successfully!',
        statusCode: resJson.status_code,
        data: resJson.data,
      };
    }

    return {
      success: false,
      message: resJson.message || 'OTP verification failed. Please try again.',
      statusCode: resJson.status_code,
      data: resJson.data,
    };
  } catch (error: any) {
    console.error('[Quick eKYC] submit-otp error:', error);
    return {
      success: false,
      message: error?.message || 'Network error while verifying Aadhaar OTP',
    };
  }
}
