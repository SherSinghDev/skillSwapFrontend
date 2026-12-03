import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Platform,
  Image,
  useWindowDimensions,
} from 'react-native';
import { Stack, useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as WebBrowser from 'expo-web-browser';
import * as ImagePicker from 'expo-image-picker';
import * as Linking from 'expo-linking';
import {
  ShieldCheck,
  Mail,
  Smartphone,
  Linkedin,
  ChevronRight,
  Award,
  ArrowLeft,
  Upload,
  Camera,
  Image as ImageIcon,
  CheckCircle,
  Trash2,
  FileText,
  Info,
  Fingerprint,
  Lock,
  CheckSquare,
  Square,
  RefreshCw,
} from 'lucide-react-native';
import { useEffect, useState, useMemo } from 'react';
// import { trpc } from '@/lib/trpc';
import Colors from '@/constants/colors';
import { VerificationCard } from '@/components/VerificationCard';
import { TrustScoreBadge } from '@/components/TrustScoreBadge';
import { SkillBadge } from '@/components/SkillBadge';
import url from '@/constants/backurl';
import { sendAadhaarOtp, verifyAadhaarOtp } from '@/constants/ekyc';
import { useCurrentUser } from '@/providers/current-user';
import { useAuth } from '@/providers/auth';
import { useAlert } from '@/providers/alert';
import { useSocket } from '@/providers/socket';

type VerificationType =
  | 'identity'
  | 'aadhaar'
  | 'email'
  | 'phone'
  | 'linkedin'
  | 'portfolio';

type VerificationStatus = 'none' | 'pending' | 'verified' | 'rejected';

interface VerificationItem {
  status: VerificationStatus;
  id?: string;
}


type StructuredVerifications = {
  trustScore: number;
  skillBadges: any[];
} & Record<VerificationType, VerificationItem>;

WebBrowser.maybeCompleteAuthSession();

export default function VerificationScreen() {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isSmallScreen = windowWidth < 600;
  const styles = useMemo(() => createStyles(isSmallScreen), [isSmallScreen]);
  const { showAlert } = useAlert();
  const { socket } = useSocket();

  const [showIdentityForm, setShowIdentityForm] = useState<boolean>(false);
  const [showAadhaarForm, setShowAadhaarForm] = useState<boolean>(false);
  const [showPhoneForm, setShowPhoneForm] = useState<boolean>(false);
  const [showLinkedInForm, setShowLinkedInForm] = useState<boolean>(false);
  const [phone, setPhone] = useState<string>('');
  const [verifications, setVerifications] = useState<any>(null);
  const [serverUser, setServerUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [documentUrl, setDocumentUrl] = useState('');
  const [selectedImageUri, setSelectedImageUri] = useState<string | null>(null);
  const [selectedDocType, setSelectedDocType] = useState<string>('Aadhaar / National ID');
  const [isUploadingDocument, setIsUploadingDocument] = useState<boolean>(false);
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [email, setEmail] = useState('');
  const [emailOtpSent, setEmailOtpSent] = useState<boolean>(false);
  const [emailOtpCode, setEmailOtpCode] = useState<string>('');
  const [phoneOtpSent, setPhoneOtpSent] = useState<boolean>(false);
  const [otpCode, setOtpCode] = useState<string>('');

  // Aadhaar eKYC state
  const [aadhaarNumber, setAadhaarNumber] = useState<string>('');
  const [aadhaarOtpSent, setAadhaarOtpSent] = useState<boolean>(false);
  const [aadhaarOtpCode, setAadhaarOtpCode] = useState<string>('');
  const [aadhaarRequestId, setAadhaarRequestId] = useState<number | string | null>(null);
  const [isAadhaarLoading, setIsAadhaarLoading] = useState<boolean>(false);
  const [aadhaarConsent, setAadhaarConsent] = useState<boolean>(true);

  const formatAadhaarNumber = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 12);
    const parts = [];
    for (let i = 0; i < digits.length; i += 4) {
      parts.push(digits.substring(i, i + 4));
    }
    return parts.join(' ');
  };

  const handleSendAadhaarOtp = async () => {
    const cleanNumber = aadhaarNumber.replace(/\D/g, '');
    if (cleanNumber.length !== 12) {
      showAlert('Invalid Aadhaar', 'Please enter a valid 12-digit Aadhaar number');
      return;
    }
    if (!aadhaarConsent) {
      showAlert('Consent Required', 'Please accept the consent to authenticate your Aadhaar.');
      return;
    }
    try {
      setIsAadhaarLoading(true);
      const res = await sendAadhaarOtp(cleanNumber);
      if (res.success && res.requestId) {
        setAadhaarRequestId(res.requestId);
        setAadhaarOtpSent(true);
        showAlert('OTP Sent 📲', 'A 6-digit OTP has been sent to the mobile number registered with this Aadhaar card.');
      } else {
        showAlert('Aadhaar Notice', res.message || 'Unable to send OTP. Please check your Aadhaar number or wallet balance.');
      }
    } catch (err: any) {
      showAlert('Error', err?.message || 'Failed to send Aadhaar OTP');
    } finally {
      setIsAadhaarLoading(false);
    }
  };

  const handleVerifyAadhaarOtp = async () => {
    const cleanOtp = aadhaarOtpCode.trim().replace(/\D/g, '');
    if (!cleanOtp || cleanOtp.length < 4) {
      showAlert('Invalid OTP', 'Please enter the 6-digit OTP received on your mobile');
      return;
    }
    if (!aadhaarRequestId) {
      showAlert('Session Expired', 'OTP session has expired. Please request a new OTP.');
      setAadhaarOtpSent(false);
      return;
    }
    try {
      setIsAadhaarLoading(true);
      const targetUserId = currentUser?.id || (currentUser as any)?._id || authUser?.id;
      const res = await verifyAadhaarOtp(aadhaarRequestId, cleanOtp, targetUserId);
      if (res.success) {
        const verifiedData = res.data || {};
        const cleanNumber = aadhaarNumber.replace(/\D/g, '');
        const maskedAadhaar = `XXXX-XXXX-${cleanNumber.slice(-4)}`;
        const verifiedName = verifiedData.full_name || verifiedData.name || currentUser?.name || 'Aadhaar Verified User';

        // Submit to backend
        try {
          await fetch(`${url}/verifications/submit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: targetUserId,
              type: 'aadhaar',
              details: `Aadhaar eKYC Verified (${maskedAadhaar}) - Name: ${verifiedName}`,
              documentUrl: verifiedData.profile_image || '',
            }),
          });
        } catch (postErr) {
          console.warn('[Aadhaar] Backend record submit note:', postErr);
        }

        showAlert(
          'Aadhaar Verified! 🎉',
          `Congratulations! Your Aadhaar eKYC is successfully completed.\nVerified Name: ${verifiedName}\n+30 Trust Points awarded to your profile!`
        );
        setAadhaarOtpCode('');
        setAadhaarOtpSent(false);
        setShowAadhaarForm(false);
        fetchVerifications();
      } else {
        showAlert('Verification Failed', res.message || 'The OTP entered is incorrect or expired. Please try again.');
      }
    } catch (err: any) {
      showAlert('Error', err?.message || 'Failed to verify Aadhaar OTP');
    } finally {
      setIsAadhaarLoading(false);
    }
  };
  // showEmailForm


  // const verificationsQuery = trpc.verification.getVerifications.useQuery();
  // const verifyEmailMutation = trpc.verification.verifyEmail.useMutation();
  // const submitIdentityMutation = trpc.verification.submitIdentity.useMutation();
  // const verifyPhoneMutation = trpc.verification.verifyPhone.useMutation();
  // const verifyLinkedInMutation = trpc.verification.verifyLinkedIn.useMutation();
  // const verifyPortfolioMutation = trpc.verification.verifyPortfolio.useMutation();

  // const verifications = verificationsQuery.data;

  const structured: StructuredVerifications = {
    identity: { status: 'none' },
    aadhaar: { status: 'none' },
    email: { status: 'none' },
    phone: { status: 'none' },
    linkedin: { status: 'none' },
    portfolio: { status: 'none' },
    trustScore: 0,
    skillBadges: [],
  };

  const router = useRouter();
  let { currentUser } = useCurrentUser();
  const { user: authUser } = useAuth();

  const checkGuestAndAction = (action: () => void) => {
    console.log('[Verification] Clicked card. currentUser:', currentUser);
    if (!currentUser || currentUser?.id === '1' || (currentUser as any)?.isDemo) {
      showAlert(
        'Login Required 🔒',
        'Please log in or create an account to use verification tools.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Log In', onPress: () => router.push('/login' as any) },
        ]
      );
      return;
    }
    action();
  };

  const fetchVerifications = async () => {
    const defaultStructured: StructuredVerifications = {
      identity: { status: 'none' },
      aadhaar: { status: 'none' },
      email: { status: 'none' },
      phone: { status: 'none' },
      linkedin: { status: 'none' },
      portfolio: { status: 'none' },
      trustScore: 0,
      skillBadges: [],
    };

    if (currentUser?.id === '1') {
      setVerifications(defaultStructured);
      setLoading(false);
      return;
    }
    try {
      const targetId = currentUser?.id || (currentUser as any)?._id || authUser?.id || (authUser as any)?._id;
      if (!targetId || targetId === '1') {
        setVerifications(defaultStructured);
        setLoading(false);
        return;
      }

      const response = await fetch(`${url}/verifications/my/${targetId}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to fetch verifications from server');
      }

      // Pre-populate email and phone from server response if available
      if (data?.user) {
        setServerUser(data.user);
        if (data.user.email) setEmail((prev) => prev || data.user.email);
        if (data.user.phone) setPhone((prev) => prev || data.user.phone);
      }
      

      const structured: StructuredVerifications = {
        identity: { status: 'none' },
        aadhaar: { status: 'none' },
        email: { status: 'none' },
        phone: { status: 'none' },
        linkedin: { status: 'none' },
        portfolio: { status: 'none' },
        trustScore: 0,
        skillBadges: [],
      };

      if (data && Array.isArray(data.verifications)) {
        data.verifications.forEach(
          (v: { type: VerificationType; status: VerificationStatus; _id: string }) => {
            structured[v.type] = {
              status: v.status,
              id: v._id,
            };
          }
        );
      }

      // simple trust score calculation
      const verifiedCount = Object.values(structured)
        .filter((v: any) => v?.status === 'verified').length;

      structured.trustScore = verifiedCount * 20;

      setVerifications(structured);

    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVerifications();
  }, [currentUser?.id, (currentUser as any)?._id, authUser?.id, (authUser as any)?._id]);

  // Sync email & phone when user object becomes available
  useEffect(() => {
    const userEmail = currentUser?.email || authUser?.email || serverUser?.email;
    if (userEmail) {
      setEmail((prev) => prev || userEmail);
    }
    const userPhone = (currentUser as any)?.phone || (authUser as any)?.phone || serverUser?.phone;
    if (userPhone) {
      setPhone((prev) => prev || userPhone);
    }
  }, [currentUser?.email, (currentUser as any)?.phone, authUser?.email, (authUser as any)?.phone, serverUser?.email, serverUser?.phone]);

  // Real-time socket listener for verification status changes by admin
  useEffect(() => {
    if (!socket) return;

    const handleVerificationEvent = (data: any) => {
      console.log('[Socket.IO VerificationScreen] Verification event received:', data);
      fetchVerifications();
    };

    socket.on('verification_approved', handleVerificationEvent);
    socket.on('verification_rejected', handleVerificationEvent);
    socket.on('verification_updated', handleVerificationEvent);
    socket.on('user_verified', handleVerificationEvent);

    return () => {
      socket.off('verification_approved', handleVerificationEvent);
      socket.off('verification_rejected', handleVerificationEvent);
      socket.off('verification_updated', handleVerificationEvent);
      socket.off('user_verified', handleVerificationEvent);
    };
  }, [socket]);

  // const handleVerifyEmail = async () => {
  //   try {
  //     await verifyEmailMutation.mutateAsync();
  //     await verificationsQuery.refetch();
  //     Alert.alert('Success', 'Email verified successfully!');
  //   } catch (error) {
  //     Alert.alert('Error', 'Failed to verify email');
  //     console.error('[Verification] Email verification error:', error);
  //   }
  // };

  // const handleSubmitIdentity = async () => {
  //   try {
  //     await submitIdentityMutation.mutateAsync({
  //       documentType: 'passport',
  //       frontImageUrl: 'https://via.placeholder.com/800x600',
  //       backImageUrl: 'https://via.placeholder.com/800x600',
  //     });
  //     setShowIdentityForm(false);
  //     await verificationsQuery.refetch();
  //     Alert.alert(
  //       'Submitted',
  //       'Your identity document has been submitted for review. This usually takes 1-2 business days.'
  //     );
  //   } catch (error) {
  //     Alert.alert('Error', 'Failed to submit identity verification');
  //     console.error('[Verification] Identity submission error:', error);
  //   }
  // };

  // const handleVerifyPhone = async (phoneNumber: string) => {
  //   if (!phoneNumber || phoneNumber.length < 10) {
  //     Alert.alert('Invalid', 'Please enter a valid phone number');
  //     return;
  //   }

  //   try {
  //     await verifyPhoneMutation.mutateAsync({ phoneNumber });
  //     setShowPhoneForm(false);
  //     await verificationsQuery.refetch();
  //     Alert.alert('Success', 'Phone number verified!');
  //   } catch (error) {
  //     Alert.alert('Error', 'Failed to verify phone number');
  //     console.error('[Verification] Phone verification error:', error);
  //   }
  // };

  // const handleVerifyLinkedIn = async (linkedInUrl: string) => {
  //   if (!linkedInUrl || !linkedInUrl.includes('linkedin.com')) {
  //     Alert.alert('Invalid', 'Please enter a valid LinkedIn URL');
  //     return;
  //   }

  //   try {
  //     await verifyLinkedInMutation.mutateAsync({ linkedInUrl });
  //     setShowLinkedInForm(false);
  //     await verificationsQuery.refetch();
  //     Alert.alert('Success', 'LinkedIn profile verified!');
  //   } catch (error) {
  //     Alert.alert('Error', 'Failed to verify LinkedIn profile');
  //     console.error('[Verification] LinkedIn verification error:', error);
  //   }
  // };

  // const handleVerifyPortfolio = async (portfolioUrl: string) => {
  //   if (!portfolioUrl || !portfolioUrl.startsWith('http')) {
  //     Alert.alert('Invalid', 'Please enter a valid portfolio URL');
  //     return;
  //   }

  //   try {
  //     await verifyPortfolioMutation.mutateAsync({ portfolioUrl });
  //       //     await verificationsQuery.refetch();
  //     Alert.alert('Success', 'Portfolio verified!');
  //   } catch (error) {
  //     Alert.alert('Error', 'Failed to verify portfolio');
  //     console.error('[Verification] Portfolio verification error:', error);
  //   }
  // };

  const handlePickDocumentImage = async () => {
    try {
      if (Platform.OS !== 'web') {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          showAlert('Permission Required', 'We need photo library permission to select your document.');
          return;
        }
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.85,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        setSelectedImageUri(result.assets[0].uri);
      }
    } catch (err) {
      console.error('Error selecting document image:', err);
      showAlert('Error', 'Failed to pick image');
    }
  };

  const handleTakeDocumentPhoto = async () => {
    try {
      if (Platform.OS !== 'web') {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          showAlert('Permission Required', 'We need camera permission to photograph your ID document.');
          return;
        }
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.85,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        setSelectedImageUri(result.assets[0].uri);
      }
    } catch (err) {
      console.error('Error capturing document photo:', err);
      showAlert('Error', 'Failed to capture photo');
    }
  };

  const handleSubmitDocument = async () => {
    if (!selectedImageUri) {
      showAlert('Document Required', 'Please select or capture a photo of your government ID document.');
      return;
    }

    const targetId = currentUser?.id || (currentUser as any)?._id || authUser?.id;
    if (!targetId || targetId === '1') {
      showAlert('Login Required', 'Please log in to submit your verification request.');
      return;
    }

    try {
      setIsUploadingDocument(true);

      const formData = new FormData();
      formData.append('userId', String(targetId));
      formData.append('type', 'identity');
      formData.append('details', selectedDocType || 'Government ID');

      if (Platform.OS === 'web') {
        const response = await fetch(selectedImageUri);
        const blob = await response.blob();
        const ext = blob.type?.split('/')[1] || 'jpg';
        const file = new File([blob], `document-${Date.now()}.${ext}`, { type: blob.type || 'image/jpeg' });
        formData.append('document', file);

        const uploadRes = await fetch(`${url}/verifications/submit`, {
          method: 'POST',
          body: formData,
        });
        const data = await uploadRes.json();
        if (!uploadRes.ok) {
          throw new Error(data.message || 'Failed to submit document');
        }
      } else {
        const filename = selectedImageUri.split('/').pop() || `document-${Date.now()}.jpg`;
        const match = /\.(\w+)$/.exec(filename);
        const fileType = match ? `image/${match[1]}` : 'image/jpeg';
        formData.append('document', {
          uri: selectedImageUri,
          name: filename,
          type: fileType,
        } as any);

        await new Promise<any>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', `${url}/verifications/submit`);
          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              try { resolve(JSON.parse(xhr.responseText)); } catch (e) { resolve({}); }
            } else {
              try {
                const errData = JSON.parse(xhr.responseText);
                reject(new Error(errData.message || 'Submission failed'));
              } catch (e) {
                reject(new Error(`Upload failed with status ${xhr.status}`));
              }
            }
          };
          xhr.onerror = () => reject(new Error('Network error during document upload'));
          xhr.send(formData);
        });
      }

      showAlert(
        'Document Submitted! 🎉',
        'Your identity document has been securely uploaded and submitted. We will inspect the document and verify your identity.'
      );
      setSelectedImageUri(null);
      setShowIdentityForm(false);
      fetchVerifications();
    } catch (err: any) {
      console.error('[Document Upload Error]', err);
      showAlert('Upload Failed', err?.message || 'Could not upload your document. Please try again.');
    } finally {
      setIsUploadingDocument(false);
    }
  };

  const submitVerification = async (
    type: string,
    details: string,
    documentUrl?: string
  ) => {
    try {
      setLoading(true);

      const response = await fetch(`${url}/verifications/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ type, details, documentUrl, userId: currentUser?.id }),
      });

      const data = await response.json();

      if (!response.ok) {
        showAlert('Error', data.message || 'Submission failed');
        return;
      }

      showAlert(
        'Submitted',
        'Your verification request has been submitted. We will review it shortly.'
      );

      setDocumentUrl('');
      setPhone('');
            
      setShowIdentityForm(false);
      setShowPhoneForm(false);
      setShowLinkedInForm(false);
      
      fetchVerifications();

    } catch (error) {
      showAlert('Error', 'Failed to submit verification');
    } finally {
      setLoading(false);
    }
  };

  const handleSendPhoneOtp = async () => {
    const rawNumber = phone.trim();
    const digitsOnly = rawNumber.replace(/\D/g, '');
    if (!rawNumber || digitsOnly.length < 10) {
      showAlert('Error', 'Please enter a valid 10-digit mobile number');
      return;
    }
    const cleanNumber = `+91${digitsOnly.slice(-10)}`;

    try {
      setLoading(true);
      const targetUserId = currentUser?.id || (currentUser as any)?._id || authUser?.id || (authUser as any)?._id;
      const response = await fetch(`${url}/verifications/send-phone-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanNumber, identifier: cleanNumber, userId: targetUserId, purpose: 'phone_verification' }),
      });
      const data = await response.json();
      if (!response.ok) {
        showAlert('Error', data.message || 'Failed to send OTP');
        return;
      }
      setPhoneOtpSent(true);
      showAlert('Success', '6-digit OTP sent to your phone via SMS');
    } catch (error) {
      showAlert('Error', 'Failed to send OTP. Please check your network connection.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyPhoneOtp = async () => {
    const cleanOtp = otpCode.trim();
    if (!cleanOtp) {
      showAlert('Error', 'Please enter the 6-digit OTP');
      return;
    }
    const rawNumber = phone.trim();
    const digitsOnly = rawNumber.replace(/\D/g, '');
    const cleanNumber = `+91${digitsOnly.slice(-10)}`;

    try {
      setLoading(true);
      const response = await fetch(`${url}/verifications/verify-phone-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: cleanNumber, code: cleanOtp, userId: currentUser?.id }),
      });
      const data = await response.json();
      if (!response.ok) {
        showAlert('Error', data.message || 'Verification failed');
        return;
      }
      showAlert('Verified 🎉', 'Your phone number has been verified successfully!');
      setPhone('');
      setOtpCode('');
      setPhoneOtpSent(false);
      setShowPhoneForm(false);
      fetchVerifications();
    } catch (error) {
      showAlert('Error', 'Failed to verify OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleSendEmailOtp = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      showAlert('Error', 'Please enter a valid email address');
      return;
    }

    try {
      setLoading(true);
      const targetUserId = currentUser?.id || (currentUser as any)?._id || authUser?.id || (authUser as any)?._id;
      const response = await fetch(`${url}/verifications/send-email-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, userId: targetUserId }),
      });
      const data = await response.json();
      if (!response.ok) {
        showAlert('Error', data.message || 'Failed to send OTP');
        return;
      }
      setEmailOtpSent(true);
      showAlert('Code Sent ✉️', 'A 6-digit verification code has been sent to your email.');
    } catch (error) {
      showAlert('Error', 'Failed to send email verification code');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEmailOtp = async () => {
    const cleanOtp = emailOtpCode.trim();
    if (!cleanOtp) {
      showAlert('Error', 'Please enter the 6-digit code');
      return;
    }
    const cleanEmail = email.trim().toLowerCase();

    try {
      setLoading(true);
      const targetUserId = currentUser?.id || (currentUser as any)?._id || authUser?.id || (authUser as any)?._id;
      const response = await fetch(`${url}/verifications/verify-email-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, code: cleanOtp, userId: targetUserId }),
      });
      const data = await response.json();
      if (!response.ok) {
        showAlert('Error', data.message || 'Verification failed');
        return;
      }
      showAlert('Verified 🎉', 'Your email address has been verified successfully!');
      setEmail(cleanEmail);
      setEmailOtpCode('');
      setEmailOtpSent(false);
      setShowEmailForm(false);
      fetchVerifications();
    } catch (error) {
      showAlert('Error', 'Failed to verify code');
    } finally {
      setLoading(false);
    }
  };

  const params = useLocalSearchParams<{ linkedin?: string; message?: string; code?: string; state?: string }>();

  useEffect(() => {
    if (params.linkedin === 'verified') {
      showAlert('LinkedIn Verified 🎉', 'Your LinkedIn profile has been verified successfully!');
      fetchVerifications();
      setShowLinkedInForm(false);
    } else if (params.linkedin === 'error') {
      showAlert('LinkedIn Verification Failed', params.message || 'Unable to verify LinkedIn account.');
    } else if (params.code) {
      handleVerifyLinkedInCode(params.code);
    }
  }, [params.linkedin, params.code]);

  const handleLinkedInAuth = async () => {
    try {
      setLoading(true);
      const targetUserId = currentUser?.id || (currentUser as any)?._id || authUser?.id || (authUser as any)?._id;
      if (!targetUserId || targetUserId === '1') {
        showAlert('Login Required 🔒', 'Please log in to verify your LinkedIn account.');
        return;
      }

      let redirectUri = '';
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        redirectUri = `${window.location.origin}/verification`;
      } else {
        redirectUri = Linking.createURL('/verification');
      }

      const authEndpoint = `${url}/verifications/linkedin/auth?userId=${encodeURIComponent(targetUserId)}&redirectUrl=${encodeURIComponent(redirectUri)}`;

      if (Platform.OS === 'web') {
        try {
          const res = await WebBrowser.openAuthSessionAsync(authEndpoint, redirectUri);
          if (res.type === 'success' && res.url) {
            const parsed = Linking.parse(res.url);
            if (parsed.queryParams?.linkedin === 'verified') {
              showAlert('LinkedIn Verified 🎉', 'Your LinkedIn profile has been verified successfully!');
              fetchVerifications();
              setShowLinkedInForm(false);
              return;
            }
          }
        } catch (e) {
          console.warn('[LinkedIn] WebBrowser openAuthSessionAsync fallback:', e);
        }
        window.location.href = authEndpoint;
      } else {
        const res = await WebBrowser.openAuthSessionAsync(authEndpoint, redirectUri);
        if (res.type === 'success' && res.url) {
          const parsed = Linking.parse(res.url);
          if (parsed.queryParams?.linkedin === 'verified') {
            showAlert('LinkedIn Verified 🎉', 'Your LinkedIn profile has been verified successfully!');
            fetchVerifications();
            setShowLinkedInForm(false);
          } else if (parsed.queryParams?.linkedin === 'error') {
            showAlert('LinkedIn Error', (parsed.queryParams?.message as string) || 'Verification failed');
          }
        }
      }
    } catch (err: any) {
      console.error('[LinkedIn Auth Error]', err);
      showAlert('Error', err?.message || 'Failed to start LinkedIn verification');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyLinkedInCode = async (codeStr: string) => {
    try {
      setLoading(true);
      const targetUserId = currentUser?.id || (currentUser as any)?._id || authUser?.id || (authUser as any)?._id;
      let redirectUri = '';
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        redirectUri = `${window.location.origin}/verification`;
      } else {
        redirectUri = Linking.createURL('/verification');
      }

      const response = await fetch(`${url}/verifications/linkedin/verify-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: codeStr, redirectUri, userId: targetUserId }),
      });
      const data = await response.json();
      if (!response.ok) {
        showAlert('Verification Failed', data.message || 'Could not verify LinkedIn profile');
        return;
      }

      showAlert('LinkedIn Verified 🎉', `Verified as ${data.profile?.name || 'LinkedIn User'}!`);
      fetchVerifications();
      setShowLinkedInForm(false);
    } catch (error: any) {
      showAlert('Error', error?.message || 'Failed to verify LinkedIn code');
    } finally {
      setLoading(false);
    }
  };


  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/profile' as any);
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <Stack.Screen
          options={{
            headerShown: true,
            title: 'Verification',
            headerStyle: { backgroundColor: Colors.light.card },
            headerTintColor: Colors.light.text,
            headerLeft: () => (
              <TouchableOpacity
                onPress={handleBack}
                style={styles.backButton}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              >
                <ArrowLeft size={24} color={Colors.light.text} />
              </TouchableOpacity>
            ),
          }}
        />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.light.primary} />
        </View>
      </View>
    );
  }

  if (showAadhaarForm) {
    const isVerified = verifications?.aadhaar?.status === 'verified';
    return (
      <View style={styles.container}>
        <Stack.Screen
          options={{
            headerShown: true,
            title: 'Aadhaar eKYC Verification',
            headerStyle: { backgroundColor: Colors.light.card },
            headerTintColor: Colors.light.text,
            headerLeft: () => (
              <TouchableOpacity
                onPress={() => {
                  setShowAadhaarForm(false);
                  setAadhaarOtpSent(false);
                  setAadhaarOtpCode('');
                }}
                style={styles.backButton}
              >
                <ArrowLeft size={24} color={Colors.light.text} />
              </TouchableOpacity>
            ),
          }}
        />
        <ScrollView
          style={styles.formContainer}
          contentContainerStyle={{ paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Header Banner */}
          <View style={styles.aadhaarHeroBanner}>
            <View style={styles.aadhaarBadgeCircle}>
              <Fingerprint size={isSmallScreen ? 28 : 36} color="#FFFFFF" />
            </View>
            <Text style={styles.aadhaarHeroTitle}>Instant UIDAI Paperless eKYC</Text>
            <Text style={styles.aadhaarHeroSubtitle}>
              Authenticate securely using your 12-digit Aadhaar number. Fast, paperless, and official via QuickeKYC.
            </Text>
            <View style={styles.aadhaarTrustBadge}>
              <ShieldCheck size={14} color="#EA580C" />
              <Text style={styles.aadhaarTrustBadgeText}>+30 Trust Score Points</Text>
            </View>
          </View>

          {isVerified ? (
            <View style={styles.aadhaarVerifiedBox}>
              <CheckCircle size={40} color="#10B981" />
              <Text style={styles.aadhaarVerifiedTitle}>Aadhaar Verified Successfully 🎉</Text>
              <Text style={styles.aadhaarVerifiedDesc}>
                Your Aadhaar digital identity has been verified and registered on Leteski via QuickeKYC UIDAI gateway.
              </Text>
            </View>
          ) : !aadhaarOtpSent ? (
            <>
              {/* Step Indicator */}
              <View style={styles.stepIndicatorRow}>
                <View style={[styles.stepCircle, styles.stepCircleActive]}>
                  <Text style={styles.stepCircleTextActive}>1</Text>
                </View>
                <View style={styles.stepLine} />
                <View style={styles.stepCircle}>
                  <Text style={styles.stepCircleText}>2</Text>
                </View>
              </View>

              <Text style={styles.inputSectionLabel}>12-Digit Aadhaar Number</Text>
              <TextInput
                style={[styles.input, styles.aadhaarInput]}
                placeholder="XXXX XXXX XXXX"
                placeholderTextColor={Colors.light.textSecondary}
                value={aadhaarNumber}
                onChangeText={(val) => setAadhaarNumber(formatAadhaarNumber(val))}
                keyboardType="numeric"
                maxLength={14}
                editable={!isAadhaarLoading}
              />

              {/* Consent Checkbox */}
              <TouchableOpacity
                style={styles.consentRow}
                onPress={() => setAadhaarConsent(!aadhaarConsent)}
                activeOpacity={0.8}
              >
                {aadhaarConsent ? (
                  <CheckSquare size={20} color={Colors.light.primary} />
                ) : (
                  <Square size={20} color={Colors.light.border} />
                )}
                <Text style={styles.consentText}>
                  I hereby provide my voluntary consent to authenticate my Aadhaar number via QuickeKYC for identity verification on Leteski under UIDAI guidelines.
                </Text>
              </TouchableOpacity>

              {/* Security info card */}
              <View style={styles.aadhaarSecurityCard}>
                <Lock size={16} color="#059669" />
                <Text style={styles.aadhaarSecurityText}>
                  256-bit encrypted. We do not store your full 12-digit Aadhaar number.
                </Text>
              </View>

              {/* Send OTP button */}
              <TouchableOpacity
                style={[
                  styles.submitButton,
                  styles.aadhaarPrimaryBtn,
                  (aadhaarNumber.replace(/\D/g, '').length !== 12 || isAadhaarLoading) && styles.submitButtonDisabled,
                ]}
                onPress={handleSendAadhaarOtp}
                disabled={aadhaarNumber.replace(/\D/g, '').length !== 12 || isAadhaarLoading}
                activeOpacity={0.85}
              >
                {isAadhaarLoading ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text style={styles.submitButtonText}>Sending Aadhaar OTP...</Text>
                  </View>
                ) : (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Fingerprint size={18} color="#FFFFFF" />
                    <Text style={styles.submitButtonText}>Get Aadhaar OTP</Text>
                  </View>
                )}
              </TouchableOpacity>
            </>
          ) : (
            <>
              {/* Step Indicator */}
              <View style={styles.stepIndicatorRow}>
                <View style={[styles.stepCircle, styles.stepCircleCompleted]}>
                  <CheckCircle size={16} color="#FFFFFF" />
                </View>
                <View style={[styles.stepLine, styles.stepLineActive]} />
                <View style={[styles.stepCircle, styles.stepCircleActive]}>
                  <Text style={styles.stepCircleTextActive}>2</Text>
                </View>
              </View>

              <View style={styles.otpNoticeCard}>
                <Smartphone size={20} color="#EA580C" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.otpNoticeTitle}>OTP Dispatched</Text>
                  <Text style={styles.otpNoticeSubtitle}>
                    An OTP was sent to the mobile number registered with Aadhaar{' '}
                    <Text style={{ fontWeight: '700' }}>{aadhaarNumber}</Text>.
                  </Text>
                </View>
              </View>

              <Text style={styles.inputSectionLabel}>Enter 6-Digit OTP</Text>
              <TextInput
                style={[styles.input, styles.otpInput]}
                placeholder="••••••"
                placeholderTextColor={Colors.light.textSecondary}
                value={aadhaarOtpCode}
                onChangeText={(val) => setAadhaarOtpCode(val.replace(/\D/g, '').slice(0, 6))}
                keyboardType="numeric"
                maxLength={6}
                editable={!isAadhaarLoading}
                autoFocus
              />

              {/* Verify OTP Button */}
              <TouchableOpacity
                style={[
                  styles.submitButton,
                  styles.aadhaarPrimaryBtn,
                  (aadhaarOtpCode.trim().length < 4 || isAadhaarLoading) && styles.submitButtonDisabled,
                ]}
                onPress={handleVerifyAadhaarOtp}
                disabled={aadhaarOtpCode.trim().length < 4 || isAadhaarLoading}
                activeOpacity={0.85}
              >
                {isAadhaarLoading ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text style={styles.submitButtonText}>Verifying with UIDAI...</Text>
                  </View>
                ) : (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <ShieldCheck size={18} color="#FFFFFF" />
                    <Text style={styles.submitButtonText}>Verify & Complete eKYC</Text>
                  </View>
                )}
              </TouchableOpacity>

              {/* Resend and Edit options */}
              <View style={styles.aadhaarActionsRow}>
                <TouchableOpacity
                  style={styles.aadhaarSecondaryAction}
                  onPress={handleSendAadhaarOtp}
                  disabled={isAadhaarLoading}
                >
                  <RefreshCw size={14} color="#6366F1" />
                  <Text style={styles.aadhaarSecondaryActionText}>Resend OTP</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.aadhaarSecondaryAction}
                  onPress={() => {
                    setAadhaarOtpSent(false);
                    setAadhaarOtpCode('');
                  }}
                  disabled={isAadhaarLoading}
                >
                  <Text style={styles.aadhaarSecondaryActionText}>Change Aadhaar Number</Text>
                </TouchableOpacity>
              </View>
            </>
          )}

          {/* Quick Guidelines */}
          <View style={[styles.guidelinesCard, { marginTop: 24 }]}>
            <Text style={styles.guidelinesTitle}>Aadhaar eKYC Benefits:</Text>
            <View style={styles.guidelineItem}>
              <CheckCircle size={14} color="#10B981" />
              <Text style={styles.guidelineText}>Instant automated verification directly from UIDAI.</Text>
            </View>
            <View style={styles.guidelineItem}>
              <CheckCircle size={14} color="#10B981" />
              <Text style={styles.guidelineText}>Adds an official Aadhaar Verified badge to your profile.</Text>
            </View>
            <View style={styles.guidelineItem}>
              <CheckCircle size={14} color="#10B981" />
              <Text style={styles.guidelineText}>Boosts peer trust and increases class and swap proposals.</Text>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  if (showIdentityForm) {
    const docTypes = [
      'Aadhaar / National ID',
      'Passport',
      "Driver's License",
      'Voter ID',
      'Government Photo ID',
    ];

    return (
      <View style={styles.container}>
        <Stack.Screen
          options={{
            headerShown: true,
            title: 'Identity Verification',
            headerStyle: { backgroundColor: Colors.light.card },
            headerTintColor: Colors.light.text,
            headerLeft: () => (
              <TouchableOpacity
                onPress={() => {
                  setShowIdentityForm(false);
                  setSelectedImageUri(null);
                }}
                style={styles.backButton}
              >
                <ArrowLeft size={24} color={Colors.light.text} />
              </TouchableOpacity>
            ),
          }}
        />
        <ScrollView style={styles.formContainer} contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 24 }} showsVerticalScrollIndicator={false}>
          {/* Info Card */}
          <View style={styles.idInfoCard}>
            <Info size={20} color="#2563EB" style={{ marginTop: 2 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.idInfoTitle}>Government ID Document</Text>
              <Text style={styles.idInfoSubtitle}>
                Upload an official ID document. We will verify your identity to issue your verified badge.
              </Text>
            </View>
          </View>

          {/* Document Type Selector */}
          <Text style={styles.inputSectionLabel}>Select Document Type</Text>
          <View style={styles.docTypeRow}>
            {docTypes.map((type) => {
              const isSelected = selectedDocType === type;
              return (
                <TouchableOpacity
                  key={type}
                  style={[styles.docTypeChip, isSelected && styles.docTypeChipActive]}
                  onPress={() => setSelectedDocType(type)}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.docTypeChipText, isSelected && styles.docTypeChipTextActive]}>
                    {type}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Document Upload Area */}
          <Text style={styles.inputSectionLabel}>Document Photo</Text>
          {selectedImageUri ? (
            <View style={styles.previewBox}>
              <Image source={{ uri: selectedImageUri }} style={styles.uploadedDocImage} resizeMode="contain" />
              <View style={styles.previewBadge}>
                <CheckCircle size={14} color="#10B981" />
                <Text style={styles.previewBadgeText}>Ready to submit</Text>
              </View>
              <View style={styles.previewActions}>
                <TouchableOpacity
                  style={styles.previewChangeBtn}
                  onPress={handlePickDocumentImage}
                  disabled={isUploadingDocument}
                >
                  <ImageIcon size={16} color={Colors.light.primary} />
                  <Text style={styles.previewChangeBtnText}>Change Photo</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.previewRemoveBtn}
                  onPress={() => setSelectedImageUri(null)}
                  disabled={isUploadingDocument}
                >
                  <Trash2 size={16} color="#EF4444" />
                  <Text style={styles.previewRemoveBtnText}>Remove</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={styles.uploadDashedBox}>
              <View style={styles.uploadIconCircle}>
                <Upload size={28} color={Colors.light.primary} />
              </View>
              <Text style={styles.uploadPromptTitle}>Upload Document Photo</Text>
              <Text style={styles.uploadPromptSubtitle}>
                Clear picture of the front of your document (Max 10MB)
              </Text>

              <View style={styles.uploadBtnRow}>
                <TouchableOpacity
                  style={styles.uploadChoiceBtn}
                  onPress={handlePickDocumentImage}
                  activeOpacity={0.8}
                >
                  <ImageIcon size={18} color="#FFFFFF" />
                  <Text style={styles.uploadChoiceBtnText}>Choose from Gallery</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.uploadChoiceBtn, styles.uploadChoiceBtnSecondary]}
                  onPress={handleTakeDocumentPhoto}
                  activeOpacity={0.8}
                >
                  <Camera size={18} color={Colors.light.primary} />
                  <Text style={styles.uploadChoiceBtnSecondaryText}>Take Photo</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Guidelines */}
          <View style={styles.guidelinesCard}>
            <Text style={styles.guidelinesTitle}>Verification Guidelines:</Text>
            <View style={styles.guidelineItem}>
              <CheckCircle size={14} color="#10B981" />
              <Text style={styles.guidelineText}>All four corners of the document must be visible.</Text>
            </View>
            <View style={styles.guidelineItem}>
              <CheckCircle size={14} color="#10B981" />
              <Text style={styles.guidelineText}>Name and photo must be clearly readable without glare.</Text>
            </View>
            <View style={styles.guidelineItem}>
              <CheckCircle size={14} color="#10B981" />
              <Text style={styles.guidelineText}>Document must be government-issued and currently valid.</Text>
            </View>
          </View>

          {/* Submit Button */}
          <TouchableOpacity
            style={[
              styles.submitButton,
              (!selectedImageUri || isUploadingDocument) && styles.submitButtonDisabled,
            ]}
            onPress={handleSubmitDocument}
            disabled={!selectedImageUri || isUploadingDocument}
            activeOpacity={0.85}
          >
            {isUploadingDocument ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ActivityIndicator size="small" color="#FFFFFF" />
                <Text style={styles.submitButtonText}>Uploading & Submitting...</Text>
              </View>
            ) : (
              <Text style={styles.submitButtonText}>Submit Document for Review</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  if (showPhoneForm) {
    return (
      <View style={styles.container}>
        <Stack.Screen
          options={{
            headerShown: true,
            title: 'Phone Verification',
            headerStyle: { backgroundColor: Colors.light.card },
            headerTintColor: Colors.light.text,
            headerLeft: () => (
              <TouchableOpacity
                onPress={() => {
                  setShowPhoneForm(false);
                  setPhoneOtpSent(false);
                  setOtpCode('');
                }}
                style={styles.backButton}
              >
                <ArrowLeft size={24} color={Colors.light.text} />
              </TouchableOpacity>
            ),
          }}
        />
        <ScrollView style={styles.formContainer}>
          <Text style={styles.formTitle}>Verify Phone Number</Text>
          <Text style={styles.formDescription}>
            {phoneOtpSent ? 'Enter the OTP sent to your phone.' : 'Enter your phone number to verify your account.'}
          </Text>
          
          {!phoneOtpSent ? (
            <>
              <TextInput
                style={styles.input}
                placeholder="+91 98765 43210"
                placeholderTextColor={Colors.light.textSecondary}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
              />
              <TouchableOpacity
                style={styles.submitButton}
                onPress={handleSendPhoneOtp}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitButtonText}>Send OTP</Text>
                )}
              </TouchableOpacity>
            </>
          ) : (
            <>
              <TextInput
                style={styles.input}
                placeholder="Enter 6-digit OTP"
                placeholderTextColor={Colors.light.textSecondary}
                value={otpCode}
                onChangeText={setOtpCode}
                keyboardType="number-pad"
              />
              <TouchableOpacity
                style={styles.submitButton}
                onPress={handleVerifyPhoneOtp}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitButtonText}>Verify OTP</Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
      </View>
    );
  }

  if (showEmailForm) {
    return (
      <View style={styles.container}>
        <Stack.Screen
          options={{
            headerShown: true,
            title: 'Email Verification',
            headerStyle: { backgroundColor: Colors.light.card },
            headerTintColor: Colors.light.text,
            headerLeft: () => (
              <TouchableOpacity
                onPress={() => {
                  setShowEmailForm(false);
                  setEmailOtpSent(false);
                  setEmailOtpCode('');
                }}
                style={styles.backButton}
              >
                <ArrowLeft size={24} color={Colors.light.text} />
              </TouchableOpacity>
            ),
          }}
        />
        <ScrollView style={styles.formContainer}>
          <Text style={styles.formTitle}>Verify Email</Text>
          <Text style={styles.formDescription}>
            {emailOtpSent
              ? 'Enter the 6-digit code sent to your email.'
              : 'Enter your email address to receive a verification code.'}
          </Text>

          {!emailOtpSent ? (
            <>
              <TextInput
                style={styles.input}
                placeholder="example@gmail.com"
                placeholderTextColor={Colors.light.textSecondary}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TouchableOpacity
                style={styles.submitButton}
                onPress={handleSendEmailOtp}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitButtonText}>Send Code</Text>
                )}
              </TouchableOpacity>
            </>
          ) : (
            <>
              <TextInput
                style={styles.input}
                placeholder="Enter 6-digit code"
                placeholderTextColor={Colors.light.textSecondary}
                value={emailOtpCode}
                onChangeText={setEmailOtpCode}
                keyboardType="number-pad"
              />
              <TouchableOpacity
                style={styles.submitButton}
                onPress={handleVerifyEmailOtp}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitButtonText}>Verify Code</Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
      </View>
    );
  }

  if (showLinkedInForm) {
    return (
      <View style={styles.container}>
        <Stack.Screen
          options={{
            headerShown: true,
            title: 'LinkedIn Verification',
            headerStyle: { backgroundColor: Colors.light.card },
            headerTintColor: Colors.light.text,
            headerLeft: () => (
              <TouchableOpacity
                onPress={() => setShowLinkedInForm(false)}
                style={styles.backButton}
              >
                <ArrowLeft size={24} color={Colors.light.text} />
              </TouchableOpacity>
            ),
          }}
        />
        <ScrollView style={styles.formContainer} showsVerticalScrollIndicator={false}>
          <View style={styles.linkedinIconBanner}>
            <View style={styles.linkedinBadge}>
              <Linkedin size={36} color="#FFFFFF" />
            </View>
          </View>
          <Text style={styles.formTitle}>Connect with LinkedIn</Text>
          <Text style={styles.formDescription}>
            Authenticate with your LinkedIn account to verify your professional identity and increase your Trust Score by +20 points.
          </Text>

          <TouchableOpacity
            style={styles.linkedinAuthButton}
            onPress={handleLinkedInAuth}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <View style={styles.linkedinButtonContent}>
                <Linkedin size={22} color="#FFFFFF" />
                <Text style={styles.linkedinAuthButtonText}>Verify with LinkedIn</Text>
              </View>
            )}
          </TouchableOpacity>


        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: 'Verification',
          headerStyle: { backgroundColor: Colors.light.card },
          headerTintColor: Colors.light.text,
          headerLeft: () => (
            <TouchableOpacity
              onPress={handleBack}
              style={styles.backButton}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <ArrowLeft size={24} color={Colors.light.text} />
            </TouchableOpacity>
          ),
        }}
      />
      <ScrollView style={styles.scrollView} contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 24 }} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <TrustScoreBadge
            score={verifications?.trustScore ?? 0}
            size="large"
            showLabel={true}
          />
          <Text style={styles.headerTitle}>Build Your Trust Score</Text>
          <Text style={styles.headerSubtitle}>
            Verify your identity to increase credibility and unlock more opportunities
          </Text>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Verifications</Text>
            <Text style={styles.sectionSubtitle}>
              {
                [
                  verifications?.aadhaar?.status,
                  verifications?.identity?.status,
                  verifications?.email?.status,
                  verifications?.phone?.status,
                  verifications?.linkedIn?.status,
                ].filter((v) => v === 'verified').length
              }
              /5 Completed
            </Text>
          </View>

          <View style={styles.cardList}>
            <VerificationCard
              title="Aadhaar Verification (eKYC)"
              description={
                verifications?.aadhaar?.status === 'verified'
                  ? 'Aadhaar verified via official UIDAI OTP'
                  : 'Instant paperless verification via UIDAI OTP'
              }
              status={verifications?.aadhaar?.status ?? 'none'}
              icon={<Fingerprint size={24} color="#EA580C" />}
              onPress={() => checkGuestAndAction(() => setShowAadhaarForm(true))}
              trustPoints={30}
              hideActionWhenVerified
            />

            <VerificationCard
              title="Identity Verification"
              description="Verify your identity with a government-issued ID"
              status={verifications?.identity?.status ?? 'none'}
              icon={<ShieldCheck size={24} color="#6366F1" />}
              onPress={() => checkGuestAndAction(() => setShowIdentityForm(true))}
              trustPoints={30}
            />

            <VerificationCard
              title="Email Verification"
              description={
                currentUser?.email || authUser?.email || serverUser?.email
                  ? `Verify your email: ${currentUser?.email || authUser?.email || serverUser?.email}`
                  : 'Confirm your email address'
              }
              status={verifications?.email?.status ?? 'none'}
              icon={<Mail size={24} color="#10B981" />}
              onPress={() =>
                checkGuestAndAction(() => {
                  const targetEmail = currentUser?.email || authUser?.email || serverUser?.email || email || '';
                  if (targetEmail) {
                    setEmail(targetEmail);
                  }
                  setShowEmailForm(true);
                })
              }
              trustPoints={10}
              hideActionWhenVerified
            />

            <VerificationCard
              title="Phone Number"
              description={
                (currentUser as any)?.phone || (authUser as any)?.phone || serverUser?.phone
                  ? `Verify your phone: ${(currentUser as any)?.phone || (authUser as any)?.phone || serverUser?.phone}`
                  : 'Add and verify your phone number'
              }
              status={verifications?.phone?.status ?? 'none'}
              icon={<Smartphone size={24} color="#F59E0B" />}
              onPress={() =>
                checkGuestAndAction(() => {
                  const targetPhone = (currentUser as any)?.phone || (authUser as any)?.phone || serverUser?.phone || phone || '';
                  if (targetPhone) {
                    setPhone(targetPhone);
                  }
                  setShowPhoneForm(true);
                })
              }
              trustPoints={10}
              hideActionWhenVerified
            />

            <VerificationCard
              title="LinkedIn Profile"
              description="Connect your professional LinkedIn account"
              status={verifications?.linkedin?.status ?? 'none'}
              icon={<Linkedin size={24} color="#0A66C2" />}
              onPress={() => checkGuestAndAction(() => setShowLinkedInForm(true))}
              trustPoints={20}
              hideActionWhenVerified
            />
          </View>
        </View>

        {verifications?.skillBadges?.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Skill Badges</Text>
              <Text style={styles.sectionSubtitle}>
                {verifications.skillBadges.length} Earned
              </Text>
            </View>
            <View style={styles.badgesList}>
              {verifications.skillBadges.map((badge: any) => (
                <SkillBadge key={badge.id} badge={badge} size="medium" />
              ))}
            </View>
          </View>
        )}

        <TouchableOpacity
          style={styles.infoCard}
          onPress={() => {
            showAlert(
              'About Trust Score',
              'Your Trust Score helps other users know they can rely on you. Complete verifications to increase your score and build credibility in the community.'
            );
          }}
        >
          <View style={styles.infoIconContainer}>
            <Award size={24} color={Colors.light.primary} />
          </View>
          <View style={styles.infoContent}>
            <Text style={styles.infoTitle}>Why verify your account?</Text>
            <Text style={styles.infoDescription}>
              Verified users get more exchange requests and build stronger connections
            </Text>
          </View>
          <ChevronRight size={20} color={Colors.light.textSecondary} />
        </TouchableOpacity>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </View>
  );
}

const createStyles = (isSmallScreen: boolean) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.backgroundSecondary,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: {
    flex: 1,
  },
  header: {
    alignItems: 'center',
    paddingVertical: isSmallScreen ? 18 : 32,
    paddingHorizontal: isSmallScreen ? 14 : 20,
    backgroundColor: Colors.light.card,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.borderLight,
  },
  headerTitle: {
    fontSize: isSmallScreen ? 18 : 24,
    fontWeight: '800' as const,
    color: Colors.light.text,
    marginTop: isSmallScreen ? 10 : 16,
    marginBottom: isSmallScreen ? 4 : 8,
  },
  headerSubtitle: {
    fontSize: isSmallScreen ? 12.5 : 15,
    color: Colors.light.textSecondary,
    textAlign: 'center',
    lineHeight: isSmallScreen ? 17 : 22,
  },
  section: {
    padding: isSmallScreen ? 14 : 20,
  },
  sectionHeader: {
    marginBottom: isSmallScreen ? 10 : 16,
  },
  sectionTitle: {
    fontSize: isSmallScreen ? 16 : 20,
    fontWeight: '700' as const,
    color: Colors.light.text,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: isSmallScreen ? 12 : 14,
    color: Colors.light.textSecondary,
  },
  cardList: {
    gap: isSmallScreen ? 8 : 12,
  },
  badgesList: {
    gap: isSmallScreen ? 8 : 12,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.light.card,
    padding: isSmallScreen ? 12 : 16,
    marginHorizontal: isSmallScreen ? 14 : 20,
    marginBottom: isSmallScreen ? 14 : 20,
    borderRadius: isSmallScreen ? 12 : 16,
    gap: isSmallScreen ? 8 : 12,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
  },
  infoIconContainer: {
    width: isSmallScreen ? 36 : 48,
    height: isSmallScreen ? 36 : 48,
    borderRadius: isSmallScreen ? 18 : 24,
    backgroundColor: Colors.light.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoContent: {
    flex: 1,
  },
  infoTitle: {
    fontSize: isSmallScreen ? 13.5 : 16,
    fontWeight: '700' as const,
    color: Colors.light.text,
    marginBottom: 4,
  },
  infoDescription: {
    fontSize: isSmallScreen ? 11.5 : 13,
    color: Colors.light.textSecondary,
    lineHeight: isSmallScreen ? 15 : 18,
  },
  formContainer: {
    flex: 1,
    padding: isSmallScreen ? 14 : 20,
  },
  formTitle: {
    fontSize: isSmallScreen ? 18 : 24,
    fontWeight: '800' as const,
    color: Colors.light.text,
    marginBottom: isSmallScreen ? 4 : 8,
  },
  formDescription: {
    fontSize: isSmallScreen ? 12.5 : 15,
    color: Colors.light.textSecondary,
    lineHeight: isSmallScreen ? 17 : 22,
    marginBottom: isSmallScreen ? 16 : 24,
  },
  input: {
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: isSmallScreen ? 10 : 12,
    paddingHorizontal: isSmallScreen ? 12 : 16,
    paddingVertical: isSmallScreen ? 10 : 14,
    fontSize: isSmallScreen ? 13.5 : 16,
    color: Colors.light.text,
    marginBottom: isSmallScreen ? 10 : 16,
  },
  submitButton: {
    backgroundColor: Colors.light.primary,
    paddingVertical: isSmallScreen ? 12 : 16,
    borderRadius: isSmallScreen ? 10 : 12,
    alignItems: 'center',
    shadowColor: Colors.light.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  submitButtonText: {
    fontSize: isSmallScreen ? 13.5 : 16,
    fontWeight: '700' as const,
    color: '#FFFFFF',
  },
  backButton: {
    marginLeft: 8,
  },
  bottomSpacer: {
    height: 40,
  },

  linkedinIconBanner: {
    alignItems: 'center',
    marginVertical: 16,
  },
  linkedinBadge: {
    width: isSmallScreen ? 52 : 72,
    height: isSmallScreen ? 52 : 72,
    borderRadius: isSmallScreen ? 26 : 36,
    backgroundColor: '#0A66C2',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0A66C2',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 5,
  },
  linkedinAuthButton: {
    backgroundColor: '#0A66C2',
    paddingVertical: isSmallScreen ? 12 : 16,
    borderRadius: isSmallScreen ? 10 : 12,
    alignItems: 'center',
    marginBottom: isSmallScreen ? 14 : 20,
    shadowColor: '#0A66C2',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  linkedinButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  linkedinAuthButtonText: {
    fontSize: isSmallScreen ? 13.5 : 16,
    fontWeight: '700' as const,
    color: '#FFFFFF',
  },

  idInfoCard: {
    flexDirection: 'row',
    gap: isSmallScreen ? 8 : 12,
    backgroundColor: '#EFF6FF',
    borderRadius: isSmallScreen ? 10 : 14,
    padding: isSmallScreen ? 12 : 16,
    marginBottom: isSmallScreen ? 14 : 20,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  idInfoTitle: {
    fontSize: isSmallScreen ? 13 : 15,
    fontWeight: '700' as const,
    color: '#1E40AF',
    marginBottom: 4,
  },
  idInfoSubtitle: {
    fontSize: isSmallScreen ? 11.5 : 13,
    color: '#3B82F6',
    lineHeight: isSmallScreen ? 15 : 18,
  },
  inputSectionLabel: {
    fontSize: isSmallScreen ? 12.5 : 14,
    fontWeight: '700' as const,
    color: Colors.light.text,
    marginBottom: isSmallScreen ? 6 : 10,
    marginTop: 6,
  },
  docTypeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: isSmallScreen ? 6 : 8,
    marginBottom: isSmallScreen ? 14 : 22,
  },
  docTypeChip: {
    paddingHorizontal: isSmallScreen ? 10 : 12,
    paddingVertical: isSmallScreen ? 6 : 8,
    borderRadius: isSmallScreen ? 8 : 10,
    backgroundColor: Colors.light.card,
    borderWidth: 1.5,
    borderColor: Colors.light.border,
  },
  docTypeChipActive: {
    backgroundColor: Colors.light.primary,
    borderColor: Colors.light.primary,
  },
  docTypeChipText: {
    fontSize: isSmallScreen ? 11.5 : 13,
    fontWeight: '600' as const,
    color: Colors.light.textSecondary,
  },
  docTypeChipTextActive: {
    color: '#FFFFFF',
  },
  uploadDashedBox: {
    borderWidth: 2,
    borderColor: '#CBD5E1',
    borderStyle: 'dashed',
    borderRadius: isSmallScreen ? 12 : 16,
    backgroundColor: '#F8FAFC',
    padding: isSmallScreen ? 16 : 24,
    alignItems: 'center',
    marginBottom: isSmallScreen ? 14 : 22,
  },
  uploadIconCircle: {
    width: isSmallScreen ? 44 : 56,
    height: isSmallScreen ? 44 : 56,
    borderRadius: isSmallScreen ? 22 : 28,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: isSmallScreen ? 8 : 12,
  },
  uploadPromptTitle: {
    fontSize: isSmallScreen ? 13.5 : 16,
    fontWeight: '700' as const,
    color: Colors.light.text,
    marginBottom: 4,
  },
  uploadPromptSubtitle: {
    fontSize: isSmallScreen ? 11 : 12,
    color: Colors.light.textSecondary,
    textAlign: 'center',
    marginBottom: isSmallScreen ? 12 : 18,
  },
  uploadBtnRow: {
    flexDirection: 'row',
    gap: isSmallScreen ? 8 : 10,
    width: '100%',
    flexWrap: 'wrap',
  },
  uploadChoiceBtn: {
    flex: 1,
    minWidth: 120,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.light.primary,
    paddingVertical: isSmallScreen ? 9 : 12,
    paddingHorizontal: isSmallScreen ? 10 : 14,
    borderRadius: isSmallScreen ? 10 : 12,
  },
  uploadChoiceBtnText: {
    color: '#FFFFFF',
    fontSize: isSmallScreen ? 11.5 : 13,
    fontWeight: '600' as const,
  },
  uploadChoiceBtnSecondary: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: Colors.light.primary,
  },
  uploadChoiceBtnSecondaryText: {
    color: Colors.light.primary,
    fontSize: isSmallScreen ? 11.5 : 13,
    fontWeight: '600' as const,
  },
  previewBox: {
    borderRadius: isSmallScreen ? 12 : 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.border,
    padding: isSmallScreen ? 8 : 12,
    marginBottom: isSmallScreen ? 14 : 22,
    alignItems: 'center',
  },
  uploadedDocImage: {
    width: '100%',
    height: isSmallScreen ? 160 : 220,
    borderRadius: isSmallScreen ? 8 : 12,
    backgroundColor: '#F1F5F9',
  },
  previewBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginTop: 10,
  },
  previewBadgeText: {
    fontSize: isSmallScreen ? 10.5 : 12,
    fontWeight: '600' as const,
    color: '#065F46',
  },
  previewActions: {
    flexDirection: 'row',
    gap: isSmallScreen ? 8 : 12,
    marginTop: isSmallScreen ? 8 : 12,
    width: '100%',
  },
  previewChangeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: isSmallScreen ? 8 : 10,
    borderRadius: isSmallScreen ? 8 : 10,
    borderWidth: 1,
    borderColor: Colors.light.primary,
    backgroundColor: '#F5F3FF',
  },
  previewChangeBtnText: {
    fontSize: isSmallScreen ? 11.5 : 13,
    fontWeight: '600' as const,
    color: Colors.light.primary,
  },
  previewRemoveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: isSmallScreen ? 8 : 10,
    paddingHorizontal: isSmallScreen ? 12 : 16,
    borderRadius: isSmallScreen ? 8 : 10,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
  },
  previewRemoveBtnText: {
    fontSize: isSmallScreen ? 11.5 : 13,
    fontWeight: '600' as const,
    color: '#DC2626',
  },
  guidelinesCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: isSmallScreen ? 10 : 14,
    padding: isSmallScreen ? 12 : 16,
    marginBottom: isSmallScreen ? 16 : 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  guidelinesTitle: {
    fontSize: isSmallScreen ? 11.5 : 13,
    fontWeight: '700' as const,
    color: Colors.light.text,
    marginBottom: isSmallScreen ? 6 : 10,
  },
  guidelineItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: isSmallScreen ? 6 : 8,
    marginBottom: isSmallScreen ? 6 : 8,
  },
  guidelineText: {
    fontSize: isSmallScreen ? 10.5 : 12,
    color: Colors.light.textSecondary,
    flex: 1,
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  aadhaarHeroBanner: {
    alignItems: 'center',
    paddingVertical: isSmallScreen ? 16 : 24,
    paddingHorizontal: 16,
    backgroundColor: '#FFF7ED',
    borderRadius: isSmallScreen ? 14 : 18,
    marginBottom: isSmallScreen ? 14 : 20,
    borderWidth: 1,
    borderColor: '#FFEDD5',
  },
  aadhaarBadgeCircle: {
    width: isSmallScreen ? 54 : 68,
    height: isSmallScreen ? 54 : 68,
    borderRadius: isSmallScreen ? 27 : 34,
    backgroundColor: '#EA580C',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: '#EA580C',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  aadhaarHeroTitle: {
    fontSize: isSmallScreen ? 16 : 20,
    fontWeight: '800' as const,
    color: '#9A3412',
    textAlign: 'center',
    marginBottom: 6,
  },
  aadhaarHeroSubtitle: {
    fontSize: isSmallScreen ? 12 : 13.5,
    color: '#C2410C',
    textAlign: 'center',
    lineHeight: isSmallScreen ? 16 : 20,
    marginBottom: 12,
  },
  aadhaarTrustBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  aadhaarTrustBadgeText: {
    fontSize: 12,
    fontWeight: '700' as const,
    color: '#EA580C',
  },
  aadhaarInput: {
    letterSpacing: 2,
    fontWeight: '600' as const,
    fontSize: isSmallScreen ? 15 : 18,
  },
  otpInput: {
    letterSpacing: 8,
    textAlign: 'center',
    fontWeight: '700' as const,
    fontSize: isSmallScreen ? 18 : 22,
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 16,
    paddingHorizontal: 2,
  },
  consentText: {
    flex: 1,
    fontSize: isSmallScreen ? 11.5 : 13,
    color: Colors.light.textSecondary,
    lineHeight: isSmallScreen ? 16 : 18,
  },
  aadhaarSecurityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ECFDF5',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    marginBottom: 18,
  },
  aadhaarSecurityText: {
    flex: 1,
    fontSize: isSmallScreen ? 11 : 12.5,
    color: '#065F46',
    fontWeight: '500' as const,
  },
  aadhaarPrimaryBtn: {
    backgroundColor: '#EA580C',
    shadowColor: '#EA580C',
  },
  stepIndicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleActive: {
    backgroundColor: '#EA580C',
  },
  stepCircleCompleted: {
    backgroundColor: '#10B981',
  },
  stepCircleText: {
    fontSize: 12,
    fontWeight: '700' as const,
    color: '#64748B',
  },
  stepCircleTextActive: {
    fontSize: 12,
    fontWeight: '700' as const,
    color: '#FFFFFF',
  },
  stepLine: {
    width: 40,
    height: 2,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 8,
  },
  stepLineActive: {
    backgroundColor: '#10B981',
  },
  otpNoticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFF7ED',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#FED7AA',
    marginBottom: 18,
  },
  otpNoticeTitle: {
    fontSize: 14,
    fontWeight: '700' as const,
    color: '#9A3412',
    marginBottom: 2,
  },
  otpNoticeSubtitle: {
    fontSize: 12.5,
    color: '#C2410C',
    lineHeight: 17,
  },
  aadhaarActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    paddingHorizontal: 4,
  },
  aadhaarSecondaryAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  aadhaarSecondaryActionText: {
    fontSize: 13,
    fontWeight: '600' as const,
    color: '#6366F1',
  },
  aadhaarVerifiedBox: {
    backgroundColor: '#ECFDF5',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    marginBottom: 20,
  },
  aadhaarVerifiedTitle: {
    fontSize: 17,
    fontWeight: '800' as const,
    color: '#065F46',
    marginTop: 12,
    marginBottom: 6,
    textAlign: 'center',
  },
  aadhaarVerifiedDesc: {
    fontSize: 13,
    color: '#047857',
    textAlign: 'center',
    lineHeight: 18,
  },
});
