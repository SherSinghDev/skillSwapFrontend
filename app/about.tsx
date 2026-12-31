import { useMemo } from 'react';
import { StyleSheet, Text, View, ScrollView, useWindowDimensions, TouchableOpacity, Platform } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Heart,
  Globe,
  Target,
  Sparkles,
  Users,
  Shield,
  Zap,
  TrendingUp,
} from 'lucide-react-native';
import Colors from '@/constants/colors';
import { PageBreadcrumb } from '@/components/web/PageBreadcrumb';
import { PageInternalLinks } from '@/components/web/PageInternalLinks';

interface ValueItem {
  icon: React.ReactNode;
  title: string;
  description: string;
}

const VALUES: ValueItem[] = [
  {
    icon: <Heart size={24} color={Colors.light.error} />,
    title: 'Community First',
    description:
      'We believe knowledge grows when shared. Our platform is built on the principle that everyone has something valuable to teach and something new to learn.',
  },
  {
    icon: <Globe size={24} color={Colors.light.secondary} />,
    title: 'Accessible to All',
    description:
      "Learning shouldn't be limited by money. Leteski makes education accessible through skill exchange — share your skills, not your wallet.",
  },
  {
    icon: <Shield size={24} color={Colors.light.primary} />,
    title: 'Trust & Safety',
    description:
      'We prioritize user safety through identity verification, trust scores, and a robust review system. Every interaction should be secure and respectful.',
  },
  {
    icon: <Target size={24} color={Colors.light.accent} />,
    title: 'Quality Learning',
    description:
      'We\'re committed to facilitating meaningful skill exchanges. Our matching algorithm connects you with the best partners based on compatibility and goals.',
  },
];

const STATS = [
  { value: 'Growing', label: 'Active Learners', icon: <Users size={20} color={Colors.light.primary} /> },
  { value: 'Diverse', label: 'Skill Categories', icon: <Sparkles size={20} color={Colors.light.accent} /> },
  { value: 'High', label: 'Satisfaction Rate', icon: <TrendingUp size={20} color={Colors.light.secondary} /> },
];

const ABOUT_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "CreativeWork",
  "@id": "https://leteski.com/#creativework",
  "name": "About LETESKI - Learn. Teach. Exchange.",
  "url": "https://leteski.com/",
  "description": "LETESKI is a hybrid skill-exchange platform that brings people together to share knowledge, exchange skills and learn from one another. Members can participate in peer-to-peer skill exchanges without money and also access paid classes and learning opportunities. The platform supports knowledge sharing, teaching, personal development and community-based learning.",
  "inLanguage": "en-IN",
  "creator": {
    "@id": "https://leteski.com/#organization"
  },
  "publisher": {
    "@id": "https://leteski.com/#organization"
  },
  "about": {
    "@id": "https://leteski.com/#organization"
  },
  "mainEntityOfPage": {
    "@id": "https://leteski.com/#webpage"
  },
  "keywords": [
    "LETESKI",
    "Skill Exchange",
    "Learn and Teach",
    "Knowledge Sharing",
    "Peer-to-Peer Learning",
    "Online Learning",
    "Skill Development",
    "Hybrid Learning Platform"
  ],
  "learningResourceType": [
    "Skill Exchange Platform",
    "Online Learning",
    "Peer-to-Peer Education"
  ]
};

const WebH1 = ({ style, children, ...props }: any) => {
  if (Platform.OS === 'web') {
    const flat = StyleSheet.flatten(style) || {};
    return (
      // @ts-ignore
      <h1 style={{ margin: 0, fontFamily: 'inherit', ...flat }} {...props}>
        {children}
      </h1>
    );
  }
  return (
    <Text style={style} accessibilityRole="header" {...props}>
      {children}
    </Text>
  );
};

const WebH2 = ({ style, children, ...props }: any) => {
  if (Platform.OS === 'web') {
    const flat = StyleSheet.flatten(style) || {};
    return (
      // @ts-ignore
      <h2 style={{ margin: 0, fontFamily: 'inherit', ...flat }} {...props}>
        {children}
      </h2>
    );
  }
  return (
    <Text style={style} accessibilityRole="header" {...props}>
      {children}
    </Text>
  );
};

const WebH3 = ({ style, children, ...props }: any) => {
  if (Platform.OS === 'web') {
    const flat = StyleSheet.flatten(style) || {};
    return (
      // @ts-ignore
      <h3 style={{ margin: 0, fontFamily: 'inherit', ...flat }} {...props}>
        {children}
      </h3>
    );
  }
  return (
    <Text style={style} accessibilityRole="header" {...props}>
      {children}
    </Text>
  );
};

export default function AboutScreen() {
  const { width: rawWindowWidth } = useWindowDimensions();
  const windowWidth = rawWindowWidth > 0 ? rawWindowWidth : 1280;
  const isSmallScreen = windowWidth < 600;
  const styles = useMemo(() => createStyles(isSmallScreen), [isSmallScreen]);
  return (
    <View style={styles.container}>
      <Head>
        <title>About Us | Leteski – Learn, Teach &amp; Exchange Skills</title>
        <meta
          name="description"
          content="Discover Leteski's mission to make learning accessible through skill exchange. Connect with people, share your knowledge, teach and learn new skills."
        />
        <link rel="canonical" href="https://leteski.com/about" />
        <meta property="og:title" content="About Us | Leteski – Learn, Teach &amp; Exchange Skills" />
        <meta
          property="og:description"
          content="Discover Leteski's mission to make learning accessible through skill exchange. Connect with people, share your knowledge, teach and learn new skills."
        />
        <meta property="og:url" content="https://leteski.com/about" />
        <meta name="twitter:title" content="About Us | Leteski – Learn, Teach &amp; Exchange Skills" />
        <meta
          name="twitter:description"
          content="Discover Leteski's mission to make learning accessible through skill exchange. Connect with people, share your knowledge, teach and learn new skills."
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(ABOUT_SCHEMA) }}
        />
      </Head>
      <Stack.Screen options={{ title: 'About Us' }} />
      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <LinearGradient
          colors={[Colors.light.primary, Colors.light.primaryLight]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.header}
        >
          <Heart size={48} color="#FFFFFF" fill="#FFFFFF" />
          <WebH1 style={styles.headerTitle}>About Leteski</WebH1>
          <Text style={styles.headerSubtitle}>
            Building a world where knowledge knows no boundaries
          </Text>
        </LinearGradient>

        <View style={styles.content}>
          <PageBreadcrumb currentPageTitle="About Us" />

          <View style={styles.missionCard}>
            <WebH2 style={[styles.missionTitle, { marginTop: 0 }]}>About Us</WebH2>
            <Text style={styles.missionText}>
              Leteski is an online platform, available on the website &amp; Mobile Application. It is available on the Play Store for Android users and for iOS devices as well. The platform is not only for teachers. But also for students, for learning new skills &amp; teaching skills. As we all know there are various platforms for learning skills, but almost every platform has paid courses. But on Leteski, if you are a learner and have any other skill. It is like a diamond, because the person who will teach you also wants to learn some new skill. Sometimes, the skill you have is needed by someone, or someone wants to learn it. So, in this scenario, you both do not have to pay fees. Because you are also teaching some skill to the specific person from whom you are learning. Additionally, if you only want to learn, you can. And if you only want to teach, you can. No problem in any case.
            </Text>

            <WebH2 style={[styles.missionTitle, { marginTop: 22 }]}>Our Story – Why Leteski Was Created</WebH2>
            <Text style={styles.missionText}>
              There are 2 to 3 reasons behind creating Leteski. The first one is that there are a lot of people all across the world who want to earn more besides their salary, like a side income. By teaching on the platform, you can earn real money; it works as a side income. Teaching does not mean a particular subject; it means the skills you have. You can teach others as well and charge any amount you want as a fee.
            </Text>

            <WebH2 style={[styles.missionTitle, { marginTop: 22 }]}>What Makes Leteski Different?</WebH2>
            <Text style={styles.missionText}>
              You can learn new skills on the platform. Not only can you learn skills in exchange for money, but by teaching while learning on the same platform, you can teach as well. For example: if person &quot;A&quot; knows Chinese very well and has a professional degree in the particular language, he can teach that language on the platform. But &quot;A&quot; has to learn cooking; he can also learn cooking on the same platform.
            </Text>
            <Text style={[styles.missionText, { marginTop: 12 }]}>
              The second one is very unique; I am talking about the swap feature. In it, you have a skill and want to learn a new skill, and someone else on Leteski wants to learn the skills you have. And you want to learn a new skill he has. In this scenario, you both can learn and teach each other, and no money is needed. Because you are also teaching the particular person from whom you are learning.
            </Text>
          </View>

          <View style={styles.missionCard}>
            <Zap size={28} color={Colors.light.primary} />
            <WebH2 style={styles.missionTitle}>Our Mission</WebH2>
            <Text style={styles.missionText}>
              Leteski was born from a simple idea: everyone has something to teach and
              something to learn. We're breaking down the barriers of traditional education by
              creating a community where knowledge flows freely between people — no money
              required, just a willingness to share and grow together.
            </Text>
          </View>

          <View style={styles.statsRow}>
            {STATS.map((stat, index) => (
              <View key={index} style={styles.statCard}>
                <View style={styles.statIcon}>{stat.icon}</View>
                <Text style={styles.statValue}>{stat.value}</Text>
                <Text style={styles.statLabel}>{stat.label}</Text>
              </View>
            ))}
          </View>

          <View style={styles.section}>
            <WebH2 style={styles.sectionTitle}>Our Story</WebH2>
            <View style={styles.storyCard}>
              <Text style={styles.storyText}>
                Leteski started in 2024 when a group of passionate learners realized that
                the best education often happens person-to-person. Traditional learning
                platforms charge high fees, while so many talented people are eager to share
                their skills in exchange for learning something new.
              </Text>
              <Text style={styles.storyText}>
                We built this platform to connect those dots — to create a marketplace where
                the currency is knowledge itself. Whether you're a master guitarist wanting to
                learn photography, or a coding expert hoping to pick up a new language,
                Leteski makes it happen.
              </Text>
              <Text style={styles.storyText}>
                Today, we're proud to facilitate skill exchanges across the globe, proving
                that the best things in life — like learning — really can be free.
              </Text>
            </View>
          </View>

          <View style={styles.section}>
            <WebH2 style={styles.sectionTitle}>Our Values</WebH2>
            <View style={styles.valuesList}>
              {VALUES.map((item, index) => (
                <View key={index} style={styles.valueCard}>
                  <View style={styles.valueIcon}>{item.icon}</View>
                  <View style={styles.valueContent}>
                    <WebH3 style={styles.valueTitle}>{item.title}</WebH3>
                    <Text style={styles.valueDescription}>{item.description}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <WebH2 style={styles.sectionTitle}>How It Works</WebH2>
            <View style={styles.stepsList}>
              <View style={styles.stepCard}>
                <View style={styles.stepNumber}>
                  <Text style={styles.stepNumberText}>1</Text>
                </View>
                <View style={styles.stepContent}>
                  <WebH3 style={styles.stepTitle}>Create Your Profile</WebH3>
                  <Text style={styles.stepDescription}>
                    List the skills you can teach and the ones you want to learn. Build trust
                    by verifying your identity and adding details about your expertise.
                  </Text>
                </View>
              </View>
              <View style={styles.stepCard}>
                <View style={styles.stepNumber}>
                  <Text style={styles.stepNumberText}>2</Text>
                </View>
                <View style={styles.stepContent}>
                  <WebH3 style={styles.stepTitle}>Find Your Match</WebH3>
                  <Text style={styles.stepDescription}>
                    Browse skills in the Explore tab or get personalized match
                    recommendations. Find people who want to learn what you know and can teach
                    what you want.
                  </Text>
                </View>
              </View>
              <View style={styles.stepCard}>
                <View style={styles.stepNumber}>
                  <Text style={styles.stepNumberText}>3</Text>
                </View>
                <View style={styles.stepContent}>
                  <WebH3 style={styles.stepTitle}>Exchange &amp; Learn</WebH3>
                  <Text style={styles.stepDescription}>
                    Send an exchange request, schedule a session, and start learning from each
                    other. Use our built-in video calls or meet in person — it's up to you.
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.closingCard}>
            <Heart size={24} color={Colors.light.error} fill={Colors.light.error} />
            <Text style={styles.closingText}>
              Thank you for being part of the Leteski community. Together, we're making
              learning accessible, personal, and free.
            </Text>
          </View>

          <PageInternalLinks currentPage="about" />

          <View style={styles.companyInfoCard}>
            <Text style={styles.companyNameText}>Gizmoverse Private Limited</Text>
            <Text style={styles.companyProductText}>Leteski is a product of Gizmoverse Private Limited</Text>
          </View>

          <View style={styles.bottomSpacer} />
        </View>
      </ScrollView>
    </View>
  );
}

const createStyles = (isSmallScreen: boolean) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.backgroundSecondary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  header: {
    alignItems: 'center',
    paddingTop: isSmallScreen ? 24 : 40,
    paddingBottom: isSmallScreen ? 20 : 32,
    paddingHorizontal: isSmallScreen ? 16 : 24,
  },
  headerTitle: {
    fontSize: isSmallScreen ? 20 : 26,
    fontWeight: '800' as const,
    color: '#FFFFFF',
    marginTop: isSmallScreen ? 10 : 16,
    marginBottom: isSmallScreen ? 4 : 8,
  },
  headerSubtitle: {
    fontSize: isSmallScreen ? 12.5 : 15,
    color: 'rgba(255,255,255,0.85)',
    textAlign: 'center',
    lineHeight: isSmallScreen ? 17 : 22,
  },
  content: {
    marginTop: isSmallScreen ? -14 : -20,
    backgroundColor: Colors.light.backgroundSecondary,
    borderTopLeftRadius: isSmallScreen ? 16 : 24,
    borderTopRightRadius: isSmallScreen ? 16 : 24,
    paddingTop: isSmallScreen ? 16 : 24,
    paddingHorizontal: isSmallScreen ? 12 : 20,
  },
  missionCard: {
    backgroundColor: Colors.light.card,
    padding: isSmallScreen ? 14 : 24,
    borderRadius: isSmallScreen ? 14 : 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
    shadowColor: Colors.light.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
    marginBottom: isSmallScreen ? 16 : 24,
  },
  missionTitle: {
    fontSize: isSmallScreen ? 16 : 20,
    fontWeight: '800' as const,
    color: Colors.light.text,
    marginTop: isSmallScreen ? 8 : 12,
    marginBottom: isSmallScreen ? 8 : 12,
  },
  missionText: {
    fontSize: isSmallScreen ? 12.5 : 15,
    lineHeight: isSmallScreen ? 18 : 24,
    color: Colors.light.textSecondary,
    textAlign: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    gap: isSmallScreen ? 8 : 12,
    marginBottom: isSmallScreen ? 18 : 28,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.light.card,
    padding: isSmallScreen ? 10 : 16,
    borderRadius: isSmallScreen ? 12 : 16,
    alignItems: 'center',
    gap: isSmallScreen ? 6 : 8,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
    shadowColor: Colors.light.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  statIcon: {
    width: isSmallScreen ? 32 : 40,
    height: isSmallScreen ? 32 : 40,
    borderRadius: isSmallScreen ? 16 : 20,
    backgroundColor: Colors.light.backgroundTertiary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {
    fontSize: isSmallScreen ? 15 : 20,
    fontWeight: '800' as const,
    color: Colors.light.text,
  },
  statLabel: {
    fontSize: isSmallScreen ? 9.5 : 11,
    fontWeight: '600' as const,
    color: Colors.light.textTertiary,
    textAlign: 'center',
  },
  section: {
    marginBottom: isSmallScreen ? 18 : 28,
  },
  sectionTitle: {
    fontSize: isSmallScreen ? 16 : 20,
    fontWeight: '700' as const,
    color: Colors.light.text,
    marginBottom: isSmallScreen ? 10 : 16,
  },
  storyCard: {
    backgroundColor: Colors.light.card,
    padding: isSmallScreen ? 12 : 20,
    borderRadius: isSmallScreen ? 12 : 16,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
    gap: isSmallScreen ? 10 : 16,
  },
  storyText: {
    fontSize: isSmallScreen ? 12 : 15,
    lineHeight: isSmallScreen ? 18 : 24,
    color: Colors.light.textSecondary,
  },
  valuesList: {
    gap: isSmallScreen ? 8 : 12,
  },
  valueCard: {
    flexDirection: 'row',
    backgroundColor: Colors.light.card,
    padding: isSmallScreen ? 12 : 18,
    borderRadius: isSmallScreen ? 12 : 16,
    gap: isSmallScreen ? 10 : 14,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
    shadowColor: Colors.light.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  valueIcon: {
    width: isSmallScreen ? 36 : 48,
    height: isSmallScreen ? 36 : 48,
    borderRadius: isSmallScreen ? 10 : 14,
    backgroundColor: Colors.light.backgroundTertiary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  valueContent: {
    flex: 1,
  },
  valueTitle: {
    fontSize: isSmallScreen ? 13.5 : 16,
    fontWeight: '700' as const,
    color: Colors.light.text,
    marginBottom: 4,
  },
  valueDescription: {
    fontSize: isSmallScreen ? 11.5 : 14,
    lineHeight: isSmallScreen ? 16 : 21,
    color: Colors.light.textSecondary,
  },
  stepsList: {
    gap: isSmallScreen ? 8 : 12,
  },
  stepCard: {
    flexDirection: 'row',
    backgroundColor: Colors.light.card,
    padding: isSmallScreen ? 12 : 18,
    borderRadius: isSmallScreen ? 12 : 16,
    gap: isSmallScreen ? 10 : 14,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
    shadowColor: Colors.light.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  stepNumber: {
    width: isSmallScreen ? 28 : 36,
    height: isSmallScreen ? 28 : 36,
    borderRadius: isSmallScreen ? 14 : 18,
    backgroundColor: Colors.light.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: {
    fontSize: isSmallScreen ? 13 : 16,
    fontWeight: '800' as const,
    color: '#FFFFFF',
  },
  stepContent: {
    flex: 1,
  },
  stepTitle: {
    fontSize: isSmallScreen ? 13.5 : 16,
    fontWeight: '700' as const,
    color: Colors.light.text,
    marginBottom: 4,
  },
  stepDescription: {
    fontSize: isSmallScreen ? 11.5 : 14,
    lineHeight: isSmallScreen ? 16 : 21,
    color: Colors.light.textSecondary,
  },
  closingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.light.card,
    padding: isSmallScreen ? 12 : 20,
    borderRadius: isSmallScreen ? 12 : 16,
    gap: isSmallScreen ? 8 : 12,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
  },
  closingText: {
    flex: 1,
    fontSize: isSmallScreen ? 11.5 : 14,
    lineHeight: isSmallScreen ? 17 : 22,
    color: Colors.light.textSecondary,
    fontWeight: '500' as const,
  },
  companyInfoCard: {
    marginTop: isSmallScreen ? 14 : 20,
    padding: isSmallScreen ? 12 : 16,
    borderRadius: isSmallScreen ? 12 : 16,
    backgroundColor: Colors.light.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
    gap: 4,
  },
  companyNameText: {
    fontSize: isSmallScreen ? 12.5 : 14,
    fontWeight: '700' as const,
    color: Colors.light.text,
  },
  companyProductText: {
    fontSize: isSmallScreen ? 11 : 12,
    color: Colors.light.textSecondary,
    textAlign: 'center',
  },
  bottomSpacer: {
    height: 40,
  },
});
