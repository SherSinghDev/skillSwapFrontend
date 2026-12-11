import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Image,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { Compass, LogIn, ArrowRight, Menu, X } from 'lucide-react-native';
import { useAuth } from '@/providers/auth';
import { PlayStoreButton } from '@/components/web/PlayStoreButton';

const APP_LOGO = 'https://play-lh.googleusercontent.com/35J-ORwusrzWcMKh393skhcvv_02vx6aaAN7Sx9ApGtSK0uC05J1ARQYM72i8PYrI8M__MHAxI81Xkzhq8-nzSg';

interface WebHeaderProps {
  activeRoute?: '/teach' | '/learn' | '/swap' | '/about' | '/privacy' | '/contact' | '/' | string;
}

export function WebHeader({ activeRoute }: WebHeaderProps) {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { width } = useWindowDimensions();
  const isMobile = width < 900;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLoginPress = () => {
    router.push('/login');
  };

  const handleSignUpPress = () => {
    router.push('/register' as any);
  };

  const handleDashboardPress = () => {
    router.push('/(tabs)/home' as any);
  };

  const navLinks = [
    { label: 'Teach', route: '/teach' },
    { label: 'Learn', route: '/learn' },
    { label: 'Swap', route: '/swap' },
    { label: 'About Us', route: '/about' },
    { label: 'Privacy Policy', route: '/privacy' },
    { label: 'Contact Us', route: '/contact' },
  ];

  const content = (
    <View style={[styles.headerInner, isMobile && styles.headerInnerMobile]}>
      {/* Logo with homepage link */}
      <Link href="/" asChild>
        <TouchableOpacity
          style={StyleSheet.flatten([styles.logoContainer, isMobile && styles.logoContainerMobile])}
          activeOpacity={0.8}
          accessibilityRole="link"
          accessibilityLabel="Go to Leteski Homepage"
        >
        <View style={[styles.logoImageWrapper, isMobile && styles.logoImageWrapperMobile]}>
          <Image
            source={{ uri: APP_LOGO }}
            style={[styles.logoImage, isMobile && styles.logoImageMobile]}
            resizeMode="contain"
            {...(Platform.OS === 'web'
              ? { loading: 'eager', decoding: 'auto', fetchPriority: 'high' }
              : {})}
          />
        </View>
        <View style={styles.logoTextWrapper}>
          <Text style={[styles.logoText, isMobile && styles.logoTextMobile]}>
            Leteski<Text style={styles.logoHighlight}>.com</Text>
          </Text>
          {!isMobile && (
            <Text style={styles.logoTagline} className="logo-tagline">SKILL EXCHANGE PLATFORM</Text>
          )}
        </View>
        </TouchableOpacity>
      </Link>

      {/* Platform Pages Navigation Links */}
      {!isMobile && (
        <View style={styles.navLinks}>
          {navLinks.map((item) => {
            const isActive = activeRoute === item.route;
            return (
              <Link key={item.route} href={item.route as any} asChild>
                <TouchableOpacity
                  style={styles.navLinkItem}
                  accessibilityRole="link"
                  accessibilityLabel={`Navigate to ${item.label}`}
                >
                  <Text
                    style={[
                      styles.navLinkText,
                      isActive && styles.navLinkTextActive,
                    ]}
                  >
                    {item.label}
                  </Text>
                  {isActive && <View style={styles.activeIndicator} />}
                </TouchableOpacity>
              </Link>
            );
          })}
        </View>
      )}

      {/* Login / Auth Action Buttons */}
      <View style={[styles.headerAuth, isMobile && styles.headerAuthMobile]}>
        <PlayStoreButton variant="header" compact={isMobile} />
        {isAuthenticated ? (
          <Link href="/(tabs)/home" asChild>
            <TouchableOpacity
              style={StyleSheet.flatten([styles.dashboardBtn, isMobile && styles.dashboardBtnMobile])}
              activeOpacity={0.85}
              accessibilityRole="link"
            >
              <Compass size={isMobile ? 14 : 16} color="#FFFFFF" />
              <Text style={[styles.dashboardBtnText, isMobile && styles.dashboardBtnTextMobile]}>
                {isMobile ? 'Open' : 'Open Platform'}
              </Text>
            </TouchableOpacity>
          </Link>
        ) : (
          <View style={styles.authBtnGroup}>
            <Link href="/login" asChild>
              <TouchableOpacity
                style={StyleSheet.flatten([styles.loginBtn, isMobile && styles.loginBtnMobile])}
                activeOpacity={0.85}
                accessibilityRole="link"
              >
                <LogIn size={isMobile ? 13 : 15} color="#4F46E5" />
                <Text style={[styles.loginBtnText, isMobile && styles.loginBtnTextMobile]}>Log In</Text>
              </TouchableOpacity>
            </Link>
            {!isMobile && (
              <Link href={"/login?flow=signup" as any} asChild>
                <TouchableOpacity
                  style={styles.signupBtn}
                  activeOpacity={0.85}
                  accessibilityRole="link"
                >
                  <Text style={styles.signupBtnText}>Get Started</Text>
                  <ArrowRight size={14} color="#FFFFFF" />
                </TouchableOpacity>
              </Link>
            )}
          </View>
        )}

        {/* Mobile Hamburger Menu Toggle */}
        {isMobile && (
          <TouchableOpacity
            style={styles.menuToggle}
            onPress={() => setMobileMenuOpen(!mobileMenuOpen)}
            accessibilityRole="button"
            accessibilityLabel="Toggle navigation menu"
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            {mobileMenuOpen ? (
              <X size={22} color="#0F172A" />
            ) : (
              <Menu size={22} color="#0F172A" />
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  const dropdown = isMobile && mobileMenuOpen && (
    <View style={styles.mobileNavDropdown}>
      <Text style={styles.mobileNavHeader}>Categories</Text>
      <TouchableOpacity
        style={styles.mobileNavItem}
        onPress={() => {
          setMobileMenuOpen(false);
          router.push('/teach' as any);
        }}
      >
        <Text
          style={[
            styles.mobileNavText,
            activeRoute === '/teach' && styles.mobileNavTextActive,
          ]}
        >
          Teach (Earn &amp; Share)
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.mobileNavItem}
        onPress={() => {
          setMobileMenuOpen(false);
          router.push('/learn' as any);
        }}
      >
        <Text
          style={[
            styles.mobileNavText,
            activeRoute === '/learn' && styles.mobileNavTextActive,
          ]}
        >
          Learn (Explore Skills)
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.mobileNavItem}
        onPress={() => {
          setMobileMenuOpen(false);
          router.push('/swap' as any);
        }}
      >
        <Text
          style={[
            styles.mobileNavText,
            activeRoute === '/swap' && styles.mobileNavTextActive,
          ]}
        >
          Swap (Skill Exchange)
        </Text>
      </TouchableOpacity>

      <Text style={[styles.mobileNavHeader, { marginTop: 12 }]}>
        Platform Pages
      </Text>
      <TouchableOpacity
        style={styles.mobileNavItem}
        onPress={() => {
          setMobileMenuOpen(false);
          router.push('/about');
        }}
      >
        <Text
          style={[
            styles.mobileNavText,
            activeRoute === '/about' && styles.mobileNavTextActive,
          ]}
        >
          About Us
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.mobileNavItem}
        onPress={() => {
          setMobileMenuOpen(false);
          router.push('/privacy');
        }}
      >
        <Text
          style={[
            styles.mobileNavText,
            activeRoute === '/privacy' && styles.mobileNavTextActive,
          ]}
        >
          Privacy Policy
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.mobileNavItem}
        onPress={() => {
          setMobileMenuOpen(false);
          router.push('/contact');
        }}
      >
        <Text
          style={[
            styles.mobileNavText,
            activeRoute === '/contact' && styles.mobileNavTextActive,
          ]}
        >
          Contact Us
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.mobileNavItem}
        onPress={() => {
          setMobileMenuOpen(false);
          router.push('/blogs');
        }}
      >
        <Text style={styles.mobileNavText}>Blogs &amp; Guides</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.mobileNavItem}
        onPress={() => {
          setMobileMenuOpen(false);
          router.push('/terms');
        }}
      >
        <Text style={styles.mobileNavText}>Terms of Service</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.mobileNavItem}
        onPress={() => {
          setMobileMenuOpen(false);
          router.push('/help');
        }}
      >
        <Text style={styles.mobileNavText}>Help &amp; Support</Text>
      </TouchableOpacity>

      <View style={styles.mobileAuthRow}>
        {isAuthenticated ? (
          <TouchableOpacity
            style={[styles.mobileDashboardBtn, { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }]}
            onPress={() => {
              setMobileMenuOpen(false);
              handleDashboardPress();
            }}
          >
            <Compass size={18} color="#FFFFFF" />
            <Text style={styles.mobileLoginBtnText}>Open Platform</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.mobileLoginBtn}
            onPress={() => {
              setMobileMenuOpen(false);
              handleLoginPress();
            }}
          >
            <Text style={styles.mobileLoginBtnText}>Log In to Account</Text>
          </TouchableOpacity>
        )}
        <PlayStoreButton variant="mobileMenu" onPressAfter={() => setMobileMenuOpen(false)} />
      </View>
    </View>
  );

  if (Platform.OS === 'web') {
    return (
      <header style={headerHtmlStyle}>
        {content}
        {dropdown}
      </header>
    );
  }

  return (
    <View style={styles.nativeHeader}>
      {content}
      {dropdown}
    </View>
  );
}

const headerHtmlStyle: React.CSSProperties = {
  position: 'sticky',
  top: 0,
  zIndex: 100,
  backgroundColor: '#FFFFFF',
  borderBottom: '1px solid #E2E8F0',
  width: '100%',
  boxShadow: '0 2px 10px rgba(0,0,0,0.04)',
};

const styles = StyleSheet.create({
  nativeHeader: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    width: '100%',
  },
  headerInner: {
    maxWidth: 1280,
    width: '100%',
    marginHorizontal: 'auto',
    paddingHorizontal: 20,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoImageWrapper: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    borderWidth: 1.5,
    borderColor: '#EEF2FF',
  },
  logoImage: {
    width: 40,
    height: 40,
    borderRadius: 10,
  },
  logoText: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  logoHighlight: {
    color: '#6366F1',
  },
  logoTagline: {
    fontSize: 9,
    fontWeight: '700',
    color: '#1E293B',
    letterSpacing: 1,
  },
  navLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 24,
  },
  navLinkItem: {
    paddingVertical: 6,
    paddingHorizontal: 4,
    position: 'relative',
  },
  navLinkText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
  },
  navLinkTextActive: {
    color: '#4F46E5',
    fontWeight: '700',
  },
  activeIndicator: {
    position: 'absolute',
    bottom: -2,
    left: 4,
    right: 4,
    height: 2,
    backgroundColor: '#4F46E5',
    borderRadius: 1,
  },
  headerAuth: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  authBtnGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  loginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#6366F1',
    backgroundColor: '#FFFFFF',
  },
  loginBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#4F46E5',
  },
  signupBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 18,
    borderRadius: 9,
    backgroundColor: '#6366F1',
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  signupBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  dashboardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 18,
    borderRadius: 9,
    backgroundColor: '#10B981',
  },
  dashboardBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  menuToggle: {
    padding: 6,
  },
  headerInnerMobile: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  logoContainerMobile: {
    gap: 8,
  },
  logoImageWrapperMobile: {
    width: 36,
    height: 36,
    borderRadius: 10,
  },
  logoImageMobile: {
    width: 32,
    height: 32,
    borderRadius: 8,
  },
  logoTextWrapper: {
    justifyContent: 'center',
  },
  logoTextMobile: {
    fontSize: 18,
    letterSpacing: -0.3,
  },
  headerAuthMobile: {
    gap: 8,
  },
  dashboardBtnMobile: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    gap: 4,
  },
  dashboardBtnTextMobile: {
    fontSize: 12,
    fontWeight: '700',
  },
  loginBtnMobile: {
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: 8,
    gap: 4,
  },
  loginBtnTextMobile: {
    fontSize: 12,
    fontWeight: '700',
  },
  mobileNavDropdown: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderTopWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  mobileNavHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
    letterSpacing: 1,
    marginTop: 4,
  },
  mobileNavItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
  },
  mobileNavText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E293B',
  },
  mobileNavTextActive: {
    color: '#4F46E5',
    fontWeight: '700',
  },
  mobileAuthRow: {
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: '#F1F5F9',
  },
  mobileLoginBtn: {
    backgroundColor: '#6366F1',
    paddingVertical: 12,
    borderRadius: 9,
    alignItems: 'center',
  },
  mobileDashboardBtn: {
    backgroundColor: '#10B981',
    paddingVertical: 12,
    borderRadius: 9,
    alignItems: 'center',
  },
  mobileLoginBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
