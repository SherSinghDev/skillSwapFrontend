import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Platform, useWindowDimensions } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { Coins, Crown, Zap, Check, Sparkles, Circle, Star, Flame, Gem, ShieldCheck } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Colors from '@/constants/colors';
import { formatPrice } from '@/constants/locale';
import { useAlert } from '@/providers/alert';
import url from '@/constants/backurl';
import { useCurrentUser } from '@/providers/current-user';
import { useSocket } from '@/providers/socket';
import * as WebBrowser from 'expo-web-browser';
import { CREDIT_PACKAGES } from '@/lib/payments';
import {
  APPLE_CREDIT_PRODUCT_IDS,
  APPLE_SUBSCRIPTION_PRODUCT_IDS,
  initAppleIap,
  endAppleIap,
  fetchAppleStoreProducts,
  requestApplePurchase,
  verifyAndFinishApplePurchase,
  restoreApplePurchases,
} from '@/lib/appleIap';

const creditPackages = CREDIT_PACKAGES;

export interface PremiumPlan {
  id: 'monthly' | 'quarterly' | 'yearly';
  name: string;
  price: number;
  periodLabel: string;
  badge?: string;
  bonusCredits: number;
  popular?: boolean;
  color: string;
  features: string[];
}

const premiumPlans: PremiumPlan[] = [
  {
    id: 'monthly',
    name: 'Monthly Plan',
    price: 199,
    periodLabel: '/mo',
    bonusCredits: 50,
    color: '#6366F1',
    features: [
      '🎓 Premium classes par 10% fewer credits',
      '👨‍🏫 Selected expert teachers ki classes par priority',
      '📚 Premium learning content access',
      '🎯 Monthly learning challenges',
      '🏆 Premium badge/profile highlight',
      '🎁 50 bonus credits every month',
    ],
  },
  {
    id: 'quarterly',
    name: 'Quarterly Plan',
    price: 499,
    periodLabel: '/3 mos',
    bonusCredits: 200,
    popular: true,
    color: '#8B5CF6',
    features: [
      '✨ Monthly benefits included',
      '🎁 200 bonus credits',
      '💰 Premium classes par 15% credit discount',
      '📜 Selected courses/classes par certificates',
      '⭐ Early access to new classes',
      '👑 Premium profile badge',
    ],
  },
  {
    id: 'yearly',
    name: 'Yearly Plan',
    price: 1499,
    periodLabel: '/yr',
    badge: 'BEST VALUE',
    bonusCredits: 750,
    color: '#F59E0B',
    features: [
      '🎁 750 bonus credits',
      '💰 Premium classes par 20% credit discount',
      '📜 Eligible courses ke certificates',
      '🚀 Early access to new features/classes',
      '⭐ Priority support',
      '👑 Exclusive Premium badge',
      '🎁 Members-only workshops',
    ],
  },
];

export default function StoreScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isSmallScreen = windowWidth < 600;
  const isDesktop = windowWidth >= 1024;
  const [selectedTab, setSelectedTab] = useState<'credits' | 'premium'>('credits');
  const [selectedDuration, setSelectedDuration] = useState<'monthly' | 'yearly'>('monthly');
  const { currentUser, loadUser, earnCredits } = useCurrentUser();
  const { socket } = useSocket();
  const { showAlert } = useAlert();
  const [isProcessing, setIsProcessing] = useState(false);
  const [appleProductsMap, setAppleProductsMap] = useState<Record<string, { localizedPrice: string; title: string }>>({});
  const isIOS = Platform.OS === 'ios';

  const pollingTimerRef = useRef<any>(null);
  const popupRef = useRef<any>(null);
  const currentUserIdRef = useRef<string | undefined>(currentUser?.id);
  currentUserIdRef.current = currentUser?.id;

  // Initialize Apple In-App Purchase listeners on iOS
  useEffect(() => {
    if (!isIOS) return;
    let purchaseUpdateSub: any = null;
    let purchaseErrorSub: any = null;
    let mounted = true;

    (async () => {
      const ok = await initAppleIap();
      if (!ok || !mounted) return;

      const loaded = await fetchAppleStoreProducts();
      if (mounted) setAppleProductsMap(loaded);

      try {
        const RNIap = require('react-native-iap');
        purchaseUpdateSub = RNIap.purchaseUpdatedListener(async (purchase: any) => {
          const uid = currentUserIdRef.current;
          if (!uid || !purchase?.productId) return;
          try {
            await verifyAndFinishApplePurchase({ purchase, userId: uid });
            await loadUser(true);
            setIsProcessing(false);
            showAlert('Purchase Successful! 🎉', 'Your account has been updated!');
          } catch (err: any) {
            setIsProcessing(false);
            showAlert('Verification Error', err?.message || 'Could not verify Apple purchase.');
          }
        });

        purchaseErrorSub = RNIap.purchaseErrorListener((error: any) => {
          setIsProcessing(false);
          if (error?.code !== 'E_USER_CANCELLED') {
            showAlert('Purchase Cancelled', error?.message || 'Apple In-App Purchase did not complete.');
          }
        });
      } catch {}
    })();

    return () => {
      mounted = false;
      purchaseUpdateSub?.remove?.();
      purchaseErrorSub?.remove?.();
      endAppleIap();
    };
  }, [isIOS, loadUser, showAlert]);

  // Clean up polling on unmount
  useEffect(() => {
    const handleRestorePurchases = async () => {
    if (!isIOS || !currentUser?.id) return;
    setIsProcessing(true);
    try {
      const { restoredCount } = await restoreApplePurchases(currentUser.id);
      await loadUser(true);
      showAlert(
        'Restore Complete',
        restoredCount > 0
          ? 'Your active Apple subscription has been restored!'
          : 'No new active subscriptions found to restore.'
      );
    } catch (err: any) {
      showAlert('Restore Failed', err?.message || 'Could not restore purchases.');
    } finally {
      setIsProcessing(false);
    }
  };

  return () => {
      if (pollingTimerRef.current) {
        clearInterval(pollingTimerRef.current);
      }
    };
  }, []);

  // Listen to socket events for realtime balance updates
  useEffect(() => {
    if (!socket) return;
    const handleRealtimeUpdate = (data?: any) => {
      console.log('[Store] Realtime update from socket:', data);
      loadUser(true);
    };
    socket.on('payment_success', handleRealtimeUpdate);
    socket.on('credits_updated', handleRealtimeUpdate);
    socket.on('user_updated', handleRealtimeUpdate);
    const handleRestorePurchases = async () => {
    if (!isIOS || !currentUser?.id) return;
    setIsProcessing(true);
    try {
      const { restoredCount } = await restoreApplePurchases(currentUser.id);
      await loadUser(true);
      showAlert(
        'Restore Complete',
        restoredCount > 0
          ? 'Your active Apple subscription has been restored!'
          : 'No new active subscriptions found to restore.'
      );
    } catch (err: any) {
      showAlert('Restore Failed', err?.message || 'Could not restore purchases.');
    } finally {
      setIsProcessing(false);
    }
  };

  return () => {
      socket.off('payment_success', handleRealtimeUpdate);
      socket.off('credits_updated', handleRealtimeUpdate);
      socket.off('user_updated', handleRealtimeUpdate);
    };
  }, [socket, loadUser]);

  const startPaymentMonitoring = useCallback(
    (initialCredits: number, expectedAdded: number, popupWindow?: any, isPremium = false, initialExpiry?: any) => {
      if (pollingTimerRef.current) {
        clearInterval(pollingTimerRef.current);
      }
      popupRef.current = popupWindow;
      const uId = currentUser?.id;
      if (!uId) return;

      let elapsedSeconds = 0;
      const maxSeconds = 180;

      const checkBalance = async () => {
        try {
          const res = await fetch(`${url}/users/${uId}`);
          if (res.ok) {
            const freshUser = await res.json();
            const freshCredits = freshUser?.credits ?? 0;
            const updated = isPremium
              ? (
                  (initialExpiry && freshUser?.premiumExpiresAt && new Date(freshUser.premiumExpiresAt).getTime() > new Date(initialExpiry).getTime()) ||
                  (!initialExpiry && freshUser?.premiumTier && freshUser.premiumTier !== 'free' && freshCredits >= initialCredits) ||
                  freshCredits > initialCredits
                )
              : freshCredits > initialCredits;

            if (updated && (freshCredits > initialCredits || (initialExpiry && new Date(freshUser.premiumExpiresAt).getTime() > new Date(initialExpiry).getTime()))) {
              if (pollingTimerRef.current) {
                clearInterval(pollingTimerRef.current);
                pollingTimerRef.current = null;
              }
              if (earnCredits && freshCredits > initialCredits) {
                earnCredits(freshCredits - initialCredits);
              }
              await loadUser(true);
              return true;
            }
          }
        } catch (e) {
          console.warn('[Store] Polling balance check error:', e);
        }
        return false;
      };

      pollingTimerRef.current = setInterval(async () => {
        elapsedSeconds += 2;
        if (elapsedSeconds >= maxSeconds) {
          if (pollingTimerRef.current) {
            clearInterval(pollingTimerRef.current);
            pollingTimerRef.current = null;
          }
          return;
        }
        await checkBalance();
      }, 2000);

      // Check on window focus
      const onWindowFocus = () => {
        void checkBalance();
      };
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.addEventListener('focus', onWindowFocus, { once: false });
      }
    },
    [currentUser?.id, earnCredits, loadUser, showAlert],
  );

  const executePurchaseCredits = async (packageId: typeof creditPackages[number]['id']) => {
    if (!currentUser?.id) {
      showAlert(
        'Login Required 🔒',
        'Please log in or create an account to purchase credits.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Log In', onPress: () => router.push('/login' as any) },
        ]
      );
      return;
    }

    const isDemo = currentUser.id === '1' || Boolean((currentUser as any)?.isDemo);
    if (isDemo) {
      showAlert(
        'Account Required 🔒',
        'Please log in with your registered account to make real payments and purchase credits.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Log In', onPress: () => router.push('/login' as any) },
        ]
      );
      return;
    }

    try {
      setIsProcessing(true);

      // iOS: Use Apple In-App Purchase (StoreKit)
      if (isIOS) {
        const sku = APPLE_CREDIT_PRODUCT_IDS[packageId];
        if (!sku) throw new Error('Apple product not configured for this pack');
        await requestApplePurchase({ sku, isSubscription: false });
        return;
      }

      let authToken: string | null = null;
      try {
        authToken = await AsyncStorage.getItem('@skillswap/auth_token');
        if (!authToken && typeof window !== 'undefined' && window.localStorage) {
          authToken = window.localStorage.getItem('@skillswap/auth_token');
        }
      } catch (e) {}

      const origin = Platform.OS === 'web' && typeof window !== 'undefined' ? (window as any).location.origin : '';
      const response = await fetch(`${url}/payments/create-order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          userId: currentUser.id,
          purchaseType: 'credits',
          packageId,
          origin,
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Purchase order creation failed');

      const originParam = origin ? `&origin=${encodeURIComponent(origin)}` : '';
      const sessionParam = data.paymentSessionId ? `&paymentSessionId=${encodeURIComponent(data.paymentSessionId)}` : '';
      const checkoutUrl = `${url}/payments/checkout?orderId=${data.orderId}${sessionParam}&amount=${data.amount}&userId=${currentUser.id}&purchaseType=credits&packageId=${packageId}${originParam}`;

      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const width = 560;
        const height = 740;
        const left = Math.max(0, Math.round((window.innerWidth - width) / 2 + (window.screenX || 0)));
        const top = Math.max(0, Math.round((window.innerHeight - height) / 2 + (window.screenY || 0)));
        const popup = window.open(
          checkoutUrl,
          'cashfree_payment_window',
          `width=${width},height=${height},top=${top},left=${left},status=no,resizable=yes,scrollbars=yes`,
        );

        if (!popup || popup.closed || typeof popup.closed === 'undefined') {
          try {
            window.location.href = checkoutUrl;
          } catch {
            window.open(checkoutUrl, '_blank');
          }
        }

        const pkg = creditPackages.find((p) => p.id === packageId);
        startPaymentMonitoring(
          currentUser?.credits || 0,
          (pkg?.credits || 0) + (pkg?.bonusCredits || 0),
          popup,
        );
      } else {
        await WebBrowser.openBrowserAsync(checkoutUrl);
        await loadUser(true);
      }
    } catch (error: any) {
      showAlert('Payment Error', error.message || 'Unable to connect to payment gateway. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePurchaseCredits = (packageId: typeof creditPackages[number]['id']) => {
    executePurchaseCredits(packageId);
  };

  const executePurchasePremium = async (tier: PremiumPlan['id'] | string, duration: string) => {
    if (!currentUser?.id) {
      showAlert(
        'Login Required 🔒',
        'Please log in or create an account to purchase a premium subscription.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Log In', onPress: () => router.push('/login' as any) },
        ]
      );
      return;
    }

    const isDemo = currentUser.id === '1' || Boolean((currentUser as any)?.isDemo);
    if (isDemo) {
      showAlert(
        'Account Required 🔒',
        'Please log in with your registered account to purchase a premium subscription.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Log In', onPress: () => router.push('/login' as any) },
        ]
      );
      return;
    }

    try {
      setIsProcessing(true);

      // iOS: Use Apple In-App Purchase (StoreKit Subscription)
      if (isIOS) {
        const sku = APPLE_SUBSCRIPTION_PRODUCT_IDS[tier as 'monthly' | 'quarterly' | 'yearly'];
        if (!sku) throw new Error('Apple subscription not configured for this plan');
        await requestApplePurchase({ sku, isSubscription: true });
        return;
      }

      let authToken: string | null = null;
      try {
        authToken = await AsyncStorage.getItem('@skillswap/auth_token');
        if (!authToken && typeof window !== 'undefined' && window.localStorage) {
          authToken = window.localStorage.getItem('@skillswap/auth_token');
        }
      } catch (e) {}

      const origin = Platform.OS === 'web' && typeof window !== 'undefined' ? (window as any).location.origin : '';
      const response = await fetch(`${url}/payments/create-order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          userId: currentUser.id,
          purchaseType: 'premium',
          tier,
          duration,
          origin,
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Subscription order creation failed');

      const originParam = origin ? `&origin=${encodeURIComponent(origin)}` : '';
      const sessionParam = data.paymentSessionId ? `&paymentSessionId=${encodeURIComponent(data.paymentSessionId)}` : '';
      const authParam = data.authLink ? `&authLink=${encodeURIComponent(data.authLink)}` : '';
      const checkoutUrl = data.authLink || `${url}/payments/checkout?orderId=${data.orderId || data.subscriptionId}${sessionParam}${authParam}&amount=${data.amount}&userId=${currentUser.id}&purchaseType=premium&tier=${tier}&duration=${duration}${originParam}`;

      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const width = 560;
        const height = 740;
        const left = Math.max(0, Math.round((window.innerWidth - width) / 2 + (window.screenX || 0)));
        const top = Math.max(0, Math.round((window.innerHeight - height) / 2 + (window.screenY || 0)));
        const popup = window.open(
          checkoutUrl,
          'cashfree_payment_window',
          `width=${width},height=${height},top=${top},left=${left},status=no,resizable=yes,scrollbars=yes`,
        );

        if (!popup || popup.closed || typeof popup.closed === 'undefined') {
          try {
            window.location.href = checkoutUrl;
          } catch {
            window.open(checkoutUrl, '_blank');
          }
        }

        startPaymentMonitoring(currentUser?.credits || 0, 0, popup, true, currentUser?.premiumExpiresAt);
      } else {
        await WebBrowser.openBrowserAsync(checkoutUrl);
        await loadUser(true);
        showAlert('Payment Successful! 🎉', 'Your membership status has been updated!');
      }
    } catch (error: any) {
      showAlert('Payment Error', error.message || 'Unable to connect to payment gateway. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePurchasePremium = (planId: PremiumPlan['id']) => {
    const duration = planId === 'yearly' ? 'yearly' : (planId === 'quarterly' ? 'quarterly' : 'monthly');
    executePurchasePremium(planId, duration);
  };



  const handleRestorePurchases = async () => {
    if (!isIOS || !currentUser?.id) return;
    setIsProcessing(true);
    try {
      const { restoredCount } = await restoreApplePurchases(currentUser.id);
      await loadUser(true);
      showAlert(
        'Restore Complete',
        restoredCount > 0
          ? 'Your active Apple subscription has been restored!'
          : 'No new active subscriptions found to restore.'
      );
    } catch (err: any) {
      showAlert('Restore Failed', err?.message || 'Could not restore purchases.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <View style={styles.container}>
      <Stack.Screen
        options={{
          title: 'Store',
          headerStyle: {
            backgroundColor: Colors.light.background,
          },
          headerTitleStyle: {
            fontSize: 18,
            fontWeight: '700',
            color: Colors.light.text,
          },
        }}
      />

      <View style={[styles.header, isSmallScreen && styles.headerMobile]}>
        <View style={[styles.balanceCard, isSmallScreen && styles.balanceCardMobile]}>
          <View style={[styles.balanceIcon, isSmallScreen && styles.balanceIconMobile]}>
            <Coins size={isSmallScreen ? 18 : 24} color="#F59E0B" />
          </View>
          <View style={styles.balanceInfo}>
            <Text style={[styles.balanceLabel, isSmallScreen && styles.balanceLabelMobile]}>Your Balance</Text>
            <Text style={[styles.balanceAmount, isSmallScreen && styles.balanceAmountMobile]}>{currentUser?.credits || 0} Credits</Text>
          </View>
        </View>
      </View>

      <View style={[styles.tabs, isSmallScreen && styles.tabsMobile]}>
        <TouchableOpacity
          style={[styles.tab, isSmallScreen && styles.tabMobile, selectedTab === 'credits' && styles.tabActive]}
          onPress={() => setSelectedTab('credits')}
        >
          <Coins size={isSmallScreen ? 16 : 20} color={selectedTab === 'credits' ? Colors.light.primary : Colors.light.textSecondary} />
          <Text style={[styles.tabText, isSmallScreen && styles.tabTextMobile, selectedTab === 'credits' && styles.tabTextActive]}>Buy Credits</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, isSmallScreen && styles.tabMobile, selectedTab === 'premium' && styles.tabActive]}
          onPress={() => setSelectedTab('premium')}
        >
          <Crown size={isSmallScreen ? 16 : 20} color={selectedTab === 'premium' ? Colors.light.primary : Colors.light.textSecondary} />
          <Text style={[styles.tabText, isSmallScreen && styles.tabTextMobile, selectedTab === 'premium' && styles.tabTextActive]}>Premium</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.content}
        contentContainerStyle={{
          paddingBottom: Math.max(insets.bottom, 16) + 24,
          ...(isDesktop ? { maxWidth: 960, width: '100%', alignSelf: 'center', paddingHorizontal: 24 } : {}),
        }}
        showsVerticalScrollIndicator={false}
      >
        {selectedTab === 'credits' ? (
          <View style={[styles.section, isSmallScreen && styles.sectionMobile]}>
            <Text style={[styles.sectionTitle, isSmallScreen && styles.sectionTitleMobile]}>Credit Packages</Text>
            <Text style={[styles.sectionDescription, isSmallScreen && styles.sectionDescriptionMobile]}>
              1 credit = ₹1 face value. Use credits to request sessions, unlock features, and tip teachers.
            </Text>
            <View style={[styles.packagesGrid, isSmallScreen && styles.packagesGridMobile]}>
              {creditPackages.map((pkg) => {
                const totalCredits = pkg.credits + pkg.bonusCredits;
                
                const renderTopRightIcon = () => {
                  switch (pkg.id) {
                    case 'starter':
                      return <Circle size={isSmallScreen ? 14 : 18} color="#22C55E" fill="#22C55E" />;
                    case 'basic':
                      return <Circle size={isSmallScreen ? 14 : 18} color="#3B82F6" fill="#3B82F6" />;
                    case 'popular':
                      return <Star size={isSmallScreen ? 14 : 18} color="#F59E0B" fill="#F59E0B" />;
                    case 'pro':
                      return <Circle size={isSmallScreen ? 14 : 18} color="#A855F7" fill="#A855F7" />;
                    case 'premium':
                      return <Flame size={isSmallScreen ? 15 : 20} color="#EF4444" fill="#EF4444" />;
                    case 'ultimate':
                      return <Crown size={isSmallScreen ? 15 : 20} color="#EAB308" fill="#EAB308" />;
                    default:
                      return <Coins size={isSmallScreen ? 14 : 18} color={pkg.color || Colors.light.primary} />;
                  }
                };

                const handleRestorePurchases = async () => {
    if (!isIOS || !currentUser?.id) return;
    setIsProcessing(true);
    try {
      const { restoredCount } = await restoreApplePurchases(currentUser.id);
      await loadUser(true);
      showAlert(
        'Restore Complete',
        restoredCount > 0
          ? 'Your active Apple subscription has been restored!'
          : 'No new active subscriptions found to restore.'
      );
    } catch (err: any) {
      showAlert('Restore Failed', err?.message || 'Could not restore purchases.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
                  <TouchableOpacity
                    key={pkg.id}
                    activeOpacity={0.88}
                    onPress={() => handlePurchaseCredits(pkg.id as any)}
                    disabled={isProcessing}
                    style={[styles.packageCard, isSmallScreen && styles.packageCardMobile, pkg.popular && styles.packageCardPopular]}
                  >
                    {/* Top Right Corner React Native Icon */}
                    <View style={[styles.topRightIconWrap, isSmallScreen && styles.topRightIconWrapMobile, { backgroundColor: `${pkg.color || '#6366F1'}15` }]}>
                      {renderTopRightIcon()}
                    </View>

                    {pkg.popular && (
                      <View style={[styles.popularBadge, isSmallScreen && styles.popularBadgeMobile]}>
                        <Zap size={isSmallScreen ? 8 : 10} color="#FFFFFF" fill="#FFFFFF" />
                        <Text style={[styles.popularText, isSmallScreen && styles.popularTextMobile]}>POPULAR</Text>
                      </View>
                    )}

                    <Text style={[styles.packageNameTitle, isSmallScreen && styles.packageNameTitleMobile]}>{pkg.label}</Text>
                    
                    <View style={styles.packageCreditsWrap}>
                      <Text style={[styles.packageCredits, isSmallScreen && styles.packageCreditsMobile]}>{totalCredits}</Text>
                      <Text style={[styles.packageLabel, isSmallScreen && styles.packageLabelMobile]}>Credits</Text>
                    </View>

                    {pkg.bonusCredits > 0 ? (
                      <View style={[styles.bonusBadgePill, isSmallScreen && styles.bonusBadgePillMobile]}>
                        <Sparkles size={isSmallScreen ? 9.5 : 11} color="#16A34A" />
                        <Text style={[styles.bonusBadgeText, isSmallScreen && styles.bonusBadgeTextMobile]}>+{pkg.bonusCredits} Bonus</Text>
                      </View>
                    ) : (
                      <View style={[styles.bonusBadgePill, isSmallScreen && styles.bonusBadgePillMobile, { backgroundColor: '#F1F5F9', borderColor: '#E2E8F0' }]}>
                        <Text style={[styles.bonusBadgeText, isSmallScreen && styles.bonusBadgeTextMobile, { color: '#94A3B8' }]}>Standard</Text>
                      </View>
                    )}

                    <View style={[styles.packageDivider, isSmallScreen && styles.packageDividerMobile]} />
                    
                    <View style={[styles.priceRow, isSmallScreen && styles.priceRowMobile]}>
                      <Text style={[styles.payLabel, isSmallScreen && styles.payLabelMobile]}>Pay</Text>
                      <Text style={[styles.packagePrice, isSmallScreen && styles.packagePriceMobile]}>
                        {isIOS && appleProductsMap[APPLE_CREDIT_PRODUCT_IDS[pkg.id]]?.localizedPrice
                          ? appleProductsMap[APPLE_CREDIT_PRODUCT_IDS[pkg.id]].localizedPrice
                          : formatPrice(pkg.priceRupees)}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.packageButton,
                        isSmallScreen && styles.packageButtonMobile,
                        pkg.popular && { backgroundColor: '#F59E0B' },
                        isProcessing && styles.packageButtonDisabled,
                      ]}
                    >
                      <Text style={[styles.packageButtonText, isSmallScreen && styles.packageButtonTextMobile]}>
                        {isProcessing ? 'Connecting...' : 'Buy Now'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Production Security & Trust Badge */}
            <View style={[styles.securityTrustBadge, isSmallScreen && styles.securityTrustBadgeMobile]}>
              <ShieldCheck size={isSmallScreen ? 16 : 18} color="#10B981" />
              <Text style={[styles.securityTrustText, isSmallScreen && styles.securityTrustTextMobile]}>
                {isIOS
                  ? '100% Secure Checkout • Instant Delivery • Powered by Apple App Store'
                  : '100% Secure Checkout • Instant Delivery • Powered by Cashfree Payments'}
              </Text>
            </View>
          </View>
        ) : (
          <View style={[styles.section, isSmallScreen && styles.sectionMobile]}>
            {currentUser?.premiumTier && currentUser?.premiumTier !== 'free' && (
              <View style={styles.activeMembershipCard}>
                <LinearGradient
                  colors={currentUser?.premiumTier === 'elite' ? ['#78350F', '#B45309'] : currentUser?.premiumTier === 'premium' ? ['#4C1D95', '#6D28D9'] : ['#312E81', '#4338CA']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.activeMembershipGradient, isSmallScreen && styles.activeMembershipGradientMobile]}
                >
                  <View style={styles.activeMembershipHeader}>
                    <View style={styles.activeMembershipBadgeWrap}>
                      <Crown size={isSmallScreen ? 14 : 18} color="#FDE047" fill="#FDE047" />
                      <Text style={[styles.activeMembershipBadgeText, isSmallScreen && styles.activeMembershipBadgeTextMobile]}>ACTIVE MEMBERSHIP</Text>
                    </View>
                    <View style={styles.activeDaysPill}>
                      <Text style={[styles.activeDaysPillText, isSmallScreen && styles.activeDaysPillTextMobile]}>
                        {currentUser?.premiumExpiresAt ? `${Math.max(0, Math.ceil((new Date(currentUser.premiumExpiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))} days left` : 'Active'}
                      </Text>
                    </View>
                  </View>

                  <Text style={[styles.activePlanTitle, isSmallScreen && styles.activePlanTitleMobile]}>
                    {currentUser?.premiumTier === 'elite' ? 'Yearly Plan (Elite Member)' : currentUser?.premiumTier === 'premium' ? 'Quarterly Plan (Premium Member)' : 'Monthly Plan (Basic Member)'}
                  </Text>
                  <Text style={[styles.activePlanExpiry, isSmallScreen && styles.activePlanExpiryMobile]}>
                    Valid until {currentUser?.premiumExpiresAt ? new Date(currentUser.premiumExpiresAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Active'} • All perks unlocked
                  </Text>

                  <View style={styles.activePerksGrid}>
                    <View style={styles.activePerkItem}>
                      <Check size={isSmallScreen ? 11 : 14} color="#34D399" strokeWidth={3} />
                      <Text style={[styles.activePerkText, isSmallScreen && styles.activePerkTextMobile]}>0 Platform Fee on Swaps</Text>
                    </View>
                    <View style={styles.activePerkItem}>
                      <Check size={isSmallScreen ? 11 : 14} color="#34D399" strokeWidth={3} />
                      <Text style={[styles.activePerkText, isSmallScreen && styles.activePerkTextMobile]}>{currentUser?.premiumTier === 'elite' ? '20%' : currentUser?.premiumTier === 'premium' ? '15%' : '10%'} Class Discounts</Text>
                    </View>
                    <View style={styles.activePerkItem}>
                      <Check size={isSmallScreen ? 11 : 14} color="#34D399" strokeWidth={3} />
                      <Text style={[styles.activePerkText, isSmallScreen && styles.activePerkTextMobile]}>Verified Profile Badge</Text>
                    </View>
                    <View style={styles.activePerkItem}>
                      <Check size={isSmallScreen ? 11 : 14} color="#34D399" strokeWidth={3} />
                      <Text style={[styles.activePerkText, isSmallScreen && styles.activePerkTextMobile]}>Monthly Bonus Credits</Text>
                    </View>
                  </View>
                </LinearGradient>
              </View>
            )}

            <Text style={[styles.sectionTitle, isSmallScreen && styles.sectionTitleMobile]}>
              {currentUser?.premiumTier && currentUser?.premiumTier !== 'free' ? 'Extend or Upgrade Plan' : 'Premium Membership'}
            </Text>
            <Text style={[styles.sectionDescription, isSmallScreen && styles.sectionDescriptionMobile]}>
              {currentUser?.premiumTier && currentUser?.premiumTier !== 'free'
                ? 'Choose a plan to extend your active subscription and receive instant bonus credits'
                : 'Unlock unlimited swaps, priority matching, and exclusive features'}
            </Text>

            <View style={[styles.tiersContainer, isSmallScreen && styles.tiersContainerMobile]}>
              {premiumPlans.map((plan) => (
                <View
                  key={plan.id}
                  style={[
                    styles.tierCard,
                    isSmallScreen && styles.tierCardMobile,
                    plan.popular && styles.tierCardPopular,
                    plan.badge && { borderColor: '#F59E0B', borderWidth: 2 },
                  ]}
                >
                  {plan.badge ? (
                    <View style={[styles.tierPopularBadge, isSmallScreen && styles.tierPopularBadgeMobile, { backgroundColor: '#F59E0B' }]}>
                      <Sparkles size={isSmallScreen ? 10 : 13} color="#FFFFFF" />
                      <Text style={[styles.tierPopularText, isSmallScreen && styles.tierPopularTextMobile]}>{plan.badge}</Text>
                    </View>
                  ) : plan.popular ? (
                    <View style={[styles.tierPopularBadge, isSmallScreen && styles.tierPopularBadgeMobile]}>
                      <Crown size={isSmallScreen ? 10 : 13} color="#FFFFFF" fill="#FFFFFF" />
                      <Text style={[styles.tierPopularText, isSmallScreen && styles.tierPopularTextMobile]}>MOST POPULAR</Text>
                    </View>
                  ) : null}

                  <View style={styles.tierHeaderRow}>
                    <View style={[styles.tierIcon, isSmallScreen && styles.tierIconMobile, { backgroundColor: plan.color }]}>
                      <Crown size={isSmallScreen ? 17 : 24} color="#FFFFFF" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.tierName, isSmallScreen && styles.tierNameMobile]}>{plan.name}</Text>
                      <View style={styles.tierPriceContainer}>
                        <Text style={[styles.tierPrice, isSmallScreen && styles.tierPriceMobile]}>{formatPrice(plan.price)}</Text>
                        <Text style={[styles.tierPricePeriod, isSmallScreen && styles.tierPricePeriodMobile]}>{plan.periodLabel}</Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.tierCreditsInfo}>
                    <Coins size={isSmallScreen ? 13 : 16} color={plan.color} />
                    <Text style={[styles.tierCreditsText, isSmallScreen && styles.tierCreditsTextMobile]}>
                      +{plan.bonusCredits} Bonus Credits {plan.id === 'monthly' ? 'every month' : 'included'}
                    </Text>
                  </View>

                  <View style={[styles.autopayBadgeWrap, isSmallScreen && styles.autopayBadgeWrapMobile, { backgroundColor: `${plan.color}15`, borderColor: `${plan.color}35` }]}>
                    <Sparkles size={isSmallScreen ? 10 : 13} color={plan.color} />
                    <Text style={[styles.autopayBadgeText, isSmallScreen && styles.autopayBadgeTextMobile, { color: plan.color }]}>
                      Auto-renews {plan.periodLabel} • Cancel anytime
                    </Text>
                  </View>

                  <View style={[styles.tierFeatures, isSmallScreen && styles.tierFeaturesMobile]}>
                    {plan.features.map((feature, index) => (
                      <View key={index} style={styles.tierFeature}>
                        <Check size={isSmallScreen ? 13 : 16} color={plan.color} strokeWidth={2.5} style={{ marginTop: 2 }} />
                        <Text style={[styles.tierFeatureText, isSmallScreen && styles.tierFeatureTextMobile]}>{feature}</Text>
                      </View>
                    ))}
                  </View>

                  <TouchableOpacity
                    style={[
                      styles.tierButton,
                      isSmallScreen && styles.tierButtonMobile,
                      { backgroundColor: plan.color },
                      isProcessing && styles.tierButtonDisabled,
                    ]}
                    onPress={() => handlePurchasePremium(plan.id)}
                    disabled={isProcessing}
                  >
                    <Text style={[styles.tierButtonText, isSmallScreen && styles.tierButtonTextMobile]}>
                      {isProcessing
                        ? 'Processing...'
                        : `Subscribe for ${
                            isIOS && appleProductsMap[APPLE_SUBSCRIPTION_PRODUCT_IDS[plan.id]]?.localizedPrice
                              ? appleProductsMap[APPLE_SUBSCRIPTION_PRODUCT_IDS[plan.id]].localizedPrice
                              : formatPrice(plan.price)
                          }`}
                    </Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>

            {isIOS && (
              <View style={{ marginTop: 18, alignItems: 'center', gap: 10 }}>
                <TouchableOpacity
                  onPress={handleRestorePurchases}
                  disabled={isProcessing}
                  style={{
                    paddingHorizontal: 18,
                    paddingVertical: 10,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: Colors.light.borderLight,
                    backgroundColor: '#FFFFFF',
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: Colors.light.primary }}>
                    Restore Purchases
                  </Text>
                </TouchableOpacity>

                <Text style={{ fontSize: 11, color: '#64748B', textAlign: 'center', lineHeight: 16 }}>
                  Payment will be charged to your Apple ID account. Subscriptions auto-renew unless cancelled at least 24 hours before the end of the current period.
                </Text>
                <View style={{ flexDirection: 'row', gap: 16 }}>
                  <TouchableOpacity onPress={() => router.push('/terms' as any)}>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: Colors.light.primary }}>Terms of Use</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => router.push('/privacy' as any)}>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: Colors.light.primary }}>Privacy Policy</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  securityTrustBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginTop: 20,
    marginBottom: 8,
  },
  securityTrustBadgeMobile: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginTop: 16,
  },
  securityTrustText: {
    fontSize: 12,
    fontWeight: '600' as const,
    color: '#065F46',
    textAlign: 'center',
  },
  securityTrustTextMobile: {
    fontSize: 10.5,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  balanceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 16,
    shadowColor: Colors.light.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  balanceIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  balanceInfo: {
    flex: 1,
  },
  balanceLabel: {
    fontSize: 13,
    color: Colors.light.textSecondary,
    marginBottom: 2,
  },
  balanceAmount: {
    fontSize: 24,
    fontWeight: '700' as const,
    color: Colors.light.text,
  },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 12,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
  },
  tabActive: {
    backgroundColor: Colors.light.primaryLight,
    borderColor: Colors.light.primary,
  },
  tabText: {
    fontSize: 15,
    fontWeight: '600' as const,
    color: Colors.light.textSecondary,
  },
  tabTextActive: {
    color: Colors.light.primary,
  },
  content: {
    flex: 1,
  },
  section: {
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700' as const,
    color: Colors.light.text,
    marginBottom: 8,
  },
  sectionDescription: {
    fontSize: 15,
    color: Colors.light.textSecondary,
    marginBottom: 20,
    lineHeight: 22,
  },
  packagesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  packageCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    paddingTop: 20,
    alignItems: 'center',
    shadowColor: Colors.light.shadow,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
    position: 'relative',
    borderWidth: 1.5,
    borderColor: '#F1F5F9',
  },
  packageCardPopular: {
    borderColor: '#F59E0B',
    backgroundColor: '#FFFDF7',
  },
  topRightIconWrap: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  popularBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    zIndex: 10,
    elevation: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F59E0B',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  popularText: {
    fontSize: 10,
    fontWeight: '700' as const,
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  packageIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  packageNameTitle: {
    fontSize: 16,
    fontWeight: '800' as const,
    color: Colors.light.text,
    marginBottom: 6,
    textAlign: 'center',
  },
  packageCreditsWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  packageCredits: {
    fontSize: 26,
    fontWeight: '800' as const,
    color: Colors.light.text,
  },
  packageLabel: {
    fontSize: 12,
    fontWeight: '600' as const,
    color: Colors.light.textSecondary,
    marginBottom: 4,
  },
  bonusBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#86EFAC',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    marginTop: 4,
  },
  bonusBadgeText: {
    fontSize: 11,
    fontWeight: '700' as const,
    color: '#15803D',
  },
  packageDivider: {
    width: '100%',
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 10,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 10,
  },
  payLabel: {
    fontSize: 12,
    fontWeight: '600' as const,
    color: Colors.light.textSecondary,
  },
  packagePrice: {
    fontSize: 18,
    fontWeight: '800' as const,
    color: Colors.light.primary,
  },
  packageButton: {
    width: '100%',
    backgroundColor: Colors.light.primary,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  packageButtonDisabled: {
    opacity: 0.6,
  },
  packageButtonText: {
    fontSize: 14,
    fontWeight: '700' as const,
    color: '#FFFFFF',
  },
  durationSelector: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  durationOption: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: Colors.light.borderLight,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    position: 'relative',
  },
  durationOptionActive: {
    borderColor: Colors.light.primary,
    backgroundColor: Colors.light.primaryLight,
  },
  durationText: {
    fontSize: 15,
    fontWeight: '600' as const,
    color: Colors.light.textSecondary,
  },
  durationTextActive: {
    color: Colors.light.primary,
  },
  saveBadge: {
    position: 'absolute',
    top: -8,
    right: 12,
    backgroundColor: Colors.light.accent,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  saveText: {
    fontSize: 11,
    fontWeight: '700' as const,
    color: '#FFFFFF',
  },
  tiersContainer: {
    gap: 16,
    marginBottom: 20,
  },
  tierCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    shadowColor: Colors.light.shadow,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
    position: 'relative',
  },
  tierCardPopular: {
    borderWidth: 2,
    borderColor: Colors.light.primary,
  },
  tierPopularBadge: {
    position: 'absolute',
    top: -12,
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.light.primary,
    paddingVertical: 6,
    borderRadius: 8,
    shadowColor: Colors.light.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  tierPopularText: {
    fontSize: 12,
    fontWeight: '700' as const,
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  tierHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 14,
    marginTop: 4,
  },
  tierIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tierName: {
    fontSize: 18,
    fontWeight: '800' as const,
    color: Colors.light.text,
    marginBottom: 2,
  },
  tierPriceContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  tierPrice: {
    fontSize: 28,
    fontWeight: '800' as const,
    color: Colors.light.text,
  },
  tierPricePeriod: {
    fontSize: 14,
    fontWeight: '600' as const,
    color: Colors.light.textSecondary,
    marginLeft: 4,
  },
  tierCreditsInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    marginBottom: 14,
  },
  tierCreditsText: {
    fontSize: 14,
    fontWeight: '600' as const,
    color: Colors.light.text,
  },
  tierFeatures: {
    gap: 12,
    marginBottom: 24,
  },
  tierFeature: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  tierFeatureText: {
    fontSize: 15,
    color: Colors.light.text,
    flex: 1,
  },
  tierButton: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  tierButtonDisabled: {
    opacity: 0.6,
  },
  tierButtonText: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: '#FFFFFF',
  },
  footer: {
    padding: 20,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 13,
    color: Colors.light.textSecondary,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  overlayContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  overlayBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
  },
  modalContentCard: {
    width: '90%',
    maxWidth: 440,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.8)',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800' as const,
    color: '#0F172A',
  },
  modalCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseText: {
    fontSize: 14,
    fontWeight: '700' as const,
    color: '#64748B',
  },
  modalItemDetails: {
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  modalItemIconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  modalItemName: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: '#0F172A',
    marginBottom: 4,
  },
  modalItemPrice: {
    fontSize: 22,
    fontWeight: '800' as const,
    color: Colors.light.primary,
  },
  modalActions: {
    gap: 12,
  },
  modalActionButton: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalActionButtonPrimary: {
    backgroundColor: Colors.light.primary,
  },
  modalActionButtonSecondary: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  modalActionButtonText: {
    fontSize: 15,
    fontWeight: '700' as const,
    color: '#FFFFFF',
  },
  modalActionButtonTextSecondary: {
    color: '#0F172A',
  },
  autopayBadgeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 16,
    alignSelf: 'flex-start',
  },
  autopayBadgeText: {
    fontSize: 12,
    fontWeight: '700' as const,
  },
  modalAutopayNote: {
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: '#EEF2FF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  modalAutopayNoteText: {
    fontSize: 12,
    color: '#4F46E5',
    fontWeight: '600' as const,
    textAlign: 'center',
  },
  activeMembershipCard: {
    marginBottom: 24,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  activeMembershipGradient: {
    padding: 20,
    borderRadius: 20,
  },
  activeMembershipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  activeMembershipBadgeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  activeMembershipBadgeText: {
    fontSize: 11,
    fontWeight: '800' as const,
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  activeDaysPill: {
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  activeDaysPillText: {
    fontSize: 12,
    fontWeight: '700' as const,
    color: '#FFFFFF',
  },
  activePlanTitle: {
    fontSize: 22,
    fontWeight: '800' as const,
    color: '#FFFFFF',
    marginBottom: 4,
  },
  activePlanExpiry: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: 16,
  },
  activePerksGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.15)',
  },
  activePerkItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    width: '48%',
  },
  activePerkText: {
    fontSize: 12,
    fontWeight: '600' as const,
    color: '#FFFFFF',
    flexShrink: 1,
  },
  headerMobile: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 8,
  },
  balanceCardMobile: {
    padding: 10,
    borderRadius: 12,
  },
  balanceIconMobile: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginRight: 8,
  },
  balanceLabelMobile: {
    fontSize: 11,
  },
  balanceAmountMobile: {
    fontSize: 17,
  },
  tabsMobile: {
    paddingHorizontal: 14,
    paddingTop: 10,
    gap: 8,
  },
  tabMobile: {
    paddingVertical: 8,
    borderRadius: 10,
    gap: 6,
  },
  tabTextMobile: {
    fontSize: 12.5,
  },
  sectionMobile: {
    paddingHorizontal: 14,
    paddingTop: 14,
  },
  sectionTitleMobile: {
    fontSize: 15,
    marginBottom: 4,
  },
  sectionDescriptionMobile: {
    fontSize: 11.5,
    lineHeight: 16,
    marginBottom: 12,
  },
  packagesGridMobile: {
    gap: 8,
    marginBottom: 14,
  },
  packageCardMobile: {
    padding: 10,
    paddingTop: 12,
    borderRadius: 14,
  },
  topRightIconWrapMobile: {
    width: 24,
    height: 24,
    borderRadius: 12,
    top: 8,
    right: 8,
  },
  popularBadgeMobile: {
    top: 8,
    left: 8,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  popularTextMobile: {
    fontSize: 8.5,
  },
  packageNameTitleMobile: {
    fontSize: 12.5,
    marginBottom: 3,
  },
  packageCreditsMobile: {
    fontSize: 18,
  },
  packageLabelMobile: {
    fontSize: 10,
    marginBottom: 2,
  },
  bonusBadgePillMobile: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginTop: 2,
  },
  bonusBadgeTextMobile: {
    fontSize: 9.5,
  },
  packageDividerMobile: {
    marginVertical: 6,
  },
  priceRowMobile: {
    gap: 4,
    marginBottom: 6,
  },
  payLabelMobile: {
    fontSize: 10,
  },
  packagePriceMobile: {
    fontSize: 14,
  },
  packageButtonMobile: {
    paddingVertical: 6,
    borderRadius: 8,
  },
  packageButtonTextMobile: {
    fontSize: 12,
  },
  activeMembershipGradientMobile: {
    padding: 12,
    borderRadius: 14,
  },
  activeMembershipBadgeTextMobile: {
    fontSize: 9.5,
  },
  activeDaysPillTextMobile: {
    fontSize: 10,
  },
  activePlanTitleMobile: {
    fontSize: 14,
  },
  activePlanExpiryMobile: {
    fontSize: 10.5,
    marginBottom: 10,
  },
  activePerkTextMobile: {
    fontSize: 10.5,
  },
  tiersContainerMobile: {
    gap: 10,
    marginBottom: 14,
  },
  tierCardMobile: {
    padding: 12,
    borderRadius: 14,
  },
  tierPopularBadgeMobile: {
    top: -9,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  tierPopularTextMobile: {
    fontSize: 9.5,
  },
  tierIconMobile: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  tierNameMobile: {
    fontSize: 13.5,
  },
  tierPriceMobile: {
    fontSize: 16,
  },
  tierPricePeriodMobile: {
    fontSize: 11,
  },
  tierCreditsTextMobile: {
    fontSize: 11,
  },
  autopayBadgeWrapMobile: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  autopayBadgeTextMobile: {
    fontSize: 10,
  },
  tierFeaturesMobile: {
    gap: 6,
    marginVertical: 8,
  },
  tierFeatureTextMobile: {
    fontSize: 11,
  },
  tierButtonMobile: {
    paddingVertical: 8,
    borderRadius: 10,
  },
  tierButtonTextMobile: {
    fontSize: 12.5,
  },
});

