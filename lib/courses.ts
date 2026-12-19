import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import url from '@/constants/backurl';

export interface CourseLecture {
  _id?: string;
  id?: string;
  title: string;
  description?: string;
  videoKey?: string;
  videoUrl?: string;
  resourceKey?: string;
  resourceName?: string;
  resourceUrl?: string;
  durationSec: number;
  isFreePreview: boolean;
  order?: number;
}

export interface CourseSection {
  _id?: string;
  id?: string;
  title: string;
  order?: number;
  lectures: CourseLecture[];
}

export interface CourseReview {
  _id?: string;
  userId: string;
  userName: string;
  userUsername?: string;
  userAvatar?: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface CourseTeacher {
  _id: string;
  name: string;
  username?: string;
  avatar?: string;
  avatarUrl?: string;
  bio?: string;
  isVerified?: boolean;
  location?: string;
}

export interface CourseItem {
  _id: string;
  teacherId: CourseTeacher | string;
  title: string;
  subtitle?: string;
  description?: string;
  category: string;
  subCategory?: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced' | 'All Levels';
  language: string;
  thumbnail?: string;
  promoVideoKey?: string;
  promoVideoUrl?: string;
  whatYouWillLearn?: string[];
  requirements?: string[];
  priceInr: number;
  priceCredits?: number;
  status: 'draft' | 'published';
  sections: CourseSection[];
  totalDurationSec: number;
  totalLectures: number;
  enrolledCount: number;
  rating: number;
  reviewsCount: number;
  reviews?: CourseReview[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CourseNote {
  _id?: string;
  lectureId: string;
  text: string;
  timestampSec: number;
  createdAt: string;
}

export interface CourseEnrollmentItem {
  _id: string;
  courseId: CourseItem | string;
  studentId: string;
  teacherId: string;
  paymentMethod: 'cashfree' | 'credits' | 'free';
  paymentOrderId?: string;
  amountInr: number;
  teacherShareInr: number;
  platformFeeInr: number;
  completedLectureIds: string[];
  progressPercent: number;
  lastWatchedLectureId?: string;
  lastPositionSec?: number;
  completedAt?: string | null;
  notes?: CourseNote[];
  updatedAt?: string;
}

export const COURSE_CATEGORIES = [
  'All',
  'Technology',
  'Design',
  'Business',
  'Languages',
  'Music',
  'Marketing',
  'Photography',
  'Personal Growth',
] as const;

export const COURSE_LEVELS = [
  'All',
  'Beginner',
  'Intermediate',
  'Advanced',
  'All Levels',
] as const;

export function formatDuration(seconds: number = 0): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}h ${mins}m`;
  }
  if (mins > 0) {
    return `${mins}m ${secs > 0 ? `${secs}s` : ''}`.trim();
  }
  return `${secs}s`;
}

export function resolveCourseAssetUrl(pathOrUrl?: string): string {
  if (!pathOrUrl) return '';
  if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://')) {
    return pathOrUrl;
  }
  const normalized = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${url}${normalized}`;
}

export async function uploadFileDirectToS3({
  uri,
  file,
  filename,
  contentType,
  prefix = 'course',
  onProgress,
}: {
  uri?: string;
  file?: any;
  filename: string;
  contentType: string;
  prefix?: string;
  onProgress?: (pct: number) => void;
}): Promise<{ key: string; publicPath: string }> {
  let bodyBlob: Blob;
  if (file instanceof Blob) {
    bodyBlob = file;
  } else if (uri) {
    const res = await fetch(uri);
    bodyBlob = await res.blob();
  } else {
    throw new Error('No file or URI provided for upload');
  }

  const effectiveType = contentType || bodyBlob.type || 'application/octet-stream';

  // 1. Try Direct-to-S3 Presigned PUT URL
  try {
    const presignRes = await fetch(`${url}/courses/presigned-upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename, contentType: effectiveType, prefix }),
    });
    const rawText = await presignRes.text();
    let presignData: any = {};
    try {
      presignData = JSON.parse(rawText);
    } catch {
      throw new Error(
        `Backend /courses/presigned-upload returned HTTP ${presignRes.status}. Please ensure the updated backend server is running.`
      );
    }

    if (!presignRes.ok || !presignData.uploadUrl) {
      throw new Error(presignData.message || `Could not get S3 upload URL (HTTP ${presignRes.status})`);
    }

    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', presignData.uploadUrl, true);
      xhr.setRequestHeader('Content-Type', effectiveType);

      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && onProgress) {
          onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress?.(100);
          resolve();
        } else {
          reject(new Error(`S3 direct upload failed (${xhr.status})`));
        }
      };
      xhr.onerror = () => reject(new Error('S3 direct upload blocked (CORS/Network)'));
      xhr.send(bodyBlob);
    });

    return {
      key: presignData.key,
      publicPath: presignData.publicPath,
    };
  } catch (directErr: any) {
    // 2. Automatic fallback to backend /courses/upload-asset if direct S3 PUT fails (e.g. S3 CORS not configured yet)
    console.warn('[CourseUpload] Direct S3 upload fallback:', directErr?.message);

    const formData = new FormData();
    formData.append('prefix', prefix);
    if (Platform.OS === 'web') {
      const webFile = file instanceof File ? file : new File([bodyBlob], filename, { type: effectiveType });
      formData.append('file', webFile);
    } else if (uri) {
      formData.append('file', {
        uri,
        name: filename,
        type: effectiveType,
      } as any);
    } else {
      throw directErr;
    }

    const fallbackResult = await new Promise<{ key: string; url: string }>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${url}/courses/upload-asset`, true);

      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && onProgress) {
          onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
        }
      };

      xhr.onload = () => {
        let parsed: any = {};
        try {
          parsed = JSON.parse(xhr.responseText || '{}');
        } catch {}
        if (xhr.status >= 200 && xhr.status < 300 && parsed.key) {
          onProgress?.(100);
          resolve(parsed);
        } else {
          reject(
            new Error(
              parsed.message ||
                `Upload failed (HTTP ${xhr.status}). Ensure backend server is updated & running.`
            )
          );
        }
      };
      xhr.onerror = () => reject(new Error('Network error uploading asset to server'));
      xhr.send(formData);
    });

    return {
      key: fallbackResult.key,
      publicPath: fallbackResult.url,
    };
  }
}

export async function initiateCourseCashfreePurchase({
  courseId,
  userId,
  onSuccess,
  onPendingOrClosed,
}: {
  courseId: string;
  userId: string;
  onSuccess: () => void | Promise<void>;
  onPendingOrClosed?: () => void | Promise<void>;
}): Promise<void> {
  const origin = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : '';
  const orderRes = await fetch(`${url}/payments/create-order`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userId,
      purchaseType: 'course',
      courseId,
      origin,
    }),
  });
  const orderData = await orderRes.json().catch(() => ({}));
  if (!orderRes.ok || !orderData.orderId) {
    throw new Error(orderData.message || 'Could not initiate Cashfree checkout.');
  }

  const originParam = origin ? `&origin=${encodeURIComponent(origin)}` : '';
  const sessionParam = orderData.paymentSessionId
    ? `&paymentSessionId=${encodeURIComponent(orderData.paymentSessionId)}`
    : '';
  const checkoutUrl = `${url}/payments/checkout?orderId=${orderData.orderId}${sessionParam}&amount=${orderData.amount}&userId=${userId}&purchaseType=course${originParam}`;

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const w = 560;
    const h = 740;
    const left = Math.max(0, Math.round((window.innerWidth - w) / 2 + (window.screenX || 0)));
    const top = Math.max(0, Math.round((window.innerHeight - h) / 2 + (window.screenY || 0)));
    const popup = window.open(
      checkoutUrl,
      'cashfree_payment_window',
      `width=${w},height=${h},top=${top},left=${left},status=no,resizable=yes,scrollbars=yes`
    );

    if (!popup || popup.closed || typeof popup.closed === 'undefined') {
      window.location.href = checkoutUrl;
      return;
    }

    const pollTimer = setInterval(async () => {
      try {
        const verifyRes = await fetch(`${url}/courses/${courseId}?userId=${userId}`);
        if (verifyRes.ok) {
          const vData = await verifyRes.json();
          if (vData.isEnrolled) {
            clearInterval(pollTimer);
            if (!popup.closed) popup.close();
            await onSuccess();
            return;
          }
        }
        if (popup.closed) {
          clearInterval(pollTimer);
          await onPendingOrClosed?.();
        }
      } catch {}
    }, 2500);
  } else {
    await WebBrowser.openBrowserAsync(checkoutUrl);
    const verifyRes = await fetch(`${url}/courses/${courseId}?userId=${userId}`);
    if (verifyRes.ok) {
      const vData = await verifyRes.json();
      if (vData.isEnrolled) {
        await onSuccess();
        return;
      }
    }
    await onPendingOrClosed?.();
  }
}
