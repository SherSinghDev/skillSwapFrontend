import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Share,
  TextInput,
  useWindowDimensions,
} from 'react-native';
import { useRouter, useLocalSearchParams, Stack, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  PlayCircle,
  Lock,
  CheckCircle2,
  Clock,
  Users,
  Star,
  ChevronDown,
  ChevronUp,
  Award,
  Infinity as InfinityIcon,
  ShieldCheck,
  Share2,
  X,
} from 'lucide-react-native';
import { WebView } from 'react-native-webview';
import url from '@/constants/backurl';
import { useCurrentUser } from '@/providers/current-user';
import { useAuth } from '@/providers/auth';
import { useAlert } from '@/providers/alert';
import UserAvatar from '@/components/UserAvatar';
import {
  CourseItem,
  CourseEnrollmentItem,
  formatDuration,
  resolveCourseAssetUrl,
  initiateCourseCashfreePurchase,
} from '@/lib/courses';

export default function CourseDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 960;
  const insets = useSafeAreaInsets();

  const { currentUser } = useCurrentUser();
  const { isAuthenticated } = useAuth();
  const { showAlert } = useAlert();

  const isGuestUser =
    !isAuthenticated ||
    !currentUser?.id ||
    currentUser.id === '1' ||
    Boolean((currentUser as any).isDemo);

  const requireLoginForAction = useCallback((): boolean => {
    if (!isGuestUser) return true;
    showAlert(
      'Login Required',
      'Please login first to do this action.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Log In', onPress: () => router.push('/login' as any) },
      ]
    );
    return false;
  }, [isGuestUser, showAlert, router]);

  const [course, setCourse] = useState<CourseItem | null>(null);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [enrollment, setEnrollment] = useState<CourseEnrollmentItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState(false);
  const [coursePaymentMode, setCoursePaymentMode] = useState<'demo' | 'production'>('production');
  const [showPurchaseModeModal, setShowPurchaseModeModal] = useState(false);

  const [expandedSections, setExpandedSections] = useState<Record<number, boolean>>({ 0: true });
  const [previewModal, setPreviewModal] = useState<{ title: string; videoUrl: string } | null>(null);

  // Review state
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const handleGoBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace((isAuthenticated ? '/(tabs)/courses' : '/') as any);
    }
  }, [router, isAuthenticated]);

  const handleShareCourse = useCallback(async () => {
    const shareUrl =
      Platform.OS === 'web' && typeof window !== 'undefined'
        ? window.location.href
        : `https://leteski.com/course/${course?._id || id}`;
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        showAlert('Link Copied', 'Course link copied to clipboard!');
      } else {
        await Share.share({
          message: `Check out "${course?.title || 'this course'}" on Leteski: ${shareUrl}`,
          url: shareUrl,
        });
      }
    } catch {
      showAlert('Share Link', shareUrl);
    }
  }, [course?._id, course?.title, id, showAlert]);

  const fetchCourse = useCallback(async () => {
    if (!id) return;
    try {
      const uid = currentUser?.id && currentUser.id !== '1' ? currentUser.id : '';
      const res = await fetch(`${url}/courses/${id}?userId=${uid}`);
      if (res.ok) {
        const data = await res.json();
        setCourse(data.course);
        setIsEnrolled(Boolean(data.isEnrolled));
        setIsOwner(Boolean(data.isOwner));
        setEnrollment(data.enrollment || null);
        setCoursePaymentMode(data.coursePaymentMode === 'demo' ? 'demo' : 'production');
      }
    } catch (err) {
      console.warn('[CourseDetail] Load error:', err);
    } finally {
      setLoading(false);
    }
  }, [id, currentUser?.id]);

  useFocusEffect(
    useCallback(() => {
      fetchCourse();
    }, [fetchCourse])
  );

  const startRealCashfreePayment = async () => {
    if (!currentUser?.id || !course) return;
    setShowPurchaseModeModal(false);
    setPurchasing(true);
    try {
      await initiateCourseCashfreePurchase({
        courseId: course._id,
        userId: currentUser.id,
        onSuccess: async () => {
          await fetchCourse();
          if (Platform.OS === 'web' && typeof window !== 'undefined') {
            window.alert('Course Unlocked! Your Cashfree INR payment is verified.');
          } else {
            Alert.alert(
              'Course Unlocked! 🎉',
              'Your Cashfree INR payment is verified. You now have lifetime access to all lectures.'
            );
          }
        },
        onPendingOrClosed: async () => {
          await fetchCourse();
        },
      });
    } catch (e: any) {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.alert(e?.message || 'Could not start Cashfree checkout.');
      } else {
        Alert.alert('Payment Error', e?.message || 'Could not start Cashfree checkout.');
      }
    } finally {
      setPurchasing(false);
    }
  };

  const handleDemoPurchase = async () => {
    if (!currentUser?.id || !course) return;
    setShowPurchaseModeModal(false);
    setPurchasing(true);
    try {
      const res = await fetch(`${url}/courses/${course._id}/demo-purchase`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.id }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        await fetchCourse();
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          window.alert('Demo Purchase Successful! You now have free lifetime access to this course.');
        } else {
          Alert.alert('Demo Purchase Successful! 🎉', 'You now have free lifetime access to this course.');
        }
      } else {
        const msg = data.message || 'Demo purchase failed';
        if (Platform.OS === 'web' && typeof window !== 'undefined') window.alert(msg);
        else Alert.alert('Error', msg);
      }
    } catch (e: any) {
      const msg = e?.message || 'Network error';
      if (Platform.OS === 'web' && typeof window !== 'undefined') window.alert(msg);
      else Alert.alert('Error', msg);
    } finally {
      setPurchasing(false);
    }
  };

  const handleBuyWithCashfree = async () => {
    if (!requireLoginForAction()) return;
    if (!currentUser?.id || !course) return;

    // Free course enrollment
    if (Number(course.priceInr || 0) <= 0) {
      setPurchasing(true);
      try {
        const res = await fetch(`${url}/courses/${course._id}/enroll-free`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: currentUser.id }),
        });
        const data = await res.json();
        if (res.ok && data.success) {
          await fetchCourse();
          Alert.alert('Enrolled!', 'You now have full lifetime access to this course.');
        } else {
          Alert.alert('Error', data.message || 'Could not enroll');
        }
      } catch (e: any) {
        Alert.alert('Error', e?.message || 'Network error');
      } finally {
        setPurchasing(false);
      }
      return;
    }

    // iOS: Unlock paid courses using Leteski Credits (purchased via Apple In-App Purchase)
    if (Platform.OS === 'ios') {
      setPurchasing(true);
      try {
        const res = await fetch(`${url}/courses/${course._id}/enroll-credits`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: currentUser.id }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          await fetchCourse();
          Alert.alert('Course Unlocked! 🎉', 'You now have full lifetime access to all lectures.');
        } else if (data.creditsRequired && (data.availableCredits ?? 0) < data.creditsRequired) {
          Alert.alert(
            'Insufficient Credits',
            `You need ${data.creditsRequired} credits to unlock this course (Balance: ${data.availableCredits ?? 0} credits).`,
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Buy Credits', onPress: () => router.push('/store' as any) },
            ]
          );
        } else {
          Alert.alert('Error', data.message || 'Could not unlock course');
        }
      } catch (e: any) {
        Alert.alert('Error', e?.message || 'Network error');
      } finally {
        setPurchasing(false);
      }
      return;
    }

    // If COURSE_PAYMENT_MODE=demo, show Demo Purchase vs Real Payment modal
    if (coursePaymentMode === 'demo') {
      setShowPurchaseModeModal(true);
      return;
    }

    await startRealCashfreePayment();
  };

  const handleOpenPreview = async (lectureId: string, title: string) => {
    if (!requireLoginForAction()) return;
    if (!course) return;
    try {
      const uid = currentUser?.id && currentUser.id !== '1' ? currentUser.id : '';
      const res = await fetch(`${url}/courses/${course._id}/lectures/${lectureId}/playback?userId=${uid}&platform=${Platform.OS}`);
      const data = await res.json();
      if (!res.ok || !data.playbackUrl) {
        Alert.alert('Preview Unavailable', data.message || 'Video has not been uploaded for this lecture yet.');
        return;
      }
      setPreviewModal({ title, videoUrl: data.playbackUrl });
    } catch {
      Alert.alert('Error', 'Could not load preview video.');
    }
  };

  const handleSubmitReview = async () => {
    if (!requireLoginForAction()) return;
    if (!currentUser?.id || !course) return;
    setSubmittingReview(true);
    try {
      const res = await fetch(`${url}/courses/${course._id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.id,
          rating: reviewRating,
          comment: reviewComment.trim(),
        }),
      });
      if (res.ok) {
        setReviewComment('');
        fetchCourse();
      }
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </View>
    );
  }

  if (!course) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>Course not found</Text>
        <TouchableOpacity onPress={handleGoBack} style={styles.backPill}>
          <Text style={styles.backPillText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const teacher = typeof course.teacherId === 'object' ? course.teacherId : null;
  const teacherHandle = teacher?.username ? `@${teacher.username}` : teacher?.name || 'Instructor';

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.root}>
        {/* Top Nav */}
        <View style={[styles.topNav, Platform.OS !== 'web' && { paddingTop: Math.max(insets.top, 8) + 8 }]}>
          <TouchableOpacity onPress={handleGoBack} style={styles.backBtn}>
            <ArrowLeft size={18} color="#0F172A" />
            <Text style={styles.backText}>Courses</Text>
          </TouchableOpacity>
          <Text style={styles.topNavTitle} numberOfLines={1}>
            {course.title}
          </Text>
          <TouchableOpacity
            onPress={handleShareCourse}
            style={styles.shareBtn}
            activeOpacity={0.8}
            accessibilityLabel="Share course"
          >
            <Share2 size={16} color="#4F46E5" />
            <Text style={styles.shareBtnText}>Share</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            Platform.OS !== 'web' && { paddingBottom: Math.max(insets.bottom, 16) + 32 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Hero Banner */}
          <View style={styles.heroWrap}>
            <View style={[styles.heroInner, isDesktop && styles.heroInnerDesktop]}>
              <View style={styles.heroLeft}>
                <View style={styles.badgeRow}>
                  <View style={styles.catBadge}>
                    <Text style={styles.catBadgeText}>{course.category}</Text>
                  </View>
                  <View style={styles.levelBadge}>
                    <Text style={styles.levelBadgeText}>{course.level}</Text>
                  </View>
                </View>

                <Text style={styles.heroTitle}>{course.title}</Text>
                {course.subtitle ? <Text style={styles.heroSub}>{course.subtitle}</Text> : null}

                <View style={styles.heroMetaRow}>
                  <View style={styles.metaItem}>
                    <Star size={14} color="#FBBF24" fill="#FBBF24" />
                    <Text style={styles.heroMetaText}>
                      {course.rating ? course.rating.toFixed(1) : 'New'} ({course.reviewsCount || 0} reviews)
                    </Text>
                  </View>
                  <View style={styles.metaItem}>
                    <Users size={14} color="#CBD5E1" />
                    <Text style={styles.heroMetaText}>{course.enrolledCount || 0} students</Text>
                  </View>
                  <View style={styles.metaItem}>
                    <Clock size={14} color="#CBD5E1" />
                    <Text style={styles.heroMetaText}>
                      {formatDuration(course.totalDurationSec)} • {course.totalLectures || 0} lectures
                    </Text>
                  </View>
                </View>

                {/* Instructor Pill */}
                <TouchableOpacity
                  style={styles.instructorCard}
                  onPress={() => {
                    const tid = teacher?._id || (typeof course.teacherId === 'string' ? course.teacherId : '');
                    if (tid) router.push(`/profile/${tid}` as any);
                  }}
                  activeOpacity={0.85}
                >
                  <UserAvatar
                    uri={teacher?.avatarUrl || teacher?.avatar || ''}
                    style={styles.instructorAvatar}
                    resizeMode="cover"
                  />
                  <View>
                    <Text style={styles.instructorLabel}>Created by</Text>
                    <Text style={styles.instructorName}>{teacherHandle}</Text>
                  </View>
                </TouchableOpacity>
              </View>

              {/* Purchase / Access Card */}
              <View style={[styles.buyCard, isDesktop && styles.buyCardDesktop]}>
                <TouchableOpacity
                  style={styles.previewThumbWrap}
                  onPress={() =>
                    course.promoVideoKey
                      ? handleOpenPreview('promo', `${course.title} — Course Preview`)
                      : null
                  }
                  activeOpacity={0.9}
                >
                  {course.thumbnail ? (
                    <Image
                      source={{ uri: resolveCourseAssetUrl(course.thumbnail) }}
                      style={styles.previewThumb}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.previewThumbPlaceholder}>
                      <PlayCircle size={44} color="#6366F1" />
                    </View>
                  )}
                  {course.promoVideoKey ? (
                    <View style={styles.previewOverlay}>
                      <PlayCircle size={42} color="#FFFFFF" />
                      <Text style={styles.previewOverlayText}>Preview Course</Text>
                    </View>
                  ) : null}
                </TouchableOpacity>

                <View style={styles.buyCardBody}>
                  {isEnrolled || isOwner ? (
                    <>
                      <View style={styles.enrolledBadge}>
                        <CheckCircle2 size={16} color="#059669" />
                        <Text style={styles.enrolledBadgeText}>
                          {isOwner ? 'Your Course (Instructor)' : `Enrolled • ${enrollment?.progressPercent || 0}% Complete`}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.primaryBtn}
                        onPress={() => router.push(`/course/${course._id}/learn` as any)}
                      >
                        <PlayCircle size={18} color="#FFFFFF" />
                        <Text style={styles.primaryBtnText}>
                          {isOwner ? 'Open Course Player' : 'Start / Continue Learning'}
                        </Text>
                      </TouchableOpacity>
                    </>
                  ) : (
                    <>
                      <Text style={styles.buyPrice}>
                        {Number(course.priceInr || 0) > 0
                          ? Platform.OS === 'ios'
                            ? `${course.priceInr} Credits`
                            : `₹${course.priceInr}`
                          : 'Free'}
                      </Text>
                      <Text style={styles.buyPriceNote}>
                        {Number(course.priceInr || 0) > 0
                          ? Platform.OS === 'ios'
                            ? 'Unlock with Leteski Credits • Lifetime Access'
                            : 'One-time INR payment via Cashfree • Lifetime Access'
                          : 'Free course • Instant Lifetime Access'}
                      </Text>

                      <TouchableOpacity
                        style={[styles.primaryBtn, purchasing && { opacity: 0.7 }]}
                        onPress={handleBuyWithCashfree}
                        disabled={purchasing}
                      >
                        {purchasing ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <>
                            <ShieldCheck size={18} color="#FFFFFF" />
                            <Text style={styles.primaryBtnText}>
                              {Number(course.priceInr || 0) > 0
                                ? Platform.OS === 'ios'
                                  ? `Unlock • ${course.priceInr} Credits`
                                  : `Buy Now • ₹${course.priceInr}`
                                : 'Enroll Free Now'}
                            </Text>
                          </>
                        )}
                      </TouchableOpacity>
                    </>
                  )}

                  <View style={styles.perksList}>
                    <View style={styles.perkRow}>
                      <InfinityIcon size={15} color="#4F46E5" />
                      <Text style={styles.perkText}>Full lifetime access</Text>
                    </View>
                    <View style={styles.perkRow}>
                      <Award size={15} color="#4F46E5" />
                      <Text style={styles.perkText}>Verified Certificate on 100% completion + Assessment</Text>
                    </View>
                  </View>
                </View>
              </View>
            </View>
          </View>

          {/* Main Content Body */}
          <View style={styles.bodyContainer}>
            {/* What you'll learn */}
            {Array.isArray(course.whatYouWillLearn) && course.whatYouWillLearn.length > 0 && (
              <View style={styles.sectionCard}>
                <Text style={styles.sectionHeading}>What you'll learn</Text>
                <View style={styles.learnGrid}>
                  {course.whatYouWillLearn.map((pt, i) => (
                    <View key={i} style={styles.learnItem}>
                      <CheckCircle2 size={16} color="#10B981" style={{ marginTop: 2 }} />
                      <Text style={styles.learnText}>{pt}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Description */}
            {course.description ? (
              <View style={styles.sectionCard}>
                <Text style={styles.sectionHeading}>About this course</Text>
                <Text style={styles.descText}>{course.description}</Text>
              </View>
            ) : null}

            {/* Curriculum Accordion */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionHeading}>
                Course Curriculum ({course.sections?.length || 0} sections • {course.totalLectures || 0} lectures)
              </Text>

              {(course.sections || []).map((sec, sIdx) => {
                const isOpen = Boolean(expandedSections[sIdx]);
                return (
                  <View key={sec._id || sIdx} style={styles.accSection}>
                    <TouchableOpacity
                      style={styles.accHeader}
                      onPress={() =>
                        setExpandedSections((prev) => ({ ...prev, [sIdx]: !prev[sIdx] }))
                      }
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.accTitle}>{sec.title}</Text>
                        <Text style={styles.accSub}>{sec.lectures?.length || 0} lectures</Text>
                      </View>
                      {isOpen ? (
                        <ChevronUp size={18} color="#475569" />
                      ) : (
                        <ChevronDown size={18} color="#475569" />
                      )}
                    </TouchableOpacity>

                    {isOpen &&
                      (sec.lectures || []).map((lec, lIdx) => {
                        const lecId = String(lec._id || lIdx);
                        const unlocked = isEnrolled || isOwner || lec.isFreePreview;
                        return (
                          <TouchableOpacity
                            key={lecId}
                            style={styles.lectureRow}
                            onPress={() => {
                              if (!requireLoginForAction()) return;
                              if (isEnrolled || isOwner) {
                                router.push(`/course/${course._id}/learn?lectureId=${lecId}` as any);
                              } else if (lec.isFreePreview) {
                                handleOpenPreview(lecId, lec.title);
                              } else {
                                Alert.alert('Locked Lecture', 'Purchase this course to unlock all lectures.');
                              }
                            }}
                          >
                            {unlocked ? (
                              <PlayCircle size={16} color="#4F46E5" />
                            ) : (
                              <Lock size={15} color="#94A3B8" />
                            )}
                            <Text style={styles.lectureTitle} numberOfLines={1}>
                              {lec.title}
                            </Text>
                            {lec.isFreePreview && !isEnrolled && !isOwner && (
                              <View style={styles.previewBadge}>
                                <Text style={styles.previewBadgeText}>Preview</Text>
                              </View>
                            )}
                            <Text style={styles.lectureDur}>{formatDuration(lec.durationSec)}</Text>
                          </TouchableOpacity>
                        );
                      })}
                  </View>
                );
              })}
            </View>

            {/* Reviews */}
            <View style={styles.sectionCard}>
              <Text style={styles.sectionHeading}>
                Student Reviews ({course.reviewsCount || 0})
              </Text>

              {isEnrolled && (
                <View style={styles.reviewForm}>
                  <Text style={styles.reviewFormTitle}>Leave a Rating</Text>
                  <View style={styles.starsRow}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <TouchableOpacity key={n} onPress={() => setReviewRating(n)}>
                        <Star
                          size={22}
                          color="#F59E0B"
                          fill={n <= reviewRating ? '#F59E0B' : 'none'}
                        />
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TextInput
                    style={styles.reviewInput}
                    placeholder="Share your feedback about this course..."
                    value={reviewComment}
                    onChangeText={setReviewComment}
                    multiline
                  />
                  <TouchableOpacity
                    style={styles.submitReviewBtn}
                    onPress={handleSubmitReview}
                    disabled={submittingReview}
                  >
                    <Text style={styles.submitReviewText}>
                      {submittingReview ? 'Submitting...' : 'Submit Review'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {(course.reviews || []).length === 0 ? (
                <Text style={styles.noReviewsText}>No reviews yet. Be the first to review!</Text>
              ) : (
                (course.reviews || []).map((rev, idx) => (
                  <View key={rev._id || idx} style={styles.reviewItem}>
                    <View style={styles.reviewTop}>
                      <Text style={styles.reviewerName}>
                        {rev.userUsername ? `@${rev.userUsername}` : rev.userName}
                      </Text>
                      <View style={styles.metaItem}>
                        <Star size={13} color="#F59E0B" fill="#F59E0B" />
                        <Text style={styles.reviewScore}>{rev.rating}</Text>
                      </View>
                    </View>
                    {rev.comment ? <Text style={styles.reviewComment}>{rev.comment}</Text> : null}
                  </View>
                ))
              )}
            </View>
          </View>
        </ScrollView>

        {/* Demo vs Real Payment Modal (when COURSE_PAYMENT_MODE=demo) */}
        <Modal
          visible={showPurchaseModeModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowPurchaseModeModal(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalCard, { maxWidth: 420, padding: 20 }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <Text style={{ fontSize: 18, fontWeight: '800', color: '#0F172A' }}>
                  Choose Payment Option
                </Text>
                <TouchableOpacity onPress={() => setShowPurchaseModeModal(false)}>
                  <X size={20} color="#475569" />
                </TouchableOpacity>
              </View>
              <Text style={{ fontSize: 13, color: '#475569', lineHeight: 20, marginBottom: 18 }}>
                Demo mode is active for courses. You can test instant free access with Demo Purchase or complete a real Cashfree payment of ₹{course.priceInr}.
              </Text>

              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: '#10B981', marginTop: 0, marginBottom: 10 }]}
                onPress={handleDemoPurchase}
              >
                <CheckCircle2 size={18} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>Demo Purchase (Free Access)</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.primaryBtn, { marginTop: 0 }]}
                onPress={startRealCashfreePayment}
              >
                <ShieldCheck size={18} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>Real Payment (₹{course.priceInr})</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* Free Preview Video Modal */}
        <Modal
          visible={!!previewModal}
          transparent
          animationType="fade"
          onRequestClose={() => setPreviewModal(null)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle} numberOfLines={1}>
                  {previewModal?.title}
                </Text>
                <TouchableOpacity onPress={() => setPreviewModal(null)}>
                  <X size={20} color="#475569" />
                </TouchableOpacity>
              </View>
              <View style={[styles.modalVideoWrap, Platform.OS !== 'web' && { height: 240 }]}>
                {previewModal?.videoUrl ? (
                  Platform.OS === 'web' ? (
                    // @ts-ignore
                    <video
                      src={previewModal.videoUrl}
                      controls
                      controlsList="nodownload noremoteplayback"
                      disablePictureInPicture
                      onContextMenu={(e: any) => e.preventDefault()}
                      autoPlay
                      style={{ width: '100%', height: '100%', backgroundColor: '#000' }}
                    />
                  ) : (
                    <WebView
                      originWhitelist={['*']}
                      source={{
                        baseUrl: 'https://leteski.com',
                        html: `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0,user-scalable=no"></head><body style="margin:0;padding:0;background:#000;display:flex;align-items:center;justify-content:center;width:100vw;height:100vh;overflow:hidden;"><video id="v" controls playsinline webkit-playsinline preload="metadata" controlsList="nodownload noremoteplayback" disablePictureInPicture oncontextmenu="return false;" autoplay style="width:100%;height:100%;max-height:100%;background:#000;object-fit:contain;"></video><script>document.getElementById('v').src=${JSON.stringify(previewModal.videoUrl)};</script></body></html>`,
                      }}
                      javaScriptEnabled
                      domStorageEnabled
                      allowsInlineMediaPlayback
                      allowsFullscreenVideo
                      mediaPlaybackRequiresUserAction={false}
                      mixedContentMode="always"
                      androidLayerType="hardware"
                      containerStyle={{ width: '100%', height: 240, flex: 0 }}
                      style={{ width: '100%', height: 240, backgroundColor: '#000' }}
                    />
                  )
                ) : null}
              </View>
            </View>
          </View>
        </Modal>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F8FAFC' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  backPill: { backgroundColor: '#4F46E5', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 },
  backPillText: { color: '#FFFFFF', fontWeight: '700' },
  topNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  backText: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  topNavTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: '#475569' },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  shareBtnText: { fontSize: 13, fontWeight: '700', color: '#4F46E5' },
  scrollContent: { paddingBottom: 48 },
  heroWrap: { backgroundColor: '#0F172A', paddingVertical: 28, paddingHorizontal: 18 },
  heroInner: { maxWidth: 1120, width: '100%', alignSelf: 'center', gap: 22 },
  heroInnerDesktop: { flexDirection: 'row', alignItems: 'flex-start' },
  heroLeft: { flex: 1.4, gap: 12 },
  badgeRow: { flexDirection: 'row', gap: 8 },
  catBadge: { backgroundColor: '#4F46E5', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  catBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  levelBadge: { backgroundColor: '#1E293B', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  levelBadgeText: { color: '#E2E8F0', fontSize: 11, fontWeight: '600' },
  heroTitle: { fontSize: 26, fontWeight: '800', color: '#FFFFFF', lineHeight: 33 },
  heroSub: { fontSize: 15, color: '#CBD5E1', lineHeight: 22 },
  heroMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  heroMetaText: { fontSize: 13, color: '#E2E8F0', fontWeight: '600' },
  instructorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#1E293B',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    marginTop: 4,
  },
  instructorAvatar: { width: 34, height: 34, borderRadius: 17 },
  instructorLabel: { fontSize: 11, color: '#94A3B8' },
  instructorName: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  buyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  buyCardDesktop: { width: 360 },
  previewThumbWrap: { height: 190, backgroundColor: '#EEF2FF', position: 'relative' },
  previewThumb: { width: '100%', height: '100%' },
  previewThumbPlaceholder: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  previewOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15,23,42,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  previewOverlayText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  buyCardBody: { padding: 18, gap: 10 },
  buyPrice: { fontSize: 28, fontWeight: '800', color: '#0F172A' },
  buyPriceNote: { fontSize: 12, color: '#64748B' },
  enrolledBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  enrolledBadgeText: { fontSize: 13, fontWeight: '700', color: '#065F46' },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#4F46E5',
    paddingVertical: 13,
    borderRadius: 12,
    marginTop: 4,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  perksList: { gap: 8, marginTop: 6 },
  perkRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  perkText: { fontSize: 12, color: '#475569', flex: 1 },
  bodyContainer: { maxWidth: 1120, width: '100%', alignSelf: 'center', padding: 18, gap: 16 },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sectionHeading: { fontSize: 18, fontWeight: '800', color: '#0F172A', marginBottom: 12 },
  learnGrid: { gap: 10 },
  learnItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  learnText: { fontSize: 14, color: '#334155', flex: 1, lineHeight: 20 },
  descText: { fontSize: 14, color: '#334155', lineHeight: 22 },
  accSection: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 10,
  },
  accHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  accTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  accSub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  lectureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  lectureTitle: { flex: 1, fontSize: 14, color: '#1E293B', fontWeight: '500' },
  previewBadge: { backgroundColor: '#EEF2FF', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  previewBadgeText: { fontSize: 11, fontWeight: '700', color: '#4F46E5' },
  lectureDur: { fontSize: 12, color: '#64748B' },
  reviewForm: {
    backgroundColor: '#F8FAFC',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
    gap: 10,
  },
  reviewFormTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  starsRow: { flexDirection: 'row', gap: 8 },
  reviewInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    padding: 10,
    minHeight: 68,
    fontSize: 13,
  },
  submitReviewBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#4F46E5',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  submitReviewText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  noReviewsText: { fontSize: 13, color: '#64748B' },
  reviewItem: {
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 4,
  },
  reviewTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reviewerName: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  reviewScore: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  reviewComment: { fontSize: 13, color: '#334155', lineHeight: 19 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 760,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  modalTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: '#0F172A', marginRight: 10 },
  modalVideoWrap: { width: '100%', height: 380, backgroundColor: '#000000' },
});
