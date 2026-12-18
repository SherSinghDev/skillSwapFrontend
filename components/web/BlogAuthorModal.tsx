import React from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  Linking,
  useWindowDimensions,
} from 'react-native';
import {
  X,
  GraduationCap,
  Briefcase,
  Sparkles,
  BookOpen,
  Target,
  Globe,
  ExternalLink,
  Award,
  Youtube,
  Instagram,
  Facebook,
} from 'lucide-react-native';
import UserAvatar from '@/components/UserAvatar';
import { DEFAULT_MOCK_AVATAR } from '@/lib/resolveImageUrl';

export interface BlogAuthorInfo {
  name: string;
  role: string;
  avatar: string;
}

interface BlogAuthorModalProps {
  visible: boolean;
  author: BlogAuthorInfo | null;
  onClose: () => void;
}

const SHASHWAT_DATA = {
  heading: 'About Shashwat Alang',
  tagline:
    'Multi-Disciplinary Analyst | SEO Analyst | Independent Content Writer | Digital Content Creator',
  bioParagraphs: [
    'Shashwat Alang is a multi-disciplinary analyst, SEO professional, and independent content writer with over four years of experience in digital fields. His professional interests include Search Engine Optimization (SEO), content writing, digital marketing, social media growth, and research.',
    'He has a Bachelor of Computer Applications (BCA) degree and more than three years of experience in SEO, along with over one year of social media experience. Beyond his professional work, he has a strong personal interest in dream interpretation and symbolism.',
    'Shashwat believes in exploring subjects from their roots, researching their history, origins, evolution, and important contributors before sharing knowledge. His mission is to make information accessible worldwide and encourage people to learn something new every day.',
  ],
  additionalInterests: [
    'Dream Interpretation Research',
    'Social Media',
    'Digital Marketing',
    'Knowledge Sharing',
  ],
  qualifications: [
    'Higher Secondary Education (12th Pass).',
    'Bachelor of Computer Applications (BCA).',
  ],
  experienceRows: [
    { field: 'Overall professional experience', experience: '4+ years' },
    { field: 'SEO', experience: '3+ years' },
    { field: 'Social Media', experience: '1+ year' },
    { field: 'Dream Interpretation Research', experience: 'Personal interest' },
    { field: 'Content Research', experience: 'Cross-disciplinary research' },
  ],
  currentRole: 'Current role: Independent Content Writer at Leteski.',
  expertise: [
    'Search Engine Optimization (SEO)',
    'Content Writing & Content Strategy',
    'Digital Marketing',
    'Social Media Growth',
    'Dream Interpretation & Symbolism',
    'Research & Analysis',
    'Technology & Digital Trends',
    'General Knowledge & Educational Research',
  ],
  researchPhilosophy: [
    '"I believe in researching a topic from its roots rather than just collecting surface-level information. I explore its history, origin, evolution, important contributors, and present-day relevance before sharing knowledge with readers.',
    'My goal is to provide readers with meaningful information, deeper understanding, and knowledge they can use."',
  ],
  missionParagraphs: [
    'To make knowledge accessible to everyone, regardless of their background. I believe learning should never be limited by location, age, or financial circumstances.',
    'I want to research different subjects, simplify complex information, and help people around the world learn something new every day.',
  ],
  socialProfiles: [
    {
      platform: 'YouTube',
      handle: '@alangmalang',
      url: 'https://www.youtube.com/@alangmalang',
      color: '#EF4444',
      bg: '#FEF2F2',
    },
    {
      platform: 'Instagram',
      handle: '@shashwatalang',
      url: 'https://www.instagram.com/shashwatalang/',
      color: '#EC4899',
      bg: '#FDF2F8',
    },
    {
      platform: 'Facebook',
      handle: 'Shashwat Alang',
      url: 'https://www.facebook.com/search/top?q=Shashwat%20Alang',
      color: '#2563EB',
      bg: '#EFF6FF',
    },
  ],
};

function getDemoAuthorProfile(author: BlogAuthorInfo) {
  return {
    heading: `About ${author.name}`,
    tagline: `${author.role} • Leteski Contributor`,
    bioParagraphs: [
      `${author.name} is a ${author.role} contributing practical guides, learning frameworks, and real-world insights to the Leteski community.`,
      `With hands-on experience mentoring learners and building structured skill-exchange sessions, ${author.name} focuses on breaking down complex concepts into actionable steps that anyone can apply immediately.`,
    ],
    highlights: [
      { label: 'Role', value: author.role },
      { label: 'Contribution', value: 'Verified Leteski Author & Mentor' },
      { label: 'Focus', value: 'Peer-to-Peer Learning & Practical Guides' },
    ],
    expertise: [
      'Peer-to-Peer Teaching',
      'Curriculum & Guide Writing',
      'Practical Skill Mastery',
      'Community Mentorship',
    ],
    mission:
      'Helping learners and teachers connect meaningfully, exchange real skills, and grow together on Leteski.',
  };
}

export function BlogAuthorModal({ visible, author, onClose }: BlogAuthorModalProps) {
  const { width, height } = useWindowDimensions();
  const isMobile = width < 640;

  const isShashwat = Boolean(author?.name?.toLowerCase().includes('shashwat'));
  const demo = author && !isShashwat ? getDemoAuthorProfile(author) : null;

  const openExternalUrl = (url: string) => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      Linking.openURL(url).catch(() => {});
    }
  };

  const renderSocialIcon = (platform: string, color: string) => {
    if (platform === 'YouTube') return <Youtube size={16} color={color} />;
    if (platform === 'Instagram') return <Instagram size={16} color={color} />;
    return <Facebook size={16} color={color} />;
  };

  return (
    <Modal
      visible={Boolean(visible && author)}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      {author ? (
      <View style={styles.backdrop}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={onClose}
          accessibilityLabel="Close author profile"
        />

        <View
          style={[
            styles.modalCard,
            isMobile && styles.modalCardMobile,
            { maxHeight: Math.min(height * 0.88, 760) },
          ]}
        >
          {/* Header Banner */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <UserAvatar uri={DEFAULT_MOCK_AVATAR} style={styles.avatar} resizeMode="cover" />
              <View style={styles.headerInfo}>
                <View style={styles.badgeRow}>
                  <View style={styles.authorBadge}>
                    <Award size={12} color="#4F46E5" />
                    <Text style={styles.authorBadgeText}>
                      {isShashwat ? 'Featured Author' : 'Leteski Author'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.authorName}>{author.name}</Text>
                <Text style={styles.authorRole}>{author.role}</Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              activeOpacity={0.75}
              accessibilityLabel="Close modal"
            >
              <X size={20} color="#475569" />
            </TouchableOpacity>
          </View>

          {/* Scrollable Body */}
          <ScrollView
            style={styles.bodyScroll}
            contentContainerStyle={styles.bodyContent}
            showsVerticalScrollIndicator={true}
          >
            {isShashwat ? (
              <>
                {/* About Shashwat Alang */}
                <View style={styles.section}>
                  <Text style={styles.mainHeading}>{SHASHWAT_DATA.heading}</Text>
                  <View style={styles.taglineBox}>
                    <Text style={styles.taglineText}>{SHASHWAT_DATA.tagline}</Text>
                  </View>
                  {SHASHWAT_DATA.bioParagraphs.map((p, idx) => (
                    <Text key={idx} style={styles.paragraph}>
                      {p}
                    </Text>
                  ))}
                </View>

                {/* Additional Interests */}
                <View style={styles.section}>
                  <View style={styles.sectionTitleRow}>
                    <Sparkles size={16} color="#4F46E5" />
                    <Text style={styles.sectionTitle}>Additional interests</Text>
                  </View>
                  <View style={styles.chipGrid}>
                    {SHASHWAT_DATA.additionalInterests.map((item) => (
                      <View key={item} style={styles.chip}>
                        <Text style={styles.chipText}>{item}</Text>
                      </View>
                    ))}
                  </View>
                </View>

                {/* Educational Qualifications */}
                <View style={styles.section}>
                  <View style={styles.sectionTitleRow}>
                    <GraduationCap size={17} color="#4F46E5" />
                    <Text style={styles.sectionTitle}>Educational qualifications</Text>
                  </View>
                  <View style={styles.listCard}>
                    {SHASHWAT_DATA.qualifications.map((q, idx) => (
                      <View
                        key={q}
                        style={[
                          styles.bulletRow,
                          idx === SHASHWAT_DATA.qualifications.length - 1 && { marginBottom: 0 },
                        ]}
                      >
                        <View style={styles.bulletDot} />
                        <Text style={styles.listItemText}>{q}</Text>
                      </View>
                    ))}
                  </View>
                </View>

                {/* 4. Professional Experience */}
                <View style={styles.section}>
                  <View style={styles.sectionTitleRow}>
                    <Briefcase size={16} color="#4F46E5" />
                    <Text style={styles.sectionTitle}>Professional experience</Text>
                  </View>
                  <View style={styles.tableCard}>
                    <View style={styles.tableHeaderRow}>
                      <Text style={[styles.tableHeaderText, { flex: 1.3 }]}>Field</Text>
                      <Text style={[styles.tableHeaderText, { flex: 1 }]}>Experience</Text>
                    </View>
                    {SHASHWAT_DATA.experienceRows.map((row, idx) => (
                      <View
                        key={row.field}
                        style={[
                          styles.tableRow,
                          idx === SHASHWAT_DATA.experienceRows.length - 1 && { borderBottomWidth: 0 },
                        ]}
                      >
                        <Text style={[styles.tableCellField, { flex: 1.3 }]}>{row.field}</Text>
                        <Text style={[styles.tableCellValue, { flex: 1 }]}>{row.experience}</Text>
                      </View>
                    ))}
                  </View>
                  <View style={styles.currentRolePill}>
                    <Text style={styles.currentRoleText}>{SHASHWAT_DATA.currentRole}</Text>
                  </View>
                </View>

                {/* 5. Areas of Expertise */}
                <View style={styles.section}>
                  <View style={styles.sectionTitleRow}>
                    <Award size={16} color="#4F46E5" />
                    <Text style={styles.sectionTitle}>Areas of expertise</Text>
                  </View>
                  <View style={styles.chipGrid}>
                    {SHASHWAT_DATA.expertise.map((item) => (
                      <View key={item} style={styles.expertiseChip}>
                        <Text style={styles.expertiseChipText}>{item}</Text>
                      </View>
                    ))}
                  </View>
                </View>

                {/* 6. Research Philosophy */}
                <View style={styles.section}>
                  <View style={styles.sectionTitleRow}>
                    <BookOpen size={16} color="#4F46E5" />
                    <Text style={styles.sectionTitle}>Research philosophy</Text>
                  </View>
                  <View style={styles.quoteBox}>
                    {SHASHWAT_DATA.researchPhilosophy.map((p, idx) => (
                      <Text
                        key={idx}
                        style={[
                          styles.quoteText,
                          idx === SHASHWAT_DATA.researchPhilosophy.length - 1 && { marginBottom: 0 },
                        ]}
                      >
                        {p}
                      </Text>
                    ))}
                  </View>
                </View>

                {/* 7. Mission and Vision */}
                <View style={styles.section}>
                  <View style={styles.sectionTitleRow}>
                    <Target size={16} color="#4F46E5" />
                    <Text style={styles.sectionTitle}>Mission and vision</Text>
                  </View>
                  <View style={styles.missionCard}>
                    <Text style={styles.missionSubheading}>Mission</Text>
                    {SHASHWAT_DATA.missionParagraphs.map((p, idx) => (
                      <Text
                        key={idx}
                        style={[
                          styles.paragraph,
                          idx === SHASHWAT_DATA.missionParagraphs.length - 1 && { marginBottom: 0 },
                        ]}
                      >
                        {p}
                      </Text>
                    ))}
                  </View>
                </View>

                {/* 8. Professional and Social Profiles */}
                <View style={[styles.section, { marginBottom: 4 }]}>
                  <View style={styles.sectionTitleRow}>
                    <Globe size={16} color="#4F46E5" />
                    <Text style={styles.sectionTitle}>Professional and social profiles</Text>
                  </View>
                  <View style={styles.socialList}>
                    {SHASHWAT_DATA.socialProfiles.map((profile) => (
                      <View key={profile.platform} style={styles.socialRow}>
                        <View style={styles.socialLeft}>
                          <View style={[styles.socialIconWrap, { backgroundColor: profile.bg }]}>
                            {renderSocialIcon(profile.platform, profile.color)}
                          </View>
                          <View>
                            <Text style={styles.socialPlatform}>{profile.platform}</Text>
                            <Text style={styles.socialHandle}>{profile.handle}</Text>
                          </View>
                        </View>
                        <TouchableOpacity
                          style={styles.visitBtn}
                          onPress={() => openExternalUrl(profile.url)}
                          activeOpacity={0.8}
                        >
                          <Text style={styles.visitBtnText}>Visit</Text>
                          <ExternalLink size={13} color="#4F46E5" />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                </View>
              </>
            ) : (
              demo && (
                <>
                  <View style={styles.section}>
                    <Text style={styles.mainHeading}>{demo.heading}</Text>
                    <View style={styles.taglineBox}>
                      <Text style={styles.taglineText}>{demo.tagline}</Text>
                    </View>
                    {demo.bioParagraphs.map((p, idx) => (
                      <Text key={idx} style={styles.paragraph}>
                        {p}
                      </Text>
                    ))}
                  </View>

                  <View style={styles.section}>
                    <View style={styles.sectionTitleRow}>
                      <Briefcase size={16} color="#4F46E5" />
                      <Text style={styles.sectionTitle}>Author Overview</Text>
                    </View>
                    <View style={styles.tableCard}>
                      {demo.highlights.map((row, idx) => (
                        <View
                          key={row.label}
                          style={[
                            styles.tableRow,
                            idx === demo.highlights.length - 1 && { borderBottomWidth: 0 },
                          ]}
                        >
                          <Text style={[styles.tableCellField, { flex: 0.9 }]}>{row.label}</Text>
                          <Text style={[styles.tableCellValue, { flex: 1.5 }]}>{row.value}</Text>
                        </View>
                      ))}
                    </View>
                  </View>

                  <View style={styles.section}>
                    <View style={styles.sectionTitleRow}>
                      <Award size={16} color="#4F46E5" />
                      <Text style={styles.sectionTitle}>Areas of Expertise</Text>
                    </View>
                    <View style={styles.chipGrid}>
                      {demo.expertise.map((item) => (
                        <View key={item} style={styles.expertiseChip}>
                          <Text style={styles.expertiseChipText}>{item}</Text>
                        </View>
                      ))}
                    </View>
                  </View>

                  <View style={[styles.section, { marginBottom: 4 }]}>
                    <View style={styles.sectionTitleRow}>
                      <Target size={16} color="#4F46E5" />
                      <Text style={styles.sectionTitle}>Mission</Text>
                    </View>
                    <View style={styles.missionCard}>
                      <Text style={[styles.paragraph, { marginBottom: 0 }]}>{demo.mission}</Text>
                    </View>
                  </View>
                </>
              )
            )}
          </ScrollView>
        </View>
      </View>
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    zIndex: 9999,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 680,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.18,
    shadowRadius: 32,
    elevation: 14,
  },
  modalCardMobile: {
    borderRadius: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingVertical: 18,
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 12,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: '#C7D2FE',
    backgroundColor: '#EEF2FF',
  },
  headerInfo: {
    flex: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  authorBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  authorBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4F46E5',
  },
  authorName: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 24,
  },
  authorRole: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
    lineHeight: 18,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyScroll: {
    flexGrow: 0,
  },
  bodyContent: {
    padding: 22,
  },
  section: {
    marginBottom: 22,
  },
  mainHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 10,
  },
  taglineBox: {
    backgroundColor: '#EEF2FF',
    borderLeftWidth: 3,
    borderLeftColor: '#4F46E5',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    marginBottom: 14,
  },
  taglineText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#3730A3',
    lineHeight: 19,
  },
  paragraph: {
    fontSize: 14,
    color: '#334155',
    lineHeight: 22,
    marginBottom: 10,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  expertiseChip: {
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  expertiseChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#3730A3',
  },
  listCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 14,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 8,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4F46E5',
    marginTop: 7,
  },
  listItemText: {
    flex: 1,
    fontSize: 14,
    color: '#334155',
    lineHeight: 20,
  },
  tableCard: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  tableHeaderRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 12,
  },
  tableHeaderText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  tableRow: {
    flexDirection: 'row',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 12,
  },
  tableCellField: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1E293B',
    lineHeight: 19,
  },
  tableCellValue: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 19,
  },
  currentRolePill: {
    marginTop: 10,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  currentRoleText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#065F46',
  },
  quoteBox: {
    backgroundColor: '#F8FAFC',
    borderLeftWidth: 3,
    borderLeftColor: '#6366F1',
    borderRadius: 10,
    padding: 14,
  },
  quoteText: {
    fontSize: 14,
    fontStyle: 'italic',
    color: '#334155',
    lineHeight: 22,
    marginBottom: 8,
  },
  missionCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 14,
  },
  missionSubheading: {
    fontSize: 14,
    fontWeight: '800',
    color: '#4F46E5',
    marginBottom: 6,
  },
  socialList: {
    gap: 10,
  },
  socialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 12,
  },
  socialLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  socialIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  socialPlatform: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  socialHandle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  visitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  visitBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4F46E5',
  },
});
