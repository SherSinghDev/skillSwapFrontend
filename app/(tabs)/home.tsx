import { useMemo, useState, useEffect, useCallback, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Modal,
  useWindowDimensions,
  Platform,
  RefreshControl,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { RefreshCcw, Star, TrendingUp, Users, Zap, GraduationCap, BookOpen, ArrowLeftRight, Sparkles, Bell, Bot, ChevronLeft, ChevronRight, BadgeCheck, PlayCircle } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Colors from '../../constants/colors';
import { getSkillsWithUsers } from '../../mocks/data';
import { formatPrice } from '../../constants/locale';
import MatchCard from '../../components/MatchCard';
import UserAvatar from '@/components/UserAvatar';
import { useCurrentUser } from '../../providers/current-user';
import { useClasses } from '@/providers/classes';
import { useEarnings } from '../../providers/earnings';
import { useSocket } from '@/providers/socket';
import url from '@/constants/backurl';
import { formatUsername } from '@/lib/username';
import { useNotifications } from '../../providers/notifications';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSafeTopInset } from '@/lib/safeArea';
import { resolveImageUrl, DEFAULT_MOCK_AVATAR } from '../../lib/resolveImageUrl';
import { sortByNewestFirst } from '@/lib/timestamps';
import { CourseItem, formatDuration, resolveCourseAssetUrl } from '@/lib/courses';
import {
  MAIN_CATEGORIES,
  getSubcategoriesForCategory,
  findCategoryForSubcategory,
  getCategoryImageUrl,
} from '@/constants/categories';
import { useSafety } from '@/providers/safety';
import AsyncStorage from '@react-native-async-storage/async-storage';

const DEFAULT_AVATAR = DEFAULT_MOCK_AVATAR;
const DEFAULT_SKILL_IMAGE = 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=800';

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isSmallScreen = windowWidth < 600;
  const isDesktop = windowWidth >= 1024;
  const contentMaxWidth = windowWidth;
  const safeTopInset = useSafeTopInset(isSmallScreen ? 14 : 24);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('All');
  const [skillsWithUsers, setSkillsWithUsers] = useState<any[]>([]);

  const promotedScrollRef = useRef<ScrollView>(null);
  const promotedPosRef = useRef({ x: 0, contentWidth: 0, layoutWidth: 0 });
  const [promotedNav, setPromotedNav] = useState({ canLeft: false, canRight: true });

  const matchesScrollRef = useRef<ScrollView>(null);
  const matchesPosRef = useRef({ x: 0, contentWidth: 0, layoutWidth: 0 });
  const [matchesNav, setMatchesNav] = useState({ canLeft: false, canRight: true });

  const featuredScrollRef = useRef<ScrollView>(null);
  const featuredPosRef = useRef({ x: 0, contentWidth: 0, layoutWidth: 0 });
  const [featuredNav, setFeaturedNav] = useState({ canLeft: false, canRight: true });

  const featuredTeachersScrollRef = useRef<ScrollView>(null);
  const featuredTeachersPosRef = useRef({ x: 0, contentWidth: 0, layoutWidth: 0 });
  const [featuredTeachersNav, setFeaturedTeachersNav] = useState({ canLeft: false, canRight: true });

  const featuredClassesScrollRef = useRef<ScrollView>(null);
  const featuredClassesPosRef = useRef({ x: 0, contentWidth: 0, layoutWidth: 0 });
  const [featuredClassesNav, setFeaturedClassesNav] = useState({ canLeft: false, canRight: true });

  const teacherClassesScrollRef = useRef<ScrollView>(null);
  const teacherClassesPosRef = useRef({ x: 0, contentWidth: 0, layoutWidth: 0 });
  const [teacherClassesNav, setTeacherClassesNav] = useState({ canLeft: false, canRight: true });

  const trendingCoursesScrollRef = useRef<ScrollView>(null);
  const trendingCoursesPosRef = useRef({ x: 0, contentWidth: 0, layoutWidth: 0 });
  const [trendingCoursesNav, setTrendingCoursesNav] = useState({ canLeft: false, canRight: true });
  const [trendingCourses, setTrendingCourses] = useState<CourseItem[]>([]);

  const updateCarouselMetrics = (
    posRef: React.MutableRefObject<{ x: number; contentWidth: number; layoutWidth: number }>,
    setNav: React.Dispatch<React.SetStateAction<{ canLeft: boolean; canRight: boolean }>>,
    updates: Partial<{ x: number; contentWidth: number; layoutWidth: number }>
  ) => {
    Object.assign(posRef.current, updates);
    const { x, contentWidth, layoutWidth } = posRef.current;
    const maxX = Math.max(0, contentWidth - layoutWidth);

    if (maxX > 0 && posRef.current.x > maxX) {
      posRef.current.x = maxX;
    }
    if (posRef.current.x < 0) {
      posRef.current.x = 0;
    }

    const currentX = posRef.current.x;
    const isMeasured = contentWidth > 0 && layoutWidth > 0;
    const canLeft = currentX > 5;
    const canRight = isMeasured ? (maxX > 5 && currentX < maxX - 5) : true;

    setNav((prev) => (prev.canLeft !== canLeft || prev.canRight !== canRight ? { canLeft, canRight } : prev));
  };

  const handleScrollCarouselStep = (
    scrollRef: React.RefObject<ScrollView | null>,
    posRef: React.MutableRefObject<{ x: number; contentWidth: number; layoutWidth: number }>,
    setNav: React.Dispatch<React.SetStateAction<{ canLeft: boolean; canRight: boolean }>>,
    direction: 'left' | 'right',
    step = 300
  ) => {
    const { x, contentWidth, layoutWidth } = posRef.current;
    const maxX = Math.max(0, contentWidth - layoutWidth);

    if (direction === 'right' && (maxX <= 5 || x >= maxX - 5)) {
      updateCarouselMetrics(posRef, setNav, { x: maxX });
      return;
    }
    if (direction === 'left' && x <= 5) {
      updateCarouselMetrics(posRef, setNav, { x: 0 });
      return;
    }

    let nextX = direction === 'left' ? x - step : x + step;
    if (nextX < 0) nextX = 0;
    if (maxX > 0 && nextX > maxX) nextX = maxX;

    posRef.current.x = nextX;
    scrollRef.current?.scrollTo({ x: nextX, animated: true });
    updateCarouselMetrics(posRef, setNav, { x: nextX });
  };

  const numSkillColumns = useMemo(() => {
    if (windowWidth >= 1280) return 5;
    if (windowWidth >= 840) return 4;
    if (windowWidth >= 600) return 3;
    return 2; // In mobile devices, always show 2 cards in a row
  }, [windowWidth]);

  const skillGridPadding = isSmallScreen ? (windowWidth < 360 ? 12 : 16) : (isDesktop ? 28 : 20);
  const skillGridGap = isSmallScreen ? (windowWidth < 360 ? 8 : 12) : (isDesktop ? 18 : 16);

  const skillCardWidth = useMemo(() => {
    const totalPadding = skillGridPadding * 2;
    const totalGap = (numSkillColumns - 1) * skillGridGap;
    const availableWidth = contentMaxWidth - totalPadding - totalGap;
    return Math.floor(availableWidth / numSkillColumns);
  }, [contentMaxWidth, numSkillColumns, skillGridPadding, skillGridGap]);

  // Horizontal carousel metrics for mobile (2 visible cards in a row with horizontal scroll)
  const horizontalScrollPadding = isSmallScreen ? (windowWidth < 360 ? 12 : 16) : 20;
  const horizontalCardGap = isSmallScreen ? (windowWidth < 360 ? 8 : 10) : 16;
  const horizontalCardWidth = useMemo(() => {
    if (!isSmallScreen) return 280;
    // Exactly 2 cards visible in the row on mobile screens
    const totalPadding = horizontalScrollPadding * 2;
    const availableWidth = windowWidth - totalPadding - horizontalCardGap;
    return Math.floor(availableWidth / 2);
  }, [isSmallScreen, windowWidth, horizontalScrollPadding, horizontalCardGap]);

  const { unreadCount } = useNotifications();
  const { currentUser, allUsers, topRecommendations, teachMatches, learnMatches, swapMatches, userRole, activeRole, refreshRecommendations, loadUser, isLoading: isUserLoading } = useCurrentUser();
  const { getClassesWithTeachers, refreshClasses } = useClasses();
  const { getSummary, refreshUserEarnings, creditsToRupees } = useEarnings();
  const { socket } = useSocket();
  const { isBlocked } = useSafety();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSkillsLoading, setIsSkillsLoading] = useState(true);
  const [hasFetchedSkills, setHasFetchedSkills] = useState(false);
  const [isTeacherDashboardReady, setIsTeacherDashboardReady] = useState<boolean>(() => Boolean(currentUser?.id));
  const [homePromotions, setHomePromotions] = useState<any[]>([]);
  const [hasFetchedHomePromotions, setHasFetchedHomePromotions] = useState(false);
  const trackedHomeImpressionsRef = useRef<Set<string>>(new Set());

  const fetchHomePromotions = useCallback(() => {
    if (activeRole !== 'learner') return;
    fetch(`${url}/promotions/active?placement=Home`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.promotions)) setHomePromotions(d.promotions);
      })
      .catch(() => {})
      .finally(() => {
        setHasFetchedHomePromotions(true);
      });
  }, [activeRole]);

  useEffect(() => {
    if (activeRole !== 'teacher') return;
    if (currentUser?.id && !isUserLoading) {
      setIsTeacherDashboardReady(true);
      refreshClasses?.().catch(() => {});
    }
  }, [activeRole, currentUser?.id, isUserLoading, refreshClasses]);

  useEffect(() => {
    if (!socket) return;
    const handlePromoUpdate = () => {
      fetchHomePromotions();
    };
    socket.on('promotion_updated', handlePromoUpdate);
    return () => {
      socket.off('promotion_updated', handlePromoUpdate);
    };
  }, [socket, fetchHomePromotions]);

  useEffect(() => {
    if (activeRole !== 'learner' || homePromotions.length === 0) return;
    const shown = [
      ...homePromotions.filter((p) => p.targetType === 'profile').slice(0, 4),
      ...homePromotions.filter((p) => p.targetType === 'class').slice(0, 4),
    ];
    const toTrack = shown
      .map((p) => String(p._id))
      .filter((id) => !trackedHomeImpressionsRef.current.has(id));
    if (toTrack.length === 0) return;
    const timer = setTimeout(() => {
      toTrack.forEach((id) => {
        trackedHomeImpressionsRef.current.add(id);
        fetch(`${url}/promotions/${id}/event`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'impression' }),
        }).catch(() => {});
      });
    }, 1000);
    return () => clearTimeout(timer);
  }, [activeRole, homePromotions]);

  const fetchSkillsData = useCallback(async (forceFresh = false) => {
    try {
      const data = await getSkillsWithUsers(forceFresh);
      setSkillsWithUsers(data || []);
    } catch (err) {
      console.error('Failed to fetch skills data:', err);
    } finally {
      setIsSkillsLoading(false);
      setHasFetchedSkills(true);
    }
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const handleSkillsUpdated = () => {
        fetchSkillsData(true);
      };
      window.addEventListener('leteski:skills-updated', handleSkillsUpdated);
      return () => {
        window.removeEventListener('leteski:skills-updated', handleSkillsUpdated);
      };
    }
  }, [fetchSkillsData]);

  const fetchTrendingCourses = useCallback(async () => {
    try {
      const res = await fetch(`${url}/courses`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          const sorted = [...data].sort((a, b) => {
            const diff = Number(b.enrolledCount || 0) - Number(a.enrolledCount || 0);
            if (diff !== 0) return diff;
            return Number(b.rating || 0) - Number(a.rating || 0);
          });
          setTrendingCourses(sorted);
        }
      }
    } catch (err) {
      console.warn('[Home] Failed fetching trending courses:', err);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (activeRole === 'learner' || activeRole === 'swap') {
        fetchSkillsData(true);
        fetchTrendingCourses();
      }
      if (activeRole === 'learner') {
        fetchHomePromotions();
      }
      if (activeRole === 'teacher' && currentUser?.id) {
        refreshUserEarnings?.(currentUser.id);
      }
    }, [activeRole, currentUser?.id, fetchSkillsData, fetchTrendingCourses, fetchHomePromotions, refreshUserEarnings])
  );

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const timeoutPromise = new Promise((resolve) => setTimeout(resolve, 5000));
      await Promise.race([
        Promise.all([
          fetchSkillsData(true),
          fetchTrendingCourses(),
          refreshRecommendations(),
        ]),
        timeoutPromise,
      ]);
    } catch (err) {
      console.error('Error refreshing home data:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  const allAvailableSkills = useMemo(() => {
    const list = [...skillsWithUsers];
    if (currentUser?.skillsOffered) {
      currentUser.skillsOffered.forEach((userSkill) => {
        const skillId = String(userSkill.id || userSkill._id || '');
        const exists = list.some((item) => String(item.id || item._id || '') === skillId);
        if (!exists) {
          list.push({
            ...userSkill,
            id: userSkill.id || userSkill._id,
            user: currentUser,
          });
        } else {
          const idx = list.findIndex((item) => String(item.id || item._id || '') === skillId);
          if (idx !== -1) {
            list[idx] = {
              ...list[idx],
              promoted: userSkill.promoted ?? list[idx].promoted,
              promoTagline: userSkill.promoTagline ?? list[idx].promoTagline,
              user: list[idx].user || currentUser,
            };
          }
        }
      });
    }
    return sortByNewestFirst(list);
  }, [skillsWithUsers, currentUser]);

  const otherSkillsWithUsers = useMemo(() => {
    if (!currentUser?.id) return allAvailableSkills;
    const currentId = String(currentUser.id || (currentUser as any)._id || '');
    return allAvailableSkills.filter((item) => {
      const itemUserId = String(item.userId || item.user?.id || item.user?._id || '');
      if (itemUserId === currentId) return false;
      if (isBlocked(itemUserId, currentId)) return false;
      return true;
    });
  }, [allAvailableSkills, currentUser, isBlocked]);

  const marketplaceSkillsWithUsers = useMemo(() => {
    if (!currentUser?.id) return allAvailableSkills;
    const currentId = String(currentUser.id || (currentUser as any)._id || '');
    return allAvailableSkills.filter((item) => {
      const itemUserId = String(item.userId || item.user?.id || item.user?._id || '');
      if (isBlocked(itemUserId, currentId)) return false;
      return true;
    });
  }, [allAvailableSkills, currentUser, isBlocked]);

  const filteredSkills = useMemo(() => {
    let list = marketplaceSkillsWithUsers;

    if (selectedCategory !== 'All') {
      const subcategories = getSubcategoriesForCategory(selectedCategory);

      list = marketplaceSkillsWithUsers.filter((skill) => {
        const skillCat = (skill.category || '').trim();
        const skillSubCat = (skill.subCategory || (skill as any).subcategory || '').trim();
        const skillTitle = (skill.title || '').trim().toLowerCase();
        const skillDesc = (skill.description || '').trim().toLowerCase();

        // If a specific subcategory is selected
        if (selectedSubcategory !== 'All') {
          const subQ = selectedSubcategory.toLowerCase();
          return (
            skillSubCat.toLowerCase() === subQ ||
            skillCat.toLowerCase() === subQ ||
            skillTitle.includes(subQ) ||
            skillDesc.includes(subQ)
          );
        }

        // If category is selected without a specific subcategory
        const isDirectCat = skillCat.toLowerCase() === selectedCategory.toLowerCase();
        const isParentCat = findCategoryForSubcategory(skillCat)?.toLowerCase() === selectedCategory.toLowerCase();
        const isParentSubCat = findCategoryForSubcategory(skillSubCat)?.toLowerCase() === selectedCategory.toLowerCase();
        const isSubInList = subcategories.some((sub) => sub.toLowerCase() === skillSubCat.toLowerCase() || sub.toLowerCase() === skillCat.toLowerCase());

        return isDirectCat || isParentCat || isParentSubCat || isSubInList;
      });
    }

    return sortByNewestFirst(list);
  }, [marketplaceSkillsWithUsers, selectedCategory, selectedSubcategory]);

  const featuredSkills = useMemo(() => sortByNewestFirst(otherSkillsWithUsers).slice(0, 3), [otherSkillsWithUsers]);
  const promotedSkills = useMemo(() => sortByNewestFirst(marketplaceSkillsWithUsers.filter(s => s.promoted)).slice(0, 10), [marketplaceSkillsWithUsers]);
  const topTeachMatches = useMemo(() => sortByNewestFirst(teachMatches).slice(0, 4), [teachMatches]);
  const topLearnMatches = useMemo(() => sortByNewestFirst(learnMatches).slice(0, 4), [learnMatches]);
  const topSwapMatches = useMemo(() => sortByNewestFirst(swapMatches).slice(0, 4), [swapMatches]);
  const hasMatches = topRecommendations.length > 0;
  const userDisplayName = useMemo(() => {
    if (!currentUser) return '';
    const username = currentUser.username;
    if (username) {
      return username.startsWith('@') ? username : `@${username}`;
    }
    return `@${currentUser.name.toLowerCase().replace(/\s+/g, '')}`;
  }, [currentUser?.username, currentUser?.name]);
  const matchesSubtitle = useMemo(() => {
    if (userRole === 'teacher') return `Learners who need ${userDisplayName}'s skills`;
    if (userRole === 'learner') return `Teachers who can help ${userDisplayName} grow`;
    return `Perfect exchange partners for ${userDisplayName}`;
  }, [userRole, userDisplayName]);

  const secondarySection = useMemo<{
    title: string;
    subtitle: string;
    items: typeof topTeachMatches;
    chips: (m: typeof topTeachMatches[number]) => string[];
    icon: typeof GraduationCap;
    color: string;
  } | null>(() => {
    if (userRole === 'teacher') {
      return {
        title: 'They want to learn from you',
        subtitle: 'Based on the skills you offer',
        items: topTeachMatches,
        chips: (m) => m.theyCanLearn.slice(0, 2),
        icon: GraduationCap,
        color: Colors.light.primary,
      };
    }
    if (userRole === 'learner') {
      return {
        title: 'They can teach you',
        subtitle: 'People offering what you want to learn',
        items: topLearnMatches,
        chips: (m) => m.youCanLearn.slice(0, 2),
        icon: BookOpen,
        color: '#6366F1',
      };
    }
    return {
      title: 'Mutual skill exchanges',
      subtitle: 'Teach each other — give & get',
      items: topSwapMatches,
      chips: (m) => [...m.youCanLearn.slice(0, 1), ...m.theyCanLearn.slice(0, 1)],
      icon: ArrowLeftRight,
      color: '#F59E0B',
    };
  }, [userRole, topTeachMatches, topLearnMatches, topSwapMatches]);

  const isInitialBackendLoading =
    activeRole === 'learner'
      ? isUserLoading || isSkillsLoading || !hasFetchedSkills || !hasFetchedHomePromotions
      : activeRole === 'swap'
        ? isUserLoading || isSkillsLoading || !hasFetchedSkills || !currentUser?.id
        : isUserLoading || isSkillsLoading || !hasFetchedSkills;

  if (activeRole === 'teacher') {
    if (!isTeacherDashboardReady || isUserLoading || !currentUser?.id) {
      return (
        <View style={[styles.container, styles.fullScreenLoaderContainer]}>
          <LinearGradient
            colors={['#0F172A', '#1E1B4B', '#0F172A']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.fullScreenLoaderGradient}
          >
            <View style={styles.loaderCenterBox}>
              <View style={styles.loaderIconHalo}>
                <LinearGradient
                  colors={['#6366F1', '#8B5CF6']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.loaderIconCircle}
                >
                  <GraduationCap size={32} color="#FFFFFF" />
                </LinearGradient>
              </View>
              <ActivityIndicator size="large" color="#818CF8" style={{ marginTop: 16 }} />
              <Text style={styles.loaderTitle}>Loading Teacher Dashboard...</Text>
              <Text style={styles.loaderSubtitle}>Fetching your skills, classes &amp; earnings</Text>
            </View>
          </LinearGradient>
        </View>
      );
    }

    const mySkills = currentUser?.skillsOffered || [];
    const myId = String(currentUser?.id || (currentUser as any)?._id || '');
    const myClasses = (getClassesWithTeachers?.() || []).filter(
      (c: any) => String(c.teacherId || c.teacher?.id || '') === myId
    );
    const totalStudents = myClasses.reduce((sum: number, c: any) => sum + Number(c.enrolledCount || 0), 0);
    const firstName = currentUser?.name ? currentUser.name.split(' ')[0] : 'Teacher';
    const isWideDesktop = windowWidth >= 900;
    const creditsVal = currentUser?.credits ?? 0;
    const teacherEarningsSummary = currentUser?.id ? getSummary(currentUser.id) : null;
    const teacherEarningsCredits = teacherEarningsSummary?.availablePoints ?? 0;
    const teacherEarningsRupees = creditsToRupees ? creditsToRupees(teacherEarningsCredits) : teacherEarningsCredits;

    return (
      <View style={[styles.container, { backgroundColor: '#F8FAFC' }]}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={{
            paddingHorizontal: isSmallScreen ? 16 : 24,
            paddingTop: safeTopInset + 12,
            paddingBottom: 48,
            alignItems: 'center',
          }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => fetchSkillsData(true)} />}
        >
          <View style={{ width: '100%', maxWidth: 1120, gap: 20 }}>
            {/* Top Header */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
              <View style={{ gap: 4, flexShrink: 1, maxWidth: '100%', ...(isSmallScreen ? { width: '100%' } : { flex: 1 }) }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: '#EEF2FF', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }}>
                  <GraduationCap size={14} color="#4F46E5" />
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#4F46E5' }}>Teacher Dashboard</Text>
                </View>
                <Text style={{ fontSize: isSmallScreen ? 22 : 28, fontWeight: '800', color: '#0F172A' }}>
                  Welcome back, {userDisplayName || formatUsername(currentUser, allUsers, 'Teacher')}
                </Text>
                <Text style={{ fontSize: 13.5, color: '#64748B', flexShrink: 1, lineHeight: 19 }}>
                  Manage your skills, live classes, and track your teaching earnings.
                </Text>
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <TouchableOpacity
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    backgroundColor: '#FFFFFF',
                    borderWidth: 1,
                    borderColor: '#E2E8F0',
                    paddingHorizontal: 14,
                    paddingVertical: 9,
                    borderRadius: 999,
                  }}
                  onPress={() => router.push('/select-role' as any)}
                  activeOpacity={0.85}
                >
                  <ArrowLeftRight size={14} color="#4F46E5" />
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#4F46E5' }}>Switch Role</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={{
                    width: isSmallScreen ? 38 : 42,
                    height: isSmallScreen ? 38 : 42,
                    borderRadius: 999,
                    backgroundColor: '#FFFFFF',
                    borderWidth: 1,
                    borderColor: '#E2E8F0',
                    alignItems: 'center',
                    justifyContent: 'center',
                    position: 'relative',
                  }}
                  onPress={() => router.push('/(tabs)/notifications' as any)}
                  activeOpacity={0.8}
                  testID="teacher-home-alerts-bell-button"
                >
                  <Bell size={isSmallScreen ? 18 : 20} color="#4F46E5" />
                  {unreadCount > 0 && (
                    <View style={[styles.bellBadge, isSmallScreen && styles.bellBadgeSmall]}>
                      <Text style={[styles.bellBadgeText, isSmallScreen && styles.bellBadgeTextSmall]}>
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  backgroundColor: '#4F46E5',
                  paddingHorizontal: 14,
                  paddingVertical: 9,
                  borderRadius: 999,
                }}
                onPress={() => router.push('/promotions' as any)}
                activeOpacity={0.85}
              >
                <Sparkles size={14} color="#FFFFFF" />
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#FFFFFF' }}>Get Featured</Text>
              </TouchableOpacity>
            </View>

            {/* Hero Row: Earnings Card + Stats & Quick Actions */}
            <View style={{ flexDirection: isWideDesktop ? 'row' : 'column', gap: 16 }}>
              {/* Earnings Hero Card */}
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => router.push('/earnings' as any)}
                style={{ flex: isWideDesktop ? 1.25 : undefined, borderRadius: 20, overflow: 'hidden' }}
              >
                <LinearGradient
                  colors={['#4338CA', '#6366F1', '#7C3AED']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{ padding: isSmallScreen ? 20 : 24, justifyContent: 'space-between', minHeight: 168 }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <View style={{ gap: 4 }}>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#E0E7FF' }}>
                        Teaching Earnings
                      </Text>
                      <Text style={{ fontSize: isSmallScreen ? 30 : 34, fontWeight: '800', color: '#FFFFFF' }}>
                        {teacherEarningsCredits} Credits
                      </Text>
                      <Text style={{ fontSize: 13, color: '#C7D2FE' }}>
                        ₹{teacherEarningsRupees} redeemable balance
                      </Text>
                    </View>
                    <View style={{ backgroundColor: 'rgba(255,255,255,0.18)', padding: 12, borderRadius: 14 }}>
                      <TrendingUp size={26} color="#FFFFFF" />
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18, paddingTop: 14, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.18)' }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#FFFFFF' }}>
                      View Earnings &amp; Payouts
                    </Text>
                    <ChevronRight size={18} color="#FFFFFF" />
                  </View>
                </LinearGradient>
              </TouchableOpacity>

              {/* Stats & Quick Actions */}
              <View style={{ flex: isWideDesktop ? 1 : undefined, gap: 12, justifyContent: 'space-between' }}>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1, backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#E2E8F0' }}>
                    <Text style={{ fontSize: 22, fontWeight: '800', color: '#4F46E5' }}>{mySkills.length}</Text>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: '#64748B', marginTop: 2 }}>My Skills</Text>
                  </View>
                  <View style={{ flex: 1, backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#E2E8F0' }}>
                    <Text style={{ fontSize: 22, fontWeight: '800', color: '#059669' }}>{myClasses.length}</Text>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: '#64748B', marginTop: 2 }}>My Classes</Text>
                  </View>
                  <View style={{ flex: 1, backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#E2E8F0' }}>
                    <Text style={{ fontSize: 22, fontWeight: '800', color: '#D97706' }}>{totalStudents}</Text>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: '#64748B', marginTop: 2 }}>Students</Text>
                  </View>
                </View>

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <TouchableOpacity
                    style={{ flex: 1, backgroundColor: '#EEF2FF', borderRadius: 14, paddingVertical: 14, paddingHorizontal: 12, alignItems: 'center', borderWidth: 1, borderColor: '#C7D2FE' }}
                    onPress={() => router.push('/add-skill?mode=teach' as any)}
                    activeOpacity={0.85}
                  >
                    <Text style={{ fontSize: 13.5, fontWeight: '700', color: '#4338CA' }}>+ Add New Skill</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={{ flex: 1, backgroundColor: '#ECFDF5', borderRadius: 14, paddingVertical: 14, paddingHorizontal: 12, alignItems: 'center', borderWidth: 1, borderColor: '#A7F3D0' }}
                    onPress={() => router.push('/class/create' as any)}
                    activeOpacity={0.85}
                  >
                    <Text style={{ fontSize: 13.5, fontWeight: '700', color: '#047857' }}>+ Create Class</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* Main 2-Column Grid (Desktop) / Stacked (Mobile) */}
            <View style={{ flexDirection: isWideDesktop ? 'row' : 'column', gap: 20, alignItems: 'flex-start' }}>
              {/* My Skills Column */}
              <View style={{ flex: 1, width: '100%', backgroundColor: '#FFFFFF', borderRadius: 18, padding: isSmallScreen ? 16 : 20, borderWidth: 1, borderColor: '#E2E8F0', gap: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Sparkles size={18} color="#4F46E5" />
                    <Text style={{ fontSize: 17, fontWeight: '800', color: '#0F172A' }}>My Skills</Text>
                  </View>
                  <TouchableOpacity onPress={() => router.push('/add-skill?mode=teach' as any)}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#4F46E5' }}>+ Add Skill</Text>
                  </TouchableOpacity>
                </View>

                {mySkills.length === 0 ? (
                  <View style={{ backgroundColor: '#F8FAFC', borderRadius: 12, padding: 18, alignItems: 'center', gap: 6 }}>
                    <Text style={{ fontSize: 13.5, color: '#64748B', textAlign: 'center' }}>
                      You haven&apos;t added any teaching skills yet.
                    </Text>
                  </View>
                ) : (
                  mySkills.map((sk: any, idx: number) => (
                    <TouchableOpacity
                      key={sk._id || sk.id || idx}
                      style={{
                        backgroundColor: '#F8FAFC',
                        borderRadius: 14,
                        padding: 14,
                        borderWidth: 1,
                        borderColor: '#E2E8F0',
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                      }}
                      onPress={() => router.push(`/skill/${sk._id || sk.id}` as any)}
                      activeOpacity={0.8}
                    >
                      <View style={{ flex: 1, gap: 4 }}>
                        <Text style={{ fontSize: 15, fontWeight: '700', color: '#0F172A' }} numberOfLines={1}>
                          {sk.title}
                        </Text>
                        <Text style={{ fontSize: 12.5, color: '#64748B' }}>
                          {sk.category} • {sk.level}
                        </Text>
                      </View>
                      <View style={{ backgroundColor: '#EEF2FF', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 }}>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#4F46E5' }}>View →</Text>
                      </View>
                    </TouchableOpacity>
                  ))
                )}
              </View>

              {/* My Classes Column */}
              <View style={{ flex: 1, width: '100%', backgroundColor: '#FFFFFF', borderRadius: 18, padding: isSmallScreen ? 16 : 20, borderWidth: 1, borderColor: '#E2E8F0', gap: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Users size={18} color="#059669" />
                    <Text style={{ fontSize: 17, fontWeight: '800', color: '#0F172A' }}>My Classes</Text>
                  </View>
                  <TouchableOpacity onPress={() => router.push('/class/my' as any)}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#059669' }}>Manage All →</Text>
                  </TouchableOpacity>
                </View>

                {myClasses.length === 0 ? (
                  <View style={{ backgroundColor: '#F8FAFC', borderRadius: 12, padding: 18, alignItems: 'center', gap: 6 }}>
                    <Text style={{ fontSize: 13.5, color: '#64748B', textAlign: 'center' }}>
                      No classes scheduled yet. Create a live group class to start teaching!
                    </Text>
                  </View>
                ) : (
                  myClasses.map((cls: any) => (
                    <TouchableOpacity
                      key={cls.id}
                      style={{
                        backgroundColor: '#F8FAFC',
                        borderRadius: 14,
                        padding: 14,
                        borderWidth: 1,
                        borderColor: '#E2E8F0',
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                      }}
                      onPress={() => router.push(`/class/${cls.id}` as any)}
                      activeOpacity={0.8}
                    >
                      <View style={{ flex: 1, gap: 4 }}>
                        <Text style={{ fontSize: 15, fontWeight: '700', color: '#0F172A' }} numberOfLines={1}>
                          {cls.title}
                        </Text>
                        <Text style={{ fontSize: 12.5, color: '#64748B' }}>
                          {cls.enrolledCount ?? 0}/{cls.maxCapacity ?? 0} students • {cls.seatPriceCredits > 0 ? `${cls.seatPriceCredits} cr` : 'Free'}
                        </Text>
                      </View>
                      <View style={{ backgroundColor: '#ECFDF5', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 }}>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#059669' }}>Open →</Text>
                      </View>
                    </TouchableOpacity>
                  ))
                )}
              </View>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {isInitialBackendLoading ? (
        <View style={[StyleSheet.absoluteFill, styles.fullScreenLoaderContainer, { zIndex: 100 }]}>
          <LinearGradient
            colors={['#0F172A', '#1E1B4B', '#0F172A']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.fullScreenLoaderGradient}
          >
            <View style={styles.loaderCenterBox}>
              <View style={styles.loaderIconHalo}>
                <LinearGradient
                  colors={['#6366F1', '#8B5CF6']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.loaderIconCircle}
                >
                  <Sparkles size={32} color="#FFFFFF" />
                </LinearGradient>
              </View>

              <ActivityIndicator size="large" color="#818CF8" style={{ marginTop: 16 }} />

              <Text style={styles.loaderTitle}>Finding Best Matches...</Text>
              <Text style={styles.loaderSubtitle}>Curating teachers and exchange partners for you</Text>
            </View>
          </LinearGradient>
        </View>
      ) : null}

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={['#6366F1', '#818CF8']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.header, isSmallScreen && styles.headerSmall, isDesktop && { paddingHorizontal: 28, paddingBottom: 24 }, { paddingTop: safeTopInset }]}
        >
          <View style={styles.headerContent}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.greeting, isSmallScreen && styles.greetingSmall, isDesktop && { fontSize: 28 }]}>Hi, {userDisplayName}</Text>
              <Text style={[styles.subtitle, isSmallScreen && styles.subtitleSmall, isDesktop && { fontSize: 15, marginTop: 4 }]}>
                {activeRole === 'learner' ? 'Discover live classes and expert teachers tailored for you' : 'Curated exchanges to accelerate your growth'}
              </Text>
              {isDesktop && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
                  <TouchableOpacity
                    style={{ backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 }}
                    onPress={() => router.push('/(tabs)/explore' as any)}
                    activeOpacity={0.8}
                  >
                    <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>Explore Skills</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={{ backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 }}
                    onPress={() => router.push('/(tabs)/classes' as any)}
                    activeOpacity={0.8}
                  >
                    <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>Group Classes</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={{ backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 }}
                    onPress={() => router.push('/assistant' as any)}
                    activeOpacity={0.8}
                  >
                    <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>AI Assistant</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
            <TouchableOpacity
              style={[styles.bellButton, isSmallScreen && styles.bellButtonSmall]}
              onPress={() => router.push('/(tabs)/notifications' as any)}
              activeOpacity={0.8}
              testID="home-alerts-bell-button"
            >
              <Bell size={isSmallScreen ? 18 : 22} color="#FFFFFF" />
              {unreadCount > 0 && (
                <View style={[styles.bellBadge, isSmallScreen && styles.bellBadgeSmall]}>
                  <Text style={[styles.bellBadgeText, isSmallScreen && styles.bellBadgeTextSmall]}>
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </LinearGradient>

        <View style={[styles.content, isSmallScreen && styles.contentSmall, isDesktop && { paddingTop: 20 }]}>
          {promotedSkills.length > 0 && (
            <View style={[styles.promotedSection, isSmallScreen && styles.promotedSectionSmall]} testID="promoted-teachers-section">
              <View style={[styles.matchesHeader, isSmallScreen && styles.matchesHeaderSmall, isDesktop && { paddingHorizontal: 28 }]}>
                <View style={[styles.matchesTitleGroup, isSmallScreen && styles.matchesTitleGroupSmall]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: isSmallScreen ? 4 : 6 }}>
                    <Sparkles size={isSmallScreen ? 15 : 18} color="#F59E0B" />
                    <Text style={[styles.promotedTitle, isSmallScreen && styles.promotedTitleSmall]}>Promoted Teachers</Text>
                  </View>
                  <Text style={[styles.matchesSubtitle, isSmallScreen && styles.matchesSubtitleSmall]}>Featured classes with special offers</Text>
                </View>
                <View style={[styles.carouselNavRow, isSmallScreen && styles.carouselNavRowSmall]}>
                  <TouchableOpacity
                    style={[styles.carouselNavBtn, isSmallScreen && styles.carouselNavBtnSmall, !promotedNav.canLeft && styles.carouselNavBtnDisabled]}
                    onPress={() => handleScrollCarouselStep(promotedScrollRef, promotedPosRef, setPromotedNav, 'left', isSmallScreen ? (horizontalCardWidth + horizontalCardGap) : 300)}
                    activeOpacity={0.7}
                    disabled={!promotedNav.canLeft}
                  >
                    <ChevronLeft size={isSmallScreen ? 14 : 16} color={!promotedNav.canLeft ? '#CCC' : '#333'} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.carouselNavBtn, isSmallScreen && styles.carouselNavBtnSmall, !promotedNav.canRight && styles.carouselNavBtnDisabled]}
                    onPress={() => handleScrollCarouselStep(promotedScrollRef, promotedPosRef, setPromotedNav, 'right', isSmallScreen ? (horizontalCardWidth + horizontalCardGap) : 300)}
                    activeOpacity={0.7}
                    disabled={!promotedNav.canRight}
                  >
                    <ChevronRight size={isSmallScreen ? 14 : 16} color={!promotedNav.canRight ? '#CCC' : '#333'} />
                  </TouchableOpacity>
                </View>
              </View>
              <ScrollView
                ref={promotedScrollRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={[styles.promotedScroll, isSmallScreen && { paddingLeft: horizontalScrollPadding, paddingRight: horizontalScrollPadding }]}
                onLayout={(e) => updateCarouselMetrics(promotedPosRef, setPromotedNav, { layoutWidth: e.nativeEvent.layout.width })}
                onContentSizeChange={(w) => updateCarouselMetrics(promotedPosRef, setPromotedNav, { contentWidth: w })}
                onScroll={(e) => {
                  updateCarouselMetrics(promotedPosRef, setPromotedNav, {
                    x: e.nativeEvent.contentOffset.x,
                    contentWidth: e.nativeEvent.contentSize.width,
                    layoutWidth: e.nativeEvent.layoutMeasurement.width,
                  });
                }}
                scrollEventThrottle={16}
              >
                {promotedSkills.map((skill) => (
                  <TouchableOpacity
                    key={`promo-${skill.id}`}
                    style={[
                      styles.promotedCard,
                      isSmallScreen && styles.promotedCardSmall,
                      isSmallScreen && { width: horizontalCardWidth, marginRight: horizontalCardGap },
                    ]}
                    onPress={() => router.push(`/skill/${skill.id}` as any)}
                    activeOpacity={0.85}
                  >
                    <Image source={{ uri: resolveImageUrl(skill.imageUrl, DEFAULT_SKILL_IMAGE) }} style={styles.promotedImage} defaultSource={{ uri: DEFAULT_SKILL_IMAGE }} />
                    <LinearGradient
                      colors={['transparent', 'rgba(0,0,0,0.8)']}
                      style={[styles.promotedGradient, isSmallScreen && styles.promotedGradientSmall]}
                    >
                      <View style={styles.promotedBadgeRow}>
                        <View style={styles.promotedBadgesGroup}>
                          <View style={[styles.promotedBadge, isSmallScreen && styles.promotedBadgeSmall]}>
                            <Sparkles size={isSmallScreen ? 8 : 10} color="#FFFFFF" />
                            <Text style={[styles.promotedBadgeText, isSmallScreen && styles.promotedBadgeTextSmall]}>PROMOTED</Text>
                          </View>
                          {skill.certificateStatus === 'approved' && (
                            <View style={[styles.promotedCertBadge, isSmallScreen && styles.promotedCertBadgeSmall]}>
                              <BadgeCheck size={isSmallScreen ? 9 : 11} color="#FFFFFF" />
                              <Text style={[styles.promotedCertBadgeText, isSmallScreen && styles.promotedCertBadgeTextSmall]}>CERTIFIED</Text>
                            </View>
                          )}
                        </View>
                        {skill.pricingModel !== 'free' && (
                          <View style={[styles.promotedPriceBadge, isSmallScreen && styles.promotedPriceBadgeSmall]}>
                            <Text style={[styles.promotedPriceText, isSmallScreen && styles.promotedPriceTextSmall]}>
                              {skill.pricingModel === 'per_session'
                                ? `${formatPrice(skill.pricePerSession ?? 0)}/session`
                                : `${formatPrice(skill.monthlyPrice ?? 0)}/mo`}
                            </Text>
                          </View>
                        )}
                      </View>
                      <View style={[styles.promotedContent, isSmallScreen && styles.promotedContentSmall]}>
                        <Text style={[styles.promotedSkillTitle, isSmallScreen && styles.promotedSkillTitleSmall]}>{skill.title}</Text>
                        <Text style={[styles.promotedTagline, isSmallScreen && styles.promotedTaglineSmall]}>{skill.promoTagline}</Text>
                        <View style={[styles.promotedTeacherRow, isSmallScreen && styles.promotedTeacherRowSmall]}>
                          <UserAvatar uri={skill.user?.avatarUrl} style={[styles.promotedAvatar, isSmallScreen && styles.promotedAvatarSmall]} />
                          <Text style={[styles.promotedTeacherName, isSmallScreen && styles.promotedTeacherNameSmall]}>{formatUsername(skill.user, allUsers)}</Text>
                          <View style={styles.promotedRating}>
                            <Star size={isSmallScreen ? 9 : 10} fill={Colors.light.accent} color={Colors.light.accent} />
                            <Text style={[styles.promotedRatingText, isSmallScreen && styles.promotedRatingTextSmall]}>{skill.user?.rating}</Text>
                          </View>
                        </View>
                      </View>
                    </LinearGradient>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

          {activeRole === 'learner' ? (
            <>
            {(() => {
              const featuredTeachers = homePromotions.filter((p) => p.targetType === 'profile').slice(0, 4);
              const featuredClasses = homePromotions.filter((p) => p.targetType === 'class').slice(0, 4);
              const recordPromoClick = (promoId: string) => {
                fetch(`${url}/promotions/${promoId}/event`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ type: 'click' }),
                }).catch(() => {});
              };
              if (featuredTeachers.length === 0 && featuredClasses.length === 0) return null;
              return (
                <View style={[styles.section, isSmallScreen && styles.sectionSmall, { gap: 18 }]}>
                  {featuredTeachers.length > 0 && (
                    <View style={{ gap: 10 }}>
                      <View style={[styles.matchesHeader, isSmallScreen && styles.matchesHeaderSmall, isDesktop && { paddingHorizontal: 28 }]}>
                        <View>
                          <Text style={[styles.matchesTitle, isSmallScreen && styles.matchesTitleSmall]}>Featured Teachers</Text>
                          <Text style={[styles.matchesSubtitle, isSmallScreen && styles.matchesSubtitleSmall]}>Sponsored verified educators</Text>
                        </View>
                        <View style={[styles.carouselNavRow, isSmallScreen && styles.carouselNavRowSmall]}>
                          <TouchableOpacity
                            style={[styles.carouselNavBtn, isSmallScreen && styles.carouselNavBtnSmall, !featuredTeachersNav.canLeft && styles.carouselNavBtnDisabled]}
                            onPress={() => handleScrollCarouselStep(featuredTeachersScrollRef, featuredTeachersPosRef, setFeaturedTeachersNav, 'left', isSmallScreen ? (horizontalCardWidth + horizontalCardGap) : 300)}
                            activeOpacity={0.7}
                            disabled={!featuredTeachersNav.canLeft}
                          >
                            <ChevronLeft size={isSmallScreen ? 14 : 16} color={!featuredTeachersNav.canLeft ? '#CCC' : '#333'} />
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.carouselNavBtn, isSmallScreen && styles.carouselNavBtnSmall, !featuredTeachersNav.canRight && styles.carouselNavBtnDisabled]}
                            onPress={() => handleScrollCarouselStep(featuredTeachersScrollRef, featuredTeachersPosRef, setFeaturedTeachersNav, 'right', isSmallScreen ? (horizontalCardWidth + horizontalCardGap) : 300)}
                            activeOpacity={0.7}
                            disabled={!featuredTeachersNav.canRight}
                          >
                            <ChevronRight size={isSmallScreen ? 14 : 16} color={!featuredTeachersNav.canRight ? '#CCC' : '#333'} />
                          </TouchableOpacity>
                        </View>
                      </View>
                      <ScrollView
                        ref={featuredTeachersScrollRef}
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ paddingHorizontal: isSmallScreen ? horizontalScrollPadding : skillGridPadding }}
                        onLayout={(e) => updateCarouselMetrics(featuredTeachersPosRef, setFeaturedTeachersNav, { layoutWidth: e.nativeEvent.layout.width })}
                        onContentSizeChange={(w) => updateCarouselMetrics(featuredTeachersPosRef, setFeaturedTeachersNav, { contentWidth: w })}
                        onScroll={(e) => {
                          updateCarouselMetrics(featuredTeachersPosRef, setFeaturedTeachersNav, {
                            x: e.nativeEvent.contentOffset.x,
                            contentWidth: e.nativeEvent.contentSize.width,
                            layoutWidth: e.nativeEvent.layoutMeasurement.width,
                          });
                        }}
                        scrollEventThrottle={16}
                      >
                        {featuredTeachers.map((p) => {
                          const isOwnFeaturedProfile = Boolean(
                            currentUser?.id && String(p.teacherId?._id || p.teacherId || p.targetId) === String(currentUser.id)
                          );
                          const cardW = isSmallScreen
                            ? horizontalCardWidth
                            : isDesktop
                              ? Math.floor((contentMaxWidth - skillGridPadding * 2 - 3 * skillGridGap) / 4)
                              : 280;
                          return (
                          <TouchableOpacity
                            key={p._id}
                            style={{
                              width: cardW,
                              marginRight: isSmallScreen ? horizontalCardGap : skillGridGap,
                              backgroundColor: '#FFFFFF',
                              borderRadius: 16,
                              padding: isSmallScreen ? 11 : 14,
                              borderWidth: 1.5,
                              borderColor: '#C7D2FE',
                              gap: 8,
                            }}
                            onPress={() => {
                              recordPromoClick(p._id);
                              router.push(`/profile/${p.teacherId}` as any);
                            }}
                            activeOpacity={0.85}
                          >
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <View style={{ backgroundColor: '#7C3AED', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 }}>
                                <Text style={{ fontSize: 10, fontWeight: '800', color: '#FFFFFF' }}>SPONSORED</Text>
                              </View>
                              {isOwnFeaturedProfile && (
                                <View style={{ backgroundColor: '#EEF2FF', borderWidth: 1, borderColor: '#C7D2FE', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 }}>
                                  <Text style={{ fontSize: 10, fontWeight: '800', color: '#4F46E5' }}>You</Text>
                                </View>
                              )}
                            </View>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: isSmallScreen ? 8 : 10 }}>
                              <UserAvatar uri={p.targetImage} style={{ width: isSmallScreen ? 36 : 44, height: isSmallScreen ? 36 : 44, borderRadius: isSmallScreen ? 18 : 22 }} />
                              <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: isSmallScreen ? 13 : 15, fontWeight: '800', color: '#0F172A' }} numberOfLines={1}>
                                  {formatUsername({ id: String(p.teacherId?._id || p.teacherId || p.targetId), username: p.teacherUsername, name: p.targetTitle }, allUsers)}
                                </Text>
                                <Text style={{ fontSize: isSmallScreen ? 11 : 12, color: '#64748B' }} numberOfLines={1}>{p.targetSubtitle}</Text>
                              </View>
                            </View>
                            <Text style={{ fontSize: isSmallScreen ? 11.5 : 12.5, fontWeight: '700', color: '#4F46E5' }}>View profile →</Text>
                          </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    </View>
                  )}

                  {featuredClasses.length > 0 && (() => {
                    const allClassesList = getClassesWithTeachers?.() || [];
                    const fcCardWidth = isSmallScreen
                      ? horizontalCardWidth
                      : isDesktop
                        ? Math.floor((contentMaxWidth - skillGridPadding * 2 - 3 * skillGridGap) / 4)
                        : 280;

                    return (
                    <View style={{ gap: 10 }}>
                      <View style={[styles.matchesHeader, isSmallScreen && styles.matchesHeaderSmall, isDesktop && { paddingHorizontal: 28 }]}>
                        <View>
                          <Text style={[styles.matchesTitle, isSmallScreen && styles.matchesTitleSmall]}>Featured Classes</Text>
                          <Text style={[styles.matchesSubtitle, isSmallScreen && styles.matchesSubtitleSmall]}>Sponsored live classes</Text>
                        </View>
                        <View style={[styles.carouselNavRow, isSmallScreen && styles.carouselNavRowSmall]}>
                          <TouchableOpacity
                            style={[styles.carouselNavBtn, isSmallScreen && styles.carouselNavBtnSmall, !featuredClassesNav.canLeft && styles.carouselNavBtnDisabled]}
                            onPress={() => handleScrollCarouselStep(featuredClassesScrollRef, featuredClassesPosRef, setFeaturedClassesNav, 'left', isSmallScreen ? (horizontalCardWidth + horizontalCardGap) : 300)}
                            activeOpacity={0.7}
                            disabled={!featuredClassesNav.canLeft}
                          >
                            <ChevronLeft size={isSmallScreen ? 14 : 16} color={!featuredClassesNav.canLeft ? '#CCC' : '#333'} />
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.carouselNavBtn, isSmallScreen && styles.carouselNavBtnSmall, !featuredClassesNav.canRight && styles.carouselNavBtnDisabled]}
                            onPress={() => handleScrollCarouselStep(featuredClassesScrollRef, featuredClassesPosRef, setFeaturedClassesNav, 'right', isSmallScreen ? (horizontalCardWidth + horizontalCardGap) : 300)}
                            activeOpacity={0.7}
                            disabled={!featuredClassesNav.canRight}
                          >
                            <ChevronRight size={isSmallScreen ? 14 : 16} color={!featuredClassesNav.canRight ? '#CCC' : '#333'} />
                          </TouchableOpacity>
                        </View>
                      </View>
                      <ScrollView
                        ref={featuredClassesScrollRef}
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ paddingHorizontal: isSmallScreen ? horizontalScrollPadding : skillGridPadding }}
                        onLayout={(e) => updateCarouselMetrics(featuredClassesPosRef, setFeaturedClassesNav, { layoutWidth: e.nativeEvent.layout.width })}
                        onContentSizeChange={(w) => updateCarouselMetrics(featuredClassesPosRef, setFeaturedClassesNav, { contentWidth: w })}
                        onScroll={(e) => {
                          updateCarouselMetrics(featuredClassesPosRef, setFeaturedClassesNav, {
                            x: e.nativeEvent.contentOffset.x,
                            contentWidth: e.nativeEvent.contentSize.width,
                            layoutWidth: e.nativeEvent.layoutMeasurement.width,
                          });
                        }}
                        scrollEventThrottle={16}
                      >
                        {featuredClasses.map((p) => {
                          const cls: any = allClassesList.find((c: any) => String(c.id) === String(p.targetId));
                          const statusRaw = String(cls?.status || 'open').toLowerCase();
                          const isLive = statusRaw === 'live' || statusRaw === 'ongoing';
                          const isCompleted = statusRaw === 'completed';
                          const isCancelled = statusRaw === 'cancelled';
                          const statusBg = isLive ? '#DCFCE7' : isCompleted ? '#F1F5F9' : isCancelled ? '#FEE2E2' : '#EEF2FF';
                          const statusColor = isLive ? '#15803D' : isCompleted ? '#475569' : isCancelled ? '#B91C1C' : '#4F46E5';
                          const statusLabel = statusRaw.charAt(0).toUpperCase() + statusRaw.slice(1);
                          const dateStr = cls?.startISO
                            ? `${new Date(cls.startISO).toLocaleDateString('en-IN', {
                                weekday: 'short',
                                day: 'numeric',
                                month: 'short',
                              })} • ${new Date(cls.startISO).toLocaleTimeString('en-IN', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}`
                            : 'Flexible schedule';
                          const coverUri = resolveImageUrl(cls?.coverImageUrl || p.targetImage, DEFAULT_SKILL_IMAGE) || DEFAULT_SKILL_IMAGE;
                          const isOwnFeaturedClass = Boolean(
                            currentUser?.id && String(p.teacherId?._id || p.teacherId || cls?.teacherId || '') === String(currentUser.id)
                          );

                          return (
                            <TouchableOpacity
                              key={p._id}
                              style={{
                                width: fcCardWidth,
                                marginRight: isSmallScreen ? horizontalCardGap : skillGridGap,
                                backgroundColor: '#FFFFFF',
                                borderRadius: 16,
                                overflow: 'hidden',
                                borderWidth: 1.5,
                                borderColor: '#C7D2FE',
                              }}
                              onPress={() => {
                                recordPromoClick(p._id);
                                router.push(`/class/${p.targetId}` as any);
                              }}
                              activeOpacity={0.85}
                            >
                              <View style={{ position: 'relative' }}>
                                <Image
                                  source={{ uri: coverUri }}
                                  style={{ width: '100%', height: isSmallScreen ? 104 : isDesktop ? 136 : 145, backgroundColor: '#F1F5F9' }}
                                  resizeMode="cover"
                                />
                                <View style={{ position: 'absolute', top: 8, left: 8, flexDirection: 'row', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                                  <View style={{ backgroundColor: '#7C3AED', paddingHorizontal: 7, paddingVertical: 2.5, borderRadius: 999 }}>
                                    <Text style={{ fontSize: 9.5, fontWeight: '800', color: '#FFFFFF', letterSpacing: 0.4 }}>SPONSORED</Text>
                                  </View>
                                  {isOwnFeaturedClass && (
                                    <View style={{ backgroundColor: '#EEF2FF', borderWidth: 1, borderColor: '#C7D2FE', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 }}>
                                      <Text style={{ fontSize: 9.5, fontWeight: '800', color: '#4F46E5' }}>Your Class</Text>
                                    </View>
                                  )}
                                </View>
                              </View>

                              <View style={{ padding: isSmallScreen ? 10 : isDesktop ? 14 : 15, gap: isSmallScreen ? 6 : 8 }}>
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                                  <View style={{ flex: 1, gap: 3 }}>
                                    {!!(cls?.category || p.targetCategory) && (
                                      <Text style={{ fontSize: isSmallScreen ? 9.5 : 11, fontWeight: '700', color: '#4F46E5', textTransform: 'uppercase' }} numberOfLines={1}>
                                        {cls?.category || p.targetCategory}
                                      </Text>
                                    )}
                                    <Text style={{ fontSize: isSmallScreen ? 13 : isDesktop ? 15 : 15.5, fontWeight: '800', color: '#0F172A' }} numberOfLines={2}>
                                      {cls?.title || p.targetTitle}
                                    </Text>
                                  </View>
                                  <View style={{ backgroundColor: statusBg, paddingHorizontal: isSmallScreen ? 7 : 10, paddingVertical: 3, borderRadius: 999 }}>
                                    <Text style={{ fontSize: isSmallScreen ? 9.5 : 11, fontWeight: '700', color: statusColor }}>{statusLabel}</Text>
                                  </View>
                                </View>

                                {!!cls?.description && !isSmallScreen && (
                                  <Text style={{ fontSize: 13, color: '#475569', lineHeight: 18 }} numberOfLines={2}>
                                    {cls.description}
                                  </Text>
                                )}

                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, paddingTop: 2 }}>
                                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                    <UserAvatar uri={cls?.teacher?.avatarUrl} style={{ width: isSmallScreen ? 20 : 26, height: isSmallScreen ? 20 : 26, borderRadius: isSmallScreen ? 10 : 13 }} />
                                    <Text style={{ fontSize: isSmallScreen ? 11.5 : 13, fontWeight: '600', color: '#1E293B' }} numberOfLines={1}>
                                      {formatUsername(cls?.teacher, allUsers, 'Teacher')}
                                    </Text>
                                  </View>
                                  <Text style={{ fontSize: isSmallScreen ? 10.5 : 12.5, color: '#64748B', fontWeight: '500' }} numberOfLines={1}>
                                    {dateStr}{cls?.durationMinutes ? ` • ${cls.durationMinutes} min` : ''}
                                  </Text>
                                </View>

                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 8 }}>
                                  <Text style={{ fontSize: isSmallScreen ? 11 : 13, fontWeight: '600', color: '#334155' }} numberOfLines={1}>
                                    {cls ? `${cls.enrolledCount ?? 0}/${cls.maxCapacity ?? 0} • ` : ''}
                                    <Text style={{ color: '#059669', fontWeight: '700' }}>
                                      {cls ? (cls.seatPriceCredits > 0 ? `${cls.seatPriceCredits} cr` : 'Free') : (p.targetSubtitle || 'Live')}
                                    </Text>
                                  </Text>
                                  {!isSmallScreen && <Text style={{ fontSize: 13, fontWeight: '700', color: '#4F46E5' }}>View Class →</Text>}
                                </View>
                              </View>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    </View>
                    );
                  })()}
                </View>
              );
            })()}
            <View style={[styles.section, isSmallScreen && styles.sectionSmall]} testID="learner-classes-section">
              <View style={[styles.matchesHeader, isSmallScreen && styles.matchesHeaderSmall, isDesktop && { paddingHorizontal: 28 }]}>
                <View style={[styles.matchesTitleGroup, isSmallScreen && styles.matchesTitleGroupSmall]}>
                  <Text style={[styles.matchesTitle, isSmallScreen && styles.matchesTitleSmall]}>Teacher Classes</Text>
                  <Text style={[styles.matchesSubtitle, isSmallScreen && styles.matchesSubtitleSmall]}>
                    Explore all live &amp; upcoming classes from verified teachers
                  </Text>
                </View>
                <View style={[styles.carouselNavRow, isSmallScreen && styles.carouselNavRowSmall]}>
                  <TouchableOpacity
                    style={[styles.carouselNavBtn, isSmallScreen && styles.carouselNavBtnSmall, !teacherClassesNav.canLeft && styles.carouselNavBtnDisabled]}
                    onPress={() => handleScrollCarouselStep(teacherClassesScrollRef, teacherClassesPosRef, setTeacherClassesNav, 'left', isSmallScreen ? (horizontalCardWidth + horizontalCardGap) : 300)}
                    activeOpacity={0.7}
                    disabled={!teacherClassesNav.canLeft}
                  >
                    <ChevronLeft size={isSmallScreen ? 14 : 16} color={!teacherClassesNav.canLeft ? '#CCC' : '#333'} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.carouselNavBtn, isSmallScreen && styles.carouselNavBtnSmall, !teacherClassesNav.canRight && styles.carouselNavBtnDisabled]}
                    onPress={() => handleScrollCarouselStep(teacherClassesScrollRef, teacherClassesPosRef, setTeacherClassesNav, 'right', isSmallScreen ? (horizontalCardWidth + horizontalCardGap) : 300)}
                    activeOpacity={0.7}
                    disabled={!teacherClassesNav.canRight}
                  >
                    <ChevronRight size={isSmallScreen ? 14 : 16} color={!teacherClassesNav.canRight ? '#CCC' : '#333'} />
                  </TouchableOpacity>
                </View>
              </View>

              {(() => {
                const allClasses = getClassesWithTeachers?.() || [];
                if (allClasses.length === 0) {
                  return (
                    <View style={[styles.emptyMatchesCard, isSmallScreen && styles.emptyMatchesCardSmall]}>
                      <Users size={isSmallScreen ? 18 : 22} color={Colors.light.textSecondary} />
                      <Text style={[styles.emptyMatchesTitle, isSmallScreen && styles.emptyMatchesTitleSmall]}>
                        No classes available yet
                      </Text>
                      <Text style={[styles.emptyMatchesSubtitle, isSmallScreen && styles.emptyMatchesSubtitleSmall]}>
                        Check back soon for upcoming teacher classes.
                      </Text>
                    </View>
                  );
                }

                const tcCardWidth = isSmallScreen
                  ? horizontalCardWidth
                  : isDesktop
                    ? Math.floor((contentMaxWidth - skillGridPadding * 2 - 3 * skillGridGap) / 4)
                    : 280;

                return (
                  <ScrollView
                    ref={teacherClassesScrollRef}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ paddingHorizontal: isSmallScreen ? horizontalScrollPadding : skillGridPadding }}
                    onLayout={(e) => updateCarouselMetrics(teacherClassesPosRef, setTeacherClassesNav, { layoutWidth: e.nativeEvent.layout.width })}
                    onContentSizeChange={(w) => updateCarouselMetrics(teacherClassesPosRef, setTeacherClassesNav, { contentWidth: w })}
                    onScroll={(e) => {
                      updateCarouselMetrics(teacherClassesPosRef, setTeacherClassesNav, {
                        x: e.nativeEvent.contentOffset.x,
                        contentWidth: e.nativeEvent.contentSize.width,
                        layoutWidth: e.nativeEvent.layoutMeasurement.width,
                      });
                    }}
                    scrollEventThrottle={16}
                  >
                    {allClasses.map((cls: any) => {
                      const statusRaw = String(cls.status || 'upcoming').toLowerCase();
                      const isLive = statusRaw === 'live' || statusRaw === 'ongoing';
                      const isCompleted = statusRaw === 'completed';
                      const isCancelled = statusRaw === 'cancelled';
                      const statusBg = isLive ? '#DCFCE7' : isCompleted ? '#F1F5F9' : isCancelled ? '#FEE2E2' : '#EEF2FF';
                      const statusColor = isLive ? '#15803D' : isCompleted ? '#475569' : isCancelled ? '#B91C1C' : '#4F46E5';
                      const statusLabel = statusRaw.charAt(0).toUpperCase() + statusRaw.slice(1);
                      const dateStr = cls.startISO
                        ? `${new Date(cls.startISO).toLocaleDateString('en-IN', {
                            weekday: 'short',
                            day: 'numeric',
                            month: 'short',
                          })} • ${new Date(cls.startISO).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}`
                        : 'Flexible schedule';
                      const coverUri = resolveImageUrl(cls.coverImageUrl, DEFAULT_SKILL_IMAGE) || DEFAULT_SKILL_IMAGE;

                      return (
                        <TouchableOpacity
                          key={cls.id}
                          style={{
                            width: tcCardWidth,
                            marginRight: isSmallScreen ? horizontalCardGap : skillGridGap,
                            backgroundColor: '#FFFFFF',
                            borderRadius: 16,
                            overflow: 'hidden',
                            borderWidth: 1,
                            borderColor: '#E2E8F0',
                          }}
                          onPress={() => router.push(`/class/${cls.id}` as any)}
                          activeOpacity={0.85}
                        >
                          <Image
                            source={{ uri: coverUri }}
                            style={{ width: '100%', height: isSmallScreen ? 104 : isDesktop ? 136 : 145, backgroundColor: '#F1F5F9' }}
                            resizeMode="cover"
                          />
                          <View style={{ padding: isSmallScreen ? 10 : isDesktop ? 14 : 15, gap: isSmallScreen ? 6 : 8 }}>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                            <View style={{ flex: 1, gap: 3 }}>
                              {!!cls.category && (
                                <Text style={{ fontSize: isSmallScreen ? 9.5 : 11, fontWeight: '700', color: '#4F46E5', textTransform: 'uppercase' }} numberOfLines={1}>
                                  {cls.category}
                                </Text>
                              )}
                              <Text style={{ fontSize: isSmallScreen ? 13 : isDesktop ? 15 : 15.5, fontWeight: '800', color: '#0F172A' }} numberOfLines={2}>
                                {cls.title}
                              </Text>
                            </View>
                            <View style={{ backgroundColor: statusBg, paddingHorizontal: isSmallScreen ? 7 : 10, paddingVertical: 3, borderRadius: 999 }}>
                              <Text style={{ fontSize: isSmallScreen ? 9.5 : 11, fontWeight: '700', color: statusColor }}>{statusLabel}</Text>
                            </View>
                          </View>

                          {!!cls.description && !isSmallScreen && (
                            <Text style={{ fontSize: 13, color: '#475569', lineHeight: 18 }} numberOfLines={2}>
                              {cls.description}
                            </Text>
                          )}

                          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, paddingTop: 2 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                              <UserAvatar uri={cls.teacher?.avatarUrl} style={{ width: isSmallScreen ? 20 : 26, height: isSmallScreen ? 20 : 26, borderRadius: isSmallScreen ? 10 : 13 }} />
                              <Text style={{ fontSize: isSmallScreen ? 11.5 : 13, fontWeight: '600', color: '#1E293B' }} numberOfLines={1}>
                                {formatUsername(cls.teacher, allUsers, 'Teacher')}
                              </Text>
                            </View>
                            <Text style={{ fontSize: isSmallScreen ? 10.5 : 12.5, color: '#64748B', fontWeight: '500' }} numberOfLines={1}>
                              {dateStr}{cls.durationMinutes ? ` • ${cls.durationMinutes} min` : ''}
                            </Text>
                          </View>

                          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 8 }}>
                            <Text style={{ fontSize: isSmallScreen ? 11 : 13, fontWeight: '600', color: '#334155' }} numberOfLines={1}>
                              {cls.enrolledCount ?? 0}/{cls.maxCapacity ?? 0} •{' '}
                              <Text style={{ color: '#059669', fontWeight: '700' }}>
                                {cls.seatPriceCredits > 0 ? `${cls.seatPriceCredits} cr` : 'Free'}
                              </Text>
                            </Text>
                            {!isSmallScreen && <Text style={{ fontSize: 13, fontWeight: '700', color: '#4F46E5' }}>View Class →</Text>}
                          </View>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                );
              })()}
            </View>
            </>
          ) : (
          <>
          <View style={[styles.matchesSection, isSmallScreen && styles.matchesSectionSmall]} testID="smart-matches-section">
            <View style={[styles.matchesHeader, isSmallScreen && styles.matchesHeaderSmall]}>
              <View style={[styles.matchesTitleGroup, isSmallScreen && styles.matchesTitleGroupSmall]}>
                <Text style={[styles.matchesTitle, isSmallScreen && styles.matchesTitleSmall]}>Smart Matches</Text>
                <Text style={[styles.matchesSubtitle, isSmallScreen && styles.matchesSubtitleSmall]}>{matchesSubtitle}</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: isSmallScreen ? 6 : 8 }}>
                <TouchableOpacity
                  style={[styles.refreshButton, isSmallScreen && styles.refreshButtonSmall, isRefreshing && { opacity: 0.8 }]}
                  onPress={handleRefresh}
                  disabled={isRefreshing}
                  activeOpacity={0.85}
                  testID="refresh-matches"
                >
                  {isRefreshing ? (
                    <ActivityIndicator size="small" color={Colors.light.primary} style={{ marginRight: 4 }} />
                  ) : (
                    <RefreshCcw size={isSmallScreen ? 13 : 16} color={Colors.light.primary} />
                  )}
                  <Text style={[styles.refreshText, isSmallScreen && styles.refreshTextSmall]}>{isRefreshing ? 'Loading...' : 'Refresh'}</Text>
                </TouchableOpacity>

                {hasMatches && (
                  <View style={[styles.carouselNavRow, isSmallScreen && styles.carouselNavRowSmall]}>
                    <TouchableOpacity
                      style={[styles.carouselNavBtn, isSmallScreen && styles.carouselNavBtnSmall, !matchesNav.canLeft && styles.carouselNavBtnDisabled]}
                      onPress={() => handleScrollCarouselStep(matchesScrollRef, matchesPosRef, setMatchesNav, 'left', isSmallScreen ? (horizontalCardWidth + horizontalCardGap) : 300)}
                      activeOpacity={0.7}
                      disabled={!matchesNav.canLeft}
                    >
                      <ChevronLeft size={isSmallScreen ? 14 : 16} color={!matchesNav.canLeft ? '#CCC' : '#333'} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.carouselNavBtn, isSmallScreen && styles.carouselNavBtnSmall, !matchesNav.canRight && styles.carouselNavBtnDisabled]}
                      onPress={() => handleScrollCarouselStep(matchesScrollRef, matchesPosRef, setMatchesNav, 'right', isSmallScreen ? (horizontalCardWidth + horizontalCardGap) : 300)}
                      activeOpacity={0.7}
                      disabled={!matchesNav.canRight}
                    >
                      <ChevronRight size={isSmallScreen ? 14 : 16} color={!matchesNav.canRight ? '#CCC' : '#333'} />
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>
            {hasMatches ? (
              <ScrollView
                ref={matchesScrollRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={[styles.matchesScroll, isSmallScreen && { paddingLeft: horizontalScrollPadding, paddingRight: horizontalScrollPadding }, isDesktop && { paddingLeft: 28, paddingRight: 28 }]}
                onLayout={(e) => updateCarouselMetrics(matchesPosRef, setMatchesNav, { layoutWidth: e.nativeEvent.layout.width })}
                onContentSizeChange={(w) => updateCarouselMetrics(matchesPosRef, setMatchesNav, { contentWidth: w })}
                onScroll={(e) => {
                  updateCarouselMetrics(matchesPosRef, setMatchesNav, {
                    x: e.nativeEvent.contentOffset.x,
                    contentWidth: e.nativeEvent.contentSize.width,
                    layoutWidth: e.nativeEvent.layoutMeasurement.width,
                  });
                }}
                scrollEventThrottle={16}
              >
                {topRecommendations.map((match) => (
                  <MatchCard
                    key={match.user.id}
                    recommendation={match}
                    onPress={() => router.push(`/profile/${match.user.id}` as any)}
                    testID={`match-card-${match.user.id}`}
                    cardWidth={isSmallScreen ? horizontalCardWidth : undefined}
                    cardMarginRight={isSmallScreen ? horizontalCardGap : undefined}
                  />
                ))}
              </ScrollView>
            ) : (
              <View style={[styles.emptyMatchesCard, isSmallScreen && styles.emptyMatchesCardSmall]}>
                <Users size={isSmallScreen ? 18 : 22} color={Colors.light.textSecondary} />
                <Text style={[styles.emptyMatchesTitle, isSmallScreen && styles.emptyMatchesTitleSmall]}>No matches yet</Text>
                <Text style={[styles.emptyMatchesSubtitle, isSmallScreen && styles.emptyMatchesSubtitleSmall]}>Share what you can teach to see instant connections.</Text>
              </View>
            )}
          </View>

          <View style={[styles.teachSection, isSmallScreen && styles.teachSectionSmall]} testID="teach-matches-section">
            <View style={[styles.matchesHeader, isSmallScreen && styles.matchesHeaderSmall]}>
              <View style={[styles.matchesTitleGroup, isSmallScreen && styles.matchesTitleGroupSmall]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: isSmallScreen ? 6 : 8 }}>
                  {secondarySection && <secondarySection.icon size={isSmallScreen ? 15 : 20} color={secondarySection.color} />}
                  <Text style={[styles.teachTitle, isSmallScreen && styles.teachTitleSmall]}>{secondarySection?.title ?? ''}</Text>
                </View>
                <Text style={[styles.matchesSubtitle, isSmallScreen && styles.matchesSubtitleSmall]}>{secondarySection?.subtitle ?? ''}</Text>
              </View>
            </View>
            {secondarySection?.items.map((match) => (
              <TouchableOpacity
                key={`sec-${match.user.id}`}
                style={[styles.teachCard, isSmallScreen && styles.teachCardSmall]}
                onPress={() => router.push(`/profile/${match.user.id}` as any)}
                activeOpacity={0.85}
                testID={`sec-card-${match.user.id}`}
              >
                <UserAvatar uri={match.user.avatarUrl} style={[styles.teachAvatar, isSmallScreen && styles.teachAvatarSmall]} />
                <View style={[styles.teachInfo, isSmallScreen && styles.teachInfoSmall]}>
                  <Text style={[styles.teachName, isSmallScreen && styles.teachNameSmall]}>{formatUsername(match.user, allUsers)}</Text>
                  <View style={[styles.teachSkillsRow, isSmallScreen && styles.teachSkillsRowSmall]}>
                    {secondarySection.chips(match).map((skill, index) => {
                      const skillText = typeof skill === 'string' ? skill : (skill as any)?.title || String(skill);
                      return (
                        <View key={`${match.user.id}-${index}`} style={[styles.teachChip, isSmallScreen && styles.teachChipSmall]}>
                          <Text style={[styles.teachChipText, isSmallScreen && styles.teachChipTextSmall]}>{skillText}</Text>
                        </View>
                      );
                    })}
                  </View>
                </View>
                <View style={styles.teachCompatibility}>
                  <Text style={[styles.teachCompatibilityValue, isSmallScreen && styles.teachCompatibilityValueSmall]}>{match.compatibility}</Text>
                  <Text style={[styles.teachCompatibilityLabel, isSmallScreen && styles.teachCompatibilityLabelSmall]}>match</Text>
                </View>
              </TouchableOpacity>
            ))}
            {secondarySection && secondarySection.items.length === 0 && (
              <View style={[styles.emptyTeachCard, isSmallScreen && styles.emptyTeachCardSmall]}>
                <Text style={[styles.emptyMatchesTitle, isSmallScreen && styles.emptyMatchesTitleSmall]}>No matches here yet — add more skills to your profile.</Text>
              </View>
            )}
          </View>
          </>
          )}

          {/* Trending Courses Carousel (Learner & Swapper roles, sorted by total purchased) */}
          {trendingCourses.length > 0 && (() => {
            const tcCardWidth = isSmallScreen
              ? horizontalCardWidth
              : isDesktop
                ? Math.floor((contentMaxWidth - skillGridPadding * 2 - 3 * skillGridGap) / 4)
                : 280;

            return (
              <View style={[styles.section, isSmallScreen && styles.sectionSmall]} testID="trending-courses-section">
                <View style={[styles.matchesHeader, isSmallScreen && styles.matchesHeaderSmall, isDesktop && { paddingHorizontal: 28 }]}>
                  <View style={[styles.matchesTitleGroup, isSmallScreen && styles.matchesTitleGroupSmall]}>
                    <Text style={[styles.matchesTitle, isSmallScreen && styles.matchesTitleSmall]}>Trending Courses</Text>
                    <Text style={[styles.matchesSubtitle, isSmallScreen && styles.matchesSubtitleSmall]}>
                      Most purchased courses
                    </Text>
                  </View>
                  <View style={[styles.carouselNavRow, isSmallScreen && styles.carouselNavRowSmall]}>
                    <TouchableOpacity
                      style={[styles.carouselNavBtn, isSmallScreen && styles.carouselNavBtnSmall, !trendingCoursesNav.canLeft && styles.carouselNavBtnDisabled]}
                      onPress={() => handleScrollCarouselStep(trendingCoursesScrollRef, trendingCoursesPosRef, setTrendingCoursesNav, 'left', isSmallScreen ? (horizontalCardWidth + horizontalCardGap) : 300)}
                      activeOpacity={0.7}
                      disabled={!trendingCoursesNav.canLeft}
                    >
                      <ChevronLeft size={isSmallScreen ? 14 : 16} color={!trendingCoursesNav.canLeft ? '#CCC' : '#333'} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.carouselNavBtn, isSmallScreen && styles.carouselNavBtnSmall, !trendingCoursesNav.canRight && styles.carouselNavBtnDisabled]}
                      onPress={() => handleScrollCarouselStep(trendingCoursesScrollRef, trendingCoursesPosRef, setTrendingCoursesNav, 'right', isSmallScreen ? (horizontalCardWidth + horizontalCardGap) : 300)}
                      activeOpacity={0.7}
                      disabled={!trendingCoursesNav.canRight}
                    >
                      <ChevronRight size={isSmallScreen ? 14 : 16} color={!trendingCoursesNav.canRight ? '#CCC' : '#333'} />
                    </TouchableOpacity>
                  </View>
                </View>

                <ScrollView
                  ref={trendingCoursesScrollRef}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ paddingHorizontal: isSmallScreen ? horizontalScrollPadding : skillGridPadding }}
                  onLayout={(e) => updateCarouselMetrics(trendingCoursesPosRef, setTrendingCoursesNav, { layoutWidth: e.nativeEvent.layout.width })}
                  onContentSizeChange={(w) => updateCarouselMetrics(trendingCoursesPosRef, setTrendingCoursesNav, { contentWidth: w })}
                  onScroll={(e) => {
                    updateCarouselMetrics(trendingCoursesPosRef, setTrendingCoursesNav, {
                      x: e.nativeEvent.contentOffset.x,
                      contentWidth: e.nativeEvent.contentSize.width,
                      layoutWidth: e.nativeEvent.layoutMeasurement.width,
                    });
                  }}
                  scrollEventThrottle={16}
                >
                  {trendingCourses.map((course) => {
                    const teacherObj = typeof course.teacherId === 'object' ? course.teacherId : null;
                    const teacherHandle = teacherObj?.username
                      ? `@${teacherObj.username}`
                      : teacherObj?.name || 'Instructor';
                    const thumbUri = course.thumbnail
                      ? resolveCourseAssetUrl(course.thumbnail)
                      : DEFAULT_SKILL_IMAGE;

                    return (
                      <TouchableOpacity
                        key={course._id}
                        style={{
                          width: tcCardWidth,
                          marginRight: isSmallScreen ? horizontalCardGap : skillGridGap,
                          backgroundColor: '#FFFFFF',
                          borderRadius: 16,
                          overflow: 'hidden',
                          borderWidth: 1,
                          borderColor: '#E2E8F0',
                        }}
                        onPress={() => router.push(`/course/${course._id}` as any)}
                        activeOpacity={0.85}
                      >
                        <View style={{ position: 'relative' }}>
                          {course.thumbnail ? (
                            <Image
                              source={{ uri: thumbUri }}
                              style={{ width: '100%', height: isSmallScreen ? 104 : isDesktop ? 136 : 145, backgroundColor: '#EEF2FF' }}
                              resizeMode="cover"
                            />
                          ) : (
                            <View style={{ width: '100%', height: isSmallScreen ? 104 : isDesktop ? 136 : 145, backgroundColor: '#EEF2FF', justifyContent: 'center', alignItems: 'center' }}>
                              <PlayCircle size={32} color="#6366F1" />
                            </View>
                          )}
                          <View style={{ position: 'absolute', top: 8, left: 8, backgroundColor: '#4F46E5', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 }}>
                            <Text style={{ fontSize: 9.5, fontWeight: '800', color: '#FFFFFF' }}>
                              {Number(course.priceInr || 0) > 0 ? `₹${course.priceInr}` : 'Free'}
                            </Text>
                          </View>
                        </View>

                        <View style={{ padding: isSmallScreen ? 10 : isDesktop ? 14 : 15, gap: isSmallScreen ? 5 : 7 }}>
                          <Text style={{ fontSize: isSmallScreen ? 9.5 : 11, fontWeight: '700', color: '#4F46E5', textTransform: 'uppercase' }} numberOfLines={1}>
                            {course.category}{course.subCategory ? ` • ${course.subCategory}` : ''}
                          </Text>

                          <Text style={{ fontSize: isSmallScreen ? 13 : isDesktop ? 15 : 15.5, fontWeight: '800', color: '#0F172A' }} numberOfLines={2}>
                            {course.title}
                          </Text>

                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <UserAvatar
                              uri={teacherObj?.avatarUrl || teacherObj?.avatar || ''}
                              style={{ width: 20, height: 20, borderRadius: 10 }}
                              resizeMode="cover"
                            />
                            <Text style={{ fontSize: isSmallScreen ? 11 : 12.5, fontWeight: '600', color: '#475569', flex: 1 }} numberOfLines={1}>
                              {teacherHandle}
                            </Text>
                          </View>

                          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4, paddingTop: 2 }}>
                            <Text style={{ fontSize: isSmallScreen ? 10.5 : 12, color: '#64748B', fontWeight: '600' }} numberOfLines={1}>
                              {course.enrolledCount || 0} enrolled • {formatDuration(course.totalDurationSec)}
                            </Text>
                            {!isSmallScreen && (
                              <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#4F46E5' }}>
                                View →
                              </Text>
                            )}
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            );
          })()}

          <View style={[styles.section, isSmallScreen && styles.sectionSmall]}>
            <View style={[styles.sectionHeader, isSmallScreen && styles.sectionHeaderSmall, isDesktop && { paddingHorizontal: 28 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: isSmallScreen ? 6 : 8, flex: 1 }}>
                <Text style={[styles.sectionTitleWithoutPadding, isSmallScreen && styles.sectionTitleWithoutPaddingSmall]}>Featured</Text>
                <Zap size={isSmallScreen ? 15 : 18} color={Colors.light.accent} fill={Colors.light.accent} />
              </View>
              <View style={[styles.carouselNavRow, isSmallScreen && styles.carouselNavRowSmall]}>
                <TouchableOpacity
                  style={[styles.carouselNavBtn, isSmallScreen && styles.carouselNavBtnSmall, !featuredNav.canLeft && styles.carouselNavBtnDisabled]}
                  onPress={() => handleScrollCarouselStep(featuredScrollRef, featuredPosRef, setFeaturedNav, 'left', isSmallScreen ? (horizontalCardWidth + horizontalCardGap) : 320)}
                  activeOpacity={0.7}
                  disabled={!featuredNav.canLeft}
                >
                  <ChevronLeft size={isSmallScreen ? 14 : 16} color={!featuredNav.canLeft ? '#CCC' : '#333'} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.carouselNavBtn, isSmallScreen && styles.carouselNavBtnSmall, !featuredNav.canRight && styles.carouselNavBtnDisabled]}
                  onPress={() => handleScrollCarouselStep(featuredScrollRef, featuredPosRef, setFeaturedNav, 'right', isSmallScreen ? (horizontalCardWidth + horizontalCardGap) : 320)}
                  activeOpacity={0.7}
                  disabled={!featuredNav.canRight}
                >
                  <ChevronRight size={isSmallScreen ? 14 : 16} color={!featuredNav.canRight ? '#CCC' : '#333'} />
                </TouchableOpacity>
              </View>
            </View>
            <ScrollView
              ref={featuredScrollRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[styles.featuredScroll, isSmallScreen && { paddingLeft: horizontalScrollPadding, paddingRight: horizontalScrollPadding }, isDesktop && { paddingLeft: 28, paddingRight: 28 }]}
              onLayout={(e) => updateCarouselMetrics(featuredPosRef, setFeaturedNav, { layoutWidth: e.nativeEvent.layout.width })}
              onContentSizeChange={(w) => updateCarouselMetrics(featuredPosRef, setFeaturedNav, { contentWidth: w })}
              onScroll={(e) => {
                updateCarouselMetrics(featuredPosRef, setFeaturedNav, {
                  x: e.nativeEvent.contentOffset.x,
                  contentWidth: e.nativeEvent.contentSize.width,
                  layoutWidth: e.nativeEvent.layoutMeasurement.width,
                });
              }}
              scrollEventThrottle={16}
            >
              {featuredSkills.map((skill) => (
                <TouchableOpacity
                  key={skill.id}
                  style={[
                    styles.featuredCard,
                    isSmallScreen && styles.featuredCardSmall,
                    isSmallScreen && { width: horizontalCardWidth, marginRight: horizontalCardGap },
                    isDesktop && { width: 240, height: 270, borderRadius: 18 },
                  ]}
                  onPress={() => router.push(`/skill/${skill.id}` as any)}
                >
                  <Image
                    source={{ uri: resolveImageUrl(skill.imageUrl, DEFAULT_SKILL_IMAGE) }}
                    style={styles.featuredImage}
                    defaultSource={{ uri: DEFAULT_SKILL_IMAGE }}
                  />
                  <LinearGradient
                    colors={['transparent', 'rgba(0,0,0,0.85)']}
                    style={[styles.featuredOverlay, isSmallScreen && styles.featuredOverlaySmall, isDesktop && { padding: 14 }]}
                  >
                    <View style={styles.featuredBadgeRow}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: isSmallScreen ? 4 : 6 }}>
                        <View style={[styles.levelBadge, isSmallScreen && styles.levelBadgeSmall]}>
                          <Text style={[styles.levelBadgeText, isSmallScreen && styles.levelBadgeTextSmall]}>{skill.level}</Text>
                        </View>
                        {skill.certificateStatus === 'approved' && (
                          <View style={[styles.featuredCertBadge, isSmallScreen && styles.featuredCertBadgeSmall]}>
                            <BadgeCheck size={isSmallScreen ? 9 : 11} color="#34D399" />
                            <Text style={[styles.featuredCertBadgeText, isSmallScreen && styles.featuredCertBadgeTextSmall]}>Certified</Text>
                          </View>
                        )}
                      </View>
                      <View style={[styles.trendingBadge, isSmallScreen && styles.trendingBadgeSmall]}>
                        <TrendingUp size={isSmallScreen ? 10 : 12} color="#FFFFFF" />
                      </View>
                    </View>
                    <View style={[styles.featuredContent, isSmallScreen && styles.featuredContentSmall]}>
                      <Text style={[styles.featuredCategory, isSmallScreen && styles.featuredCategorySmall, isDesktop && { fontSize: 10 }]}>{skill.category}</Text>
                      <Text style={[styles.featuredTitle, isSmallScreen && styles.featuredTitleSmall, isDesktop && { fontSize: 16, lineHeight: 20 }]} numberOfLines={2}>
                        {skill.title}
                      </Text>
                      <View style={[styles.featuredUser, isSmallScreen && styles.featuredUserSmall]}>
                        <UserAvatar
                          uri={skill.user.avatarUrl}
                          style={[styles.featuredAvatar, isSmallScreen && styles.featuredAvatarSmall, isDesktop && { width: 26, height: 26, borderRadius: 13 }]}
                        />
                        <View style={styles.featuredUserInfo}>
                          <Text style={[styles.featuredUserName, isSmallScreen && styles.featuredUserNameSmall, isDesktop && { fontSize: 12 }]}>
                            {formatUsername(skill.user, allUsers)}
                          </Text>
                          <View style={styles.featuredRating}>
                            <Star size={isSmallScreen ? 9 : 10} fill={Colors.light.accent} color={Colors.light.accent} />
                            <Text style={[styles.featuredRatingText, isSmallScreen && styles.featuredRatingTextSmall, isDesktop && { fontSize: 11 }]}>{skill.user.rating}</Text>
                          </View>
                        </View>
                      </View>
                    </View>
                  </LinearGradient>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          <View style={[styles.section, isSmallScreen && styles.sectionSmall]}>
            <Text style={[styles.sectionTitle, isSmallScreen && styles.sectionTitleSmall, isDesktop && { paddingHorizontal: 28 }]}>Categories</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[styles.categoriesScroll, isSmallScreen && styles.categoriesScrollSmall, isDesktop && { paddingHorizontal: 28 }]}
            >
              {['All', ...MAIN_CATEGORIES].map((category) => (
                <TouchableOpacity
                  key={category}
                  style={[
                    styles.categoryChip,
                    isSmallScreen && styles.categoryChipSmall,
                    isDesktop && { paddingHorizontal: 14, paddingVertical: 8 },
                    selectedCategory === category && styles.categoryChipActive,
                  ]}
                  onPress={() => {
                    setSelectedCategory(category);
                    setSelectedSubcategory('All');
                  }}
                >
                  <Text
                    style={[
                      styles.categoryText,
                      isSmallScreen && styles.categoryTextSmall,
                      isDesktop && { fontSize: 13 },
                      selectedCategory === category && styles.categoryTextActive,
                    ]}
                  >
                    {category}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {selectedCategory !== 'All' && getSubcategoriesForCategory(selectedCategory).length > 0 && (
              <View style={[styles.subcategoriesContainer, isSmallScreen && styles.subcategoriesContainerSmall]}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={[styles.subcategoriesScroll, isSmallScreen && styles.subcategoriesScrollSmall, isDesktop && { paddingHorizontal: 28 }]}
                >
                  <TouchableOpacity
                    style={[
                      styles.subcategoryChip,
                      isSmallScreen && styles.subcategoryChipSmall,
                      selectedSubcategory === 'All' && styles.subcategoryChipActive,
                    ]}
                    onPress={() => setSelectedSubcategory('All')}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.subcategoryText,
                        isSmallScreen && styles.subcategoryTextSmall,
                        selectedSubcategory === 'All' && styles.subcategoryTextActive,
                      ]}
                    >
                      All {selectedCategory}
                    </Text>
                  </TouchableOpacity>
                  {getSubcategoriesForCategory(selectedCategory).map((sub) => (
                    <TouchableOpacity
                      key={sub}
                      style={[
                        styles.subcategoryChip,
                        isSmallScreen && styles.subcategoryChipSmall,
                        selectedSubcategory === sub && styles.subcategoryChipActive,
                      ]}
                      onPress={() => setSelectedSubcategory(sub)}
                      activeOpacity={0.75}
                    >
                      <Text
                        style={[
                          styles.subcategoryText,
                          isSmallScreen && styles.subcategoryTextSmall,
                          selectedSubcategory === sub && styles.subcategoryTextActive,
                        ]}
                      >
                        {sub}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}
          </View>

          <View style={[styles.section, isSmallScreen && styles.sectionSmall]}>
            <View style={[styles.skillsSectionHeader, isSmallScreen && styles.skillsSectionHeaderSmall, isSmallScreen && { paddingHorizontal: skillGridPadding }, isDesktop && { paddingHorizontal: 28 }]}>
              <Text style={[styles.sectionTitleWithoutPadding, isSmallScreen && styles.sectionTitleWithoutPaddingSmall]}>
                {selectedCategory === 'All'
                  ? 'All Skills'
                  : selectedSubcategory !== 'All'
                    ? `${selectedCategory} • ${selectedSubcategory}`
                    : selectedCategory}
              </Text>
              <View style={[styles.skillsCountBadge, isSmallScreen && styles.skillsCountBadgeSmall]}>
                <Text style={[styles.skillsCountText, isSmallScreen && styles.skillsCountTextSmall]}>
                  {filteredSkills.length} {filteredSkills.length === 1 ? 'skill' : 'skills'}
                </Text>
              </View>
            </View>
            <View style={[
              styles.skillsGrid,
              {
                paddingHorizontal: skillGridPadding,
                gap: skillGridGap,
                flexDirection: 'row',
                flexWrap: 'wrap',
              }
            ]}>
              {filteredSkills.map((skill) => {
                const isMySkill = !!(currentUser?.id && String(skill.userId || skill.user?.id || skill.user?._id || '') === String(currentUser.id || (currentUser as any)._id || ''));
                return (
                <TouchableOpacity
                  key={skill.id}
                  style={[
                    styles.skillCard,
                    isSmallScreen && styles.skillCardMobile,
                    {
                      width: skillCardWidth,
                    },
                  ]}
                  onPress={() => router.push(`/skill/${skill.id}` as any)}
                  activeOpacity={0.85}
                >
                  <View style={styles.skillImageWrapper}>
                    <Image
                      source={{ uri: resolveImageUrl(skill.imageUrl, getCategoryImageUrl(skill.category || skill.title)) }}
                      style={[
                        styles.skillImage,
                        isSmallScreen
                          ? { height: 125 }
                          : numSkillColumns >= 4
                            ? { height: 145 }
                            : numSkillColumns >= 3
                              ? { height: 160 }
                              : { height: 180 }
                      ]}
                      defaultSource={{ uri: DEFAULT_SKILL_IMAGE }}
                    />
                    <View style={styles.skillImageBadgesRow}>
                      {isMySkill && (
                        <View style={styles.mySkillBadge}>
                          <Text style={styles.mySkillBadgeText}>You</Text>
                        </View>
                      )}
                      {skill.promoted && (
                        <View style={styles.promotedMiniBadge}>
                          <Sparkles size={9} color="#FFFFFF" />
                          <Text style={styles.promotedMiniBadgeText}>Promoted</Text>
                        </View>
                      )}
                    </View>
                    {skill.pricingModel && skill.pricingModel !== 'free' && (
                      <View style={styles.skillPriceTag}>
                        <Text style={styles.skillPriceTagText}>
                          {skill.pricingModel === 'per_session'
                            ? `${formatPrice(skill.pricePerSession ?? 0)}/session`
                            : `${formatPrice(skill.monthlyPrice ?? 0)}/mo`}
                        </Text>
                      </View>
                    )}
                  </View>
                  <View style={[styles.skillContent, isSmallScreen && styles.skillContentMobile]}>
                    <View style={[styles.skillHeader, isSmallScreen && styles.skillHeaderMobile]}>
                      <Text style={[styles.categoryLabel, isSmallScreen && styles.categoryLabelMobile]}>
                        {skill.category}
                      </Text>
                      <View style={[
                        { flexDirection: 'row', alignItems: 'center', gap: isSmallScreen ? 4 : 6, flexShrink: 0 },
                        isSmallScreen && { flexWrap: 'wrap', width: '100%', marginTop: 2 }
                      ]}>
                        {skill.certificateStatus === 'approved' && (
                          <View style={[styles.skillCertifiedBadge, isSmallScreen && styles.skillCertifiedBadgeMobile]}>
                            <BadgeCheck size={isSmallScreen ? 9.5 : 11} color="#10B981" />
                            <Text style={[styles.skillCertifiedBadgeText, isSmallScreen && styles.skillCertifiedBadgeTextMobile]}>Certified</Text>
                          </View>
                        )}
                        <View style={[styles.skillLevelBadge, isSmallScreen && styles.skillLevelBadgeMobile]}>
                          <Text style={[styles.skillLevelText, isSmallScreen && styles.skillLevelTextMobile]}>{skill.level}</Text>
                        </View>
                      </View>
                    </View>
                    <Text style={[styles.skillTitle, isSmallScreen && styles.skillTitleMobile]}>
                      {skill.title}
                    </Text>
                    <View style={[styles.skillFooter, isSmallScreen && styles.skillFooterMobile]}>
                      <View style={[styles.userInfo, isSmallScreen && styles.userInfoMobile]}>
                        <UserAvatar
                          uri={skill.user?.avatarUrl}
                          style={[styles.userAvatar, isSmallScreen && styles.userAvatarMobile]}
                        />
                        <Text style={[styles.userName, isSmallScreen && styles.userNameMobile]}>
                          {formatUsername(skill.user, allUsers)}
                        </Text>
                      </View>
                      <View style={[styles.ratingContainer, isSmallScreen && styles.ratingContainerMobile]}>
                        <Star size={isSmallScreen ? 10 : 12} fill={Colors.light.accent} color={Colors.light.accent} />
                        <Text style={[styles.ratingText, isSmallScreen && styles.ratingTextMobile]}>{skill.user?.rating ?? 5.0}</Text>
                      </View>
                    </View>
                  </View>
                </TouchableOpacity>
              );})}
            </View>
          </View>

          <View style={[styles.bottomSpacer, isSmallScreen && styles.bottomSpacerSmall]} />
        </View>
      </ScrollView>

      <TouchableOpacity
        style={[styles.aiFab, isSmallScreen && styles.aiFabMobile]}
        onPress={() => router.push('/assistant' as any)}
        activeOpacity={0.85}
      >
        <LinearGradient
          colors={['#6366F1', '#818CF8']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.aiFabGradient, isSmallScreen && styles.aiFabGradientMobile]}
        >
          <Bot size={isSmallScreen ? 16 : 22} color="#FFF" />
          <Text style={[styles.aiFabText, isSmallScreen && styles.aiFabTextMobile]}>AI</Text>
        </LinearGradient>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.backgroundSecondary,
  },
  scrollView: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 32,
  },
  headerSmall: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  greeting: {
    fontSize: 32,
    fontWeight: '800' as const,
    color: '#FFFFFF',
    marginBottom: 4,
  },
  greetingSmall: {
    fontSize: 18,
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.85)',
  },
  subtitleSmall: {
    fontSize: 12,
  },
  logo: {
    width: 52,
    height: 52,
    borderRadius: 12,
    backgroundColor: '#FFFFFF20',
  },
  bellButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  bellButtonSmall: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  bellBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  bellBadgeSmall: {
    top: 2,
    right: 2,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
  },
  bellBadgeText: {
    fontSize: 10,
    fontWeight: '800' as const,
    color: '#FFFFFF',
  },
  bellBadgeTextSmall: {
    fontSize: 9,
  },
  content: {
    marginTop: -16,
    backgroundColor: Colors.light.backgroundSecondary,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 8,
  },
  contentSmall: {
    marginTop: -10,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingTop: 4,
  },
  matchesSection: {
    marginTop: 24,
    paddingBottom: 12,
  },
  matchesSectionSmall: {
    marginTop: 14,
    paddingBottom: 6,
  },
  // Promoted teachers
  promotedSection: {
    marginTop: 20,
    paddingBottom: 12,
  },
  promotedSectionSmall: {
    marginTop: 14,
    paddingBottom: 6,
  },
  promotedTitle: {
    fontSize: 22,
    fontWeight: '800' as const,
    color: Colors.light.text,
  },
  promotedTitleSmall: {
    fontSize: 15,
    fontWeight: '700' as const,
  },
  promotedScroll: {
    paddingLeft: 20,
    paddingRight: 12,
  },
  promotedCard: {
    width: 280,
    height: 340,
    marginRight: 16,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: Colors.light.card,
    shadowColor: Colors.light.shadow,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 6,
  },
  promotedImage: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  promotedGradient: {
    flex: 1,
    padding: 16,
    justifyContent: 'space-between',
  },
  promotedBadgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: 6,
  },
  promotedBadgesGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    flexShrink: 1,
  },
  promotedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(245, 158, 11, 0.95)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  promotedBadgeText: {
    fontSize: 10,
    fontWeight: '800' as const,
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  promotedCertBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(16, 185, 129, 0.95)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  promotedCertBadgeText: {
    fontSize: 10,
    fontWeight: '800' as const,
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  promotedPriceBadge: {
    backgroundColor: 'rgba(99, 102, 241, 0.95)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  promotedPriceText: {
    fontSize: 11,
    fontWeight: '700' as const,
    color: '#FFFFFF',
  },
  promotedContent: {
    gap: 6,
  },
  promotedSkillTitle: {
    fontSize: 20,
    fontWeight: '800' as const,
    color: '#FFFFFF',
  },
  promotedTagline: {
    fontSize: 13,
    fontWeight: '500' as const,
    color: 'rgba(255,255,255,0.85)',
    lineHeight: 18,
  },
  promotedTeacherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  promotedAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  promotedTeacherName: {
    fontSize: 13,
    fontWeight: '600' as const,
    color: '#FFFFFF',
    flex: 1,
  },
  promotedRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  promotedRatingText: {
    fontSize: 12,
    fontWeight: '700' as const,
    color: '#FFFFFF',
  },
  matchesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 16,
    gap: 12,
  },
  matchesHeaderSmall: {
    paddingHorizontal: 16,
    marginBottom: 10,
    gap: 8,
  },
  matchesTitleGroup: {
    flex: 1,
    gap: 6,
  },
  matchesTitleGroupSmall: {
    gap: 2,
  },
  matchesTitle: {
    fontSize: 24,
    fontWeight: '800' as const,
    color: Colors.light.text,
  },
  matchesTitleSmall: {
    fontSize: 15,
    fontWeight: '700' as const,
  },
  teachTitle: {
    fontSize: 20,
    fontWeight: '800' as const,
    color: Colors.light.text,
  },
  teachTitleSmall: {
    fontSize: 15,
    fontWeight: '700' as const,
  },
  matchesSubtitle: {
    fontSize: 14,
    color: Colors.light.textSecondary,
    fontWeight: '500' as const,
  },
  matchesSubtitleSmall: {
    fontSize: 11,
  },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.light.primary,
    backgroundColor: Colors.light.background,
  },
  refreshButtonSmall: {
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  refreshText: {
    fontSize: 13,
    fontWeight: '700' as const,
    color: Colors.light.primary,
  },
  refreshTextSmall: {
    fontSize: 11,
    fontWeight: '600' as const,
  },
  matchesScroll: {
    paddingLeft: 20,
    paddingRight: 12,
  },
  emptyMatchesCard: {
    marginHorizontal: 20,
    backgroundColor: Colors.light.card,
    borderRadius: 20,
    paddingVertical: 40,
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
  },
  emptyMatchesCardSmall: {
    marginHorizontal: 16,
    paddingVertical: 20,
    gap: 8,
    borderRadius: 14,
  },
  emptyMatchesTitle: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: Colors.light.text,
  },
  emptyMatchesTitleSmall: {
    fontSize: 13,
  },
  emptyMatchesSubtitle: {
    fontSize: 14,
    color: Colors.light.textSecondary,
    paddingHorizontal: 24,
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyMatchesSubtitleSmall: {
    fontSize: 11,
    paddingHorizontal: 16,
    lineHeight: 16,
  },
  teachSection: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 12,
  },
  teachSectionSmall: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
    gap: 8,
  },
  teachCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.light.card,
    borderRadius: 18,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
    shadowColor: Colors.light.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  teachCardSmall: {
    borderRadius: 14,
    padding: 10,
    gap: 10,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  teachAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: Colors.light.border,
  },
  teachAvatarSmall: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.5,
  },
  teachInfo: {
    flex: 1,
    gap: 8,
  },
  teachInfoSmall: {
    gap: 4,
  },
  teachName: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: Colors.light.text,
  },
  teachNameSmall: {
    fontSize: 13,
  },
  teachSkillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap' as const,
    gap: 8,
  },
  teachSkillsRowSmall: {
    gap: 6,
  },
  teachChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: Colors.light.backgroundTertiary,
  },
  teachChipSmall: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  teachChipText: {
    fontSize: 12,
    fontWeight: '600' as const,
    color: Colors.light.primary,
  },
  teachChipTextSmall: {
    fontSize: 10.5,
  },
  teachCompatibility: {
    alignItems: 'flex-end',
    gap: 2,
  },
  teachCompatibilityValue: {
    fontSize: 20,
    fontWeight: '800' as const,
    color: Colors.light.primary,
  },
  teachCompatibilityValueSmall: {
    fontSize: 15,
  },
  teachCompatibilityLabel: {
    fontSize: 11,
    fontWeight: '600' as const,
    color: Colors.light.textSecondary,
    textTransform: 'uppercase' as const,
    letterSpacing: 1,
  },
  teachCompatibilityLabelSmall: {
    fontSize: 9.5,
    letterSpacing: 0.5,
  },
  emptyTeachCard: {
    backgroundColor: Colors.light.backgroundTertiary,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
  },
  emptyTeachCardSmall: {
    borderRadius: 12,
    padding: 14,
  },
  section: {
    marginTop: 24,
  },
  sectionSmall: {
    marginTop: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 16,
    gap: 8,
  },
  sectionHeaderSmall: {
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700' as const,
    color: Colors.light.text,
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  sectionTitleSmall: {
    fontSize: 15,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  sectionTitleWithoutPadding: {
    fontSize: 22,
    fontWeight: '700' as const,
    color: Colors.light.text,
  },
  sectionTitleWithoutPaddingSmall: {
    fontSize: 15,
  },
  carouselNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  carouselNavRowSmall: {
    gap: 4,
  },
  carouselNavBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  carouselNavBtnSmall: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  carouselNavBtnDisabled: {
    opacity: 0.35,
    backgroundColor: '#F9FAFB',
    borderColor: '#EFEFEF',
  },
  featuredScroll: {
    paddingLeft: 20,
    paddingRight: 4,
  },
  featuredCard: {
    width: 300,
    height: 400,
    marginRight: 16,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: Colors.light.card,
    shadowColor: Colors.light.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  featuredImage: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  featuredOverlay: {
    flex: 1,
    padding: 20,
    justifyContent: 'space-between',
  },
  featuredBadgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  levelBadge: {
    backgroundColor: 'rgba(255,255,255,0.95)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  levelBadgeText: {
    fontSize: 13,
    fontWeight: '700' as const,
    color: Colors.light.primary,
  },
  trendingBadge: {
    backgroundColor: 'rgba(245, 158, 11, 0.95)',
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featuredContent: {
    gap: 8,
  },
  featuredCategory: {
    fontSize: 12,
    fontWeight: '600' as const,
    color: 'rgba(255,255,255,0.7)',
    textTransform: 'uppercase' as const,
    letterSpacing: 1,
  },
  featuredTitle: {
    fontSize: 26,
    fontWeight: '800' as const,
    color: '#FFFFFF',
    lineHeight: 32,
  },
  featuredUser: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
  },
  featuredAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  featuredUserInfo: {
    flex: 1,
    gap: 4,
  },
  featuredUserName: {
    fontSize: 15,
    fontWeight: '600' as const,
    color: '#FFFFFF',
  },
  featuredRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  featuredRatingText: {
    fontSize: 13,
    fontWeight: '600' as const,
    color: '#FFFFFF',
  },
  categoriesScroll: {
    paddingLeft: 20,
    paddingRight: 4,
  },
  categoriesScrollSmall: {
    paddingLeft: 16,
    paddingRight: 4,
  },
  categoryChip: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: Colors.light.background,
    marginRight: 10,
    borderWidth: 2,
    borderColor: Colors.light.border,
  },
  categoryChipSmall: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    marginRight: 8,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  categoryChipActive: {
    backgroundColor: Colors.light.primary,
    borderColor: Colors.light.primary,
  },
  categoryText: {
    fontSize: 15,
    fontWeight: '600' as const,
    color: Colors.light.text,
  },
  categoryTextSmall: {
    fontSize: 12,
  },
  categoryTextActive: {
    color: '#FFFFFF',
    fontWeight: '700' as const,
  },
  subcategoriesContainer: {
    marginTop: 10,
  },
  subcategoriesContainerSmall: {
    marginTop: 6,
  },
  subcategoriesScroll: {
    paddingLeft: 20,
    paddingRight: 10,
  },
  subcategoriesScrollSmall: {
    paddingLeft: 16,
    paddingRight: 8,
  },
  subcategoryChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(99, 102, 241, 0.08)',
    marginRight: 8,
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.2)',
  },
  subcategoryChipSmall: {
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderRadius: 12,
    marginRight: 6,
  },
  subcategoryChipActive: {
    backgroundColor: '#6366F1',
    borderColor: '#6366F1',
  },
  subcategoryText: {
    fontSize: 13,
    fontWeight: '600' as const,
    color: '#4F46E5',
  },
  subcategoryTextSmall: {
    fontSize: 11,
  },
  subcategoryTextActive: {
    color: '#FFFFFF',
    fontWeight: '700' as const,
  },
  skillsSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  skillsSectionHeaderSmall: {
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  skillsCountBadge: {
    backgroundColor: 'rgba(99, 102, 241, 0.1)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  skillsCountBadgeSmall: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  skillsCountText: {
    fontSize: 12,
    fontWeight: '700' as const,
    color: '#6366F1',
  },
  skillsCountTextSmall: {
    fontSize: 10.5,
  },
  skillsGrid: {
    paddingHorizontal: 20,
    gap: 16,
  },
  skillCard: {
    backgroundColor: Colors.light.card,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: Colors.light.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
  },
  skillImageWrapper: {
    position: 'relative',
    width: '100%',
  },
  skillImageBadgesRow: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
    zIndex: 2,
  },
  mySkillBadge: {
    backgroundColor: '#4F46E5',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  mySkillBadgeText: {
    fontSize: 10,
    fontWeight: '700' as const,
    color: '#FFFFFF',
    textTransform: 'uppercase' as const,
    letterSpacing: 0.4,
  },
  promotedMiniBadge: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  promotedMiniBadgeText: {
    fontSize: 9.5,
    fontWeight: '700' as const,
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  skillPriceTag: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    zIndex: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.25,
    shadowRadius: 2,
    elevation: 2,
  },
  skillPriceTagText: {
    fontSize: 11,
    fontWeight: '700' as const,
    color: '#34D399',
    letterSpacing: 0.2,
  },
  skillImage: {
    width: '100%',
    height: 200,
    backgroundColor: Colors.light.backgroundTertiary,
  },
  skillContent: {
    padding: 16,
  },
  skillHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryLabel: {
    fontSize: 11,
    fontWeight: '700' as const,
    color: Colors.light.secondary,
    textTransform: 'uppercase' as const,
    letterSpacing: 1,
  },
  skillLevelBadge: {
    backgroundColor: Colors.light.backgroundTertiary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  skillLevelText: {
    fontSize: 11,
    fontWeight: '700' as const,
    color: Colors.light.primary,
  },
  skillCertifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  skillCertifiedBadgeText: {
    fontSize: 10,
    fontWeight: '700' as const,
    color: '#059669',
  },
  featuredCertBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(16, 185, 129, 0.25)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.45)',
  },
  featuredCertBadgeText: {
    fontSize: 10,
    fontWeight: '700' as const,
    color: '#34D399',
  },
  skillTitle: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: Colors.light.text,
    marginBottom: 14,
    lineHeight: 24,
  },
  skillFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    marginRight: 8,
  },
  userAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  userName: {
    fontSize: 14,
    fontWeight: '500' as const,
    color: Colors.light.textSecondary,
    flex: 1,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.light.accentLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  ratingText: {
    fontSize: 13,
    fontWeight: '700' as const,
    color: Colors.light.text,
  },
  skillCardMobile: {
    borderRadius: 14,
  },
  skillContentMobile: {
    padding: 10,
    flex: 1,
    justifyContent: 'space-between',
  },
  skillHeaderMobile: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 4,
    marginBottom: 6,
  },
  categoryLabelMobile: {
    fontSize: 9.5,
    letterSpacing: 0.4,
    flexWrap: 'wrap',
  },
  skillCertifiedBadgeMobile: {
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 4,
    gap: 2,
  },
  skillCertifiedBadgeTextMobile: {
    fontSize: 8.5,
  },
  skillLevelBadgeMobile: {
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
  },
  skillLevelTextMobile: {
    fontSize: 9,
  },
  skillTitleMobile: {
    fontSize: 13,
    lineHeight: 17,
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  skillFooterMobile: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 'auto',
  },
  userInfoMobile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    width: '100%',
    marginRight: 0,
  },
  userAvatarMobile: {
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  userNameMobile: {
    fontSize: 11,
    flex: 1,
    flexWrap: 'wrap',
  },
  ratingContainerMobile: {
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 6,
    gap: 3,
    alignSelf: 'flex-start',
  },
  ratingTextMobile: {
    fontSize: 10.5,
  },
  bottomSpacer: {
    height: 40,
  },
  bottomSpacerSmall: {
    height: 16,
  },
  loadingOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingBox: {
    backgroundColor: Colors.light.card,
    borderRadius: 16,
    paddingHorizontal: 28,
    paddingVertical: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 8,
    gap: 12,
  },
  loadingText: {
    fontSize: 15,
    fontWeight: '600' as const,
    color: Colors.light.text,
  },
  aiFab: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    borderRadius: 28,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  aiFabMobile: {
    bottom: 16,
    right: 14,
    borderRadius: 20,
  },
  aiFabGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 28,
  },
  aiFabGradientMobile: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 4,
  },
  aiFabText: {
    fontSize: 15,
    fontWeight: '800' as const,
    color: '#FFFFFF',
  },
  aiFabTextMobile: {
    fontSize: 12,
  },
  fullScreenLoaderContainer: {
    flex: 1,
  },
  fullScreenLoaderGradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loaderCenterBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  loaderIconHalo: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: 'rgba(99, 102, 241, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(129, 140, 248, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 10,
  },
  loaderIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loaderTitle: {
    fontSize: 20,
    fontWeight: '800' as const,
    color: '#FFFFFF',
    marginTop: 18,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  loaderSubtitle: {
    fontSize: 14,
    fontWeight: '500' as const,
    color: '#94A3B8',
    marginTop: 6,
    textAlign: 'center',
    maxWidth: 280,
    lineHeight: 20,
  },
  promotedCardSmall: {
    height: 260,
    borderRadius: 16,
  },
  promotedGradientSmall: {
    padding: 10,
  },
  promotedBadgeSmall: {
    paddingHorizontal: 5,
    paddingVertical: 2.5,
    borderRadius: 5,
  },
  promotedBadgeTextSmall: {
    fontSize: 8.5,
  },
  promotedCertBadgeSmall: {
    paddingHorizontal: 5,
    paddingVertical: 2.5,
    borderRadius: 5,
  },
  promotedCertBadgeTextSmall: {
    fontSize: 8.5,
  },
  promotedPriceBadgeSmall: {
    paddingHorizontal: 5,
    paddingVertical: 2.5,
    borderRadius: 5,
  },
  promotedPriceTextSmall: {
    fontSize: 9.5,
  },
  promotedContentSmall: {
    gap: 3,
  },
  promotedSkillTitleSmall: {
    fontSize: 13,
    lineHeight: 17,
  },
  promotedTaglineSmall: {
    fontSize: 10,
    lineHeight: 13,
  },
  promotedTeacherRowSmall: {
    gap: 5,
    marginTop: 2,
  },
  promotedAvatarSmall: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  promotedTeacherNameSmall: {
    fontSize: 10,
  },
  promotedRatingTextSmall: {
    fontSize: 10,
  },

  featuredCardSmall: {
    height: 270,
    borderRadius: 16,
  },
  featuredOverlaySmall: {
    padding: 10,
  },
  levelBadgeSmall: {
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 6,
  },
  levelBadgeTextSmall: {
    fontSize: 9.5,
  },
  featuredCertBadgeSmall: {
    paddingHorizontal: 5,
    paddingVertical: 3,
    borderRadius: 5,
  },
  featuredCertBadgeTextSmall: {
    fontSize: 8.5,
  },
  trendingBadgeSmall: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  featuredContentSmall: {
    gap: 4,
  },
  featuredCategorySmall: {
    fontSize: 9.5,
    letterSpacing: 0.6,
  },
  featuredTitleSmall: {
    fontSize: 13,
    lineHeight: 17,
  },
  featuredUserSmall: {
    gap: 6,
    marginTop: 2,
  },
  featuredAvatarSmall: {
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  featuredUserNameSmall: {
    fontSize: 10,
  },
  featuredRatingTextSmall: {
    fontSize: 10,
  },
});
