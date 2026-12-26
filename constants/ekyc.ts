/**
 * Cashfree Verification Suite (DigiLocker) & Legacy eKYC Helpers
 */
import { Platform } from 'react-native';
import url from '@/constants/backurl';

export interface CashfreeDigiLockerCreateResponse {
  success: boolean;
  verificationId?: string;
  referenceId?: number | string;
  url?: string;
  message: string;
}

export interface CashfreeDigiLockerVerifyResponse {
  success: boolean;
  status?: string;
  message: string;
  data?: {
    full_name?: string;
    name?: string;
    uid?: string;
    dob?: string;
    gender?: string;
    split_address?: any;
    [key: string]: any;
  };
}

/**
 * Step 1 (Cashfree DigiLocker): Create a DigiLocker consent URL via backend.
 */
export async function createCashfreeAadhaarUrl(
  redirectUrl?: string
): Promise<CashfreeDigiLockerCreateResponse> {
  try {
    const resp = await fetch(`${url}/verifications/aadhaar/digilocker/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        redirectUrl: redirectUrl || 'https://leteski.com/verification',
      }),
    });
    const json = await resp.json().catch(() => ({}));
    if (resp.ok && json.success && json.url) {
      return {
        success: true,
        verificationId: json.verificationId,
        referenceId: json.referenceId,
        url: json.url,
        message: json.message || 'DigiLocker link created.',
      };
    }
    return {
      success: false,
      message: json.message || 'Failed to start Cashfree DigiLocker verification.',
    };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || 'Network error while connecting to Cashfree DigiLocker.',
    };
  }
}

/**
 * Step 2 (Cashfree DigiLocker): Check DigiLocker consent status and fetch verified Aadhaar details.
 */
export async function verifyCashfreeAadhaarStatus(
  verificationId: string,
  referenceId?: number | string | null
): Promise<CashfreeDigiLockerVerifyResponse> {
  try {
    const resp = await fetch(`${url}/verifications/aadhaar/digilocker/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        verificationId,
        referenceId: referenceId ?? undefined,
      }),
    });
    const json = await resp.json().catch(() => ({}));
    if (resp.ok && json.success) {
      return {
        success: true,
        status: json.status || 'AUTHENTICATED',
        message: json.message || 'Aadhaar verified successfully via Cashfree DigiLocker!',
        data: json.data,
      };
    }
    return {
      success: false,
      status: json.status,
      message: json.message || 'DigiLocker verification not completed yet.',
    };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || 'Network error while verifying DigiLocker status.',
    };
  }
}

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
 * Step 1: Send OTP to mobile linked with Aadhaar number.
 * Proxies through our backend server to eliminate browser CORS blocks and protect API keys.
 */
export async function sendAadhaarOtp(aadhaarNumber: string): Promise<AadhaarOtpResponse> {
  const cleanNumber = aadhaarNumber.replace(/\D/g, '');
  if (cleanNumber.length !== 12) {
    return {
      success: false,
      message: 'Please enter a valid 12-digit Aadhaar number',
    };
  }

  // 1. Call backend server proxy (Solves browser CORS / "Failed to fetch")
  try {
    const serverResponse = await fetch(`${url}/verifications/aadhaar/generate-otp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        aadhaarNumber: cleanNumber,
        id_number: cleanNumber,
      }),
    });

    if (serverResponse.status === 404) {
      return {
        success: false,
        message: 'Aadhaar backend service is not running on api.leteski.com yet. Please run "git pull" and "pm2 reload all" on your Ubuntu server to activate it.',
      };
    }

    const contentType = serverResponse.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        success: false,
        message: `Backend returned unexpected response (${serverResponse.status}). Please ensure api.leteski.com is updated with "pm2 reload all".`,
      };
    }

    const resJson = await serverResponse.json();

    if (
      (resJson.status_code === 200 || resJson.status === 'success' || resJson.success) &&
      (resJson.requestId || resJson.request_id || resJson.data?.request_id)
    ) {
      return {
        success: true,
        message: resJson.message || 'OTP sent successfully to your Aadhaar-linked mobile number',
        requestId: resJson.requestId || resJson.request_id || resJson.data?.request_id,
        statusCode: resJson.statusCode || resJson.status_code || 200,
        data: resJson.data,
      };
    }

    let errorMsg = resJson.message || 'Unable to generate Aadhaar OTP.';
    if (resJson.statusCode === 402 || resJson.status_code === 402 || (errorMsg && errorMsg.includes('Wallet Balance'))) {
      errorMsg = 'QuickeKYC Account Notice: Wallet balance not found. Please recharge your API wallet at quickekyc.com to enable OTP sending.';
    }

    return {
      success: false,
      message: errorMsg,
      statusCode: resJson.statusCode || resJson.status_code,
      data: resJson.data,
    };
  } catch (backendErr: any) {
    console.warn('[Aadhaar] Backend route failed:', backendErr);

    // If on web, do NOT attempt direct call to api.quickekyc.com because browser CORS will always reject it with "Failed to fetch"
    if (Platform.OS === 'web') {
      return {
        success: false,
        message: 'Unable to connect to api.leteski.com backend. Please ensure your backend server is updated and running ("pm2 reload all").',
      };
    }

    // 2. Direct fallback (for native iOS/Android apps only, where CORS does not apply)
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

      let errorMsg = resJson.message || 'Unable to generate Aadhaar OTP.';
      if (resJson.status_code === 402 || (errorMsg && errorMsg.includes('Wallet Balance'))) {
        errorMsg = 'QuickeKYC Account Notice: Wallet balance not found. Please recharge your API wallet at quickekyc.com to enable OTP sending.';
      }

      return {
        success: false,
        message: errorMsg,
        statusCode: resJson.status_code,
        data: resJson.data,
      };
    } catch (directErr: any) {
      console.error('[Quick eKYC] generate-otp direct error:', directErr);
      return {
        success: false,
        message: directErr?.message || 'Network error while connecting to Aadhaar service.',
      };
    }
  }
}

/**
 * Step 2: Verify the 6-digit OTP received on mobile.
 * Proxies through our backend server to eliminate browser CORS blocks and securely mark verification.
 */
export async function verifyAadhaarOtp(
  requestId: number | string,
  otp: string,
  userId?: string
): Promise<AadhaarVerifyResponse> {
  const cleanOtp = otp.trim().replace(/\D/g, '');
  if (!cleanOtp || cleanOtp.length < 4) {
    return {
      success: false,
      message: 'Please enter the valid OTP received on your mobile',
    };
  }

  // 1. Call backend server proxy
  try {
    const numRequestId = Number(requestId);
    const serverResponse = await fetch(`${url}/verifications/aadhaar/verify-otp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requestId: isNaN(numRequestId) ? requestId : numRequestId,
        request_id: isNaN(numRequestId) ? requestId : numRequestId,
        otp: cleanOtp,
        userId,
      }),
    });

    if (serverResponse.status === 404) {
      return {
        success: false,
        message: 'Aadhaar backend service is not running on api.leteski.com yet. Please run "git pull" and "pm2 reload all" on your Ubuntu server to activate it.',
      };
    }

    const contentType = serverResponse.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        success: false,
        message: `Backend returned unexpected response (${serverResponse.status}). Please ensure api.leteski.com is updated with "pm2 reload all".`,
      };
    }

    const resJson = await serverResponse.json();

    if (resJson.status_code === 200 || resJson.status === 'success' || resJson.success) {
      return {
        success: true,
        message: resJson.message || 'Aadhaar eKYC verified successfully!',
        statusCode: resJson.statusCode || resJson.status_code || 200,
        data: resJson.data,
      };
    }

    return {
      success: false,
      message: resJson.message || 'OTP verification failed. Please try again.',
      statusCode: resJson.statusCode || resJson.status_code,
      data: resJson.data,
    };
  } catch (backendErr: any) {
    console.warn('[Aadhaar] Backend verify failed:', backendErr);

    if (Platform.OS === 'web') {
      return {
        success: false,
        message: 'Unable to connect to api.leteski.com backend. Please ensure your backend server is updated and running ("pm2 reload all").',
      };
    }

    // 2. Direct fallback (for native iOS/Android apps)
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
    } catch (directErr: any) {
      console.error('[Quick eKYC] submit-otp direct error:', directErr);
      return {
        success: false,
        message: directErr?.message || 'Network error while verifying Aadhaar OTP',
      };
    }
  }
}
