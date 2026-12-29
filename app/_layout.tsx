import "@/lib/authFetchPatch";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack, useRouter, useSegments, useRootNavigationState, usePathname } from "expo-router";
import Head from "expo-router/head";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect, useMemo } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { StyleSheet, ActivityIndicator, View, Platform, PermissionsAndroid } from "react-native";
import { SafeAreaProvider, initialWindowMetrics } from "react-native-safe-area-context";
import ErrorBoundary from "@/components/ErrorBoundary";
import { AuthProvider, useAuth } from "../providers/auth";
import { CurrentUserProvider, useCurrentUser } from "../providers/current-user";
import { SkillSwapsProvider } from "../providers/skill-swaps";
import { SafetyProvider } from "../providers/safety";
import { ClassesProvider } from "../providers/classes";
import { NotificationsProvider } from "../providers/notifications";
import { ResourcesProvider } from "../providers/resources";
import { OnboardingProvider, useOnboarding } from "../providers/onboarding";
import { InAppNotificationBanner } from "../components/InAppNotificationBanner";
import { AdminProvider } from "@/providers/admin";
import url from '@/constants/backurl';
import { logScreenView, setUserId, setUserProperty } from "@/lib/analytics";

const LazyAppSplashScreen = Platform.OS !== 'web'
  ? React.lazy(() => import('@/components/AppSplashScreen'))
  : null;

// Native splash is hidden immediately so the custom HTML splash screen renders right away without showing the centered icon screen.



const queryClient = new QueryClient();

function RootLayoutNav() {
  const { user: authUser, isAuthenticated, isLoading: authLoading } = useAuth();
  const { currentUser } = useCurrentUser();
  const { hasCompletedOnboarding, isChecking } = useOnboarding();
  const segments = useSegments();
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();
  const pathname = usePathname();

  const user = currentUser || authUser;

  // 📊 Automatic Firebase Analytics Screen Tracking (https://rnfirebase.io/analytics/screen-tracking)
  const routeNameRef = React.useRef<string | null>(null);
  useEffect(() => {
    const currentRouteName = pathname || (segments.length > 0 ? segments.join('/') : 'Home');
    if (routeNameRef.current !== currentRouteName) {
      routeNameRef.current = currentRouteName;
      logScreenView(currentRouteName);
    }
  }, [pathname, segments]);

  // 👤 Set Firebase Analytics User Identity & Properties
  useEffect(() => {
    if (user && (user.id || (user as any)._id)) {
      const uid = String(user.id || (user as any)._id);
      setUserId(uid);
      if ((user as any).role) {
        setUserProperty('user_role', String((user as any).role));
      }
    } else if (!isAuthenticated) {
      setUserId(null);
    }
  }, [user, isAuthenticated]);

  const isRestricted = useMemo(() => {
    if (!user) return false;
    if (user.banStatus === 'banned') return true;
    if (user.banStatus === 'suspended') {
      if (user.suspendedUntil) {
        const hasExpired = new Date(user.suspendedUntil).getTime() <= Date.now();
        return !hasExpired;
      }
      return true;
    }
    return false;
  }, [user]);

  useEffect(() => {
    if (authLoading || isChecking) return;

    // Normalize path and current segment (supports both mobile segments and web pathname)
    const rawPath = (pathname || (typeof window !== 'undefined' ? window.location.pathname : '') || '').replace(/\/$/, '');
    const pathClean = rawPath.startsWith('/') ? rawPath.slice(1) : rawPath;
    const segment0 = (segments[0] || pathClean.split('/')[0] || '').toLowerCase();

    // Admin routes are handled independently by AdminProvider
    const isAdminRoute = segment0 === 'admin' || pathClean.startsWith('admin');
    if (isAdminRoute) return;

    // Root homepage check
    const isRootWeb = segment0 === '' || segment0 === 'index' || rawPath === '' || rawPath === '/';

    // Comprehensive list of public content routes (ANY user can view these without redirect)
    const publicRouteNames = [
      'teach',
      'learn',
      'swap',
      'about',
      'privacy',
      'terms',
      'contact',
      'help',
      'blogs',
      'blog',
      'community',
      'resources',
      'resources-library',
      'reset-password',
      'profile',
    ];

    const isCourseDetailPath = /^course\/[^/]+$/.test(pathClean) && pathClean !== 'course/create';
    const isClassDetailPath = /^class\/[^/]+$/.test(pathClean);

    const isPublicContentPage =
      isRootWeb ||
      publicRouteNames.includes(segment0) ||
      pathClean.startsWith('blogs/') ||
      pathClean.startsWith('blog/') ||
      pathClean.startsWith('community/') ||
      pathClean.startsWith('profile/') ||
      isCourseDetailPath ||
      isClassDetailPath ||
      pathClean === 'resources';

    const isLogin = segment0 === 'login' || pathClean === 'login';
    const isOnboarding = segment0 === 'onboarding' || pathClean === 'onboarding';
    const isBannedRoute = segment0 === 'banned' || pathClean === 'banned';

    // -------------------------------------------------------------
    // CASE 1: USER IS NOT LOGGED IN
    // -------------------------------------------------------------
    if (!isAuthenticated) {
      // If visiting a public page or login or banned info, let them view it!
      if (isPublicContentPage || isLogin || isBannedRoute) {
        return;
      }
      // If attempting to access an authenticated/protected page, redirect to login
      router.replace('/login' as any);
      return;
    }

    // -------------------------------------------------------------
    // CASE 2: USER IS RESTRICTED (Banned or Suspended)
    // -------------------------------------------------------------
    if (isRestricted) {
      const allowedForRestricted = ['banned', 'login', 'help', 'contact', 'terms', 'privacy'];
      if (!allowedForRestricted.includes(segment0) && !isBannedRoute) {
        router.replace('/banned' as any);
      }
      return;
    }

    // -------------------------------------------------------------
    // CASE 3: USER IS LOGGED IN ON A PUBLIC PAGE
    // (e.g. '/', '/teach', '/learn', '/swap', '/about', '/privacy', '/contact', '/terms', '/help', '/blogs')
    // Ensure the page stays open on reload! NEVER redirect to /home or /onboarding!
    // -------------------------------------------------------------
    if (isPublicContentPage) {
      return;
    }

    // -------------------------------------------------------------
    // CASE 4: USER IS LOGGED IN ON PROTECTED PAGES
    // Check onboarding only for non-public platform features
    // -------------------------------------------------------------
    // If user is on /login and still needs to complete their Create Account profile
    // (e.g. after Google Sign-In or Phone OTP, before setting username / verifying phone/email),
    // keep them on /login so they don't get redirected to /onboarding prematurely.
    const needsProfileCompletion =
      !authUser?.username ||
      !(
        authUser?.isEmailVerified ||
        authUser?.emailVerified ||
        (authUser as any)?.verifications?.email?.status === 'verified'
      ) ||
      !(
        authUser?.isPhoneVerified ||
        authUser?.phoneVerified ||
        (authUser as any)?.verifications?.phone?.status === 'verified'
      );
    if (isLogin && needsProfileCompletion) {
      return;
    }

    if (!hasCompletedOnboarding) {
      if (!isOnboarding) {
        router.replace('/onboarding' as any);
      }
      return;
    }

    // If logged in and completed onboarding, but viewing login or onboarding, send to home
    if (isLogin || isOnboarding || isBannedRoute) {
      const isDemo = authUser?.isDemo === true || authUser?.email === 'guest@skillswap.com' || user?.isDemo === true || user?.id === '1';
      if (!isDemo || !isLogin) {
        router.replace('/(tabs)/home' as any);
      }
      return;
    }

    // Otherwise user is on their intended authenticated page (e.g. /(tabs)/profile, /class/..., etc.)
    // Keep them on that page!
  }, [isAuthenticated, isRestricted, authLoading, isChecking, hasCompletedOnboarding, segments, rootNavigationState?.key, pathname, router, authUser, user]);

  if (authLoading && !isAuthenticated) {
    if (Platform.OS === 'web') {
      const rawPath = (pathname || (typeof window !== 'undefined' ? window.location.pathname : '') || '').replace(/\/$/, '');
      const pathClean = rawPath.startsWith('/') ? rawPath.slice(1) : rawPath;
      const segment0 = (segments[0] || pathClean.split('/')[0] || '').toLowerCase();
      const isRootWeb = segment0 === '' || segment0 === 'index' || rawPath === '' || rawPath === '/';
      const publicRoutes = ['teach', 'learn', 'swap', 'login', 'terms', 'privacy', 'about', 'contact', 'help', 'admin', 'banned', 'reset-password', 'blogs', 'blog', 'community', 'resources', 'resources-library', 'profile'];
      const isCourseDetailPath = /^course\/[^/]+$/.test(pathClean) && pathClean !== 'course/create';
      const isClassDetailPath = /^class\/[^/]+$/.test(pathClean);
      const isPublic = isRootWeb || publicRoutes.includes(segment0) || pathClean.startsWith('blogs/') || pathClean.startsWith('blog/') || pathClean.startsWith('community/') || pathClean.startsWith('profile/') || isCourseDetailPath || isClassDetailPath || pathClean === 'resources';
      if (!isPublic) {
        return (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#6366F1" />
          </View>
        );
      }
    } else {
      return (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6366F1" />
        </View>
      );
    }
  }

  return (
    <Stack screenOptions={{ headerBackTitle: "Back" }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="banned" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="reset-password" options={{ headerShown: false }} />
      <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      <Stack.Screen name="select-role" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="skill/[id]"
        options={{
          headerShown: false,
          presentation: 'card',
        }}
      />
      <Stack.Screen
        name="class/[id]"
        options={{
          headerShown: true,
          title: 'Class Details',
        }}
      />
      <Stack.Screen
        name="class/create"
        options={{
          headerShown: true,
          title: 'Create Class',
        }}
      />
      <Stack.Screen
        name="class/my"
        options={{
          headerShown: true,
          title: 'My Classes',
        }}
      />
      <Stack.Screen
        name="class/call/[classId]"
        options={{
          headerShown: false,
          presentation: 'fullScreenModal',
        }}
      />
      <Stack.Screen
        name="admin/reports"
        options={{
          headerShown: true,
          title: 'User Reports',
          headerStyle: { backgroundColor: '#0F172A' },
          headerTintColor: '#F8FAFC',
        }}
      />
      <Stack.Screen
        name="admin/classes"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="admin/blogs"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="profile/[id]"
        options={{
          headerShown: false,
          title: 'Profile',
        }}
      />
      <Stack.Screen
        name="swaps/index"
        options={{
          headerShown: true,
          title: 'Skill Exchanges',
        }}
      />
      <Stack.Screen
        name="swaps/[id]"
        options={{
          headerShown: false,
          title: 'Exchange Detail',
        }}
      />
      <Stack.Screen
        name="call/[swapId]"
        options={{
          headerShown: false,
          presentation: 'fullScreenModal',
        }}
      />
      <Stack.Screen
        name="edit-profile"
        options={{
          headerShown: true,
          presentation: 'card',
        }}
      />
      <Stack.Screen
        name="certificate/[id]"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="feature-audit"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="blogs/index"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="blogs/[slug]"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="blog/[slug]"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="store"
        options={{
          headerShown: true,
          presentation: 'card',
        }}
      />
      <Stack.Screen
        name="add-skill"
        options={{
          headerShown: true,
          presentation: 'card',
        }}
      />
      <Stack.Screen
        name="verification"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="admin/login"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="admin/index"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="admin/users"
        options={{
          headerShown: false,
          title: 'User Management',
        }}
      />
      <Stack.Screen
        name="admin/reviews"
        options={{
          headerShown: false,
          title: 'Review Moderation',
        }}
      />
      <Stack.Screen
        name="admin/swaps"
        options={{
          headerShown: false,
          title: 'Exchange Oversight',
        }}
      />
      <Stack.Screen
        name="admin/verifications"
        options={{
          headerShown: false,
          title: 'Verifications',
        }}
      />
      <Stack.Screen
        name="earnings/index"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="earnings/history"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="payout"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="admin/payouts"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="blocked-users"
        options={{
          headerShown: false,
          presentation: 'card',
        }}
      />
      <Stack.Screen
        name="assistant"
        options={{
          headerShown: false,
          presentation: 'modal',
        }}
      />
      <Stack.Screen
        name="help"
        options={{
          headerShown: true,
          presentation: 'card',
        }}
      />
      <Stack.Screen
        name="terms"
        options={{
          headerShown: true,
          presentation: 'card',
        }}
      />
      <Stack.Screen
        name="privacy"
        options={{
          headerShown: true,
          presentation: 'card',
        }}
      />
      <Stack.Screen
        name="contact"
        options={{
          headerShown: true,
          presentation: 'card',
        }}
      />
      <Stack.Screen
        name="about"
        options={{
          headerShown: Platform.OS !== 'web',
          presentation: 'card',
        }}
      />
      <Stack.Screen
        name="teach"
        options={{
          headerShown: false,
          presentation: 'card',
        }}
      />
      <Stack.Screen
        name="learn"
        options={{
          headerShown: false,
          presentation: 'card',
        }}
      />
      <Stack.Screen
        name="swap"
        options={{
          headerShown: false,
          presentation: 'card',
        }}
      />
    </Stack>
  );
}

import { EarningsProvider } from "../providers/earnings";
import { AlertProvider } from "../providers/alert";
import { SocketProvider } from "../providers/socket";

const RootContainer = (Platform.OS === 'web' ? View : GestureHandlerRootView) as any;

export default function RootLayout() {
  useEffect(() => {
    try {
      SplashScreen.hideAsync().catch(() => {});
    } catch (e) {}

    // Request POST_NOTIFICATIONS permission on Android 13+ (API 33+).
    // This is required for foreground service notifications (e.g. screen sharing via 100ms).
    // Without this, the foreground service's startForeground() call silently fails on Android 13+
    // causing the app to crash when screen sharing is started.
    if (Platform.OS === 'android') {
      try {
        PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
        ).catch(() => {});
      } catch (e) {}
    }

    return () => {};
  }, []);

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <QueryClientProvider client={queryClient}>
        <AlertProvider>
          <SocketProvider>
            <AuthProvider>
              <OnboardingProvider>
                <SafetyProvider>
                  <CurrentUserProvider>
                    <EarningsProvider>
                      <SkillSwapsProvider>
                        <AdminProvider>
                          <NotificationsProvider>
                            <ClassesProvider>
                              <ResourcesProvider>
                                <ErrorBoundary>
                                  <Head>
                                    <title>Leteski — Peer-to-Peer Skill Exchange &amp; Learning Marketplace</title>
                                    <meta
                                      name="description"
                                      content="Leteski is a peer-to-peer skill exchange platform where people teach what they know, join live classes, and learn what they love."
                                    />
                                    <link rel="canonical" href="https://leteski.com" />
                                    <meta property="og:title" content="Leteski — Peer-to-Peer Skill Exchange &amp; Learning Marketplace" />
                                    <meta
                                      property="og:description"
                                      content="Leteski is a skill-exchange platform where people teach what they know and learn what they don't — trading skills with each other, joining live group classes, and earning real money while they teach."
                                    />
                                    <meta property="og:url" content="https://leteski.com" />
                                    <meta name="twitter:title" content="Leteski — Peer-to-Peer Skill Exchange &amp; Learning Marketplace" />
                                    <meta
                                      name="twitter:description"
                                      content="Trade skills, join live classes, and learn what you love on Leteski."
                                    />
                                  </Head>
                                  <RootContainer style={styles.container}>
                                    <RootLayoutNav />
                                    <InAppNotificationBanner />
                                    {LazyAppSplashScreen && (
                                      <React.Suspense fallback={null}>
                                        <LazyAppSplashScreen />
                                      </React.Suspense>
                                    )}
                                  </RootContainer>
                                </ErrorBoundary>
                              </ResourcesProvider>
                            </ClassesProvider>
                          </NotificationsProvider>
                        </AdminProvider>
                      </SkillSwapsProvider>
                    </EarningsProvider>
                  </CurrentUserProvider>
                </SafetyProvider>
              </OnboardingProvider>
            </AuthProvider>
          </SocketProvider>
        </AlertProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
});
