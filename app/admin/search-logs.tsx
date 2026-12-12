import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  useWindowDimensions,
} from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { useSafeTopInset } from '@/lib/safeArea';
import {
  ArrowLeft,
  Search,
  RefreshCw,
  Users,
  TrendingUp,
  AlertCircle,
  MapPin,
  Clock,
  Tag,
  X,
  Smartphone,
} from 'lucide-react-native';
import { useAdmin } from '../../providers/admin';
import Colors from '@/constants/colors';
import url from '@/constants/backurl';
import UserAvatar from '@/components/UserAvatar';

interface SearchLogItem {
  id: string;
  userId: string | null;
  userName: string;
  userEmail: string;
  userUsername: string;
  userAvatarUrl: string;
  userLocation: string;
  query: string;
  activeTab: 'teachers' | 'learners' | 'both';
  category: string;
  subcategory: string;
  level: string;
  minRating: number;
  sortBy: string;
  resultsCount: number;
  platform: string;
  createdAt: string;
}

interface SearchLogStats {
  totalSearches: number;
  uniqueUsers: number;
  zeroResultSearches: number;
  topQueries: { query: string; count: number; avgResults: number }[];
}

const TAB_FILTERS: { key: 'all' | 'teachers' | 'learners' | 'both'; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'teachers', label: 'Teachers' },
  { key: 'learners', label: 'Learners' },
  { key: 'both', label: 'Both' },
];

export default function AdminSearchLogsScreen() {
  const router = useRouter();
  const { width: windowWidth } = useWindowDimensions();
  const isSmallScreen = windowWidth < 600;
  const safeTop = useSafeTopInset(isSmallScreen ? 8 : 14);
  const styles = useMemo(() => createStyles(isSmallScreen), [isSmallScreen]);
  const { isAdminAuthenticated, adminRole } = useAdmin();

  const [logs, setLogs] = useState<SearchLogItem[]>([]);
  const [stats, setStats] = useState<SearchLogStats>({
    totalSearches: 0,
    uniqueUsers: 0,
    zeroResultSearches: 0,
    topQueries: [],
  });
  const [searchFilter, setSearchFilter] = useState('');
  const [selectedTab, setSelectedTab] = useState<'all' | 'teachers' | 'learners' | 'both'>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    if (!isAdminAuthenticated) {
      router.replace('/admin/login' as any);
    } else if (adminRole === 'blog_manager') {
      router.replace('/admin/blogs' as any);
    }
  }, [isAdminAuthenticated, adminRole, router]);

  const fetchSearchLogs = useCallback(async (qVal: string, tabVal: string) => {
    try {
      const params = new URLSearchParams();
      if (qVal.trim()) params.set('q', qVal.trim());
      if (tabVal !== 'all') params.set('tab', tabVal);
      params.set('limit', '200');

      const res = await fetch(`${url}/api/admin/search-logs?${params.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.logs)) setLogs(data.logs);
      if (data.stats) setStats(data.stats);
    } catch (err) {
      console.error('[AdminSearchLogs] Fetch error:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!isAdminAuthenticated) return;
    const timer = setTimeout(() => {
      fetchSearchLogs(searchFilter, selectedTab);
    }, 250);
    return () => clearTimeout(timer);
  }, [isAdminAuthenticated, searchFilter, selectedTab, fetchSearchLogs]);

  const handleRefresh = useCallback(() => {
    setIsRefreshing(true);
    fetchSearchLogs(searchFilter, selectedTab);
  }, [fetchSearchLogs, searchFilter, selectedTab]);

  const formatTimestamp = (iso: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={[styles.headerWrap, { paddingTop: safeTop }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => router.back()}
            activeOpacity={0.7}
          >
            <ArrowLeft size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={styles.headerTextWrap}>
            <Text style={styles.headerTitle}>Explore Searches</Text>
            <Text style={styles.headerSubtitle}>What users searched & filter activity</Text>
          </View>
          <TouchableOpacity
            style={styles.refreshBtn}
            onPress={handleRefresh}
            activeOpacity={0.7}
          >
            <RefreshCw size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />
        }
      >
        {/* Summary Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <View style={[styles.statIconWrap, { backgroundColor: '#E0F2FE' }]}>
              <Search size={16} color="#0284C7" />
            </View>
            <Text style={styles.statValue}>{stats.totalSearches}</Text>
            <Text style={styles.statLabel}>Total Searches</Text>
          </View>
          <View style={styles.statCard}>
            <View style={[styles.statIconWrap, { backgroundColor: '#EEF2FF' }]}>
              <Users size={16} color="#4F46E5" />
            </View>
            <Text style={styles.statValue}>{stats.uniqueUsers}</Text>
            <Text style={styles.statLabel}>Unique Users</Text>
          </View>
          <View style={styles.statCard}>
            <View style={[styles.statIconWrap, { backgroundColor: '#FEF2F2' }]}>
              <AlertCircle size={16} color="#DC2626" />
            </View>
            <Text style={styles.statValue}>{stats.zeroResultSearches}</Text>
            <Text style={styles.statLabel}>0-Result Queries</Text>
          </View>
        </View>

        {/* Top Searched Queries */}
        {stats.topQueries.length > 0 && (
          <View style={styles.topQueriesSection}>
            <View style={styles.sectionHeaderRow}>
              <TrendingUp size={15} color="#0F172A" />
              <Text style={styles.sectionTitle}>Top Searched Queries</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.topQueriesRow}
            >
              {stats.topQueries.map((item) => {
                const isSelected = searchFilter.trim().toLowerCase() === item.query.toLowerCase();
                return (
                  <TouchableOpacity
                    key={item.query}
                    style={[styles.topQueryPill, isSelected && styles.topQueryPillActive]}
                    onPress={() => setSearchFilter(isSelected ? '' : item.query)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.topQueryText, isSelected && styles.topQueryTextActive]}>
                      {item.query}
                    </Text>
                    <View style={[styles.topQueryCountBadge, isSelected && styles.topQueryCountBadgeActive]}>
                      <Text style={[styles.topQueryCountText, isSelected && styles.topQueryCountTextActive]}>
                        {item.count}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Filter Bar */}
        <View style={styles.filterCard}>
          <View style={styles.searchInputWrap}>
            <Search size={16} color="#64748B" />
            <TextInput
              style={styles.searchInput}
              placeholder="Filter by query, user name, email, or category..."
              placeholderTextColor="#94A3B8"
              value={searchFilter}
              onChangeText={setSearchFilter}
              autoCapitalize="none"
            />
            {searchFilter.length > 0 && (
              <TouchableOpacity onPress={() => setSearchFilter('')}>
                <X size={16} color="#64748B" />
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.tabFilterRow}>
            {TAB_FILTERS.map((t) => {
              const active = selectedTab === t.key;
              return (
                <TouchableOpacity
                  key={t.key}
                  style={[styles.tabChip, active && styles.tabChipActive]}
                  onPress={() => setSelectedTab(t.key)}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.tabChipText, active && styles.tabChipTextActive]}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Logs List */}
        {isLoading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={Colors.light.primary} />
            <Text style={styles.emptySub}>Loading search logs...</Text>
          </View>
        ) : logs.length === 0 ? (
          <View style={styles.centerBox}>
            <Search size={36} color="#94A3B8" />
            <Text style={styles.emptyTitle}>No search logs found</Text>
            <Text style={styles.emptySub}>
              Searches made on the Explore page will appear here with user details.
            </Text>
          </View>
        ) : (
          <View style={styles.listWrap}>
            {logs.map((log) => (
              <View key={log.id} style={styles.logCard}>
                {/* User Info Header */}
                <TouchableOpacity
                  style={styles.userRow}
                  disabled={!log.userId}
                  onPress={() => {
                    if (log.userId) router.push(`/profile/${log.userId}` as any);
                  }}
                  activeOpacity={0.7}
                >
                  <UserAvatar
                    uri={log.userAvatarUrl}
                    style={{
                      width: isSmallScreen ? 36 : 42,
                      height: isSmallScreen ? 36 : 42,
                      borderRadius: isSmallScreen ? 18 : 21,
                    }}
                  />
                  <View style={styles.userMeta}>
                    <View style={styles.userNameRow}>
                      <Text style={styles.userName} numberOfLines={1}>
                        {log.userName}
                      </Text>
                      {!log.userId && (
                        <View style={styles.guestBadge}>
                          <Text style={styles.guestBadgeText}>Guest</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.userSub} numberOfLines={1}>
                      {log.userUsername ? `@${log.userUsername.replace(/^@/, '')}` : ''}
                      {log.userUsername && log.userEmail ? ' · ' : ''}
                      {log.userEmail || (!log.userId ? 'Unauthenticated visitor' : '')}
                    </Text>
                    {log.userLocation ? (
                      <View style={styles.locationRow}>
                        <MapPin size={11} color="#64748B" />
                        <Text style={styles.locationText} numberOfLines={1}>
                          {log.userLocation}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <View style={styles.timeWrap}>
                    <Clock size={12} color="#64748B" />
                    <Text style={styles.timeText}>{formatTimestamp(log.createdAt)}</Text>
                  </View>
                </TouchableOpacity>

                {/* Searched Query Highlight */}
                <View style={styles.queryBox}>
                  <Search size={15} color="#0284C7" />
                  <Text style={styles.queryText}>"{log.query}"</Text>
                  <View
                    style={[
                      styles.resultsBadge,
                      log.resultsCount === 0 ? styles.resultsBadgeZero : styles.resultsBadgeOk,
                    ]}
                  >
                    <Text
                      style={[
                        styles.resultsBadgeText,
                        log.resultsCount === 0 ? styles.resultsBadgeTextZero : styles.resultsBadgeTextOk,
                      ]}
                    >
                      {log.resultsCount} {log.resultsCount === 1 ? 'result' : 'results'}
                    </Text>
                  </View>
                </View>

                {/* Context Chips */}
                <View style={styles.metaChipsRow}>
                  <View style={styles.metaChip}>
                    <Text style={styles.metaChipText}>Tab: {log.activeTab}</Text>
                  </View>
                  {log.category && log.category !== 'All' && (
                    <View style={styles.metaChip}>
                      <Tag size={11} color="#475569" />
                      <Text style={styles.metaChipText}>
                        {log.category}
                        {log.subcategory && log.subcategory !== 'All' ? ` / ${log.subcategory}` : ''}
                      </Text>
                    </View>
                  )}
                  {log.level && log.level !== 'Any' && (
                    <View style={styles.metaChip}>
                      <Text style={styles.metaChipText}>Level: {log.level}</Text>
                    </View>
                  )}
                  {log.sortBy && log.sortBy !== 'Newest' && (
                    <View style={styles.metaChip}>
                      <Text style={styles.metaChipText}>Sort: {log.sortBy}</Text>
                    </View>
                  )}
                  {log.platform && log.platform !== 'unknown' && (
                    <View style={styles.metaChip}>
                      <Smartphone size={11} color="#475569" />
                      <Text style={styles.metaChipText}>{log.platform}</Text>
                    </View>
                  )}
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (isSmallScreen: boolean) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F8FAFC' },
    headerWrap: {
      backgroundColor: '#0F172A',
      paddingHorizontal: isSmallScreen ? 14 : 20,
      paddingBottom: isSmallScreen ? 14 : 18,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    backBtn: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: 'rgba(255,255,255,0.12)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    refreshBtn: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: 'rgba(255,255,255,0.12)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTextWrap: { flex: 1 },
    headerTitle: {
      fontSize: isSmallScreen ? 18 : 22,
      fontWeight: '800',
      color: '#FFFFFF',
    },
    headerSubtitle: {
      fontSize: isSmallScreen ? 12 : 13,
      color: '#94A3B8',
      marginTop: 2,
    },
    scroll: { flex: 1 },
    scrollContent: {
      padding: isSmallScreen ? 12 : 18,
      paddingBottom: 40,
      gap: 14, maxWidth: 1200, width: '100%', alignSelf: 'center' },
    statsRow: {
      flexDirection: 'row',
      gap: 10,
    },
    statCard: {
      flex: 1,
      backgroundColor: '#FFFFFF',
      borderRadius: 14,
      padding: isSmallScreen ? 10 : 14,
      borderWidth: 1,
      borderColor: '#E2E8F0',
    },
    statIconWrap: {
      width: 30,
      height: 30,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 8,
    },
    statValue: {
      fontSize: isSmallScreen ? 18 : 22,
      fontWeight: '800',
      color: '#0F172A',
    },
    statLabel: {
      fontSize: 11.5,
      color: '#64748B',
      fontWeight: '600',
      marginTop: 2,
    },
    topQueriesSection: {
      backgroundColor: '#FFFFFF',
      borderRadius: 14,
      padding: 12,
      borderWidth: 1,
      borderColor: '#E2E8F0',
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginBottom: 10,
    },
    sectionTitle: {
      fontSize: 13.5,
      fontWeight: '700',
      color: '#0F172A',
    },
    topQueriesRow: {
      gap: 8,
    },
    topQueryPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: 999,
      backgroundColor: '#F1F5F9',
      borderWidth: 1,
      borderColor: '#E2E8F0',
    },
    topQueryPillActive: {
      backgroundColor: '#0284C7',
      borderColor: '#0284C7',
    },
    topQueryText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: '#334155',
    },
    topQueryTextActive: {
      color: '#FFFFFF',
    },
    topQueryCountBadge: {
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 999,
      backgroundColor: '#E2E8F0',
    },
    topQueryCountBadgeActive: {
      backgroundColor: 'rgba(255,255,255,0.22)',
    },
    topQueryCountText: {
      fontSize: 11,
      fontWeight: '700',
      color: '#475569',
    },
    topQueryCountTextActive: {
      color: '#FFFFFF',
    },
    filterCard: {
      backgroundColor: '#FFFFFF',
      borderRadius: 14,
      padding: 12,
      borderWidth: 1,
      borderColor: '#E2E8F0',
      gap: 10,
    },
    searchInputWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: '#F8FAFC',
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderWidth: 1,
      borderColor: '#E2E8F0',
    },
    searchInput: {
      flex: 1,
      fontSize: 13.5,
      color: '#0F172A',
      paddingVertical: 2,
    },
    tabFilterRow: {
      flexDirection: 'row',
      gap: 8,
      flexWrap: 'wrap',
    },
    tabChip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 999,
      backgroundColor: '#F1F5F9',
    },
    tabChipActive: {
      backgroundColor: '#0F172A',
    },
    tabChipText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: '#475569',
    },
    tabChipTextActive: {
      color: '#FFFFFF',
    },
    listWrap: {
      gap: 10,
    },
    logCard: {
      backgroundColor: '#FFFFFF',
      borderRadius: 14,
      padding: isSmallScreen ? 12 : 14,
      borderWidth: 1,
      borderColor: '#E2E8F0',
      gap: 10,
    },
    userRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    userMeta: {
      flex: 1,
      gap: 2,
    },
    userNameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    userName: {
      fontSize: 14,
      fontWeight: '700',
      color: '#0F172A',
    },
    guestBadge: {
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 6,
      backgroundColor: '#F1F5F9',
    },
    guestBadgeText: {
      fontSize: 10.5,
      fontWeight: '600',
      color: '#64748B',
    },
    userSub: {
      fontSize: 12,
      color: '#64748B',
    },
    locationRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
    },
    locationText: {
      fontSize: 11.5,
      color: '#64748B',
    },
    timeWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    timeText: {
      fontSize: 11.5,
      color: '#64748B',
    },
    queryBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: '#F0F9FF',
      borderRadius: 10,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderWidth: 1,
      borderColor: '#BAE6FD',
    },
    queryText: {
      flex: 1,
      fontSize: 14,
      fontWeight: '700',
      color: '#0369A1',
    },
    resultsBadge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 999,
    },
    resultsBadgeOk: {
      backgroundColor: '#DCFCE7',
    },
    resultsBadgeZero: {
      backgroundColor: '#FEE2E2',
    },
    resultsBadgeText: {
      fontSize: 11,
      fontWeight: '700',
    },
    resultsBadgeTextOk: {
      color: '#15803D',
    },
    resultsBadgeTextZero: {
      color: '#B91C1C',
    },
    metaChipsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    metaChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
      backgroundColor: '#F8FAFC',
      borderWidth: 1,
      borderColor: '#E2E8F0',
    },
    metaChipText: {
      fontSize: 11.5,
      color: '#475569',
      fontWeight: '500',
      textTransform: 'capitalize',
    },
    centerBox: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 48,
      gap: 8,
    },
    emptyTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: '#334155',
    },
    emptySub: {
      fontSize: 13,
      color: '#64748B',
      textAlign: 'center',
      paddingHorizontal: 24,
    },
  });
