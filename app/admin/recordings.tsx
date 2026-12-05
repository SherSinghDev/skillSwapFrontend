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
  Linking,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { useSafeTopInset } from '@/lib/safeArea';
import {
  ArrowLeft,
  Search,
  Video,
  Users,
  ArrowLeftRight,
  Clock,
  Calendar,
  RefreshCw,
  ExternalLink,
  Copy,
  Check,
  MapPin,
  Mail,
  ChevronDown,
  ChevronUp,
  Layers,
  X,
} from 'lucide-react-native';
import { useRequireAdmin } from '@/providers/admin';
import { useAlert } from '@/providers/alert';
import Colors from '@/constants/colors';
import url from '@/constants/backurl';
import UserAvatar from '@/components/UserAvatar';

interface RecordingUser {
  id: string;
  name: string;
  email?: string;
  username?: string;
  phone?: string;
  avatarUrl?: string;
  enrollmentStatus?: string;
}

interface AdminRecordingItem {
  id: string;
  sourceType: 'class' | 'swap';
  parentId: string;
  rawIndex?: number;
  recordingIndex: number;
  totalSessionRecordings: number;
  recordingUrl: string;
  recordedAt: string;
  duration: number;
  hmsRoomId: string;
  status: string;
  title: string;
  // Group Class fields
  category?: string;
  subCategory?: string;
  level?: string;
  sessionType?: string;
  billingCycle?: string;
  seatPriceCredits?: number;
  startISO?: string;
  endISO?: string;
  teacher?: RecordingUser;
  students?: RecordingUser[];
  enrolledCount?: number;
  maxCapacity?: number;
  // Skill Swap fields
  swapType?: string;
  locationPreference?: string;
  requester?: RecordingUser;
  recipient?: RecordingUser;
  requesterSkillTitle?: string;
  requesterSkillCategory?: string;
  recipientSkillTitle?: string;
  recipientSkillCategory?: string;
}

interface RecordingStats {
  totalRecordings: number;
  classRecordingsCount: number;
  swapRecordingsCount: number;
  totalDurationSeconds: number;
  uniqueClassesCount: number;
  uniqueSwapsCount: number;
}

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return 'Duration N/A';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

function formatTotalDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '0m';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
}

function formatDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleString('en-IN', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return iso;
  }
}

function getMediaBadge(recordingUrl: string): { label: string; bg: string; color: string } {
  const pathPart = (recordingUrl || '').split('?')[0].toLowerCase();
  if (pathPart.endsWith('.mp4') || pathPart.includes('room-composite')) {
    return { label: 'FULL VIDEO (.mp4)', bg: '#DCFCE7', color: '#15803D' };
  }
  if (pathPart.includes('-audio.') || pathPart.endsWith('.m4a') || pathPart.endsWith('.mp3')) {
    return { label: 'AUDIO TRACK', bg: '#FEF3C7', color: '#B45309' };
  }
  if (pathPart.includes('-video.') || pathPart.endsWith('.webm')) {
    return { label: 'VIDEO TRACK', bg: '#E0F2FE', color: '#0369A1' };
  }
  return { label: 'RECORDING', bg: '#F1F5F9', color: '#475569' };
}

export default function AdminRecordingsScreen() {
  const router = useRouter();
  const { width: windowWidth } = useWindowDimensions();
  const isSmallScreen = windowWidth < 600;
  const safeTop = useSafeTopInset(isSmallScreen ? 8 : 14);
  const s = useMemo(() => createStyles(isSmallScreen), [isSmallScreen]);

  const { isAdminAuthenticated, adminToken } = useRequireAdmin();
  const { showAlert } = useAlert();

  const [recordings, setRecordings] = useState<AdminRecordingItem[]>([]);
  const [stats, setStats] = useState<RecordingStats>({
    totalRecordings: 0,
    classRecordingsCount: 0,
    swapRecordingsCount: 0,
    totalDurationSeconds: 0,
    uniqueClassesCount: 0,
    uniqueSwapsCount: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [filterType, setFilterType] = useState<'all' | 'class' | 'swap'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedStudentsMap, setExpandedStudentsMap] = useState<Record<string, boolean>>({});

  const fetchRecordings = useCallback(async () => {
    try {
      const response = await fetch(`${url}/api/admin/recordings`, {
        headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : undefined,
      });
      if (!response.ok) {
        throw new Error(`Failed to fetch recordings (${response.status})`);
      }
      const data = await response.json();
      setRecordings(Array.isArray(data.recordings) ? data.recordings : []);
      if (data.stats) {
        setStats(data.stats);
      }
    } catch (err: any) {
      console.error('[AdminRecordings] Fetch error:', err);
      showAlert('Error', err?.message || 'Unable to load call recordings from server.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [adminToken, showAlert]);

  useEffect(() => {
    if (isAdminAuthenticated) {
      fetchRecordings();
    }
  }, [isAdminAuthenticated, fetchRecordings]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await fetchRecordings();
  }, [fetchRecordings]);

  const handleSyncFrom100ms = useCallback(async () => {
    setIsSyncing(true);
    try {
      const response = await fetch(`${url}/api/admin/recordings/sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {}),
        },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || 'Sync failed');
      }
      showAlert('100ms Sync Complete', data.message || 'Recordings synced.');
      await fetchRecordings();
    } catch (err: any) {
      console.error('[AdminRecordings] Sync error:', err);
      showAlert('Sync Notice', err?.message || 'Could not sync with 100ms.');
    } finally {
      setIsSyncing(false);
    }
  }, [adminToken, fetchRecordings, showAlert]);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/admin' as any);
    }
  }, [router]);

  const handleOpenRecording = useCallback((item: AdminRecordingItem) => {
    const idx = typeof item.rawIndex === 'number' ? item.rawIndex : Math.max(0, item.recordingIndex - 1);
    const tokenQuery = adminToken ? `?token=${encodeURIComponent(adminToken)}` : '';
    const watchUrl = `${url}/api/admin/recordings/watch/${item.sourceType}/${item.parentId}/${idx}${tokenQuery}`;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(watchUrl, '_blank', 'noopener,noreferrer');
    } else {
      Linking.openURL(watchUrl).catch(() => {
        showAlert('Error', 'Could not open recording URL.');
      });
    }
  }, [adminToken, showAlert]);

  const handleCopyLink = useCallback(async (id: string, recordingUrl: string) => {
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(recordingUrl);
        setCopiedId(id);
        setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
      } else {
        showAlert('Recording Link', recordingUrl);
      }
    } catch {
      showAlert('Recording Link', recordingUrl);
    }
  }, [adminToken, showAlert]);

  const toggleStudentsExpanded = useCallback((id: string) => {
    setExpandedStudentsMap((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const filteredRecordings = useMemo(() => {
    return recordings.filter((item) => {
      if (filterType !== 'all' && item.sourceType !== filterType) {
        return false;
      }
      const q = searchQuery.trim().toLowerCase();
      if (q.length > 0) {
        const haystack = [
          item.title,
          item.category,
          item.hmsRoomId,
          item.parentId,
          item.recordingUrl,
          item.teacher?.name,
          item.teacher?.email,
          item.teacher?.username,
          item.requester?.name,
          item.requester?.email,
          item.requester?.username,
          item.recipient?.name,
          item.recipient?.email,
          item.recipient?.username,
          item.requesterSkillTitle,
          item.recipientSkillTitle,
          ...(item.students || []).flatMap((st) => [st.name, st.email, st.username]),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [recordings, filterType, searchQuery]);

  if (!isAdminAuthenticated) {
    return <View style={s.container} />;
  }

  return (
    <View style={s.container}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Header */}
      <View style={[s.header, { paddingTop: safeTop }]}>
        <View style={s.headerTopRow}>
          <TouchableOpacity onPress={handleBack} style={s.backBtn} testID="admin-recordings-back">
            <ArrowLeft size={isSmallScreen ? 18 : 20} color="#0F172A" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.headerTitle}>Call Recordings</Text>
            <Text style={s.headerSubtitle}>All 100ms Group Class &amp; 1-on-1 Swap recording links</Text>
          </View>
          <TouchableOpacity
            style={s.syncBtn}
            onPress={handleSyncFrom100ms}
            disabled={isSyncing}
            activeOpacity={0.8}
          >
            {isSyncing ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <RefreshCw size={14} color="#FFFFFF" />
            )}
            <Text style={s.syncBtnText}>{isSyncing ? 'Syncing...' : 'Sync 100ms'}</Text>
          </TouchableOpacity>
        </View>

        {/* Search Input */}
        <View style={s.searchBar}>
          <Search size={16} color="#64748B" />
          <TextInput
            style={s.searchInput}
            placeholder="Search by title, user, email, room ID, or link..."
            placeholderTextColor="#94A3B8"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <X size={16} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>

        {/* Filter Chips */}
        <View style={s.filterRow}>
          {[
            { key: 'all' as const, label: `All (${stats.totalRecordings})` },
            { key: 'class' as const, label: `Group Classes (${stats.classRecordingsCount})` },
            { key: 'swap' as const, label: `Skill Swaps (${stats.swapRecordingsCount})` },
          ].map((tab) => {
            const active = filterType === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[s.filterChip, active && s.filterChipActive]}
                onPress={() => setFilterType(tab.key)}
                activeOpacity={0.75}
              >
                <Text style={[s.filterChipText, active && s.filterChipTextActive]}>{tab.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
      >
        {/* Summary Stats */}
        <View style={s.statsRow}>
          <View style={[s.statCard, { backgroundColor: '#EFF6FF' }]}>
            <Text style={[s.statValue, { color: '#2563EB' }]}>{stats.totalRecordings}</Text>
            <Text style={s.statLabel}>Total Clips</Text>
          </View>
          <View style={[s.statCard, { backgroundColor: '#FFF7ED' }]}>
            <Text style={[s.statValue, { color: '#EA580C' }]}>{stats.classRecordingsCount}</Text>
            <Text style={s.statLabel}>Class Videos</Text>
          </View>
          <View style={[s.statCard, { backgroundColor: '#F5F3FF' }]}>
            <Text style={[s.statValue, { color: '#7C3AED' }]}>{stats.swapRecordingsCount}</Text>
            <Text style={s.statLabel}>Swap Videos</Text>
          </View>
          <View style={[s.statCard, { backgroundColor: '#ECFDF5' }]}>
            <Text style={[s.statValue, { color: '#059669' }]}>{formatTotalDuration(stats.totalDurationSeconds)}</Text>
            <Text style={s.statLabel}>Total Duration</Text>
          </View>
        </View>

        {isLoading ? (
          <View style={s.loadingBox}>
            <ActivityIndicator size="large" color={Colors.light.primary} />
            <Text style={s.loadingText}>Loading call recordings...</Text>
          </View>
        ) : filteredRecordings.length === 0 ? (
          <View style={s.emptyCard}>
            <Video size={44} color="#CBD5E1" />
            <Text style={s.emptyTitle}>No Call Recordings Found</Text>
            <Text style={s.emptySubtitle}>
              {searchQuery || filterType !== 'all'
                ? 'Try clearing your search or switching the filter tab.'
                : 'Completed 100ms video calls from group classes and 1-on-1 swaps will appear here automatically.'}
            </Text>
          </View>
        ) : (
          <View style={s.listWrap}>
            {filteredRecordings.map((item) => {
              const isClass = item.sourceType === 'class';
              const isExpanded = !!expandedStudentsMap[item.id];
              const isCopied = copiedId === item.id;
              const mediaBadge = getMediaBadge(item.recordingUrl);

              return (
                <View key={item.id} style={s.card}>
                  {/* Top Badges Row */}
                  <View style={s.cardTopRow}>
                    <View style={s.badgeGroup}>
                      <View
                        style={[
                          s.typeBadge,
                          { backgroundColor: isClass ? '#FFF7ED' : '#F5F3FF' },
                        ]}
                      >
                        {isClass ? (
                          <Users size={12} color="#EA580C" />
                        ) : (
                          <ArrowLeftRight size={12} color="#7C3AED" />
                        )}
                        <Text
                          style={[
                            s.typeBadgeText,
                            { color: isClass ? '#EA580C' : '#7C3AED' },
                          ]}
                        >
                          {isClass ? 'GROUP CLASS' : '1-ON-1 SWAP'}
                        </Text>
                      </View>
                      <View style={s.statusBadge}>
                        <Text style={s.statusText}>{item.status}</Text>
                      </View>
                      <View style={s.clipBadge}>
                        <Text style={s.clipBadgeText}>
                          Clip #{item.recordingIndex}/{item.totalSessionRecordings}
                        </Text>
                      </View>
                      <View style={[s.clipBadge, { backgroundColor: mediaBadge.bg }]}>
                        <Text style={[s.clipBadgeText, { color: mediaBadge.color }]}>
                          {mediaBadge.label}
                        </Text>
                      </View>
                    </View>

                    <View style={s.durationPill}>
                      <Clock size={12} color="#0F172A" />
                      <Text style={s.durationText}>{formatDuration(item.duration)}</Text>
                    </View>
                  </View>

                  {/* Title & Date */}
                  <Text style={s.cardTitle}>{item.title}</Text>
                  <View style={s.metaLine}>
                    <Calendar size={12} color="#64748B" />
                    <Text style={s.metaText}>Recorded {formatDateTime(item.recordedAt)}</Text>
                    {isClass && item.category ? (
                      <>
                        <Text style={s.metaDot}>•</Text>
                        <Layers size={12} color="#64748B" />
                        <Text style={s.metaText}>
                          {item.category}
                          {item.level ? ` (${item.level})` : ''}
                        </Text>
                      </>
                    ) : null}
                  </View>

                  {/* Participant Details Section */}
                  {isClass ? (
                    <View style={s.detailsBox}>
                      <Text style={s.detailsHeading}>CLASS HOST &amp; DETAILS</Text>
                      {item.teacher && (
                        <View style={s.userRow}>
                          <UserAvatar uri={item.teacher.avatarUrl} style={s.avatar} />
                          <View style={{ flex: 1 }}>
                            <Text style={s.userName}>
                              {item.teacher.name}
                              {item.teacher.username ? ` (@${item.teacher.username})` : ''}
                            </Text>
                            {!!item.teacher.email && (
                              <View style={s.userSubRow}>
                                <Mail size={11} color="#64748B" />
                                <Text style={s.userSubText}>{item.teacher.email}</Text>
                              </View>
                            )}
                          </View>
                          <View style={s.pricePill}>
                            <Text style={s.pricePillText}>
                              {(item.seatPriceCredits ?? 0) === 0 ? 'Free' : `${item.seatPriceCredits} cr`}
                            </Text>
                          </View>
                        </View>
                      )}

                      <View style={s.classMetaChips}>
                        <Text style={s.infoTag}>
                          Schedule: {item.sessionType || 'single'} ({item.billingCycle === 'monthly' ? 'Monthly' : 'One-time'})
                        </Text>
                        <Text style={s.infoTag}>
                          Enrolled: {item.enrolledCount ?? 0}
                          {item.maxCapacity ? `/${item.maxCapacity}` : ''} students
                        </Text>
                      </View>

                      {item.students && item.students.length > 0 && (
                        <View style={s.studentsSection}>
                          <TouchableOpacity
                            style={s.studentsToggle}
                            onPress={() => toggleStudentsExpanded(item.id)}
                            activeOpacity={0.75}
                          >
                            <Text style={s.studentsToggleText}>
                              {isExpanded ? 'Hide' : 'Show'} Enrolled Students ({item.students.length})
                            </Text>
                            {isExpanded ? (
                              <ChevronUp size={15} color="#4F46E5" />
                            ) : (
                              <ChevronDown size={15} color="#4F46E5" />
                            )}
                          </TouchableOpacity>
                          {isExpanded && (
                            <View style={s.studentsList}>
                              {item.students.map((st, sIdx) => (
                                <View key={`${st.id}-${sIdx}`} style={s.studentChipRow}>
                                  <UserAvatar uri={st.avatarUrl} style={s.smallAvatar} />
                                  <View style={{ flex: 1 }}>
                                    <Text style={s.studentName}>
                                      {st.name}
                                      {st.username ? ` (@${st.username})` : ''}
                                    </Text>
                                    {!!st.email && <Text style={s.studentEmail}>{st.email}</Text>}
                                  </View>
                                  <Text style={s.studentStatus}>{st.enrollmentStatus || 'enrolled'}</Text>
                                </View>
                              ))}
                            </View>
                          )}
                        </View>
                      )}
                    </View>
                  ) : (
                    <View style={s.detailsBox}>
                      <View style={s.swapHeaderRow}>
                        <Text style={s.detailsHeading}>SWAP PARTICIPANTS</Text>
                        <View style={s.swapMetaRight}>
                          <Text style={s.infoTag}>Type: {(item.swapType || 'swap').toUpperCase()}</Text>
                          {!!item.locationPreference && (
                            <View style={s.locWrap}>
                              <MapPin size={11} color="#64748B" />
                              <Text style={s.locText} numberOfLines={1}>
                                {item.locationPreference}
                              </Text>
                            </View>
                          )}
                        </View>
                      </View>

                      <View style={s.swapParticipantsGrid}>
                        {item.requester && (
                          <View style={s.swapUserCard}>
                            <Text style={s.roleCaption}>REQUESTER</Text>
                            <View style={s.userRow}>
                              <UserAvatar uri={item.requester.avatarUrl} style={s.avatar} />
                              <View style={{ flex: 1 }}>
                                <Text style={s.userName} numberOfLines={1}>{item.requester.name}</Text>
                                {!!item.requester.username && (
                                  <Text style={s.userSubText} numberOfLines={1}>@{item.requester.username}</Text>
                                )}
                                {!!item.requester.email && (
                                  <Text style={s.userSubText} numberOfLines={1}>{item.requester.email}</Text>
                                )}
                              </View>
                            </View>
                            {!!item.requesterSkillTitle && (
                              <Text style={s.skillLine} numberOfLines={1}>
                                Offers: {item.requesterSkillTitle}
                              </Text>
                            )}
                          </View>
                        )}

                        {item.recipient && (
                          <View style={s.swapUserCard}>
                            <Text style={s.roleCaption}>RECIPIENT</Text>
                            <View style={s.userRow}>
                              <UserAvatar uri={item.recipient.avatarUrl} style={s.avatar} />
                              <View style={{ flex: 1 }}>
                                <Text style={s.userName} numberOfLines={1}>{item.recipient.name}</Text>
                                {!!item.recipient.username && (
                                  <Text style={s.userSubText} numberOfLines={1}>@{item.recipient.username}</Text>
                                )}
                                {!!item.recipient.email && (
                                  <Text style={s.userSubText} numberOfLines={1}>{item.recipient.email}</Text>
                                )}
                              </View>
                            </View>
                            {!!item.recipientSkillTitle && (
                              <Text style={s.skillLine} numberOfLines={1}>
                                Skill: {item.recipientSkillTitle}
                              </Text>
                            )}
                          </View>
                        )}
                      </View>
                    </View>
                  )}

                  {/* Technical Identifiers & Video Link */}
                  <View style={s.linkBox}>
                    <View style={s.techMetaRow}>
                      <Text style={s.techMetaText} selectable>
                        {isClass ? 'Class ID' : 'Swap ID'}: {item.parentId}
                      </Text>
                      {!!item.hmsRoomId && (
                        <Text style={s.techMetaText} selectable>
                          100ms Room: {item.hmsRoomId}
                        </Text>
                      )}
                    </View>
                    <Text style={s.urlText} selectable numberOfLines={2}>
                      {item.recordingUrl}
                    </Text>

                    <View style={s.actionRow}>
                      <TouchableOpacity
                        style={s.openBtn}
                        onPress={() => handleOpenRecording(item)}
                        activeOpacity={0.85}
                      >
                        <ExternalLink size={15} color="#FFFFFF" />
                        <Text style={s.openBtnText}>Watch / Open Video</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[s.copyBtn, isCopied && s.copyBtnActive]}
                        onPress={() => handleCopyLink(item.id, item.recordingUrl)}
                        activeOpacity={0.85}
                      >
                        {isCopied ? (
                          <Check size={15} color="#059669" />
                        ) : (
                          <Copy size={15} color="#334155" />
                        )}
                        <Text style={[s.copyBtnText, isCopied && s.copyBtnTextActive]}>
                          {isCopied ? 'Copied' : 'Copy Link'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (isSmallScreen: boolean) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: '#F1F5F9',
    },
    header: {
      backgroundColor: '#FFFFFF',
      paddingHorizontal: isSmallScreen ? 14 : 20,
      paddingBottom: isSmallScreen ? 12 : 16,
      borderBottomWidth: 1,
      borderBottomColor: '#E2E8F0',
    },
    headerTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      marginBottom: 12,
    },
    backBtn: {
      width: isSmallScreen ? 36 : 40,
      height: isSmallScreen ? 36 : 40,
      borderRadius: 12,
      backgroundColor: '#F1F5F9',
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: {
      fontSize: isSmallScreen ? 18 : 22,
      fontWeight: '800',
      color: '#0F172A',
    },
    headerSubtitle: {
      fontSize: isSmallScreen ? 11.5 : 13,
      color: '#64748B',
      marginTop: 2,
    },
    syncBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: '#0F172A',
      paddingHorizontal: isSmallScreen ? 10 : 14,
      paddingVertical: isSmallScreen ? 8 : 10,
      borderRadius: 10,
    },
    syncBtnText: {
      fontSize: isSmallScreen ? 11.5 : 12.5,
      fontWeight: '700',
      color: '#FFFFFF',
    },
    searchBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: '#F8FAFC',
      borderWidth: 1,
      borderColor: '#E2E8F0',
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: isSmallScreen ? 8 : 10,
      marginBottom: 12,
    },
    searchInput: {
      flex: 1,
      fontSize: isSmallScreen ? 13 : 14,
      color: '#0F172A',
    },
    filterRow: {
      flexDirection: 'row',
      gap: 8,
      flexWrap: 'wrap',
    },
    filterChip: {
      paddingHorizontal: isSmallScreen ? 10 : 14,
      paddingVertical: isSmallScreen ? 6 : 7,
      borderRadius: 20,
      backgroundColor: '#F1F5F9',
    },
    filterChipActive: {
      backgroundColor: '#0F172A',
    },
    filterChipText: {
      fontSize: isSmallScreen ? 11.5 : 12.5,
      fontWeight: '600',
      color: '#64748B',
    },
    filterChipTextActive: {
      color: '#FFFFFF',
    },
    scroll: {
      flex: 1,
    },
    scrollContent: {
      padding: isSmallScreen ? 12 : 20,
      paddingBottom: 40,
      maxWidth: 1040,
      width: '100%',
      alignSelf: 'center',
    },
    statsRow: {
      flexDirection: 'row',
      gap: isSmallScreen ? 8 : 12,
      marginBottom: 16,
      flexWrap: 'wrap',
    },
    statCard: {
      flex: 1,
      minWidth: isSmallScreen ? '45%' : 140,
      paddingVertical: isSmallScreen ? 12 : 14,
      paddingHorizontal: 12,
      borderRadius: 14,
      alignItems: 'center',
    },
    statValue: {
      fontSize: isSmallScreen ? 18 : 22,
      fontWeight: '800',
    },
    statLabel: {
      fontSize: 11.5,
      fontWeight: '600',
      color: '#64748B',
      marginTop: 2,
    },
    loadingBox: {
      paddingVertical: 60,
      alignItems: 'center',
      gap: 12,
    },
    loadingText: {
      fontSize: 14,
      color: '#64748B',
      fontWeight: '500',
    },
    emptyCard: {
      backgroundColor: '#FFFFFF',
      borderRadius: 18,
      padding: 40,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: '#E2E8F0',
    },
    emptyTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: '#0F172A',
      marginTop: 12,
    },
    emptySubtitle: {
      fontSize: 13,
      color: '#64748B',
      textAlign: 'center',
      marginTop: 6,
      maxWidth: 360,
      lineHeight: 19,
    },
    listWrap: {
      gap: 14,
    },
    card: {
      backgroundColor: '#FFFFFF',
      borderRadius: 16,
      padding: isSmallScreen ? 14 : 18,
      borderWidth: 1,
      borderColor: '#E2E8F0',
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04,
      shadowRadius: 8,
      elevation: 2,
    },
    cardTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 8,
      marginBottom: 10,
    },
    badgeGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flexWrap: 'wrap',
    },
    typeBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 8,
    },
    typeBadgeText: {
      fontSize: 10.5,
      fontWeight: '800',
      letterSpacing: 0.4,
    },
    statusBadge: {
      backgroundColor: '#F1F5F9',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
    },
    statusText: {
      fontSize: 11,
      fontWeight: '700',
      color: '#475569',
      textTransform: 'capitalize',
    },
    clipBadge: {
      backgroundColor: '#EEF2FF',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
    },
    clipBadgeText: {
      fontSize: 11,
      fontWeight: '700',
      color: '#4F46E5',
    },
    durationPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: '#F8FAFC',
      borderWidth: 1,
      borderColor: '#E2E8F0',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
    },
    durationText: {
      fontSize: 11.5,
      fontWeight: '700',
      color: '#0F172A',
    },
    cardTitle: {
      fontSize: isSmallScreen ? 15.5 : 17.5,
      fontWeight: '800',
      color: '#0F172A',
      marginBottom: 6,
    },
    metaLine: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      flexWrap: 'wrap',
      marginBottom: 12,
    },
    metaText: {
      fontSize: 12,
      color: '#64748B',
      fontWeight: '500',
    },
    metaDot: {
      color: '#CBD5E1',
      fontSize: 12,
    },
    detailsBox: {
      backgroundColor: '#F8FAFC',
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: '#E2E8F0',
      marginBottom: 12,
    },
    detailsHeading: {
      fontSize: 10.5,
      fontWeight: '800',
      color: '#64748B',
      letterSpacing: 0.6,
      marginBottom: 8,
    },
    userRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    avatar: {
      width: 36,
      height: 36,
      borderRadius: 18,
    },
    smallAvatar: {
      width: 26,
      height: 26,
      borderRadius: 13,
    },
    userName: {
      fontSize: 13.5,
      fontWeight: '700',
      color: '#0F172A',
    },
    userSubRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      marginTop: 2,
    },
    userSubText: {
      fontSize: 11.5,
      color: '#64748B',
    },
    pricePill: {
      backgroundColor: '#ECFDF5',
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 8,
    },
    pricePillText: {
      fontSize: 11.5,
      fontWeight: '700',
      color: '#059669',
    },
    classMetaChips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
      marginTop: 10,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: '#E2E8F0',
    },
    infoTag: {
      fontSize: 11.5,
      fontWeight: '600',
      color: '#475569',
    },
    studentsSection: {
      marginTop: 10,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: '#E2E8F0',
    },
    studentsToggle: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 4,
    },
    studentsToggleText: {
      fontSize: 12,
      fontWeight: '700',
      color: '#4F46E5',
    },
    studentsList: {
      marginTop: 8,
      gap: 8,
    },
    studentChipRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: '#FFFFFF',
      padding: 8,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: '#E2E8F0',
    },
    studentName: {
      fontSize: 12.5,
      fontWeight: '700',
      color: '#0F172A',
    },
    studentEmail: {
      fontSize: 11,
      color: '#64748B',
    },
    studentStatus: {
      fontSize: 10.5,
      fontWeight: '700',
      color: '#059669',
      textTransform: 'capitalize',
    },
    swapHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 8,
      marginBottom: 8,
    },
    swapMetaRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      flexWrap: 'wrap',
    },
    locWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      maxWidth: 180,
    },
    locText: {
      fontSize: 11,
      color: '#64748B',
    },
    swapParticipantsGrid: {
      flexDirection: isSmallScreen ? 'column' : 'row',
      gap: 10,
    },
    swapUserCard: {
      flex: 1,
      backgroundColor: '#FFFFFF',
      borderRadius: 10,
      padding: 10,
      borderWidth: 1,
      borderColor: '#E2E8F0',
    },
    roleCaption: {
      fontSize: 10,
      fontWeight: '800',
      color: '#7C3AED',
      letterSpacing: 0.5,
      marginBottom: 6,
    },
    skillLine: {
      fontSize: 11.5,
      fontWeight: '600',
      color: '#475569',
      marginTop: 8,
      paddingTop: 6,
      borderTopWidth: 1,
      borderTopColor: '#F1F5F9',
    },
    linkBox: {
      backgroundColor: '#F8FAFC',
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: '#E2E8F0',
      gap: 8,
    },
    techMetaRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: 8,
    },
    techMetaText: {
      fontSize: 11,
      fontWeight: '600',
      color: '#64748B',
      fontFamily: Platform.OS === 'web' ? 'monospace' : undefined,
    },
    urlText: {
      fontSize: 12,
      color: '#2563EB',
      fontWeight: '500',
    },
    actionRow: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 4,
      flexWrap: 'wrap',
    },
    openBtn: {
      flex: 1,
      minWidth: 150,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      backgroundColor: '#4F46E5',
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderRadius: 10,
    },
    openBtnText: {
      fontSize: 13,
      fontWeight: '700',
      color: '#FFFFFF',
    },
    copyBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: '#FFFFFF',
      borderWidth: 1,
      borderColor: '#CBD5E1',
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderRadius: 10,
    },
    copyBtnActive: {
      borderColor: '#10B981',
      backgroundColor: '#ECFDF5',
    },
    copyBtnText: {
      fontSize: 13,
      fontWeight: '700',
      color: '#334155',
    },
    copyBtnTextActive: {
      color: '#059669',
    },
  });
