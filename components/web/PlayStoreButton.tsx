import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View, Linking } from 'react-native';
import Svg, { Path } from 'react-native-svg';

export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.leteski_community';

function GooglePlayIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M3.609 1.814L13.792 12 3.61 22.186a2.37 2.37 0 0 1-.485-1.445V3.26c0-.553.184-1.066.484-1.446z" fill="#00D2FF" />
      <Path d="M17.204 8.588L13.792 12l3.412 3.412 3.854-2.186c.77-.437.77-1.415 0-1.852l-3.854-2.186z" fill="#FFBC00" />
      <Path d="M3.609 22.186L13.792 12l3.412 3.412-12.01 6.814c-.607.344-1.26.262-1.585-.04z" fill="#FF3A44" />
      <Path d="M3.609 1.814c.325-.302.978-.384 1.585-.04l12.01 6.814L13.792 12 3.609 1.814z" fill="#00F076" />
    </Svg>
  );
}

interface PlayStoreButtonProps {
  variant?: 'header' | 'footer' | 'mobileMenu';
  compact?: boolean;
  onPressAfter?: () => void;
}

/**
 * Website-only Play Store download button/badge for headers and footers.
 */
export function PlayStoreButton({
  variant = 'header',
  compact = false,
  onPressAfter,
}: PlayStoreButtonProps) {
  const handlePress = () => {
    Linking.openURL(PLAY_STORE_URL);
    if (onPressAfter) onPressAfter();
  };

  if (variant === 'footer') {
    return (
      <TouchableOpacity
        style={styles.footerBadge}
        onPress={handlePress}
        activeOpacity={0.85}
        accessibilityRole="link"
        accessibilityLabel="Get Leteski on Google Play"
      >
        <GooglePlayIcon size={24} />
        <View>
          <Text style={styles.footerBadgeSub}>GET IT ON</Text>
          <Text style={styles.footerBadgeTitle}>Google Play</Text>
        </View>
      </TouchableOpacity>
    );
  }

  if (variant === 'mobileMenu') {
    return (
      <TouchableOpacity
        style={styles.mobileMenuBtn}
        onPress={handlePress}
        activeOpacity={0.85}
        accessibilityRole="link"
        accessibilityLabel="Download Leteski on Google Play"
      >
        <GooglePlayIcon size={18} />
        <Text style={styles.mobileMenuBtnText}>Get App on Play Store</Text>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      style={[styles.headerBtn, compact && styles.headerBtnCompact]}
      onPress={handlePress}
      activeOpacity={0.85}
      accessibilityRole="link"
      accessibilityLabel="Get Leteski Android App on Google Play"
    >
      <GooglePlayIcon size={compact ? 14 : 16} />
      <Text style={[styles.headerBtnText, compact && styles.headerBtnTextCompact]}>
        {compact ? 'App' : 'Get App'}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  headerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 13,
    borderRadius: 9,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  headerBtnCompact: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    gap: 4,
    borderRadius: 8,
  },
  headerBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  headerBtnTextCompact: {
    fontSize: 11.5,
  },
  footerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    marginTop: 12,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#0B1120',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    alignSelf: 'flex-start',
  },
  footerBadgeSub: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#CBD5E1',
    letterSpacing: 0.8,
  },
  footerBadgeTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: -1,
  },
  mobileMenuBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: '#0F172A',
    marginTop: 8,
  },
  mobileMenuBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
