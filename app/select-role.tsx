import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GraduationCap, BookOpen, ArrowLeftRight, ArrowRight, Sparkles } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Colors from '@/constants/colors';
import { useCurrentUser } from '@/providers/current-user';
import type { OnboardingRole } from '@/types';

const ROLE_OPTIONS: {
  role: OnboardingRole;
  title: string;
  subtitle: string;
  icon: any;
  color: string;
  bg: string;
}[] = [
  {
    role: 'teacher',
    title: 'Teacher',
    subtitle: 'Manage your skills, host live classes, and track your earnings & payouts.',
    icon: GraduationCap,
    color: '#4F46E5',
    bg: '#EEF2FF',
  },
  {
    role: 'learner',
    title: 'Learner',
    subtitle: 'Discover verified teachers, book 1-on-1 sessions, and join live group classes.',
    icon: BookOpen,
    color: '#059669',
    bg: '#ECFDF5',
  },
  {
    role: 'swap',
    title: 'Skill Exchanger',
    subtitle: 'Trade what you know for what you want to learn — peer-to-peer without money.',
    icon: ArrowLeftRight,
    color: '#D97706',
    bg: '#FFFBEB',
  },
];

export default function SelectRoleScreen() {
  const router = useRouter();
  const { currentUser, activeRole, setActiveRole } = useCurrentUser();
  const [selected, setSelected] = useState<OnboardingRole>(activeRole || 'teacher');
  const [saving, setSaving] = useState(false);

  const firstName = currentUser?.name ? currentUser.name.split(' ')[0] : 'there';

  const handleContinue = async () => {
    setSaving(true);
    try {
      await setActiveRole(selected);
      router.replace('/(tabs)/home' as any);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { maxWidth: 960, width: '100%', alignSelf: 'center', paddingHorizontal: 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          <View style={styles.badge}>
            <Sparkles size={14} color="#4F46E5" />
            <Text style={styles.badgeText}>Choose Your Workspace</Text>
          </View>

          <Text style={styles.title}>Hi {firstName}, how would you like to use Leteski today?</Text>
          <Text style={styles.subtitle}>
            Select a role to customize your dashboard and navigation. You can switch roles anytime.
          </Text>

          <View style={styles.cardsWrap}>
            {ROLE_OPTIONS.map((item) => {
              const Icon = item.icon;
              const isSelected = selected === item.role;
              return (
                <TouchableOpacity
                  key={item.role}
                  style={[
                    styles.card,
                    isSelected && { borderColor: item.color, backgroundColor: '#FFFFFF', borderWidth: 2 },
                  ]}
                  onPress={() => setSelected(item.role)}
                  activeOpacity={0.85}
                >
                  <View style={[styles.iconWrap, { backgroundColor: item.bg }]}>
                    <Icon size={24} color={item.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{item.title}</Text>
                    <Text style={styles.cardSub}>{item.subtitle}</Text>
                  </View>
                  <View
                    style={[
                      styles.radioOuter,
                      isSelected && { borderColor: item.color },
                    ]}
                  >
                    {isSelected && <View style={[styles.radioInner, { backgroundColor: item.color }]} />}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity
            style={styles.continueBtn}
            onPress={handleContinue}
            disabled={saving}
            activeOpacity={0.88}
          >
            <LinearGradient
              colors={[Colors.light.primary, Colors.light.primaryLight]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.continueGrad}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Text style={styles.continueText}>Enter App</Text>
                  <ArrowRight size={18} color="#FFFFFF" />
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  container: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 14,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4F46E5',
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 33,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14.5,
    color: '#64748B',
    lineHeight: 21,
    marginBottom: 24,
  },
  cardsWrap: {
    gap: 12,
    marginBottom: 24,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 16,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 3,
  },
  cardSub: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 18,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  continueBtn: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  continueGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
  },
  continueText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '700',
  },
});
