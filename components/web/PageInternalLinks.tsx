import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Home,
  ArrowRight,
  ArrowLeftRight,
  GraduationCap,
  BookOpen,
  HelpCircle,
  Info,
  Mail,
  FileText,
  ShieldCheck,
} from 'lucide-react-native';
import Colors from '@/constants/colors';

export type PageKey =
  | 'home'
  | 'about'
  | 'help'
  | 'contact'
  | 'terms'
  | 'privacy'
  | 'teach'
  | 'learn'
  | 'swap';

interface InternalLinkItem {
  key: PageKey;
  path: string;
  title: string;
  description: string;
  icon: (color: string, size: number) => React.ReactNode;
  badge?: string;
}

const ALL_INTERNAL_LINKS: InternalLinkItem[] = [
  {
    key: 'home',
    path: '/',
    title: 'Home Page',
    description: 'Explore skill categories, discover peer learners, and start swapping knowledge.',
    icon: (color, size) => <Home size={size} color={color} />,
    badge: 'Hub',
  },
  {
    key: 'swap',
    path: '/swap',
    title: 'Skill Swap Marketplace',
    description: 'Exchange skills, not money. Learn together with 1-on-1 skill exchange.',
    icon: (color, size) => <ArrowLeftRight size={size} color={color} />,
    badge: 'Popular',
  },
  {
    key: 'teach',
    path: '/teach',
    title: 'Teach on Leteski',
    description: 'Make a living teaching online and share your expertise with global learners.',
    icon: (color, size) => <GraduationCap size={size} color={color} />,
  },
  {
    key: 'learn',
    path: '/learn',
    title: 'Learn Skills',
    description: 'Master programming, languages, sports, arts, and physical education.',
    icon: (color, size) => <BookOpen size={size} color={color} />,
  },
  {
    key: 'about',
    path: '/about',
    title: 'About Leteski',
    description: 'Learn about our mission to make skill education accessible and free.',
    icon: (color, size) => <Info size={size} color={color} />,
  },
  {
    key: 'help',
    path: '/help',
    title: 'Help Center & FAQs',
    description: 'Find answers on scheduling, credits, trust scores, and platform safety.',
    icon: (color, size) => <HelpCircle size={size} color={color} />,
  },
  {
    key: 'contact',
    path: '/contact',
    title: 'Contact Support',
    description: 'Reach our dedicated support team for inquiries, bug reports, and assistance.',
    icon: (color, size) => <Mail size={size} color={color} />,
  },
  {
    key: 'terms',
    path: '/terms',
    title: 'Terms & Conditions',
    description: 'Review rules, guidelines, and user responsibilities on Leteski.',
    icon: (color, size) => <FileText size={size} color={color} />,
  },
  {
    key: 'privacy',
    path: '/privacy',
    title: 'Privacy Policy',
    description: 'Understand how we protect your personal data and respect your privacy.',
    icon: (color, size) => <ShieldCheck size={size} color={color} />,
  },
];

interface PageInternalLinksProps {
  currentPage: PageKey;
}

export function PageInternalLinks({ currentPage }: PageInternalLinksProps) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isSmallScreen = width < 600;

  // Filter out current page so user sees relevant navigation destinations
  const links = ALL_INTERNAL_LINKS.filter((item) => item.key !== currentPage);

  return (
    <View style={styles.container}>
      <View style={styles.compactRow}>
        {links.map((item) => (
          <TouchableOpacity
            key={item.key}
            style={styles.compactLinkPill}
            onPress={() => router.push(item.path as any)}
            activeOpacity={0.75}
            accessibilityRole="link"
            accessibilityLabel={`Navigate to ${item.title}`}
          >
            {item.icon(Colors.light.primary, 14)}
            <Text style={styles.compactLinkText}>{item.title}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 28,
    marginBottom: 8,
  },
  compactRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  compactLinkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  compactLinkText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.light.text,
  },
  headerGroup: {
    marginBottom: 16,
  },
  heading: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.light.text,
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  headingSmall: {
    fontSize: 17,
  },
  subheading: {
    fontSize: 13,
    color: Colors.light.textSecondary,
    lineHeight: 18,
  },
  homeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.light.primary,
    borderRadius: 14,
    padding: 16,
    marginBottom: 18,
    shadowColor: Colors.light.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
    flexWrap: 'wrap',
    gap: 12,
  },
  homeBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    minWidth: 220,
  },
  homeIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeBannerText: {
    flex: 1,
  },
  homeBannerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  homeBannerDesc: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.9)',
    lineHeight: 16,
  },
  homeBannerAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  homeBannerBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  card: {
    width: '48.5%',
    backgroundColor: Colors.light.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
    shadowColor: Colors.light.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cardSmall: {
    width: '100%',
    padding: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  cardIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: Colors.light.backgroundTertiary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.light.primary,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.light.text,
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 12,
    color: Colors.light.textSecondary,
    lineHeight: 16,
    marginBottom: 10,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cardFooterLink: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.light.primary,
  },
});
