import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Image,
  Linking,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Facebook, Instagram, Linkedin, Youtube } from 'lucide-react-native';
import { PlayStoreButton } from '@/components/web/PlayStoreButton';

const APP_LOGO = 'https://play-lh.googleusercontent.com/35J-ORwusrzWcMKh393skhcvv_02vx6aaAN7Sx9ApGtSK0uC05J1ARQYM72i8PYrI8M__MHAxI81Xkzhq8-nzSg';

const SOCIAL_LINKS = {
  facebook: 'https://www.facebook.com/people/Leteski/61570377011986/',
  instagram: 'https://www.instagram.com/leteski_platform/',
  linkedin: 'https://www.linkedin.com/company/leteski/?viewAsMember=true',
  youtube: 'https://www.youtube.com/@Leteski',
};

export function WebFooter() {
  const router = useRouter();

  const handleLoginPress = () => {
    router.push('/login');
  };

  const handleSignUpPress = () => {
    router.push('/register' as any);
  };

  const handleExploreSkillsPress = () => {
    router.push('/explore' as any);
  };

  const content = (
    <>
      <View style={styles.footerInner}>
        <View style={styles.footerMainCol}>
          {/* Logo */}
          <View style={styles.footerLogoRow}>
            <View style={styles.footerLogoImageWrapper}>
              <Image
                source={{ uri: APP_LOGO }}
                style={styles.footerLogoImage}
                resizeMode="contain"
                {...(Platform.OS === 'web'
                  ? { loading: 'lazy', decoding: 'async' }
                  : {})}
              />
            </View>
            <Text style={styles.footerLogoText}>
              Leteski<Text style={styles.logoHighlight}>.com</Text>
            </Text>
          </View>

          {/* What we do in 25 to 40 Words */}
          <Text style={styles.footerWhatWeDo}>
            leteski is a skill-exchange platform where people teach what they know and learn what they don't — trading skills with each other and earning real money while they teach.
          </Text>

          {/* Social Media Icons: FB, Insta, YouTube, LinkedIn */}
          <View style={styles.footerSocialRow}>
            <TouchableOpacity
              style={styles.footerSocialBtn}
              onPress={() => Linking.openURL(SOCIAL_LINKS.facebook)}
              accessibilityRole="link"
              accessibilityLabel="Visit Leteski on Facebook"
            >
              <Facebook size={18} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.footerSocialBtn}
              onPress={() => Linking.openURL(SOCIAL_LINKS.instagram)}
              accessibilityRole="link"
              accessibilityLabel="Visit Leteski on Instagram"
            >
              <Instagram size={18} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.footerSocialBtn}
              onPress={() => Linking.openURL(SOCIAL_LINKS.linkedin)}
              accessibilityRole="link"
              accessibilityLabel="Visit Leteski on LinkedIn"
            >
              <Linkedin size={18} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.footerSocialBtn}
              onPress={() => Linking.openURL(SOCIAL_LINKS.youtube)}
              accessibilityRole="link"
              accessibilityLabel="Visit Leteski on YouTube"
            >
              <Youtube size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Quick Links Column */}
        <View style={styles.footerNavCol}>
          <Text style={styles.footerNavHeading}>Platform Pages</Text>
          <TouchableOpacity
            onPress={() => router.push('/about')}
            style={styles.footerNavLink}
            accessibilityRole="link"
          >
            <Text style={styles.footerNavLinkText}>About Us</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/blogs')}
            style={styles.footerNavLink}
            accessibilityRole="link"
          >
            <Text style={styles.footerNavLinkText}>Blogs &amp; Guides</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/contact')}
            style={styles.footerNavLink}
            accessibilityRole="link"
          >
            <Text style={styles.footerNavLinkText}>Contact Us</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/privacy')}
            style={styles.footerNavLink}
            accessibilityRole="link"
          >
            <Text style={styles.footerNavLinkText}>Privacy Policy</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/terms')}
            style={styles.footerNavLink}
            accessibilityRole="link"
          >
            <Text style={styles.footerNavLinkText}>Terms of Service</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/help')}
            style={styles.footerNavLink}
            accessibilityRole="link"
          >
            <Text style={styles.footerNavLinkText}>Help &amp; Support</Text>
          </TouchableOpacity>
        </View>

        {/* Core Categories Footer Col */}
        <View style={styles.footerNavCol}>
          <Text style={styles.footerNavHeading}>Core Categories</Text>
          <TouchableOpacity
            onPress={() => router.push('/teach' as any)}
            style={styles.footerNavLink}
            accessibilityRole="link"
          >
            <Text style={styles.footerNavLinkTextHighlight}>
              Teach (Earn &amp; Share)
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/learn' as any)}
            style={styles.footerNavLink}
            accessibilityRole="link"
          >
            <Text style={styles.footerNavLinkTextHighlight}>
              Learn (Explore Skills)
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/swap' as any)}
            style={styles.footerNavLink}
            accessibilityRole="link"
          >
            <Text style={styles.footerNavLinkTextHighlight}>
              Swap (Skill Exchange)
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/learn' as any)}
            style={styles.footerNavLink}
            accessibilityRole="link"
          >
            <Text style={styles.footerNavLinkText}>Technology &amp; Web Dev</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/learn' as any)}
            style={styles.footerNavLink}
            accessibilityRole="link"
          >
            <Text style={styles.footerNavLinkText}>UI/UX Design Systems</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/learn' as any)}
            style={styles.footerNavLink}
            accessibilityRole="link"
          >
            <Text style={styles.footerNavLinkText}>Languages &amp; Linguistics</Text>
          </TouchableOpacity>
        </View>

        {/* App / Web Access Col */}
        <View style={styles.footerNavCol}>
          <Text style={styles.footerNavHeading}>Get Started</Text>
          <TouchableOpacity
            onPress={handleLoginPress}
            style={styles.footerNavLink}
            accessibilityRole="link"
          >
            <Text style={styles.footerNavLinkTextHighlight}>
              Sign In to Leteski
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleSignUpPress}
            style={styles.footerNavLink}
            accessibilityRole="link"
          >
            <Text style={styles.footerNavLinkText}>Create Account</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleExploreSkillsPress}
            style={styles.footerNavLink}
            accessibilityRole="link"
          >
            <Text style={styles.footerNavLinkText}>Explore Community</Text>
          </TouchableOpacity>
          <PlayStoreButton variant="footer" />
        </View>
      </View>

      {/* Copyright bar */}
      <View style={styles.footerBottomBar}>
        <Text style={styles.footerCopyrightText}>
          © 2026 Leteski. All rights reserved. • Powered by Gizmoverse Private Limited
        </Text>
        <View style={styles.footerLegalLinks}>
          <TouchableOpacity
            onPress={() => router.push('/privacy')}
            accessibilityRole="link"
          >
            <Text style={styles.footerLegalText}>Privacy</Text>
          </TouchableOpacity>
          <Text style={styles.footerLegalDot}>•</Text>
          <TouchableOpacity
            onPress={() => router.push('/terms')}
            accessibilityRole="link"
          >
            <Text style={styles.footerLegalText}>Terms</Text>
          </TouchableOpacity>
          <Text style={styles.footerLegalDot}>•</Text>
          <TouchableOpacity
            onPress={() => router.push('/contact')}
            accessibilityRole="link"
          >
            <Text style={styles.footerLegalText}>Support</Text>
          </TouchableOpacity>
        </View>
      </View>
    </>
  );

  if (Platform.OS === 'web') {
    return <footer style={footerHtmlStyle}>{content}</footer>;
  }

  return <View style={styles.nativeFooter}>{content}</View>;
}

const footerHtmlStyle: React.CSSProperties = {
  backgroundColor: '#0F172A',
  width: '100%',
  marginTop: 60,
  contentVisibility: 'auto' as any,
  containIntrinsicSize: '1px 500px' as any,
};

const styles = StyleSheet.create({
  nativeFooter: {
    backgroundColor: '#0F172A',
    width: '100%',
    marginTop: 60,
  },
  footerInner: {
    maxWidth: 1240,
    marginHorizontal: 'auto',
    paddingHorizontal: 20,
    paddingTop: 56,
    paddingBottom: 40,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 40,
    justifyContent: 'space-between',
  },
  footerMainCol: {
    flex: 2,
    minWidth: 280,
  },
  footerLogoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  footerLogoImageWrapper: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  footerLogoImage: {
    width: 36,
    height: 36,
    borderRadius: 8,
  },
  footerLogoText: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  logoHighlight: {
    color: '#6366F1',
  },
  footerWhatWeDo: {
    fontSize: 14,
    color: '#94A3B8',
    lineHeight: 22,
    maxWidth: 380,
    marginBottom: 20,
  },
  footerSocialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  footerSocialBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerNavCol: {
    flex: 1,
    minWidth: 160,
  },
  footerNavHeading: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 16,
    letterSpacing: 0.5,
  },
  footerNavLink: {
    paddingVertical: 6,
  },
  footerNavLinkText: {
    fontSize: 13,
    color: '#94A3B8',
  },
  footerNavLinkTextHighlight: {
    fontSize: 13,
    color: '#818CF8',
    fontWeight: '700',
  },
  footerBottomBar: {
    maxWidth: 1240,
    marginHorizontal: 'auto',
    paddingHorizontal: 20,
    paddingVertical: 24,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 16,
    width: '100%',
  },
  footerCopyrightText: {
    fontSize: 12,
    color: '#64748B',
  },
  footerLegalLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  footerLegalText: {
    fontSize: 12,
    color: '#94A3B8',
  },
  footerLegalDot: {
    color: '#475569',
  },
});
