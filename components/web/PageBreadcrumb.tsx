import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { Home, ChevronRight } from 'lucide-react-native';
import Colors from '@/constants/colors';

interface PageBreadcrumbProps {
  currentPageTitle: string;
}

export function PageBreadcrumb({ currentPageTitle }: PageBreadcrumbProps) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isSmallScreen = width < 600;

  return (
    <View style={[styles.container, isSmallScreen && styles.containerSmall]}>
      <TouchableOpacity
        onPress={() => router.push('/' as any)}
        style={styles.crumbLink}
        activeOpacity={0.7}
        accessibilityRole="link"
        accessibilityLabel="Navigate to Home Page"
      >
        <Home size={14} color={Colors.light.primary} />
        <Text style={styles.homeText}>Home</Text>
      </TouchableOpacity>
      <ChevronRight size={13} color={Colors.light.textTertiary} />
      <Text style={styles.currentText} numberOfLines={1}>
        {currentPageTitle}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.light.card,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
    marginBottom: 20,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  containerSmall: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 16,
  },
  crumbLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  homeText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.light.primary,
  },
  currentText: {
    fontSize: 13,
    fontWeight: '500',
    color: Colors.light.textSecondary,
  },
});
