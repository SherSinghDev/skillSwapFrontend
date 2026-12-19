import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import {
  Search,
  Plus,
  PlayCircle,
  BookOpen,
  Clock,
  Star,
  Users,
  IndianRupee,
  Edit3,
  Trash2,
  Eye,
  CheckCircle2,
  Layers,
  Award,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Colors from '@/constants/colors';
import url from '@/constants/backurl';
import { useCurrentUser } from '@/providers/current-user';
import { useSocket } from '@/providers/socket';
import UserAvatar from '@/components/UserAvatar';
import {
  CourseItem,
  CourseEnrollmentItem,
  COURSE_CATEGORIES,
  COURSE_LEVELS,
  formatDuration,
  resolveCourseAssetUrl,
} from '@/lib/courses';

export default function CoursesTabScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const isTablet = width >= 640 && width < 1024;

  const { currentUser, activeRole } = useCurrentUser();
  const { socket } = useSocket();
  const isTeacher = activeRole === 'teacher';

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Learner / Swapper state
  const [learnerTab, setLearnerTab] = useState<'browse' | 'learning'>('browse');
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [myLearning, setMyLearning] = useState<CourseEnrollmentItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedLevel, setSelectedLevel] = useState<string>('All');
  const [priceFilter, setPriceFilter] = useState<'all' | 'free' | 'paid'>('all');

  // Teacher state
  const [teacherCourses, setTeacherCourses] = useState<CourseItem[]>([]);
  const [teacherStats, setTeacherStats] = useState({
    totalCourses: 0,
    publishedCount: 0,
    draftCount: 0,
    totalStudents: 0,
    totalRevenueInr: 0,
    teacherEarningsInr: 0,
  });

  const fetchCoursesData = useCallback(async () => {
    try {
      if (isTeacher && currentUser?.id) {
        const res = await fetch(`${url}/courses/teacher/${currentUser.id}`);
        if (res.ok) {
          const data = await res.json();
          setTeacherCourses(Array.isArray(data.courses) ? data.courses : []);
          if (data.stats) setTeacherStats(data.stats);
        }
      } else {
        const [browseRes, learnRes] = await Promise.all([
          fetch(`${url}/courses`),
          currentUser?.id && currentUser.id !== '1'
            ? fetch(`${url}/courses/my-learning/${currentUser.id}`)
            : Promise.resolve(null),
        ]);
        if (browseRes.ok) {
          const list = await browseRes.json();
          setCourses(Array.isArray(list) ? list : []);
        }
        if (learnRes && learnRes.ok) {
          const enrolls = await learnRes.json();
          setMyLearning(Array.isArray(enrolls) ? enrolls : []);
        }
      }
    } catch (err) {
      console.warn('[CoursesTab] Fetch error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isTeacher, currentUser?.id]);

  useFocusEffect(
    useCallback(() => {
      fetchCoursesData();
    }, [fetchCoursesData])
  );

  React.useEffect(() => {
    if (!socket) return;
    const onRefresh = () => fetchCoursesData();
    socket.on('course_enrolled', onRefresh);
    socket.on('course_updated', onRefresh);
    socket.on('course_progress_updated', onRefresh);
    return () => {
      socket.off('course_enrolled', onRefresh);
      socket.off('course_updated', onRefresh);
      socket.off('course_progress_updated', onRefresh);
    };
  }, [socket, fetchCoursesData]);

  const filteredCourses = useMemo(() => {
    return courses.filter((c) => {
      if (selectedCategory !== 'All' && c.category !== selectedCategory) return false;
      if (selectedLevel !== 'All' && c.level !== selectedLevel) return false;
      if (priceFilter === 'free' && Number(c.priceInr || 0) > 0) return false;
      if (priceFilter === 'paid' && Number(c.priceInr || 0) <= 0) return false;
      const q = searchQuery.toLowerCase().trim();
      if (!q) return true;
      const teacherName = typeof c.teacherId === 'object' ? c.teacherId?.name || '' : '';
      const teacherUser = typeof c.teacherId === 'object' ? c.teacherId?.username || '' : '';
      return (
        c.title.toLowerCase().includes(q) ||
        (c.subtitle || '').toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        teacherName.toLowerCase().includes(q) ||
        teacherUser.toLowerCase().includes(q)
      );
    });
  }, [courses, selectedCategory, selectedLevel, priceFilter, searchQuery]);

  const handleTogglePublish = async (course: CourseItem) => {
    const nextStatus = course.status === 'published' ? 'draft' : 'published';
    try {
      const res = await fetch(`${url}/courses/${course._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teacherId: currentUser?.id, status: nextStatus }),
      });
      if (res.ok) {
        fetchCoursesData();
      }
    } catch {
      Alert.alert('Error', 'Could not update course status.');
    }
  };

  const handleDeleteCourse = (course: CourseItem) => {
    const doDelete = async () => {
      try {
        const res = await fetch(`${url}/courses/${course._id}?teacherId=${currentUser?.id}`, {
          method: 'DELETE',
        });
        if (res.ok) fetchCoursesData();
      } catch {
        Alert.alert('Error', 'Could not delete course.');
      }
    };

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm(`Delete "${course.title}"?`)) doDelete();
      return;
    }
    Alert.alert('Delete Course', `Are you sure you want to delete "${course.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: doDelete },
    ]);
  };

  const cardWidthStyle = isDesktop
    ? { width: '31.8%' as const }
    : isTablet
    ? { width: '48.2%' as const }
    : { width: '100%' as const };

  return (
    <View style={[styles.root, { paddingTop: Platform.OS === 'web' ? 0 : insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerInner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>
              {isTeacher ? 'Teacher Course Studio' : 'Courses'}
            </Text>
            <Text style={styles.headerSub}>
              {isTeacher
                ? 'Create, upload & sell pre-recorded video courses (80% teacher share)'
                : 'Self-paced video courses by verified Leteski teachers'}
            </Text>
          </View>

          {isTeacher && (
            <TouchableOpacity
              style={styles.createBtn}
              onPress={() => router.push('/course/create' as any)}
              activeOpacity={0.85}
            >
              <Plus size={18} color="#FFFFFF" />
              <Text style={styles.createBtnText}>Create Course</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Learner / Swapper Sub-tabs */}
        {!isTeacher && (
          <View style={styles.subTabRow}>
            <TouchableOpacity
              style={[styles.subTab, learnerTab === 'browse' && styles.subTabActive]}
              onPress={() => setLearnerTab('browse')}
            >
              <BookOpen size={15} color={learnerTab === 'browse' ? '#4F46E5' : '#64748B'} />
              <Text style={[styles.subTabText, learnerTab === 'browse' && styles.subTabTextActive]}>
                Browse Courses
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.subTab, learnerTab === 'learning' && styles.subTabActive]}
              onPress={() => setLearnerTab('learning')}
            >
              <PlayCircle size={15} color={learnerTab === 'learning' ? '#4F46E5' : '#64748B'} />
              <Text style={[styles.subTabText, learnerTab === 'learning' && styles.subTabTextActive]}>
                My Learning ({myLearning.length})
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {loading ? (
        <View style={styles.loaderCenter}>
          <ActivityIndicator size="large" color={Colors.light.primary} />
          <Text style={styles.loaderText}>Loading courses...</Text>
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchCoursesData();
              }}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          {isTeacher ? (
            /* ================= TEACHER STUDIO VIEW ================= */
            <View style={styles.container}>
              <View style={styles.statsGrid}>
                <View style={styles.statCard}>
                  <Layers size={18} color="#4F46E5" />
                  <Text style={styles.statValue}>{teacherStats.totalCourses}</Text>
                  <Text style={styles.statLabel}>
                    Courses ({teacherStats.publishedCount} Live / {teacherStats.draftCount} Draft)
                  </Text>
                </View>
                <View style={styles.statCard}>
                  <Users size={18} color="#0EA5E9" />
                  <Text style={styles.statValue}>{teacherStats.totalStudents}</Text>
                  <Text style={styles.statLabel}>Enrolled Students</Text>
                </View>
                <View style={styles.statCard}>
                  <IndianRupee size={18} color="#10B981" />
                  <Text style={styles.statValue}>₹{teacherStats.teacherEarningsInr}</Text>
                  <Text style={styles.statLabel}>Your Earnings</Text>
                </View>
              </View>

              {teacherCourses.length === 0 ? (
                <View style={styles.emptyBox}>
                  <PlayCircle size={44} color="#94A3B8" />
                  <Text style={styles.emptyTitle}>No courses created yet</Text>
                  <Text style={styles.emptySub}>
                    Upload your first pre-recorded video course with sections, lectures, and PDFs.
                  </Text>
                  <TouchableOpacity
                    style={styles.emptyBtn}
                    onPress={() => router.push('/course/create' as any)}
                  >
                    <Plus size={16} color="#FFFFFF" />
                    <Text style={styles.emptyBtnText}>Create Your First Course</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.cardsGrid}>
                  {teacherCourses.map((course) => (
                    <View key={course._id} style={[styles.courseCard, cardWidthStyle]}>
                      <View style={styles.thumbWrap}>
                        {course.thumbnail ? (
                          <Image
                            source={{ uri: resolveCourseAssetUrl(course.thumbnail) }}
                            style={styles.thumbImg}
                            resizeMode="cover"
                          />
                        ) : (
                          <View style={styles.thumbPlaceholder}>
                            <PlayCircle size={36} color="#6366F1" />
                          </View>
                        )}
                        <View
                          style={[
                            styles.statusPill,
                            course.status === 'published' ? styles.statusLive : styles.statusDraft,
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusPillText,
                              { color: course.status === 'published' ? '#065F46' : '#92400E' },
                            ]}
                          >
                            {course.status === 'published' ? 'Published' : 'Draft'}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.cardBody}>
                        <Text style={styles.cardCategory}>{course.category} • {course.level}</Text>
                        <Text style={styles.cardTitle} numberOfLines={2}>
                          {course.title}
                        </Text>

                        <View style={styles.metaRow}>
                          <Text style={styles.metaText}>
                            {course.totalLectures || 0} {(course.totalLectures || 0) === 1 ? 'lecture' : 'lectures'}
                          </Text>
                          <Text style={styles.metaDot}>•</Text>
                          <Text style={styles.metaText}>{formatDuration(course.totalDurationSec)}</Text>
                          <Text style={styles.metaDot}>•</Text>
                          <Text style={styles.metaText}>
                            {course.enrolledCount || 0} {(course.enrolledCount || 0) === 1 ? 'student' : 'students'}
                          </Text>
                        </View>

                        <Text style={styles.priceText}>
                          {Number(course.priceInr || 0) > 0 ? `₹${course.priceInr}` : 'Free'}
                        </Text>

                        <View style={styles.teacherActionRow}>
                          <TouchableOpacity
                            style={styles.actionOutlineBtn}
                            onPress={() => router.push(`/course/create?courseId=${course._id}` as any)}
                          >
                            <Edit3 size={14} color="#4F46E5" />
                            <Text style={styles.actionOutlineText}>Edit</Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={styles.actionOutlineBtn}
                            onPress={() => router.push(`/course/${course._id}` as any)}
                          >
                            <Eye size={14} color="#0F172A" />
                            <Text style={[styles.actionOutlineText, { color: '#0F172A' }]}>View</Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={[
                              styles.actionPrimaryBtn,
                              course.status === 'published' && { backgroundColor: '#F59E0B' },
                            ]}
                            onPress={() => handleTogglePublish(course)}
                          >
                            <Text style={styles.actionPrimaryText}>
                              {course.status === 'published' ? 'Unpublish' : 'Publish'}
                            </Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={styles.deleteIconBtn}
                            onPress={() => handleDeleteCourse(course)}
                          >
                            <Trash2 size={15} color="#EF4444" />
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>
          ) : learnerTab === 'browse' ? (
            /* ================= BROWSE COURSES VIEW ================= */
            <View style={styles.container}>
              {/* Search Bar */}
              <View style={styles.searchBar}>
                <Search size={18} color="#64748B" />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search courses, topics, or instructors..."
                  placeholderTextColor="#94A3B8"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
              </View>

              {/* Category Chips */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll}>
                {COURSE_CATEGORIES.map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.filterChip, selectedCategory === cat && styles.filterChipActive]}
                    onPress={() => setSelectedCategory(cat)}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        selectedCategory === cat && styles.filterChipTextActive,
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* Level & Price Filters */}
              <View style={styles.secondaryFilterRow}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {(['all', 'paid', 'free'] as const).map((pf) => (
                    <TouchableOpacity
                      key={pf}
                      style={[styles.smallChip, priceFilter === pf && styles.smallChipActive]}
                      onPress={() => setPriceFilter(pf)}
                    >
                      <Text
                        style={[
                          styles.smallChipText,
                          priceFilter === pf && styles.smallChipTextActive,
                        ]}
                      >
                        {pf === 'all' ? 'All Prices' : pf === 'paid' ? 'Paid (₹)' : 'Free'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                  {COURSE_LEVELS.filter((l) => l !== 'All').map((lvl) => (
                    <TouchableOpacity
                      key={lvl}
                      style={[styles.smallChip, selectedLevel === lvl && styles.smallChipActive]}
                      onPress={() => setSelectedLevel(selectedLevel === lvl ? 'All' : lvl)}
                    >
                      <Text
                        style={[
                          styles.smallChipText,
                          selectedLevel === lvl && styles.smallChipTextActive,
                        ]}
                      >
                        {lvl}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {filteredCourses.length === 0 ? (
                <View style={styles.emptyBox}>
                  <BookOpen size={44} color="#94A3B8" />
                  <Text style={styles.emptyTitle}>No courses found</Text>
                  <Text style={styles.emptySub}>
                    Try clearing your filters or check back soon for new teacher courses.
                  </Text>
                </View>
              ) : (
                <View style={styles.cardsGrid}>
                  {filteredCourses.map((course) => {
                    const teacher =
                      typeof course.teacherId === 'object' ? course.teacherId : null;
                    const teacherHandle = teacher?.username
                      ? `@${teacher.username}`
                      : teacher?.name || 'Instructor';
                    const isEnrolled = myLearning.some(
                      (e) =>
                        (typeof e.courseId === 'object' ? e.courseId._id : e.courseId) ===
                        course._id
                    );

                    return (
                      <TouchableOpacity
                        key={course._id}
                        style={[styles.courseCard, cardWidthStyle]}
                        onPress={() => router.push(`/course/${course._id}` as any)}
                        activeOpacity={0.9}
                      >
                        <View style={styles.thumbWrap}>
                          {course.thumbnail ? (
                            <Image
                              source={{ uri: resolveCourseAssetUrl(course.thumbnail) }}
                              style={styles.thumbImg}
                              resizeMode="cover"
                            />
                          ) : (
                            <View style={styles.thumbPlaceholder}>
                              <PlayCircle size={36} color="#6366F1" />
                            </View>
                          )}
                          {isEnrolled && (
                            <View style={[styles.statusPill, styles.statusLive]}>
                              <Text style={[styles.statusPillText, { color: '#065F46' }]}>
                                Enrolled
                              </Text>
                            </View>
                          )}
                        </View>

                        <View style={styles.cardBody}>
                          <Text style={styles.cardCategory}>
                            {course.category} • {course.level}
                          </Text>
                          <Text style={styles.cardTitle} numberOfLines={2}>
                            {course.title}
                          </Text>

                          <View style={styles.instructorRow}>
                            <UserAvatar
                              uri={teacher?.avatarUrl || teacher?.avatar || ''}
                              style={styles.instructorAvatar}
                              resizeMode="cover"
                            />
                            <Text style={styles.instructorName} numberOfLines={1}>
                              {teacherHandle}
                            </Text>
                          </View>

                          <View style={styles.metaRow}>
                            <Star size={13} color="#F59E0B" fill="#F59E0B" />
                            <Text style={styles.ratingText}>
                              {course.rating ? course.rating.toFixed(1) : 'New'}
                            </Text>
                            <Text style={styles.metaDot}>•</Text>
                            <Clock size={12} color="#64748B" />
                            <Text style={styles.metaText}>
                              {formatDuration(course.totalDurationSec)}
                            </Text>
                            <Text style={styles.metaDot}>•</Text>
                            <Text style={styles.metaText}>
                              {course.totalLectures || 0} {(course.totalLectures || 0) === 1 ? 'lecture' : 'lectures'}
                            </Text>
                          </View>

                          <View style={styles.cardFooter}>
                            <Text style={styles.priceText}>
                              {Number(course.priceInr || 0) > 0 ? `₹${course.priceInr}` : 'Free'}
                            </Text>
                            <View style={styles.viewCourseBtn}>
                              <Text style={styles.viewCourseBtnText}>
                                {isEnrolled ? 'Continue' : 'View Course'}
                              </Text>
                            </View>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>
          ) : (
            /* ================= MY LEARNING VIEW ================= */
            <View style={styles.container}>
              {myLearning.length === 0 ? (
                <View style={styles.emptyBox}>
                  <PlayCircle size={44} color="#94A3B8" />
                  <Text style={styles.emptyTitle}>You haven't enrolled in any courses yet</Text>
                  <Text style={styles.emptySub}>
                    Browse pre-recorded courses and start learning at your own pace.
                  </Text>
                  <TouchableOpacity
                    style={styles.emptyBtn}
                    onPress={() => setLearnerTab('browse')}
                  >
                    <Text style={styles.emptyBtnText}>Browse Courses</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.cardsGrid}>
                  {myLearning.map((enr) => {
                    const course = typeof enr.courseId === 'object' ? enr.courseId : null;
                    if (!course) return null;
                    const pct = enr.progressPercent || 0;
                    const isDone = pct >= 100;

                    return (
                      <TouchableOpacity
                        key={enr._id}
                        style={[styles.courseCard, cardWidthStyle]}
                        onPress={() => router.push(`/course/${course._id}/learn` as any)}
                        activeOpacity={0.9}
                      >
                        <View style={styles.thumbWrap}>
                          {course.thumbnail ? (
                            <Image
                              source={{ uri: resolveCourseAssetUrl(course.thumbnail) }}
                              style={styles.thumbImg}
                              resizeMode="cover"
                            />
                          ) : (
                            <View style={styles.thumbPlaceholder}>
                              <PlayCircle size={36} color="#6366F1" />
                            </View>
                          )}
                          {isDone && (
                            <View style={[styles.statusPill, styles.statusLive]}>
                              <CheckCircle2 size={12} color="#065F46" />
                              <Text style={[styles.statusPillText, { color: '#065F46', marginLeft: 4 }]}>
                                100% Complete
                              </Text>
                            </View>
                          )}
                        </View>

                        <View style={styles.cardBody}>
                          <Text style={styles.cardCategory}>{course.category}</Text>
                          <Text style={styles.cardTitle} numberOfLines={2}>
                            {course.title}
                          </Text>

                          {/* Progress Bar */}
                          <View style={styles.progressSection}>
                            <View style={styles.progressTrack}>
                              <View style={[styles.progressFill, { width: `${pct}%` }]} />
                            </View>
                            <Text style={styles.progressLabel}>{pct}% completed</Text>
                          </View>

                          <TouchableOpacity
                            style={styles.continueBtn}
                            onPress={() => router.push(`/course/${course._id}/learn` as any)}
                          >
                            <PlayCircle size={15} color="#FFFFFF" />
                            <Text style={styles.continueBtnText}>
                              {isDone ? 'Review Course' : 'Continue Watching'}
                            </Text>
                          </TouchableOpacity>

                          {isDone && (
                            <TouchableOpacity
                              style={styles.certHintBtn}
                              onPress={() => router.push('/(tabs)/profile' as any)}
                            >
                              <Award size={14} color="#4F46E5" />
                              <Text style={styles.certHintText}>Unlock Certificate in Profile</Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 12,
  },
  headerInner: {
    maxWidth: 1200,
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  headerSub: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#4F46E5',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  createBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  subTabRow: {
    maxWidth: 1200,
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  subTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  subTabActive: {
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  subTabText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },
  subTabTextActive: {
    color: '#4F46E5',
  },
  loaderCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  loaderText: {
    fontSize: 14,
    color: '#64748B',
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 40,
  },
  container: {
    maxWidth: 1200,
    width: '100%',
    alignSelf: 'center',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    minWidth: 160,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
  },
  statValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#64748B',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
  },
  chipsScroll: {
    marginBottom: 10,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginRight: 8,
  },
  filterChipActive: {
    backgroundColor: '#4F46E5',
    borderColor: '#4F46E5',
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  secondaryFilterRow: {
    marginBottom: 16,
  },
  smallChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    marginRight: 8,
  },
  smallChipActive: {
    backgroundColor: '#E0E7FF',
  },
  smallChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  smallChipTextActive: {
    color: '#4338CA',
  },
  cardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  courseCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  thumbWrap: {
    height: 165,
    backgroundColor: '#EEF2FF',
    position: 'relative',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  thumbPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusPill: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusLive: {
    backgroundColor: '#D1FAE5',
  },
  statusDraft: {
    backgroundColor: '#FEF3C7',
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  cardBody: {
    padding: 14,
    gap: 8,
  },
  cardCategory: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6366F1',
    textTransform: 'uppercase',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 22,
  },
  instructorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  instructorAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  instructorName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
    flex: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  metaDot: {
    fontSize: 12,
    color: '#94A3B8',
  },
  metaText: {
    fontSize: 12,
    color: '#64748B',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  priceText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  viewCourseBtn: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  viewCourseBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4F46E5',
  },
  teacherActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  actionOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  actionOutlineText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4F46E5',
  },
  actionPrimaryBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#10B981',
  },
  actionPrimaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  deleteIconBtn: {
    padding: 7,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
  },
  progressSection: {
    marginTop: 4,
    gap: 5,
  },
  progressTrack: {
    height: 7,
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#4F46E5',
    borderRadius: 999,
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  continueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#4F46E5',
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 4,
  },
  continueBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  certHintBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#EEF2FF',
    paddingVertical: 8,
    borderRadius: 8,
  },
  certHintText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4F46E5',
  },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 36,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    maxWidth: 360,
  },
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#4F46E5',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 8,
  },
  emptyBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
});
