import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  useWindowDimensions,
  Alert,
  Platform,
} from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowLeft,
  Sparkles,
  User as UserIcon,
  BookOpen,
  CheckCircle2,
  Clock,
  Eye,
  MousePointerClick,
  TrendingUp,
  Megaphone,
} from 'lucide-react-native';
import Colors from '@/constants/colors';
import { useAlert } from '@/providers/alert';
import url from '@/constants/backurl';
import { useCurrentUser } from '@/providers/current-user';
import { useClasses } from '@/providers/classes';
import { useSocket } from '@/providers/socket';
import { resolveImageUrl } from '@/lib/resolveImageUrl';
import UserAvatar from '@/components/UserAvatar';
import { formatUsername } from '@/lib/username';

interface PromotionPlan {
  id: 'boost' | 'spotlight' | 'premium';
  name: string;
  durationDays: number;
  profilePriceInr: number;
  classPriceInr: number;
  placements: string[];
  description: string;
}

const DEFAULT_PLANS: PromotionPlan[] = [
  {
    id: 'boost',
    name: 'Boost',
    durationDays: 7,
    profilePriceInr: 99,
    classPriceInr: 149,
    placements: ['Category'],
    description: 'Featured placement in your matching category.',
  },
  {
    id: 'spotlight',
    name: 'Spotlight',
    durationDays: 14,
    profilePriceInr: 249,
    classPriceInr: 349,
    placements: ['Category', 'Search'],
    description: 'Featured placement in category + search results.',
  },
  {
    id: 'premium',
    name: 'Premium',
    durationDays: 30,
    profilePriceInr: 499,
    classPriceInr: 699,
    placements: ['Category', 'Search', 'Home'],
    description: 'All placements above + Featured on Home.',
  },
];

export default function PromotionsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isSmallScreen = windowWidth < 600;
  const isDesktop = windowWidth >= 1024;

  const { currentUser } = useCurrentUser();
  const { getClassesWithTeachers } = useClasses();
  const { socket } = useSocket();
  const { showAlert } = useAlert();

  const [activeTab, setActiveTab] = useState<'create' | 'my'>('create');
  const [plans, setPlans] = useState<PromotionPlan[]>(DEFAULT_PLANS);
  const [targetType, setTargetType] = useState<'profile' | 'class'>('profile');
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [selectedPlanId, setSelectedPlanId] = useState<'boost' | 'spotlight' | 'premium'>('spotlight');
  const [submitting, setSubmitting] = useState(false);

  const [myPromotions, setMyPromotions] = useState<any[]>([]);
  const [loadingPromos, setLoadingPromos] = useState(false);
  const [promotionsEnabled, setPromotionsEnabled] = useState(true);
  const [promotionPaymentMode, setPromotionPaymentMode] = useState<'demo' | 'production'>('production');

  const myClasses = useMemo(() => {
    const all = getClassesWithTeachers?.() || [];
    return all.filter(
      (c: any) =>
        String(c.teacherId || c.teacher?.id) === String(currentUser?.id) &&
        c.status !== 'cancelled' &&
        c.status !== 'completed'
    );
  }, [getClassesWithTeachers, currentUser?.id]);

  useEffect(() => {
    if (myClasses.length > 0 && !selectedClassId) {
      setSelectedClassId(String(myClasses[0].id));
    }
  }, [myClasses, selectedClassId]);

  const selectedClass = useMemo(
    () => myClasses.find((c: any) => String(c.id) === String(selectedClassId)) || myClasses[0],
    [myClasses, selectedClassId]
  );

  const selectedPlan = useMemo(
    () => plans.find((p) => p.id === selectedPlanId) || plans[1],
    [plans, selectedPlanId]
  );

  const totalPayable = targetType === 'profile' ? selectedPlan.profilePriceInr : selectedPlan.classPriceInr;

  const fetchPlansAndPromos = useCallback(async () => {
    try {
      const pRes = await fetch(`${url}/promotions/plans`);
      if (pRes.ok) {
        const pData = await pRes.json();
        if (typeof pData.enabled === 'boolean') setPromotionsEnabled(pData.enabled);
        setPromotionPaymentMode(pData.promotionPaymentMode === 'demo' ? 'demo' : 'production');
        if (Array.isArray(pData.plans) && pData.plans.length > 0) setPlans(pData.plans);
      }
    } catch {}

    if (!currentUser?.id) return;
    setLoadingPromos(true);
    try {
      const res = await fetch(`${url}/promotions/me?teacherId=${currentUser.id}`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.promotions)) setMyPromotions(data.promotions);
      }
    } catch {
    } finally {
      setLoadingPromos(false);
    }
  }, [currentUser?.id]);

  useEffect(() => {
    fetchPlansAndPromos();
  }, [fetchPlansAndPromos]);

  useEffect(() => {
    if (!socket) return;
    const handlePromoUpdate = (data: any) => {
      if (!data?.teacherId || String(data.teacherId) === String(currentUser?.id || '')) {
        fetchPlansAndPromos();
      }
    };
    socket.on('promotion_updated', handlePromoUpdate);
    return () => {
      socket.off('promotion_updated', handlePromoUpdate);
    };
  }, [socket, currentUser?.id, fetchPlansAndPromos]);

  const handleCheckout = async () => {
    if (!currentUser?.id) {
      showAlert('Login Required', 'Please log in to promote your profile or class.');
      return;
    }
    if (targetType === 'class' && !selectedClass) {
      showAlert('No Eligible Class', 'Please create and publish a class with open enrolment first.');
      return;
    }

    const targetId = targetType === 'profile' ? String(currentUser.id) : String(selectedClass.id);
    const targetTitle =
      targetType === 'profile'
        ? formatUsername(currentUser)
        : selectedClass.title || 'Live Class';
    const primarySkillLabel =
      typeof currentUser?.skillsOffered?.[0] === 'string'
        ? currentUser.skillsOffered[0]
        : (currentUser?.skillsOffered?.[0] as any)?.title || 'Verified Teacher';
    const targetSubtitle =
      targetType === 'profile'
        ? primarySkillLabel
        : `${selectedClass.seatPriceCredits > 0 ? `${selectedClass.seatPriceCredits} credits` : 'Free'} • ${selectedClass.category || 'Class'}`;
    const targetImage =
      targetType === 'profile'
        ? currentUser.avatarUrl || ''
        : resolveImageUrl(selectedClass.coverImageUrl, '') || '';
    const targetCategory =
      targetType === 'profile'
        ? (typeof currentUser.skillsOffered?.[0] === 'string'
            ? ''
            : (currentUser.skillsOffered?.[0] as any)?.category || '')
        : selectedClass.category || '';

    setSubmitting(true);
    try {
      const res = await fetch(`${url}/promotions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teacherId: currentUser.id,
          targetType,
          targetId,
          targetTitle,
          targetSubtitle,
          targetImage,
          targetCategory,
          planId: selectedPlan.id,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.promotion?._id) {
        showAlert('Cannot Start Promotion', data.message || 'Could not create promotion order.');
        return;
      }

      const promoId = String(data.promotion._id);

      // iOS: Activate promotion using Leteski Credits (purchased via Apple In-App Purchase)
      if (Platform.OS === 'ios') {
        const actRes = await fetch(`${url}/promotions/${promoId}/activate-credits`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: currentUser.id }),
        });
        const actData = await actRes.json().catch(() => ({}));
        if (actRes.ok && actData.success) {
          await fetchPlansAndPromos();
          setActiveTab('my');
          showAlert('Promotion Live! 🚀', `Your ${selectedPlan.name} campaign is now live.`);
        } else if (actData.creditsRequired && (actData.availableCredits ?? 0) < actData.creditsRequired) {
          showAlert(
            'Insufficient Credits',
            `You need ${actData.creditsRequired} credits to activate this promotion (Balance: ${actData.availableCredits ?? 0} credits).`,
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Buy Credits', onPress: () => router.push('/store' as any) },
            ]
          );
        } else {
          showAlert('Error', actData.message || 'Could not activate promotion with credits.');
        }
        return;
      }

      const origin = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : '';
      const orderRes = await fetch(`${url}/payments/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.id,
          purchaseType: 'promotion',
          promotionId: promoId,
          origin,
        }),
      });
      const orderData = await orderRes.json().catch(() => ({}));
      if (!orderRes.ok || !orderData.orderId) {
        showAlert('Payment Error', orderData.message || 'Could not initiate Cashfree checkout.');
        return;
      }

      const originParam = origin ? `&origin=${encodeURIComponent(origin)}` : '';
      const sessionParam = orderData.paymentSessionId ? `&paymentSessionId=${encodeURIComponent(orderData.paymentSessionId)}` : '';
      const checkoutUrl = `${url}/payments/checkout?orderId=${orderData.orderId}${sessionParam}&amount=${orderData.amount}&userId=${currentUser.id}&purchaseType=promotion${originParam}`;

      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const width = 560;
        const height = 740;
        const left = Math.max(0, Math.round((window.innerWidth - width) / 2 + (window.screenX || 0)));
        const top = Math.max(0, Math.round((window.innerHeight - height) / 2 + (window.screenY || 0)));
        const popup = window.open(
          checkoutUrl,
          'cashfree_payment_window',
          `width=${width},height=${height},top=${top},left=${left},status=no,resizable=yes,scrollbars=yes`
        );
        if (!popup || popup.closed || typeof popup.closed === 'undefined') {
          window.location.href = checkoutUrl;
          return;
        }
        const pollTimer = setInterval(async () => {
          try {
            const verifyRes = await fetch(`${url}/promotions/me?teacherId=${currentUser.id}`);
            if (verifyRes.ok) {
              const vData = await verifyRes.json();
              const found = (vData.promotions || []).find((p: any) => String(p._id) === promoId);
              if (found?.status === 'live') {
                clearInterval(pollTimer);
                if (!popup.closed) popup.close();
                await fetchPlansAndPromos();
                setActiveTab('my');
                showAlert('Promotion Live! 🚀', `Payment verified! Your ${selectedPlan.name} campaign is now live.`);
              }
            }
            if (popup.closed) {
              clearInterval(pollTimer);
              await fetchPlansAndPromos();
              setActiveTab('my');
            }
          } catch {}
        }, 2500);
      } else {
        await WebBrowser.openBrowserAsync(checkoutUrl);
        await fetchPlansAndPromos();
        setActiveTab('my');
      }
    } catch (e: any) {
      showAlert('Error', e?.message || 'Network error while creating promotion.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoPurchase = async () => {
    if (promotionPaymentMode !== 'demo') return;
    if (!currentUser?.id) return;
    if (targetType === 'class' && !selectedClass) {
      showAlert('No Class Selected', 'Create an open class first to promote it.');
      return;
    }

    const targetId = targetType === 'profile' ? String(currentUser.id) : String(selectedClass.id);
    const targetTitle = targetType === 'profile' ? formatUsername(currentUser) : selectedClass.title;
    const targetSubtitle =
      targetType === 'profile'
        ? (typeof currentUser.skillsOffered?.[0] === 'string'
            ? currentUser.skillsOffered[0]
            : (currentUser.skillsOffered?.[0] as any)?.title || 'Verified Teacher')
        : `${selectedClass.category} • ${selectedClass.level}`;
    const targetImage =
      targetType === 'profile'
        ? currentUser.avatarUrl || ''
        : resolveImageUrl(selectedClass.coverImageUrl, '') || '';
    const targetCategory =
      targetType === 'profile'
        ? (typeof currentUser.skillsOffered?.[0] === 'string'
            ? ''
            : (currentUser.skillsOffered?.[0] as any)?.category || '')
        : selectedClass.category || '';

    setSubmitting(true);
    try {
      const res = await fetch(`${url}/promotions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teacherId: currentUser.id,
          targetType,
          targetId,
          targetTitle,
          targetSubtitle,
          targetImage,
          targetCategory,
          planId: selectedPlan.id,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.promotion?._id) {
        const msg = data.message || 'Could not create demo promotion.';
        if (Platform.OS === 'web') window.alert(msg);
        else showAlert('Cannot Start Promotion', msg);
        return;
      }

      const promoId = String(data.promotion._id);
      const demoRes = await fetch(`${url}/promotions/${promoId}/demo-activate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const demoData = await demoRes.json().catch(() => ({}));
      if (!demoRes.ok) {
        const msg = demoData.message || 'Demo activation failed.';
        if (Platform.OS === 'web') window.alert(msg);
        else showAlert('Error', msg);
        return;
      }

      await fetchPlansAndPromos();
      setActiveTab('my');
      if (Platform.OS === 'web') window.alert(`Demo ${selectedPlan.name} plan activated!`);
      else showAlert('Demo Activated', `${selectedPlan.name} plan is now live for testing!`);
    } catch (e: any) {
      showAlert('Error', e?.message || 'Network error during demo purchase.');
    } finally {
      setSubmitting(false);
    }
  };

  const formatRemaining = (endsAt?: string) => {
    if (!endsAt) return '—';
    const diff = new Date(endsAt).getTime() - Date.now();
    if (diff <= 0) return 'Ended';
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    return days > 0 ? `${days}d ${hours}h left` : `${hours}h left`;
  };

  return (
    <View style={s.container}>
      <LinearGradient
        colors={['#4F46E5', '#7C3AED']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[s.header, { paddingTop: insets.top + 12 }]}
      >
        <View style={[s.headerInner, isDesktop && { maxWidth: 1040, width: '100%', alignSelf: 'center' }]}>
          <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
            <ArrowLeft size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.headerTitle}>Get Featured</Text>
            <Text style={s.headerSub}>Promote your teacher profile or class to reach more learners</Text>
          </View>
        </View>

        <View style={[s.tabRow, isDesktop && { maxWidth: 1040, width: '100%', alignSelf: 'center' }]}>
          <TouchableOpacity
            style={[s.tabBtn, activeTab === 'create' && s.tabBtnActive]}
            onPress={() => setActiveTab('create')}
          >
            <Megaphone size={15} color={activeTab === 'create' ? '#4F46E5' : '#FFFFFF'} />
            <Text style={[s.tabText, activeTab === 'create' && s.tabTextActive]}>Get Featured</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.tabBtn, activeTab === 'my' && s.tabBtnActive]}
            onPress={() => setActiveTab('my')}
          >
            <TrendingUp size={15} color={activeTab === 'my' ? '#4F46E5' : '#FFFFFF'} />
            <Text style={[s.tabText, activeTab === 'my' && s.tabTextActive]}>
              My Promotions ({myPromotions.length})
            </Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          s.scrollContent,
          isDesktop && { maxWidth: 1040, width: '100%', alignSelf: 'center', paddingHorizontal: 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {!promotionsEnabled ? (
          <View style={[s.card, { alignItems: 'center', paddingVertical: 32 }]}>
            <Text style={s.sectionTitle}>Promotions Unavailable</Text>
            <Text style={s.emptyHint}>
              Teacher promotions are currently paused by the platform administrator.
            </Text>
          </View>
        ) : activeTab === 'create' ? (
          <View style={{ gap: 20 }}>
            {/* Step 1: Choose Profile or Class */}
            <View style={s.card}>
              <Text style={s.sectionTitle}>1. Choose What to Promote</Text>
              <View style={s.typeRow}>
                <TouchableOpacity
                  style={[s.typeBtn, targetType === 'profile' && s.typeBtnActive]}
                  onPress={() => setTargetType('profile')}
                >
                  <UserIcon size={18} color={targetType === 'profile' ? '#FFFFFF' : '#4F46E5'} />
                  <Text style={[s.typeBtnText, targetType === 'profile' && s.typeBtnTextActive]}>
                    Teacher Profile
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.typeBtn, targetType === 'class' && s.typeBtnActive]}
                  onPress={() => setTargetType('class')}
                >
                  <BookOpen size={18} color={targetType === 'class' ? '#FFFFFF' : '#4F46E5'} />
                  <Text style={[s.typeBtnText, targetType === 'class' && s.typeBtnTextActive]}>
                    Promote a Class
                  </Text>
                </TouchableOpacity>
              </View>

              {targetType === 'class' && (
                <View style={{ marginTop: 14, gap: 8 }}>
                  <Text style={s.label}>Select Published Class</Text>
                  {myClasses.length === 0 ? (
                    <Text style={s.emptyHint}>
                      No open classes found. Create a class first to promote it.
                    </Text>
                  ) : (
                    myClasses.map((cls: any) => {
                      const active = String(cls.id) === String(selectedClass?.id);
                      return (
                        <TouchableOpacity
                          key={cls.id}
                          style={[s.classPickRow, active && s.classPickRowActive]}
                          onPress={() => setSelectedClassId(String(cls.id))}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={s.classPickTitle}>{cls.title}</Text>
                            <Text style={s.classPickSub}>
                              {cls.category || 'Class'} • {cls.seatPriceCredits > 0 ? `${cls.seatPriceCredits} cr` : 'Free'} • {cls.enrolledCount ?? 0}/{cls.maxCapacity ?? 0} seats
                            </Text>
                          </View>
                          {active && <CheckCircle2 size={18} color="#4F46E5" />}
                        </TouchableOpacity>
                      );
                    })
                  )}
                </View>
              )}
            </View>

            {/* Step 2: Compare Plans */}
            <View style={s.card}>
              <Text style={s.sectionTitle}>2. Choose a Promotion Plan</Text>
              <View style={[s.plansGrid, isDesktop && { flexDirection: 'row' }]}>
                {plans.map((plan) => {
                  const active = plan.id === selectedPlanId;
                  const price = targetType === 'profile' ? plan.profilePriceInr : plan.classPriceInr;
                  return (
                    <TouchableOpacity
                      key={plan.id}
                      style={[s.planCard, active && s.planCardActive, isDesktop && { flex: 1 }]}
                      onPress={() => setSelectedPlanId(plan.id)}
                      activeOpacity={0.85}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={s.planName}>{plan.name}</Text>
                        <View style={s.durationBadge}>
                          <Clock size={12} color="#4F46E5" />
                          <Text style={s.durationText}>{plan.durationDays} days</Text>
                        </View>
                      </View>
                      <Text style={s.planPrice}>₹{price}</Text>
                      <Text style={s.planDesc}>{plan.description}</Text>
                      <View style={s.placementsRow}>
                        {plan.placements.map((pl) => (
                          <View key={pl} style={s.placementChip}>
                            <Text style={s.placementChipText}>{pl}</Text>
                          </View>
                        ))}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Step 3: Sponsored Card Preview + Checkout Summary */}
            <View style={[s.card, { gap: 14 }]}>
              <Text style={s.sectionTitle}>3. Sponsored Card Preview</Text>
              <View style={s.previewBox}>
                <View style={s.sponsoredBadge}>
                  <Sparkles size={11} color="#FFFFFF" />
                  <Text style={s.sponsoredBadgeText}>SPONSORED</Text>
                </View>
                {targetType === 'profile' ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <UserAvatar uri={currentUser?.avatarUrl} style={{ width: 52, height: 52, borderRadius: 26 } as any} />
                    <View style={{ flex: 1 }}>
                      <Text style={s.previewTitle}>{formatUsername(currentUser)}</Text>
                      <Text style={s.previewSub}>
                        {typeof currentUser?.skillsOffered?.[0] === 'string'
                          ? currentUser.skillsOffered[0]
                          : (currentUser?.skillsOffered?.[0] as any)?.title || 'Verified Teacher'}
                      </Text>
                    </View>
                    <View style={s.previewCta}>
                      <Text style={s.previewCtaText}>View profile</Text>
                    </View>
                  </View>
                ) : (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <Image
                      source={{ uri: resolveImageUrl(selectedClass?.coverImageUrl, '') || 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=400' }}
                      style={{ width: 64, height: 52, borderRadius: 10, backgroundColor: '#E2E8F0' }}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={s.previewTitle} numberOfLines={1}>{selectedClass?.title || 'Select a class'}</Text>
                      <Text style={s.previewSub}>
                        {formatUsername(currentUser)} • {selectedClass?.seatPriceCredits > 0 ? `${selectedClass.seatPriceCredits} cr` : 'Free'}
                      </Text>
                    </View>
                    <View style={s.previewCta}>
                      <Text style={s.previewCtaText}>View class</Text>
                    </View>
                  </View>
                )}
              </View>

              <View style={s.summaryBox}>
                <View style={s.summaryRow}>
                  <Text style={s.summaryLabel}>Plan &amp; Duration</Text>
                  <Text style={s.summaryVal}>{selectedPlan.name} ({selectedPlan.durationDays} days)</Text>
                </View>
                <View style={s.summaryRow}>
                  <Text style={s.summaryLabel}>Placements</Text>
                  <Text style={s.summaryVal}>{selectedPlan.placements.join(' + ')}</Text>
                </View>
                <View style={s.summaryRow}>
                  <Text style={s.summaryLabel}>Total Payable (One-time)</Text>
                  <Text style={[s.summaryVal, { fontSize: 18, color: '#4F46E5' }]}>₹{totalPayable}</Text>
                </View>
              </View>

              <Text style={s.disclaimer}>
                Your listing will rotate with other sponsored listings. Views and bookings are not guaranteed.
              </Text>

              <TouchableOpacity
                style={[s.payBtn, submitting && { opacity: 0.7 }]}
                onPress={handleCheckout}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={s.payBtnText}>Activate {selectedPlan.name} for ₹{totalPayable}</Text>
                )}
              </TouchableOpacity>

              {promotionPaymentMode === 'demo' && (
                <TouchableOpacity
                  style={[
                    {
                      borderWidth: 1.5,
                      borderColor: '#4F46E5',
                      backgroundColor: '#EEF2FF',
                      paddingVertical: 13,
                      borderRadius: 12,
                      alignItems: 'center',
                      justifyContent: 'center',
                    },
                    submitting && { opacity: 0.6 },
                  ]}
                  onPress={handleDemoPurchase}
                  disabled={submitting}
                >
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#4F46E5' }}>
                    Demo Purchase (Test Without Payment)
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ) : (
          <View style={{ gap: 14 }}>
            {loadingPromos ? (
              <ActivityIndicator size="large" color="#4F46E5" style={{ marginTop: 40 }} />
            ) : myPromotions.length === 0 ? (
              <View style={s.card}>
                <Text style={s.sectionTitle}>No Promotions Yet</Text>
                <Text style={s.emptyHint}>
                  Start a Boost, Spotlight, or Premium campaign to feature your profile or class.
                </Text>
              </View>
            ) : (
              myPromotions.map((p) => (
                <View key={p._id} style={s.card}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={s.previewTitle}>{p.targetTitle || p.targetType}</Text>
                    <View style={[s.statusPill, p.status === 'live' ? s.statusLive : s.statusOther]}>
                      <Text style={s.statusPillText}>{String(p.status).toUpperCase()}</Text>
                    </View>
                  </View>
                  <Text style={s.previewSub}>
                    {p.planName} ({p.durationDays} days) • ₹{p.amountInr} • {p.status === 'paused' && p.remainingMsFrozen ? `${Math.ceil(p.remainingMsFrozen / 3600000)}h frozen` : formatRemaining(p.endsAt)}
                  </Text>
                  {(p.startsAt || p.endsAt) && (
                    <Text style={{ fontSize: 12, color: '#64748B' }}>
                      {p.startsAt ? `Start: ${new Date(p.startsAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })} IST` : ''}
                      {p.endsAt ? `  •  End: ${new Date(p.endsAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })} IST` : ''}
                    </Text>
                  )}
                  {!!p.pauseReason && (
                    <Text style={{ fontSize: 12, color: '#B45309', backgroundColor: '#FEF3C7', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }}>
                      {p.pauseReason}{p.refundReviewQueued ? ' • Queued for manual refund review' : ''}
                    </Text>
                  )}
                  <View style={s.metricsRow}>
                    <View style={s.metricBox}>
                      <Eye size={14} color="#64748B" />
                      <Text style={s.metricVal}>{p.impressions ?? 0}</Text>
                      <Text style={s.metricLbl}>Impressions</Text>
                    </View>
                    <View style={s.metricBox}>
                      <MousePointerClick size={14} color="#64748B" />
                      <Text style={s.metricVal}>{p.clicks ?? 0}</Text>
                      <Text style={s.metricLbl}>Clicks</Text>
                    </View>
                    <View style={s.metricBox}>
                      <CheckCircle2 size={14} color="#10B981" />
                      <Text style={s.metricVal}>{p.conversions ?? 0}</Text>
                      <Text style={s.metricLbl}>Bookings</Text>
                    </View>
                  </View>
                </View>
              ))
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { paddingHorizontal: 20, paddingBottom: 16, gap: 14 },
  headerInner: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn: { padding: 8, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.2)' },
  headerTitle: { fontSize: 22, fontWeight: '800', color: '#FFFFFF' },
  headerSub: { fontSize: 13, color: 'rgba(255,255,255,0.88)' },
  tabRow: { flexDirection: 'row', gap: 10 },
  tabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  tabBtnActive: { backgroundColor: '#FFFFFF' },
  tabText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  tabTextActive: { color: '#4F46E5' },
  scrollContent: { padding: 16, paddingBottom: 40 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 18, borderWidth: 1, borderColor: '#E2E8F0', gap: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  typeRow: { flexDirection: 'row', gap: 10 },
  typeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#EEF2FF',
  },
  typeBtnActive: { backgroundColor: '#4F46E5' },
  typeBtnText: { fontSize: 14, fontWeight: '700', color: '#4F46E5' },
  typeBtnTextActive: { color: '#FFFFFF' },
  label: { fontSize: 13, fontWeight: '700', color: '#334155' },
  emptyHint: { fontSize: 13, color: '#64748B' },
  classPickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  classPickRowActive: { borderColor: '#4F46E5', backgroundColor: '#EEF2FF' },
  classPickTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  classPickSub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  plansGrid: { gap: 12 },
  planCard: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    gap: 8,
  },
  planCardActive: { borderColor: '#4F46E5', backgroundColor: '#F5F3FF' },
  planName: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  durationBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#EEF2FF', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  durationText: { fontSize: 11.5, fontWeight: '700', color: '#4F46E5' },
  planPrice: { fontSize: 24, fontWeight: '800', color: '#4F46E5' },
  planDesc: { fontSize: 12.5, color: '#475569' },
  placementsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  placementChip: { backgroundColor: '#E0E7FF', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  placementChipText: { fontSize: 11, fontWeight: '700', color: '#3730A3' },
  previewBox: { padding: 14, borderRadius: 14, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', gap: 10 },
  sponsoredBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', backgroundColor: '#7C3AED', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  sponsoredBadgeText: { fontSize: 10, fontWeight: '800', color: '#FFFFFF' },
  previewTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  previewSub: { fontSize: 12.5, color: '#64748B' },
  previewCta: { backgroundColor: '#4F46E5', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
  previewCtaText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  summaryBox: { backgroundColor: '#F8FAFC', borderRadius: 12, padding: 14, gap: 8 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryLabel: { fontSize: 13, color: '#475569' },
  summaryVal: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  disclaimer: { fontSize: 12, color: '#64748B', fontStyle: 'italic' },
  payBtn: { backgroundColor: '#4F46E5', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  payBtnText: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusLive: { backgroundColor: '#DCFCE7' },
  statusOther: { backgroundColor: '#F1F5F9' },
  statusPillText: { fontSize: 11, fontWeight: '800', color: '#0F172A' },
  metricsRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  metricBox: { flex: 1, backgroundColor: '#F8FAFC', padding: 10, borderRadius: 10, alignItems: 'center', gap: 2 },
  metricVal: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  metricLbl: { fontSize: 11, color: '#64748B' },
});
