import { useCallback, useMemo, useRef, useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Image,
  TextInput,
  Animated,
  Easing,
  Pressable,
  FlatList,
  useWindowDimensions,
  RefreshControl,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import {
  ChevronDown,
  Search,
  SlidersHorizontal,
  Star,
  X,
  GraduationCap,
  BookOpen,
  ArrowLeftRight,
  MapPin,
  BadgeCheck,
  Sparkles,
} from 'lucide-react-native';
import Colors from '@/constants/colors';
import { formatPrice } from '@/constants/locale';
import { getSkillsWithUsers, mockUsers } from '@/mocks/data';
import {
  MAIN_CATEGORIES,
  getSubcategoriesForCategory,
  findCategoryForSubcategory,
} from '@/constants/categories';
import type { SkillLevel, SkillWithUser, User } from '@/types';
import { useCurrentUser } from '@/providers/current-user';
import { useSafety } from '@/providers/safety';
import { useSocket } from '@/providers/socket';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSafeTopInset } from '@/lib/safeArea';
import { resolveImageUrl } from '@/lib/resolveImageUrl';
import url from '@/constants/backurl';
import UserAvatar from '@/components/UserAvatar';
import { formatUsername } from '@/lib/username';
import { sortByNewestFirst, getItemTimestamp } from '@/lib/timestamps';
import { smartSearchAI, type SmartSearchResponse } from '@/lib/ai';

const DEFAULT_AVATAR = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150';
const DEFAULT_SKILL_IMAGE = 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=800';

type SortBy = 'Relevance' | 'Rating' | 'Swaps' | 'Newest';
type RoleTab = 'teachers' | 'learners' | 'swappers';

interface FiltersState {
  level: SkillLevel | 'Any';
  minRating: 0 | 4 | 4.5 | 4.8 | 5;
  sortBy: SortBy;
}

const LEVEL_OPTIONS: (SkillLevel | 'Any')[] = ['Any', 'Beginner', 'Intermediate', 'Advanced', 'Expert'];
const SORT_OPTIONS: SortBy[] = ['Relevance', 'Rating', 'Swaps', 'Newest'];
const RATING_OPTIONS: { label: string; value: 0 | 4 | 4.5 | 4.8 | 5 }[] = [
  { label: 'All', value: 0 },
  { label: '4.0+', value: 4 },
  { label: '4.5+', value: 4.5 },
  { label: '4.8+', value: 4.8 },
  { label: '5.0', value: 5 },
];

const ROLE_TABS: { key: RoleTab; label: string; icon: typeof GraduationCap }[] = [
  { key: 'teachers', label: 'Teachers', icon: GraduationCap },
  { key: 'learners', label: 'Learners', icon: BookOpen },
  { key: 'swappers', label: 'Swappers', icon: ArrowLeftRight },
];

export default function ExploreScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();

  const isSmallScreen = windowWidth < 600;
  const isDesktop = windowWidth >= 1024;
  const sidebarWidth = isDesktop ? 350 : 0;
  const safeTopInset = useSafeTopInset(isSmallScreen ? 12 : 18);

  const numColumns = useMemo(() => {
    if (windowWidth >= 1400) return 4;
    if (windowWidth >= 1024) return 3;
    if (windowWidth >= 768) return 3;
    return 2; // In mobile devices, always show 2 cards in a row
  }, [windowWidth]);

  const gridPadding = isSmallScreen ? (windowWidth < 360 ? 12 : 16) : 24;
  const gridGap = isSmallScreen ? (windowWidth < 360 ? 8 : 12) : 16;

  const cardWidth = useMemo(() => {
    const totalPadding = gridPadding * 2;
    const totalGap = (numColumns - 1) * gridGap;
    const availableWidth = (windowWidth - sidebarWidth) - totalPadding - totalGap;
    return Math.floor(availableWidth / numColumns);
  }, [windowWidth, sidebarWidth, numColumns, gridPadding, gridGap]);

  const [activeTab, setActiveTab] = useState<RoleTab>('teachers');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('All');
  const [filters, setFilters] = useState<FiltersState>({
    level: 'Any',
    minRating: 0,
    sortBy: 'Newest',
  });
  const [isFilterOpen, setIsFilterOpen] = useState<boolean>(false);
  const slideAnim = useRef(new Animated.Value(0)).current;
  const [skillsWithUsers, setSkillsWithUsers] = useState<SkillWithUser[]>([]);
  const [smartSearchLoading, setSmartSearchLoading] = useState(false);
  const [smartSearchResult, setSmartSearchResult] = useState<SmartSearchResponse | null>(null);
  const [smartSearchError, setSmartSearchError] = useState<string | null>(null);

  const matchUserSearch = useCallback((user: User | undefined, query: string) => {
    if (!user) return false;
    const q = query.toLowerCase();
    const cleanQ = q.startsWith('@') ? q.slice(1) : q;
    const name = user.name?.toLowerCase() ?? '';
    const username = user.username?.toLowerCase() ?? '';
    const cleanUsername = username.startsWith('@') ? username.slice(1) : username;
    const derivedUsername = name.replace(/\s+/g, '');
    return (
      name.includes(cleanQ) ||
      username.includes(q) ||
      cleanUsername.includes(cleanQ) ||
      derivedUsername.includes(cleanQ)
    );
  }, []);

  const { currentUser, allUsers, loadUser, activeRole } = useCurrentUser();
  const { socket } = useSocket();
  const [activePromotions, setActivePromotions] = useState<any[]>([]);
  const trackedImpressionsRef = useRef<Set<string>>(new Set());

  const fetchActivePromotions = useCallback(() => {
    fetch(`${url}/promotions/active`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.promotions)) setActivePromotions(d.promotions);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchActivePromotions();
  }, [fetchActivePromotions]);

  useEffect(() => {
    if (!socket) return;
    const handlePromoUpdate = () => {
      fetchActivePromotions();
    };
    socket.on('promotion_updated', handlePromoUpdate);
    return () => {
      socket.off('promotion_updated', handlePromoUpdate);
    };
  }, [socket, fetchActivePromotions]);

  useEffect(() => {
    if (activeRole === 'learner' && activeTab !== 'teachers') {
      setActiveTab('teachers');
    } else if (activeRole === 'swap' && activeTab !== 'swappers') {
      setActiveTab('swappers');
    }
  }, [activeRole, activeTab]);
  const { isBlocked } = useSafety();
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);

  const fetchExploreData = useCallback(async () => {
    try {
      const [skills] = await Promise.all([
        getSkillsWithUsers(true),
        loadUser ? loadUser(true) : Promise.resolve(),
      ]);
      if (Array.isArray(skills)) {
        setSkillsWithUsers(sortByNewestFirst(skills));
      }
    } catch (err) {
      console.warn('[Explore] fetchExploreData error:', err);
    } finally {
      setIsInitialLoading(false);
    }
  }, [loadUser]);

  useEffect(() => {
    fetchExploreData();
  }, [fetchExploreData]);

  useFocusEffect(
    useCallback(() => {
      fetchExploreData();
    }, [fetchExploreData])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await fetchExploreData();
    } finally {
      setRefreshing(false);
    }
  }, [fetchExploreData]);

  // Use backend users for learners/swappers, fall back to mockUsers if empty (excluding blocked users)
  const otherUsers = useMemo(() => {
    const backendUsers = allUsers.filter((u) => {
      if (u.id === currentUser?.id) return false;
      if (isBlocked(u.id, currentUser?.id)) return false;
      return true;
    });
    const base = backendUsers.length > 0 ? backendUsers : mockUsers.slice(1);
    return base.filter((u) => !isBlocked(u.id, currentUser?.id));
  }, [allUsers, currentUser?.id, isBlocked]);

  const toggleFilters = useCallback(() => {
    const next = !isFilterOpen;
    setIsFilterOpen(next);
    Animated.timing(slideAnim, {
      toValue: next ? 1 : 0,
      duration: 250,
      easing: Easing.bezier(0.4, 0.0, 0.2, 1),
      useNativeDriver: true,
    }).start();
  }, [isFilterOpen, slideAnim]);

  const clearAll = useCallback(() => {
    setFilters({ level: 'Any', minRating: 0, sortBy: 'Relevance' });
    setSelectedCategory('All');
    setSelectedSubcategory('All');
    setSearchQuery('');
    setSmartSearchResult(null);
    setSmartSearchError(null);
  }, []);

  const runSmartSearch = useCallback(async (overrideQuery?: string) => {
    const q = (overrideQuery ?? searchQuery).trim();
    if (!q) {
      setSmartSearchResult(null);
      setSmartSearchError(null);
      return;
    }
    setSmartSearchLoading(true);
    setSmartSearchError(null);
    try {
      const res = await smartSearchAI(q, activeTab);
      setSmartSearchResult(res);
      if (res.intent?.category && res.intent.category !== 'All') {
        setSelectedCategory(res.intent.category);
        setSelectedSubcategory('All');
      }
      if (res.intent?.level && ['Beginner', 'Intermediate', 'Advanced'].includes(res.intent.level)) {
        setFilters((prev) => ({ ...prev, level: res.intent.level as SkillLevel }));
      }
      if (activeRole !== 'learner' && activeRole !== 'swap' && (res.intent?.intentTab === 'swappers' || res.intent?.intentTab === 'teachers')) {
        setActiveTab(res.intent.intentTab);
      }
    } catch (err: any) {
      setSmartSearchError(err?.message || 'Smart search failed');
    } finally {
      setSmartSearchLoading(false);
    }
  }, [searchQuery, activeTab]);

  // --- TEACHERS: skills offered ---
  const filteredSkills = useMemo<SkillWithUser[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    const subcategories = getSubcategoriesForCategory(selectedCategory);

    let list = skillsWithUsers.filter((skill) => {
      const teacherId = skill.userId || skill.user?.id;
      if (teacherId && isBlocked(teacherId, currentUser?.id)) return false;

      const titleMatches = skill.title?.toLowerCase().includes(q) ?? false;
      const descMatches = skill.description?.toLowerCase().includes(q) ?? false;
      const subCatMatches = (skill.subCategory?.toLowerCase().includes(q) || (skill as any).subcategory?.toLowerCase().includes(q)) ?? false;
      const userNameMatches = matchUserSearch(skill.user, q);

      const matchesSearch = q.length === 0 ? true : titleMatches || descMatches || subCatMatches || userNameMatches;

      let matchesCategory = true;
      if (selectedCategory !== 'All') {
        const skillCat = (skill.category || '').trim();
        const skillSubCat = (skill.subCategory || (skill as any).subcategory || '').trim();
        const skillTitle = (skill.title || '').trim().toLowerCase();
        const skillDesc = (skill.description || '').trim().toLowerCase();

        if (selectedSubcategory !== 'All') {
          const subQ = selectedSubcategory.toLowerCase();
          matchesCategory =
            skillSubCat.toLowerCase() === subQ ||
            skillCat.toLowerCase() === subQ ||
            skillTitle.includes(subQ) ||
            skillDesc.includes(subQ);
        } else {
          const isDirectCat = skillCat.toLowerCase() === selectedCategory.toLowerCase();
          const isParentCat = findCategoryForSubcategory(skillCat)?.toLowerCase() === selectedCategory.toLowerCase();
          const isParentSubCat = findCategoryForSubcategory(skillSubCat)?.toLowerCase() === selectedCategory.toLowerCase();
          const isSubInList = subcategories.some(
            (sub) => sub.toLowerCase() === skillSubCat.toLowerCase() || sub.toLowerCase() === skillCat.toLowerCase()
          );
          matchesCategory = isDirectCat || isParentCat || isParentSubCat || isSubInList;
        }
      }

      const matchesLevel = filters.level === 'Any' || skill.level === filters.level;
      const matchesRating = (skill.user?.rating ?? 0) >= filters.minRating;
      return matchesSearch && matchesCategory && matchesLevel && matchesRating;
    });

    switch (filters.sortBy) {
      case 'Rating':
        list = [...list].sort((a, b) => (b.user?.rating ?? 0) - (a.user?.rating ?? 0));
        break;
      case 'Swaps':
        list = [...list].sort((a, b) => (b.user?.totalSwaps ?? 0) - (a.user?.totalSwaps ?? 0));
        break;
      case 'Relevance':
        break;
      case 'Newest':
      default:
        list = sortByNewestFirst(list);
        break;
    }

    // Pin up to 2 sponsored matching teacher/skill cards at the top based on active plan placements
    const isSearching = searchQuery.trim().length > 0;
    const isFilteringCat = selectedCategory !== 'All';
    const eligiblePromos = activePromotions.filter((p) => {
      if (p.targetType !== 'profile') return false;
      const placements: string[] = Array.isArray(p.placements) ? p.placements : [];
      if (isSearching) return placements.includes('Search') || placements.includes('Home');
      if (isFilteringCat) return placements.includes('Category') || placements.includes('Home');
      return placements.includes('Home') || placements.includes('Category');
    });
    if (eligiblePromos.length > 0) {
      const promoByTeacherId = new Map<string, string>();
      eligiblePromos.forEach((p) => {
        const tid = String(p.teacherId);
        if (!promoByTeacherId.has(tid)) promoByTeacherId.set(tid, String(p._id));
      });
      const sponsoredList: SkillWithUser[] = [];
      const organicList: SkillWithUser[] = [];
      const seenSponsoredTeachers = new Set<string>();
      for (const s of list) {
        const tid = String(s.userId || s.user?.id || '');
        const promoId = promoByTeacherId.get(tid);
        if (promoId && !seenSponsoredTeachers.has(tid) && sponsoredList.length < 2) {
          seenSponsoredTeachers.add(tid);
          sponsoredList.push({ ...s, _sponsoredPromoId: promoId } as any);
        } else {
          organicList.push(s);
        }
      }
      return [...sponsoredList, ...organicList];
    }

    return list;
  }, [filters.level, filters.minRating, filters.sortBy, searchQuery, selectedCategory, selectedSubcategory, skillsWithUsers, currentUser?.id, isBlocked, matchUserSearch, activePromotions]);

  useEffect(() => {
    const sponsoredIds = filteredSkills
      .slice(0, 2)
      .map((s: any) => s._sponsoredPromoId)
      .filter((id: any) => Boolean(id) && !trackedImpressionsRef.current.has(String(id)));
    if (sponsoredIds.length === 0) return;
    const timer = setTimeout(() => {
      sponsoredIds.forEach((id: string) => {
        trackedImpressionsRef.current.add(id);
        fetch(`${url}/promotions/${id}/event`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'impression' }),
        }).catch(() => {});
      });
    }, 1000);
    return () => clearTimeout(timer);
  }, [filteredSkills]);

  // --- LEARNERS: users wanting skills ---
  const filteredLearners = useMemo<User[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    const cleanQ = q.startsWith('@') ? q.slice(1) : q;
    const subcategories = getSubcategoriesForCategory(selectedCategory);

    let list = (otherUsers || []).filter((u) => (u.skillsWanted || []).length > 0);
    if (q.length > 0) {
      list = list.filter((u) => {
        const userMatch = matchUserSearch(u, q);
        const skillMatch = (u.skillsWanted || []).some((s) => {
          const sText = (typeof s === 'string' ? s : (s as any)?.title || '').toLowerCase();
          return sText.includes(q) || sText.includes(cleanQ);
        });
        const locationMatch = u.location?.toLowerCase().includes(q) ?? false;
        return userMatch || skillMatch || locationMatch;
      });
    }

    if (selectedCategory !== 'All') {
      list = list.filter((u) =>
        (u.skillsWanted || []).some((s) => {
          const sText = (typeof s === 'string' ? s : (s as any)?.title || '').trim();
          if (selectedSubcategory !== 'All') {
            return sText.toLowerCase().includes(selectedSubcategory.toLowerCase());
          }
          const isDirectCat = sText.toLowerCase() === selectedCategory.toLowerCase();
          const isParent = findCategoryForSubcategory(sText)?.toLowerCase() === selectedCategory.toLowerCase();
          const isSub = subcategories.some((sub) => sub.toLowerCase() === sText.toLowerCase());
          return isDirectCat || isParent || isSub;
        })
      );
    }

    if (filters.minRating > 0) {
      list = list.filter((u) => (u.rating ?? 0) >= filters.minRating);
    }
    switch (filters.sortBy) {
      case 'Rating':
        list = [...list].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
        break;
      case 'Swaps':
        list = [...list].sort((a, b) => (b.totalSwaps ?? 0) - (a.totalSwaps ?? 0));
        break;
      case 'Relevance':
      case 'Newest':
      default:
        list = sortByNewestFirst(list);
        break;
    }
    return list;
  }, [filters.minRating, filters.sortBy, otherUsers, currentUser, searchQuery, selectedCategory, selectedSubcategory, matchUserSearch]);

  // --- SWAPPERS: users who both teach and learn ---
  const filteredSwappers = useMemo<User[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    const cleanQ = q.startsWith('@') ? q.slice(1) : q;
    const subcategories = getSubcategoriesForCategory(selectedCategory);

    const baseUsers = [...(otherUsers || [])];
    if (currentUser?.id && !baseUsers.some((u) => String(u.id) === String(currentUser.id))) {
      baseUsers.unshift(currentUser);
    }
    let list = baseUsers.filter((u) => (u.skillsOffered || []).length > 0 && (u.skillsWanted || []).length > 0);
    if (q.length > 0) {
      list = list.filter((u) => {
        const userMatch = matchUserSearch(u, q);
        const teachMatch = (u.skillsOffered || []).some((s) => {
          const sText = (typeof s === 'string' ? s : s.title || '').toLowerCase();
          return sText.includes(q) || sText.includes(cleanQ);
        });
        const wantMatch = (u.skillsWanted || []).some((s) => {
          const sText = (typeof s === 'string' ? s : (s as any)?.title || '').toLowerCase();
          return sText.includes(q) || sText.includes(cleanQ);
        });
        const locationMatch = u.location?.toLowerCase().includes(q) ?? false;
        return userMatch || teachMatch || wantMatch || locationMatch;
      });
    }

    if (selectedCategory !== 'All') {
      list = list.filter((u) => {
        const hasOffer = (u.skillsOffered || []).some((s) => {
          const sCat = (s.category || '').trim();
          const sSubCat = (s.subCategory || (s as any).subcategory || '').trim();
          const sTitle = (s.title || '').trim();
          if (selectedSubcategory !== 'All') {
            const subQ = selectedSubcategory.toLowerCase();
            return sSubCat.toLowerCase() === subQ || sCat.toLowerCase() === subQ || sTitle.toLowerCase().includes(subQ);
          }
          return (
            sCat.toLowerCase() === selectedCategory.toLowerCase() ||
            findCategoryForSubcategory(sCat)?.toLowerCase() === selectedCategory.toLowerCase() ||
            findCategoryForSubcategory(sSubCat)?.toLowerCase() === selectedCategory.toLowerCase() ||
            subcategories.some((sub) => sub.toLowerCase() === sSubCat.toLowerCase() || sub.toLowerCase() === sCat.toLowerCase())
          );
        });

        const hasWant = (u.skillsWanted || []).some((s) => {
          const sText = (typeof s === 'string' ? s : (s as any)?.title || '').trim();
          if (selectedSubcategory !== 'All') {
            return sText.toLowerCase().includes(selectedSubcategory.toLowerCase());
          }
          return (
            sText.toLowerCase() === selectedCategory.toLowerCase() ||
            findCategoryForSubcategory(sText)?.toLowerCase() === selectedCategory.toLowerCase() ||
            subcategories.some((sub) => sub.toLowerCase() === sText.toLowerCase())
          );
        });

        return hasOffer || hasWant;
      });
    }

    if (filters.minRating > 0) {
      list = list.filter((u) => (u.rating ?? 0) >= filters.minRating);
    }
    switch (filters.sortBy) {
      case 'Rating':
        list = [...list].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
        break;
      case 'Swaps':
        list = [...list].sort((a, b) => (b.totalSwaps ?? 0) - (a.totalSwaps ?? 0));
        break;
      case 'Relevance':
      case 'Newest':
      default:
        list = sortByNewestFirst(list);
        break;
    }
    return list;
  }, [filters.minRating, filters.sortBy, otherUsers, currentUser, searchQuery, selectedCategory, selectedSubcategory, matchUserSearch]);

  const translateY = slideAnim.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] });
  const backdropOpacity = slideAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });

  const displayedSkills = useMemo(() => {
    if (smartSearchResult && Array.isArray(smartSearchResult.skills)) {
      return smartSearchResult.skills as SkillWithUser[];
    }
    return filteredSkills;
  }, [smartSearchResult, filteredSkills]);

  const resultsCount =
    activeTab === 'teachers' ? displayedSkills.length
    : activeTab === 'learners' ? filteredLearners.length
    : filteredSwappers.length;

  const lastLoggedSearchKeyRef = useRef<string>('');

  const logExploreSearch = useCallback(
    (rawQuery: string) => {
      const trimmed = rawQuery.trim();
      if (trimmed.length < 2) return;

      const dedupKey = `${trimmed.toLowerCase()}|${activeTab}|${selectedCategory}|${selectedSubcategory}`;
      if (lastLoggedSearchKeyRef.current === dedupKey) return;
      lastLoggedSearchKeyRef.current = dedupKey;

      const isRealUser = Boolean(
        currentUser?.id && currentUser.id !== '1' && !(currentUser as any).isDemo
      );

      fetch(`${url}/api/admin/search-logs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: isRealUser ? currentUser?.id : undefined,
          userName: currentUser?.name || 'Guest',
          userEmail: currentUser?.email || '',
          query: trimmed,
          activeTab,
          category: selectedCategory,
          subcategory: selectedSubcategory,
          level: filters.level,
          minRating: filters.minRating,
          sortBy: filters.sortBy,
          resultsCount,
          platform: Platform.OS,
        }),
      }).catch(() => {});
    },
    [
      activeTab,
      selectedCategory,
      selectedSubcategory,
      filters.level,
      filters.minRating,
      filters.sortBy,
      resultsCount,
      currentUser,
    ]
  );

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) return;
    const timer = setTimeout(() => {
      logExploreSearch(trimmed);
    }, 900);
    return () => clearTimeout(timer);
  }, [searchQuery, logExploreSearch]);

  const isMultiCol = numColumns > 1;

  const renderSkillCard = useCallback(({ item }: { item: SkillWithUser }) => {
    const rawRating = item.user?.rating;
    const ratingVal = typeof rawRating === 'number' ? rawRating.toFixed(1) : (rawRating ? Number(rawRating).toFixed(1) : '5.0');
    const swapsVal = item.user?.totalSwaps ?? 0;
    const exchangesText = `${swapsVal} ${swapsVal === 1 ? 'exchange' : 'exchanges'}`;
    const isMySkill = !!(currentUser?.id && String(item.userId || item.user?.id || (item.user as any)?._id || '') === String(currentUser.id || (currentUser as any)._id || ''));

    return (
      <TouchableOpacity
        style={[
          styles.skillCard,
          isSmallScreen && styles.skillCardMobile,
          isMultiCol && { width: cardWidth },
        ]}
        onPress={() => {
          const promoId = (item as any)._sponsoredPromoId;
          if (promoId) {
            fetch(`${url}/promotions/${promoId}/event`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ type: 'click' }),
            }).catch(() => {});
          }
          router.push(`/skill/${item.id}` as any);
        }}
        activeOpacity={0.85}
      >
        <View style={styles.skillImageWrapper}>
          <Image
            source={{ uri: resolveImageUrl(item.imageUrl, DEFAULT_SKILL_IMAGE) }}
            style={[
              styles.skillImage,
              isSmallScreen
                ? { height: 125 }
                : numColumns >= 4
                  ? { height: 135 }
                  : numColumns >= 3
                    ? { height: 150 }
                    : { height: 170 }
            ]}
          />
          <View style={styles.skillImageBadgesRow}>
            {isMySkill && (
              <View style={styles.mySkillBadge}>
                <Text style={styles.mySkillBadgeText}>You</Text>
              </View>
            )}
            {(item as any)._sponsoredPromoId ? (
              <View style={[styles.promotedMiniBadge, { backgroundColor: '#4F46E5' }]}>
                <Sparkles size={9} color="#FFFFFF" />
                <Text style={styles.promotedMiniBadgeText}>Sponsored</Text>
              </View>
            ) : item.promoted ? (
              <View style={styles.promotedMiniBadge}>
                <Sparkles size={9} color="#FFFFFF" />
                <Text style={styles.promotedMiniBadgeText}>Promoted</Text>
              </View>
            ) : null}
          </View>
          {item.pricingModel && item.pricingModel !== 'free' && (
            <View style={styles.skillPriceTag}>
              <Text style={styles.skillPriceTagText}>
                {item.pricingModel === 'per_session'
                  ? `${formatPrice(item.pricePerSession ?? 0)}/session`
                  : `${formatPrice(item.monthlyPrice ?? 0)}/mo`}
              </Text>
            </View>
          )}
        </View>
        <View style={[styles.skillContent, isMultiCol && styles.skillContentCompact, isSmallScreen && styles.skillContentMobile]}>
          <View style={[styles.skillHeader, isMultiCol && styles.skillHeaderCompact]}>
            <Text style={[styles.categoryLabel, isMultiCol && styles.categoryLabelCompact]}>
              {item.category}
            </Text>
            <View style={[styles.skillBadges, isMultiCol && styles.skillBadgesCompact]}>
              {item.certificateStatus === 'approved' && (
                <View style={[styles.certifiedBadge, isMultiCol && styles.certifiedBadgeCompact]}>
                  <BadgeCheck size={isMultiCol ? 10 : 11} color="#10B981" />
                  <Text style={[styles.certifiedBadgeText, isMultiCol && styles.certifiedBadgeTextCompact]}>Certified</Text>
                </View>
              )}
              <View style={[styles.levelBadge, isMultiCol && styles.levelBadgeCompact]}>
                <Text style={[styles.levelText, isMultiCol && styles.levelTextCompact]}>{item.level}</Text>
              </View>
            </View>
          </View>
          <Text style={[styles.skillTitle, isMultiCol && styles.skillTitleCompact]}>{item.title}</Text>
          <Text style={[styles.skillDescription, isMultiCol && styles.skillDescriptionCompact]}>{item.description}</Text>
          <View style={[styles.skillFooter, isMultiCol && styles.skillFooterCompact]}>
            <View style={[styles.userInfo, isMultiCol && styles.userInfoCompact]}>
              <UserAvatar uri={item.user.avatarUrl} style={[styles.userAvatar, isMultiCol && styles.userAvatarCompact]} />
              <View style={styles.userDetails}>
                <Text style={[styles.userName, isMultiCol && styles.userNameCompact]}>
                  {formatUsername(item.user, allUsers)}
                </Text>
              </View>
            </View>
            <View style={[styles.ratingRow, isMultiCol && styles.ratingRowCompact]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                <Star size={isMultiCol ? 11 : 12} fill={Colors.light.accent} color={Colors.light.accent} />
                <Text style={[styles.ratingText, isMultiCol && styles.ratingTextCompact]}>{ratingVal}</Text>
              </View>
              <Text style={[styles.swapsText, isMultiCol && styles.swapsTextCompact]}>• {exchangesText}</Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  }, [router, numColumns, cardWidth, isMultiCol, isSmallScreen, currentUser?.id]);

  const renderLearnerCard = useCallback(({ item }: { item: User }) => {
    const rawRating = item.rating;
    const ratingVal = typeof rawRating === 'number' ? rawRating.toFixed(1) : (rawRating ? Number(rawRating).toFixed(1) : '5.0');
    const swapsVal = item.totalSwaps ?? 0;
    const exchangesText = `${swapsVal} ${swapsVal === 1 ? 'exchange' : 'exchanges'} completed`;
    const maxChips = isMultiCol ? (isSmallScreen ? 2 : 3) : 6;
    const wants = item.skillsWanted || [];
    const isMyCard = Boolean(currentUser?.id && String(item.id) === String(currentUser.id));

    return (
      <TouchableOpacity
        style={[
          styles.personCard,
          isSmallScreen && styles.personCardMobile,
          isMultiCol ? styles.personCardGrid : styles.personCardRow,
          isMultiCol && { width: cardWidth },
        ]}
        onPress={() => router.push(`/profile/${item.id}` as any)}
        activeOpacity={0.85}
      >
        {isMultiCol ? (
          <View style={[styles.personCardGridInner, isSmallScreen && styles.personCardGridInnerMobile]}>
            <View style={[styles.personHeaderGrid, isSmallScreen && styles.personHeaderGridMobile]}>
              <View style={[styles.personAvatarNameRow, isSmallScreen && styles.personAvatarNameRowMobile]}>
                <UserAvatar uri={item.avatarUrl} style={[styles.personAvatarCompact, isSmallScreen && styles.personAvatarMobile]} />
                <View style={[styles.personInfoCompact, isSmallScreen && styles.personInfoMobile, { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }]}>
                  <Text style={[styles.personNameCompact, isSmallScreen && styles.personNameMobile]}>
                    {formatUsername(item, allUsers)}
                  </Text>
                  {isMyCard && (
                    <View style={styles.mySkillBadge}>
                      <Text style={styles.mySkillBadgeText}>You</Text>
                    </View>
                  )}
                </View>
              </View>
              <View style={styles.personMetaRowMobile}>
                <View style={styles.personLocationRowCompact}>
                  <MapPin size={isSmallScreen ? 9 : 10} color={Colors.light.textTertiary} />
                  <Text style={[styles.personLocationCompact, isSmallScreen && styles.personLocationMobile]}>{item.location}</Text>
                </View>
                <View style={[styles.ratingPillCompact, isSmallScreen && styles.ratingPillMobile]}>
                  <Star size={isSmallScreen ? 9 : 10} fill={Colors.light.accent} color={Colors.light.accent} />
                  <Text style={[styles.ratingPillTextCompact, isSmallScreen && styles.ratingPillTextMobile]}>{ratingVal}</Text>
                </View>
              </View>
            </View>
            <View style={styles.personGridBody}>
              <Text style={[styles.wantsLabelCompact, isSmallScreen && styles.wantsLabelMobile]}>Wants to learn</Text>
              <View style={styles.chipRowCompact}>
                {wants.slice(0, maxChips).map((s) => (
                  <View key={s} style={[styles.wantChipCompact, isSmallScreen && styles.wantChipMobile]}>
                    <Text style={[styles.wantChipTextCompact, isSmallScreen && styles.wantChipTextMobile]}>{s}</Text>
                  </View>
                ))}
              </View>
              <Text style={[styles.personSwapsCompact, isSmallScreen && styles.personSwapsMobile]}>{exchangesText}</Text>
            </View>
          </View>
        ) : (
          <View style={styles.personCardRowInner}>
            <View style={styles.personHeaderRow}>
              <UserAvatar uri={item.avatarUrl} style={styles.personAvatar} />
              <View style={styles.personInfoRow}>
                <View style={styles.personNameRatingRow}>
                  <Text style={styles.personName}>
                    {formatUsername(item, allUsers)}
                  </Text>
                  <View style={styles.ratingPill}>
                    <Star size={11} fill={Colors.light.accent} color={Colors.light.accent} />
                    <Text style={styles.ratingPillText}>{ratingVal}</Text>
                  </View>
                </View>
                <View style={styles.personLocationRow}>
                  <MapPin size={12} color={Colors.light.textTertiary} />
                  <Text style={styles.personLocation}>{item.location}</Text>
                </View>
              </View>
            </View>

            <View style={styles.swapGroupFull}>
              <Text style={styles.swapLabel}>Wants to learn</Text>
              <View style={styles.chipRow}>
                {wants.slice(0, maxChips).map((s) => (
                  <View key={s} style={styles.wantChip}>
                    <Text style={styles.wantChipText}>{s}</Text>
                  </View>
                ))}
              </View>
            </View>

            <Text style={styles.personSwaps}>{exchangesText}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  }, [router, numColumns, cardWidth, isMultiCol, isSmallScreen, currentUser?.id]);

  const renderSwapperCard = useCallback(({ item }: { item: User }) => {
    const rawRating = item.rating;
    const ratingVal = typeof rawRating === 'number' ? rawRating.toFixed(1) : (rawRating ? Number(rawRating).toFixed(1) : '5.0');
    const swapsVal = item.totalSwaps ?? 0;
    const exchangesText = `${swapsVal} ${swapsVal === 1 ? 'exchange' : 'exchanges'} completed`;
    const offers = item.skillsOffered || [];
    const wants = item.skillsWanted || [];
    const isMyCard = Boolean(currentUser?.id && String(item.id) === String(currentUser.id));

    return (
      <TouchableOpacity
        style={[
          styles.personCard,
          isSmallScreen && styles.personCardMobile,
          isMultiCol ? styles.personCardGrid : styles.personCardRow,
          isMultiCol && { width: cardWidth },
        ]}
        onPress={() => router.push(`/profile/${item.id}` as any)}
        activeOpacity={0.85}
      >
        {isMultiCol ? (
          <View style={[styles.personCardGridInner, isSmallScreen && styles.personCardGridInnerMobile]}>
            <View style={[styles.personHeaderGrid, isSmallScreen && styles.personHeaderGridMobile]}>
              <View style={[styles.personAvatarNameRow, isSmallScreen && styles.personAvatarNameRowMobile]}>
                <UserAvatar uri={item.avatarUrl} style={[styles.personAvatarCompact, isSmallScreen && styles.personAvatarMobile]} />
                <View style={[styles.personInfoCompact, isSmallScreen && styles.personInfoMobile, { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }]}>
                  <Text style={[styles.personNameCompact, isSmallScreen && styles.personNameMobile]}>
                    {formatUsername(item, allUsers)}
                  </Text>
                  {isMyCard && (
                    <View style={styles.mySkillBadge}>
                      <Text style={styles.mySkillBadgeText}>You</Text>
                    </View>
                  )}
                </View>
              </View>
              <View style={styles.personMetaRowMobile}>
                <View style={styles.personLocationRowCompact}>
                  <MapPin size={isSmallScreen ? 9 : 10} color={Colors.light.textTertiary} />
                  <Text style={[styles.personLocationCompact, isSmallScreen && styles.personLocationMobile]}>{item.location}</Text>
                </View>
                <View style={[styles.ratingPillCompact, isSmallScreen && styles.ratingPillMobile]}>
                  <Star size={isSmallScreen ? 9 : 10} fill={Colors.light.accent} color={Colors.light.accent} />
                  <Text style={[styles.ratingPillTextCompact, isSmallScreen && styles.ratingPillTextMobile]}>{ratingVal}</Text>
                </View>
              </View>
            </View>

            <View style={styles.personGridBody}>
              <View style={styles.swapSectionVertical}>
                <View style={styles.swapHalfVertical}>
                  <Text style={[styles.swapHalfLabelCompact, isSmallScreen && styles.swapHalfLabelMobile]}>Teaches</Text>
                  <View style={styles.chipRowCompact}>
                    {offers.slice(0, isSmallScreen ? 2 : 2).map((s, idx) => {
                      const title = typeof s === 'string' ? s : s.title || String(s);
                      const key = typeof s === 'string' ? s : (s.id || s._id || `teach-${idx}`);
                      return (
                        <View key={key} style={[styles.teachChipCompact, isSmallScreen && styles.teachChipMobile]}>
                          <Text style={[styles.teachChipTextCompact, isSmallScreen && styles.teachChipTextMobile]}>{title}</Text>
                        </View>
                      );
                    })}
                  </View>
                </View>
                <View style={styles.swapHalfVertical}>
                  <Text style={[styles.swapHalfLabelCompact, isSmallScreen && styles.swapHalfLabelMobile]}>Learns</Text>
                  <View style={styles.chipRowCompact}>
                    {wants.slice(0, isSmallScreen ? 2 : 2).map((s, idx) => {
                      const text = typeof s === 'string' ? s : String(s);
                      return (
                        <View key={`want-${idx}-${text}`} style={[styles.wantChipCompact, isSmallScreen && styles.wantChipMobile]}>
                          <Text style={[styles.wantChipTextCompact, isSmallScreen && styles.wantChipTextMobile]}>{text}</Text>
                        </View>
                      );
                    })}
                  </View>
                </View>
              </View>
              <Text style={[styles.personSwapsCompact, isSmallScreen && styles.personSwapsMobile]}>{exchangesText}</Text>
            </View>
          </View>
        ) : (
          <View style={styles.personCardRowInner}>
            <View style={styles.personHeaderRow}>
              <UserAvatar uri={item.avatarUrl} style={styles.personAvatar} />
              <View style={styles.personInfoRow}>
                <View style={styles.personNameRatingRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, flexWrap: 'wrap' }}>
                    <Text style={styles.personName}>{formatUsername(item, allUsers)}</Text>
                    {isMyCard && (
                      <View style={styles.mySkillBadge}>
                        <Text style={styles.mySkillBadgeText}>You</Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.ratingPill}>
                    <Star size={11} fill={Colors.light.accent} color={Colors.light.accent} />
                    <Text style={styles.ratingPillText}>{ratingVal}</Text>
                  </View>
                </View>
                <View style={styles.personLocationRow}>
                  <MapPin size={12} color={Colors.light.textTertiary} />
                  <Text style={styles.personLocation}>{item.location}</Text>
                </View>
              </View>
            </View>

            <View style={styles.swapSectionFull}>
              <View style={styles.swapGroupFull}>
                <Text style={styles.swapLabel}>Teaches</Text>
                <View style={styles.chipRow}>
                  {offers.slice(0, 3).map((s, idx) => {
                    const title = typeof s === 'string' ? s : s.title || String(s);
                    const key = typeof s === 'string' ? s : (s.id || s._id || `teach-${idx}`);
                    return (
                      <View key={key} style={styles.teachChip}>
                        <Text style={styles.teachChipText}>{title}</Text>
                      </View>
                    );
                  })}
                </View>
              </View>

              <View style={styles.swapGroupFull}>
                <Text style={styles.swapLabel}>Learns</Text>
                <View style={styles.chipRow}>
                  {wants.slice(0, 3).map((s, idx) => {
                    const text = typeof s === 'string' ? s : String(s);
                    return (
                      <View key={`want-${idx}-${text}`} style={styles.wantChip}>
                        <Text style={styles.wantChipText}>{text}</Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            </View>

            <Text style={styles.personSwaps}>{exchangesText}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  }, [router, numColumns, cardWidth, isMultiCol, isSmallScreen, currentUser?.id]);

  if (isInitialLoading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8FAFC', gap: 12 }]}>
        <ActivityIndicator size="large" color={Colors.light.primary} />
        <Text style={{ fontSize: 14, fontWeight: '600', color: Colors.light.textSecondary }}>
          Loading Explore...
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, isDesktop && { flexDirection: 'row', backgroundColor: '#F8FAFC' }]}>
      {isDesktop && (
        <ScrollView
          style={{
            width: sidebarWidth,
            flexGrow: 0,
            flexShrink: 0,
            backgroundColor: '#FFFFFF',
            borderRightWidth: 1,
            borderRightColor: '#E2E8F0',
          }}
          contentContainerStyle={{ padding: 20, paddingTop: safeTopInset, gap: 20, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 20, fontWeight: '800', color: '#0F172A' }}>Explore</Text>
            <TouchableOpacity onPress={clearAll} activeOpacity={0.7}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: '#4F46E5' }}>Reset All</Text>
            </TouchableOpacity>
          </View>

          {/* Desktop Sidebar Search Box */}
          <View style={{ gap: 8 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: '#64748B', textTransform: 'uppercase', letterSpacing: 0.5 }}>
              Search
            </Text>
            <View style={[styles.searchBar, { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0' }]}>
              <Search size={16} color={Colors.light.textSecondary} />
              <TextInput
                style={[styles.searchInput, { fontSize: 13.5 }]}
                placeholder="Search skills or teachers..."
                placeholderTextColor={Colors.light.textTertiary}
                value={searchQuery}
                onChangeText={(text) => {
                  setSearchQuery(text);
                  if (!text.trim() && smartSearchResult) {
                    setSmartSearchResult(null);
                    setSmartSearchError(null);
                  }
                }}
                onSubmitEditing={() => {
                  logExploreSearch(searchQuery);
                  if (searchQuery.trim().split(/\s+/).length >= 2) {
                    runSmartSearch(searchQuery);
                  }
                }}
                returnKeyType="search"
              />
              {searchQuery.trim().length > 0 && (
                <TouchableOpacity
                  style={[styles.smartSearchBtn, { paddingHorizontal: 8, paddingVertical: 4 }]}
                  onPress={() => runSmartSearch()}
                  disabled={smartSearchLoading}
                >
                  {smartSearchLoading ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <>
                      <Sparkles size={11} color="#ffffff" />
                      <Text style={[styles.smartSearchBtnText, { fontSize: 11 }]}>AI</Text>
                    </>
                  )}
                </TouchableOpacity>
              )}
              {searchQuery.length > 0 && (
                <TouchableOpacity
                  onPress={() => {
                    setSearchQuery('');
                    setSmartSearchResult(null);
                    setSmartSearchError(null);
                  }}
                >
                  <X size={15} color={Colors.light.textSecondary} />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Categories */}
          <View style={{ gap: 8 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: '#64748B', textTransform: 'uppercase', letterSpacing: 0.5 }}>
              Category
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {['All', ...MAIN_CATEGORIES].map((category) => {
                const active = selectedCategory === category;
                return (
                  <TouchableOpacity
                    key={category}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 8,
                      backgroundColor: active ? '#4F46E5' : '#F1F5F9',
                    }}
                    onPress={() => {
                      setSelectedCategory(category);
                      setSelectedSubcategory('All');
                    }}
                  >
                    <Text style={{ fontSize: 12.5, fontWeight: '600', color: active ? '#FFFFFF' : '#334155' }}>
                      {category}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Subcategories */}
          {selectedCategory !== 'All' && getSubcategoriesForCategory(selectedCategory).length > 0 && (
            <View style={{ gap: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#64748B', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Topic
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {['All', ...getSubcategoriesForCategory(selectedCategory)].map((sub) => {
                  const active = selectedSubcategory === sub;
                  return (
                    <TouchableOpacity
                      key={sub}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 8,
                        backgroundColor: active ? '#EEF2FF' : '#F8FAFC',
                        borderWidth: 1,
                        borderColor: active ? '#4F46E5' : '#E2E8F0',
                      }}
                      onPress={() => setSelectedSubcategory(sub)}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '600', color: active ? '#4F46E5' : '#475569' }}>
                        {sub}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {/* Skill Level */}
          <View style={{ gap: 8 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: '#64748B', textTransform: 'uppercase', letterSpacing: 0.5 }}>
              Skill Level
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {LEVEL_OPTIONS.map((lvl) => {
                const active = filters.level === lvl;
                return (
                  <TouchableOpacity
                    key={lvl}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 8,
                      backgroundColor: active ? '#4F46E5' : '#F1F5F9',
                    }}
                    onPress={() => setFilters((prev) => ({ ...prev, level: lvl }))}
                  >
                    <Text style={{ fontSize: 12.5, fontWeight: '600', color: active ? '#FFFFFF' : '#334155' }}>
                      {lvl}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Minimum Rating */}
          <View style={{ gap: 8 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: '#64748B', textTransform: 'uppercase', letterSpacing: 0.5 }}>
              Minimum Rating
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {RATING_OPTIONS.map((opt) => {
                const active = filters.minRating === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 8,
                      backgroundColor: active ? '#4F46E5' : '#F1F5F9',
                    }}
                    onPress={() => setFilters((prev) => ({ ...prev, minRating: opt.value }))}
                  >
                    <Text style={{ fontSize: 12.5, fontWeight: '600', color: active ? '#FFFFFF' : '#334155' }}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Sort By */}
          <View style={{ gap: 8 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: '#64748B', textTransform: 'uppercase', letterSpacing: 0.5 }}>
              Sort By
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {SORT_OPTIONS.map((s) => {
                const active = filters.sortBy === s;
                return (
                  <TouchableOpacity
                    key={s}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 8,
                      backgroundColor: active ? '#4F46E5' : '#F1F5F9',
                    }}
                    onPress={() => setFilters((prev) => ({ ...prev, sortBy: s }))}
                  >
                    <Text style={{ fontSize: 12.5, fontWeight: '600', color: active ? '#FFFFFF' : '#334155' }}>
                      {s}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </ScrollView>
      )}

      <View style={{ flex: 1, paddingTop: isDesktop ? safeTopInset : 0 }}>
      {!isDesktop && (
      <View style={[styles.searchSection, isSmallScreen && styles.searchSectionMobile, { paddingTop: safeTopInset }]}>
        <View style={[styles.searchBar, isSmallScreen && styles.searchBarMobile]} testID="search-bar">
          <Search size={isSmallScreen ? 16 : 20} color={Colors.light.textSecondary} />
          <TextInput
            style={[styles.searchInput, isSmallScreen && styles.searchInputMobile]}
            placeholder="Try: 'Python under 500' or 'beginner guitar'..."
            placeholderTextColor={Colors.light.textTertiary}
            value={searchQuery}
            onChangeText={(text) => {
              setSearchQuery(text);
              if (!text.trim() && smartSearchResult) {
                setSmartSearchResult(null);
                setSmartSearchError(null);
              }
            }}
            onSubmitEditing={() => {
              logExploreSearch(searchQuery);
              if (searchQuery.trim().split(/\s+/).length >= 2) {
                runSmartSearch(searchQuery);
              }
            }}
            returnKeyType="search"
            accessibilityLabel="Search"
          />
          {searchQuery.trim().length > 0 && (
            <TouchableOpacity
              style={styles.smartSearchBtn}
              onPress={() => runSmartSearch()}
              disabled={smartSearchLoading}
              accessibilityRole="button"
              accessibilityLabel="AI Smart Search"
              testID="smart-search-button"
            >
              {smartSearchLoading ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <Sparkles size={isSmallScreen ? 12 : 14} color="#ffffff" />
                  <Text style={styles.smartSearchBtnText}>AI</Text>
                </>
              )}
            </TouchableOpacity>
          )}
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => {
                setSearchQuery('');
                setSmartSearchResult(null);
                setSmartSearchError(null);
              }}
              accessibilityRole="button"
              testID="clear-search"
            >
              <X size={isSmallScreen ? 14 : 18} color={Colors.light.textSecondary} />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity style={[styles.filterButton, isSmallScreen && styles.filterButtonMobile]} onPress={toggleFilters} accessibilityRole="button" testID="toggle-filters">
          <SlidersHorizontal size={isSmallScreen ? 16 : 20} color={Colors.light.text} />
        </TouchableOpacity>
      </View>
      )}

      {/* Role tabs (hidden for learner and swapper roles since only one tab is shown) */}
      {activeRole !== 'learner' && activeRole !== 'swap' && (
      <View style={[styles.roleTabsRow, isSmallScreen && styles.roleTabsRowMobile]}>
        {ROLE_TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          const Icon = tab.icon;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.roleTab, isSmallScreen && styles.roleTabMobile, isActive && styles.roleTabActive]}
              onPress={() => setActiveTab(tab.key)}
              activeOpacity={0.7}
            >
              <Icon size={isSmallScreen ? 13 : 16} color={isActive ? '#FFFFFF' : Colors.light.textSecondary} />
              <Text style={[styles.roleTabText, isSmallScreen && styles.roleTabTextMobile, isActive && styles.roleTabTextActive]}>{tab.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      )}

      {/* Main Category Horizontal Bar (mobile/tablet only; desktop uses sidebar) */}
      {!isDesktop && (
      <View style={[styles.exploreCategoriesBar, isSmallScreen && styles.exploreCategoriesBarMobile]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.exploreCategoriesScroll, isSmallScreen && styles.exploreCategoriesScrollMobile]}
        >
          {['All', ...MAIN_CATEGORIES].map((category) => (
            <TouchableOpacity
              key={category}
              style={[
                styles.exploreCategoryChip,
                isSmallScreen && styles.exploreCategoryChipMobile,
                selectedCategory === category && styles.exploreCategoryChipActive,
              ]}
              onPress={() => {
                setSelectedCategory(category);
                setSelectedSubcategory('All');
              }}
              activeOpacity={0.75}
            >
              <Text
                style={[
                  styles.exploreCategoryText,
                  isSmallScreen && styles.exploreCategoryTextMobile,
                  selectedCategory === category && styles.exploreCategoryTextActive,
                ]}
              >
                {category}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {selectedCategory !== 'All' && getSubcategoriesForCategory(selectedCategory).length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[styles.exploreSubcategoriesScroll, isSmallScreen && styles.exploreSubcategoriesScrollMobile]}
          >
            <TouchableOpacity
              style={[
                styles.exploreSubcategoryChip,
                isSmallScreen && styles.exploreSubcategoryChipMobile,
                selectedSubcategory === 'All' && styles.exploreSubcategoryChipActive,
              ]}
              onPress={() => setSelectedSubcategory('All')}
              activeOpacity={0.75}
            >
              <Text
                style={[
                  styles.exploreSubcategoryText,
                  isSmallScreen && styles.exploreSubcategoryTextMobile,
                  selectedSubcategory === 'All' && styles.exploreSubcategoryTextActive,
                ]}
              >
                All {selectedCategory}
              </Text>
            </TouchableOpacity>
            {getSubcategoriesForCategory(selectedCategory).map((sub) => (
              <TouchableOpacity
                key={sub}
                style={[
                  styles.exploreSubcategoryChip,
                  isSmallScreen && styles.exploreSubcategoryChipMobile,
                  selectedSubcategory === sub && styles.exploreSubcategoryChipActive,
                ]}
                onPress={() => setSelectedSubcategory(sub)}
                activeOpacity={0.75}
              >
                <Text
                  style={[
                    styles.exploreSubcategoryText,
                    isSmallScreen && styles.exploreSubcategoryTextMobile,
                    selectedSubcategory === sub && styles.exploreSubcategoryTextActive,
                  ]}
                >
                  {sub}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </View>
      )}

      {isFilterOpen && (
        <Pressable style={styles.backdrop} onPress={toggleFilters} testID="filters-backdrop">
          <Animated.View style={[styles.filtersCard, isSmallScreen && styles.filtersCardMobile, { transform: [{ translateY }], opacity: backdropOpacity, marginTop: insets.top > 0 ? insets.top + (isSmallScreen ? 4 : 8) : (isSmallScreen ? 8 : 16) }]}
            onStartShouldSetResponder={() => true}
          >
            <View style={[styles.filtersHeader, isSmallScreen && styles.filtersHeaderMobile]}>
              <Text style={[styles.filtersTitle, isSmallScreen && styles.filtersTitleMobile]}>Filters</Text>
              <TouchableOpacity onPress={toggleFilters} accessibilityRole="button" testID="close-filters">
                <X size={isSmallScreen ? 18 : 22} color={Colors.light.text} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.filtersScroll}
              contentContainerStyle={styles.filtersScrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <View style={[styles.filterGroup, isSmallScreen && styles.filterGroupMobile]}>
                <Text style={[styles.groupLabel, isSmallScreen && styles.groupLabelMobile]}>Category</Text>
                <View style={[styles.rowChips, isSmallScreen && styles.rowChipsMobile]}>
                  {['All', ...MAIN_CATEGORIES].map((cat) => (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.pill, isSmallScreen && styles.pillMobile, selectedCategory === cat && styles.pillActive]}
                      onPress={() => {
                        setSelectedCategory(cat);
                        setSelectedSubcategory('All');
                      }}
                      testID={`category-${cat}`}
                    >
                      <Text style={[styles.pillText, isSmallScreen && styles.pillTextMobile, selectedCategory === cat && styles.pillTextActive]}>{cat}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {selectedCategory !== 'All' && getSubcategoriesForCategory(selectedCategory).length > 0 && (
                <View style={[styles.filterGroup, isSmallScreen && styles.filterGroupMobile]}>
                  <Text style={[styles.groupLabel, isSmallScreen && styles.groupLabelMobile]}>Subcategory ({selectedCategory})</Text>
                  <View style={[styles.rowChips, isSmallScreen && styles.rowChipsMobile]}>
                    <TouchableOpacity
                      style={[styles.pill, isSmallScreen && styles.pillMobile, selectedSubcategory === 'All' && styles.pillActive]}
                      onPress={() => setSelectedSubcategory('All')}
                    >
                      <Text style={[styles.pillText, isSmallScreen && styles.pillTextMobile, selectedSubcategory === 'All' && styles.pillTextActive]}>
                        All {selectedCategory}
                      </Text>
                    </TouchableOpacity>
                    {getSubcategoriesForCategory(selectedCategory).map((sub) => (
                      <TouchableOpacity
                        key={sub}
                        style={[styles.pill, isSmallScreen && styles.pillMobile, selectedSubcategory === sub && styles.pillActive]}
                        onPress={() => setSelectedSubcategory(sub)}
                      >
                        <Text style={[styles.pillText, isSmallScreen && styles.pillTextMobile, selectedSubcategory === sub && styles.pillTextActive]}>
                          {sub}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}

              {activeTab === 'teachers' && (
                <View style={[styles.filterGroup, isSmallScreen && styles.filterGroupMobile]}>
                  <Text style={[styles.groupLabel, isSmallScreen && styles.groupLabelMobile]}>Level</Text>
                  <View style={[styles.rowChips, isSmallScreen && styles.rowChipsMobile]}>
                    {LEVEL_OPTIONS.map((lvl) => (
                      <TouchableOpacity
                        key={lvl}
                        style={[styles.pill, isSmallScreen && styles.pillMobile, filters.level === lvl && styles.pillActive]}
                        onPress={() => setFilters((f) => ({ ...f, level: lvl }))}
                        testID={`level-${lvl}`}
                      >
                        <Text style={[styles.pillText, isSmallScreen && styles.pillTextMobile, filters.level === lvl && styles.pillTextActive]}>{lvl}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}

              <View style={[styles.filterGroup, isSmallScreen && styles.filterGroupMobile]}>
                <Text style={[styles.groupLabel, isSmallScreen && styles.groupLabelMobile]}>Minimum rating</Text>
                <View style={[styles.rowChips, isSmallScreen && styles.rowChipsMobile]}>
                  {RATING_OPTIONS.map((r) => (
                    <TouchableOpacity
                      key={String(r.value)}
                      style={[styles.pill, isSmallScreen && styles.pillMobile, filters.minRating === r.value && styles.pillActive]}
                      onPress={() => setFilters((f) => ({ ...f, minRating: r.value }))}
                      testID={`rating-${r.value}`}
                    >
                      <Text style={[styles.pillText, isSmallScreen && styles.pillTextMobile, filters.minRating === r.value && styles.pillTextActive]}>
                        {r.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={[styles.filterGroup, isSmallScreen && styles.filterGroupMobile]}>
                <Text style={[styles.groupLabel, isSmallScreen && styles.groupLabelMobile]}>Sort by</Text>
                <View style={[styles.rowChips, isSmallScreen && styles.rowChipsMobile]}>
                  {SORT_OPTIONS.map((s) => (
                    <TouchableOpacity
                      key={s}
                      style={[styles.pill, isSmallScreen && styles.pillMobile, filters.sortBy === s && styles.pillActive]}
                      onPress={() => setFilters((f) => ({ ...f, sortBy: s }))}
                      testID={`sort-${s}`}
                    >
                      <Text style={[styles.pillText, isSmallScreen && styles.pillTextMobile, filters.sortBy === s && styles.pillTextActive]}>{s}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </ScrollView>

            <View style={[styles.actionsRow, isSmallScreen && styles.actionsRowMobile]}>
              <TouchableOpacity style={[styles.linkButton, isSmallScreen && styles.linkButtonMobile]} onPress={clearAll} testID="clear-all">
                <Text style={[styles.linkButtonText, isSmallScreen && styles.linkButtonTextMobile]}>Reset All</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.applyButton, isSmallScreen && styles.applyButtonMobile]} onPress={toggleFilters} testID="apply-filters">
                <Text style={[styles.applyButtonText, isSmallScreen && styles.applyButtonTextMobile]}>Apply Filters</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </Pressable>
      )}

      <View style={[styles.resultsHeader, isSmallScreen && styles.resultsHeaderMobile, (isSmallScreen || isDesktop) && { paddingHorizontal: gridPadding }]}>
        <Text style={[styles.resultsText, isSmallScreen && styles.resultsTextMobile]} testID="results-count">
          {resultsCount} {resultsCount === 1 ? 'result' : 'results'}
        </Text>
      </View>

      {smartSearchError ? (
        <View style={[styles.smartBanner, { marginHorizontal: gridPadding, backgroundColor: '#FEF2F2', borderColor: '#FECACA' }]}>
          <Text style={[styles.smartBannerText, { color: '#991B1B' }]}>{smartSearchError}</Text>
          <TouchableOpacity onPress={() => setSmartSearchError(null)}>
            <X size={16} color="#991B1B" />
          </TouchableOpacity>
        </View>
      ) : null}

      {smartSearchResult ? (
        <View style={[styles.smartBanner, { marginHorizontal: gridPadding }]}>
          <View style={styles.smartBannerLeft}>
            <Sparkles size={15} color={Colors.light.primary} />
            <Text style={styles.smartBannerText} numberOfLines={2}>
              {smartSearchResult.summary || 'AI Smart Search results'}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => {
              setSmartSearchResult(null);
              setSmartSearchError(null);
            }}
            style={styles.smartBannerClear}
          >
            <Text style={styles.smartBannerClearText}>Reset AI</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {smartSearchResult && smartSearchResult.classes.length > 0 && (
        <View style={{ marginBottom: 12, paddingHorizontal: gridPadding }}>
          <Text style={styles.smartClassesTitle}>Matching Live Classes ({smartSearchResult.classes.length})</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {smartSearchResult.classes.map((cls) => (
              <TouchableOpacity
                key={cls.id}
                style={styles.smartClassCard}
                onPress={() => router.push({ pathname: '/class-detail', params: { id: cls.id } } as any)}
                activeOpacity={0.85}
              >
                <Text style={styles.smartClassTitle} numberOfLines={1}>{cls.title}</Text>
                <Text style={styles.smartClassMeta} numberOfLines={1}>
                  {cls.category} • {cls.level} • {cls.seatPriceCredits > 0 ? `${cls.seatPriceCredits} cr` : 'Free'}
                </Text>
                <Text style={styles.smartClassTeacher} numberOfLines={1}>by {cls.teacherName}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {activeTab === 'teachers' && (
        <FlatList
          key={`explore-teachers-${numColumns}`}
          numColumns={numColumns}
          columnWrapperStyle={numColumns > 1 ? { gap: gridGap, marginBottom: gridGap } : undefined}
          data={displayedSkills}
          keyExtractor={(item) => item.id}
          renderItem={renderSkillCard}
          contentContainerStyle={[styles.listContent, isSmallScreen && styles.listContentMobile, { paddingHorizontal: gridPadding }]}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={<EmptyState text="No teachers match your filters." isSmallScreen={isSmallScreen} />}
        />
      )}

      {activeTab === 'learners' && (
        <FlatList
          key={`explore-learners-${numColumns}`}
          numColumns={numColumns}
          columnWrapperStyle={numColumns > 1 ? { gap: gridGap, marginBottom: gridGap } : undefined}
          data={filteredLearners}
          keyExtractor={(item) => item.id}
          renderItem={renderLearnerCard}
          contentContainerStyle={[styles.listContent, isSmallScreen && styles.listContentMobile, { paddingHorizontal: gridPadding }]}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={<EmptyState text="No learners match your filters." isSmallScreen={isSmallScreen} />}
        />
      )}

      {activeTab === 'swappers' && (
        <FlatList
          key={`explore-swappers-${numColumns}`}
          numColumns={numColumns}
          columnWrapperStyle={numColumns > 1 ? { gap: gridGap, marginBottom: gridGap } : undefined}
          data={filteredSwappers}
          keyExtractor={(item) => item.id}
          renderItem={renderSwapperCard}
          contentContainerStyle={[styles.listContent, isSmallScreen && styles.listContentMobile, { paddingHorizontal: gridPadding }]}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={<EmptyState text="No swappers match your filters." isSmallScreen={isSmallScreen} />}
        />
      )}
      </View>
    </View>
  );
}

function EmptyState({ text, isSmallScreen }: { text: string; isSmallScreen?: boolean }) {
  return (
    <View style={[styles.emptyWrap, isSmallScreen && styles.emptyWrapMobile]}>
      <Text style={[styles.emptyText, isSmallScreen && styles.emptyTextMobile]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.backgroundSecondary,
  },
  searchSection: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    gap: 12,
    backgroundColor: Colors.light.background,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.borderLight,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.light.backgroundTertiary,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: Colors.light.text,
  },
  filterButton: {
    width: 52,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.light.primary,
    borderRadius: 16,
    shadowColor: Colors.light.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  roleTabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 10,
    backgroundColor: Colors.light.background,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.borderLight,
  },
  roleTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: Colors.light.backgroundTertiary,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  roleTabActive: {
    backgroundColor: Colors.light.primary,
    borderColor: Colors.light.primary,
    shadowColor: Colors.light.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  roleTabText: {
    fontSize: 14,
    fontWeight: '700' as const,
    color: Colors.light.textSecondary,
  },
  roleTabTextActive: {
    color: '#FFFFFF',
  },
  exploreCategoriesBar: {
    backgroundColor: Colors.light.background,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.borderLight,
  },
  exploreCategoriesScroll: {
    paddingHorizontal: 20,
    paddingVertical: 6,
  },
  exploreCategoryChip: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 14,
    backgroundColor: Colors.light.backgroundTertiary,
    marginRight: 8,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  exploreCategoryChipActive: {
    backgroundColor: Colors.light.primary,
    borderColor: Colors.light.primary,
  },
  exploreCategoryText: {
    fontSize: 13,
    fontWeight: '600' as const,
    color: Colors.light.text,
  },
  exploreCategoryTextActive: {
    color: '#FFFFFF',
    fontWeight: '700' as const,
  },
  exploreSubcategoriesScroll: {
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 2,
  },
  exploreSubcategoryChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(99, 102, 241, 0.08)',
    marginRight: 6,
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.2)',
  },
  exploreSubcategoryChipActive: {
    backgroundColor: '#6366F1',
    borderColor: '#6366F1',
  },
  exploreSubcategoryText: {
    fontSize: 12,
    fontWeight: '600' as const,
    color: '#4F46E5',
  },
  exploreSubcategoryTextActive: {
    color: '#FFFFFF',
    fontWeight: '700' as const,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(15, 23, 42, 0.4)',
    zIndex: 10,
    justifyContent: 'flex-start',
  },
  filtersCard: {
    marginTop: 8,
    marginHorizontal: 16,
    maxHeight: '80%',
    backgroundColor: Colors.light.card,
    borderRadius: 20,
    padding: 20,
    shadowColor: Colors.light.shadow,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 8,
  },
  filtersHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  filtersScroll: {
    flexShrink: 1,
  },
  filtersScrollContent: {
    paddingBottom: 8,
  },
  filtersTitle: {
    fontSize: 20,
    fontWeight: '700' as const,
    color: Colors.light.text,
  },
  filterGroup: {
    marginBottom: 18,
  },
  groupLabel: {
    fontSize: 14,
    fontWeight: '600' as const,
    color: Colors.light.textSecondary,
    marginBottom: 10,
  },
  rowChips: {
    flexDirection: 'row',
    flexWrap: 'wrap' as const,
    gap: 8,
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    backgroundColor: Colors.light.backgroundTertiary,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  pillActive: {
    backgroundColor: Colors.light.primary,
    borderColor: Colors.light.primary,
  },
  pillText: {
    fontSize: 13.5,
    fontWeight: '600' as const,
    color: Colors.light.text,
  },
  pillTextActive: {
    color: '#FFFFFF',
  },
  actionsRow: {
    marginTop: 12,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: Colors.light.borderLight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  linkButton: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  linkButtonText: {
    color: Colors.light.primary,
    fontWeight: '700' as const,
    fontSize: 15,
  },
  applyButton: {
    flex: 1,
    paddingVertical: 14,
    backgroundColor: Colors.light.primary,
    borderRadius: 16,
    alignItems: 'center',
    shadowColor: Colors.light.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  applyButtonText: {
    color: '#FFFFFF',
    fontWeight: '700' as const,
    fontSize: 16,
  },
  resultsHeader: {
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  resultsText: {
    fontSize: 15,
    color: Colors.light.textSecondary,
    fontWeight: '600' as const,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  // Skill card (teachers)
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
  skillContentCompact: {
    padding: 12,
  },
  skillHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    gap: 6,
  },
  categoryLabel: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700' as const,
    color: Colors.light.secondary,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.8,
  },
  categoryLabelCompact: {
    fontSize: 10,
    letterSpacing: 0.5,
    flexWrap: 'wrap',
  },
  skillHeaderCompact: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 4,
    marginBottom: 6,
  },
  skillBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
  skillBadgesCompact: {
    flexWrap: 'wrap',
    gap: 4,
  },
  levelBadge: {
    backgroundColor: Colors.light.backgroundTertiary,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  levelBadgeCompact: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  levelText: {
    fontSize: 11,
    fontWeight: '700' as const,
    color: Colors.light.primary,
  },
  levelTextCompact: {
    fontSize: 10,
  },
  certifiedBadge: {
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
  certifiedBadgeCompact: {
    paddingHorizontal: 5,
    paddingVertical: 2,
    gap: 3,
  },
  certifiedBadgeText: {
    fontSize: 10,
    fontWeight: '700' as const,
    color: '#059669',
  },
  certifiedBadgeTextCompact: {
    fontSize: 9,
  },
  skillTitle: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: Colors.light.text,
    marginBottom: 6,
    lineHeight: 24,
  },
  skillTitleCompact: {
    fontSize: 13.5,
    lineHeight: 18,
    marginBottom: 4,
    flexWrap: 'wrap',
  },
  skillDescription: {
    fontSize: 14,
    lineHeight: 20,
    color: Colors.light.textSecondary,
    marginBottom: 12,
  },
  skillDescriptionCompact: {
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  skillFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  skillFooterCompact: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 'auto',
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  userInfoCompact: {
    gap: 8,
    width: '100%',
  },
  userAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: Colors.light.border,
  },
  userAvatarCompact: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  userDetails: {
    flex: 1,
    gap: 2,
  },
  userDetailsCompact: {
    flex: 1,
  },
  userName: {
    fontSize: 15,
    fontWeight: '600' as const,
    color: Colors.light.text,
  },
  userNameCompact: {
    fontSize: 12,
    flexWrap: 'wrap',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexWrap: 'wrap' as const,
  },
  ratingRowCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap' as const,
    gap: 4,
  },
  ratingText: {
    fontSize: 13,
    fontWeight: '600' as const,
    color: Colors.light.text,
  },
  ratingTextCompact: {
    fontSize: 11.5,
  },
  swapsText: {
    fontSize: 13,
    color: Colors.light.textSecondary,
  },
  swapsTextCompact: {
    fontSize: 11.5,
  },
  // Person card base & responsive containers (learners + swappers)
  personCard: {
    backgroundColor: Colors.light.card,
    borderRadius: 20,
    shadowColor: Colors.light.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
    borderWidth: 1,
    borderColor: Colors.light.borderLight,
  },
  personCardRow: {
    padding: 16,
  },
  personCardRowInner: {
    width: '100%',
    gap: 12,
  },
  personHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  personAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: Colors.light.border,
  },
  personInfoRow: {
    flex: 1,
    gap: 4,
  },
  personNameRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  personName: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: Colors.light.text,
    flex: 1,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    flexShrink: 0,
  },
  ratingPillText: {
    fontSize: 12,
    fontWeight: '700' as const,
    color: Colors.light.accent,
  },
  personLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  personLocation: {
    fontSize: 13,
    color: Colors.light.textTertiary,
    fontWeight: '500' as const,
    flex: 1,
  },
  swapSectionFull: {
    width: '100%',
    gap: 10,
  },
  swapGroupFull: {
    width: '100%',
    gap: 6,
  },
  swapLabel: {
    fontSize: 11,
    fontWeight: '700' as const,
    color: Colors.light.textSecondary,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.8,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap' as const,
    gap: 6,
  },
  wantChip: {
    backgroundColor: 'rgba(99, 102, 241, 0.10)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.20)',
    maxWidth: '100%',
  },
  wantChipText: {
    fontSize: 12,
    fontWeight: '600' as const,
    color: '#6366F1',
    flexShrink: 1,
  },
  teachChip: {
    backgroundColor: 'rgba(16, 185, 129, 0.10)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.20)',
    maxWidth: '100%',
  },
  teachChipText: {
    fontSize: 12,
    fontWeight: '600' as const,
    color: '#10B981',
    flexShrink: 1,
  },
  personSwaps: {
    fontSize: 12,
    color: Colors.light.textTertiary,
    fontWeight: '500' as const,
  },
  // Multi-column grid styles
  personCardGrid: {
    padding: 12,
  },
  personCardGridInner: {
    width: '100%',
    gap: 10,
  },
  personHeaderGrid: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 8,
    width: '100%',
  },
  personHeaderGridMobile: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 5,
  },
  personAvatarNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
  },
  personAvatarNameRowMobile: {
    gap: 6,
  },
  personMetaRowMobile: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    gap: 4,
  },
  personAvatarCompact: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1.5,
    borderColor: Colors.light.border,
  },
  personInfoCompact: {
    flex: 1,
    gap: 2,
  },
  personInfoMobile: {
    flex: 1,
    gap: 1,
  },
  personNameCompact: {
    fontSize: 14,
    fontWeight: '700' as const,
    color: Colors.light.text,
    flexWrap: 'wrap',
  },
  personLocationRowCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    flex: 1,
    minWidth: 0,
  },
  personLocationCompact: {
    fontSize: 11,
    color: Colors.light.textTertiary,
    fontWeight: '500' as const,
    flexShrink: 1,
    flexWrap: 'wrap',
  },
  ratingPillCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 8,
    flexShrink: 0,
  },
  ratingPillTextCompact: {
    fontSize: 11,
    fontWeight: '700' as const,
    color: Colors.light.accent,
  },
  personGridBody: {
    width: '100%',
    gap: 8,
  },
  wantsLabelCompact: {
    fontSize: 10,
    fontWeight: '700' as const,
    color: Colors.light.textSecondary,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.6,
  },
  chipRowCompact: {
    flexDirection: 'row',
    flexWrap: 'wrap' as const,
    gap: 5,
  },
  wantChipCompact: {
    backgroundColor: 'rgba(99, 102, 241, 0.10)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.20)',
    maxWidth: '100%',
  },
  wantChipTextCompact: {
    fontSize: 11,
    fontWeight: '600' as const,
    color: '#6366F1',
    flexWrap: 'wrap',
  },
  teachChipCompact: {
    backgroundColor: 'rgba(16, 185, 129, 0.10)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.20)',
    maxWidth: '100%',
  },
  teachChipTextCompact: {
    fontSize: 11,
    fontWeight: '600' as const,
    color: '#10B981',
    flexWrap: 'wrap',
  },
  swapSectionVertical: {
    gap: 8,
  },
  swapHalfVertical: {
    width: '100%',
    gap: 4,
  },
  swapHalfLabelCompact: {
    fontSize: 10,
    fontWeight: '700' as const,
    color: Colors.light.textSecondary,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.6,
  },
  personSwapsCompact: {
    fontSize: 11,
    color: Colors.light.textTertiary,
    fontWeight: '500' as const,
    marginTop: 2,
    flexWrap: 'wrap',
  },
  emptyWrap: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 15,
    color: Colors.light.textTertiary,
    fontWeight: '500' as const,
  },
  skillCardMobile: {
    borderRadius: 14,
  },
  skillContentMobile: {
    padding: 10,
    flex: 1,
    justifyContent: 'space-between',
  },
  personCardMobile: {
    borderRadius: 14,
    padding: 10,
  },
  personCardGridInnerMobile: {
    gap: 8,
  },
  personAvatarMobile: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  personNameMobile: {
    fontSize: 12,
    flexWrap: 'wrap',
  },
  personLocationMobile: {
    fontSize: 10,
    flexWrap: 'wrap',
  },
  ratingPillMobile: {
    paddingHorizontal: 4,
    paddingVertical: 2,
    gap: 2,
  },
  ratingPillTextMobile: {
    fontSize: 9.5,
  },
  wantsLabelMobile: {
    fontSize: 9,
  },
  wantChipMobile: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  wantChipTextMobile: {
    fontSize: 9.5,
    flexWrap: 'wrap',
  },
  teachChipMobile: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  teachChipTextMobile: {
    fontSize: 9.5,
    flexWrap: 'wrap',
  },
  swapHalfLabelMobile: {
    fontSize: 9,
  },
  personSwapsMobile: {
    fontSize: 10,
    flexWrap: 'wrap',
  },
  searchSectionMobile: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    gap: 8,
  },
  searchBarMobile: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    gap: 6,
  },
  searchInputMobile: {
    fontSize: 13,
  },
  filterButtonMobile: {
    width: 38,
    height: 38,
    borderRadius: 12,
  },
  roleTabsRowMobile: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    gap: 6,
  },
  roleTabMobile: {
    paddingVertical: 7,
    borderRadius: 10,
    gap: 4,
  },
  roleTabTextMobile: {
    fontSize: 11.5,
  },
  exploreCategoriesBarMobile: {
    paddingBottom: 6,
  },
  exploreCategoriesScrollMobile: {
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  exploreCategoryChipMobile: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    marginRight: 6,
  },
  exploreCategoryTextMobile: {
    fontSize: 11,
  },
  exploreSubcategoriesScrollMobile: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 2,
  },
  exploreSubcategoryChipMobile: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    marginRight: 5,
  },
  exploreSubcategoryTextMobile: {
    fontSize: 10.5,
  },
  resultsHeaderMobile: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  resultsTextMobile: {
    fontSize: 11.5,
  },
  listContentMobile: {
    paddingBottom: 20,
  },
  filtersCardMobile: {
    padding: 14,
    borderRadius: 16,
    marginHorizontal: 12,
  },
  filtersHeaderMobile: {
    marginBottom: 10,
  },
  filtersTitleMobile: {
    fontSize: 15,
  },
  filterGroupMobile: {
    marginBottom: 12,
  },
  groupLabelMobile: {
    fontSize: 11.5,
    marginBottom: 6,
  },
  rowChipsMobile: {
    gap: 6,
  },
  pillMobile: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  pillTextMobile: {
    fontSize: 11,
  },
  actionsRowMobile: {
    marginTop: 8,
    paddingTop: 10,
    gap: 8,
  },
  linkButtonMobile: {
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  linkButtonTextMobile: {
    fontSize: 12,
  },
  applyButtonMobile: {
    paddingVertical: 8,
    borderRadius: 12,
  },
  applyButtonTextMobile: {
    fontSize: 13,
  },
  emptyWrapMobile: {
    paddingVertical: 30,
  },
  emptyTextMobile: {
    fontSize: 12,
  },
  smartSearchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.light.primary,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  smartSearchBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  smartBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
    gap: 8,
  },
  smartBannerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  smartBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#3730A3',
  },
  smartBannerClear: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#E0E7FF',
  },
  smartBannerClearText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#4338CA',
  },
  smartClassesTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.light.text,
    marginBottom: 8,
  },
  smartClassCard: {
    width: 210,
    backgroundColor: Colors.light.background,
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: 12,
    padding: 10,
    gap: 3,
  },
  smartClassTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: Colors.light.text,
  },
  smartClassMeta: {
    fontSize: 11.5,
    color: Colors.light.primary,
    fontWeight: '600',
  },
  smartClassTeacher: {
    fontSize: 11.5,
    color: Colors.light.textSecondary,
  },
});
