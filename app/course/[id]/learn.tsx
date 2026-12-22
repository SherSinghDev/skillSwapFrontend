import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
  Platform,
  Linking,
  useWindowDimensions,
} from 'react-native';
import { useRouter, useLocalSearchParams, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  ChevronLeft,
  ChevronRight,
  FileText,
  Award,
  PlayCircle,
  StickyNote,
} from 'lucide-react-native';
import url from '@/constants/backurl';
import { useCurrentUser } from '@/providers/current-user';
import { CourseItem, CourseEnrollmentItem, CourseLecture, formatDuration } from '@/lib/courses';

export default function CoursePlayerScreen() {
  const router = useRouter();
  const { id, lectureId: initialLectureParam } = useLocalSearchParams<{
    id: string;
    lectureId?: string;
  }>();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const insets = useSafeAreaInsets();
  const videoHeight = isDesktop ? 400 : 230;

  const { currentUser } = useCurrentUser();
  const webVideoRef = useRef<any>(null);
  const mobileWebViewRef = useRef<any>(null);

  const [course, setCourse] = useState<CourseItem | null>(null);
  const [enrollment, setEnrollment] = useState<CourseEnrollmentItem | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [loading, setLoading] = useState(true);

  const [activeLectureId, setActiveLectureId] = useState<string>('');
  const [playbackUrl, setPlaybackUrl] = useState<string>('');
  const [resourceUrl, setResourceUrl] = useState<string>('');
  const [resourceName, setResourceName] = useState<string>('');
  const [loadingVideo, setLoadingVideo] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [noteText, setNoteText] = useState('');

  const flatLectures = useMemo(() => {
    const list: (CourseLecture & { sectionTitle: string; lid: string })[] = [];
    for (const sec of course?.sections || []) {
      for (const lec of sec.lectures || []) {
        const lid = String(lec._id || lec.id || '');
        list.push({ ...lec, sectionTitle: sec.title, lid });
      }
    }
    return list;
  }, [course]);

  const activeIndex = useMemo(
    () => flatLectures.findIndex((l) => l.lid === activeLectureId),
    [flatLectures, activeLectureId]
  );
  const activeLecture = activeIndex >= 0 ? flatLectures[activeIndex] : null;

  const loadCourseAndEnrollment = useCallback(async () => {
    if (!id || !currentUser?.id) return;
    try {
      const res = await fetch(`${url}/courses/${id}?userId=${currentUser.id}`);
      if (res.ok) {
        const data = await res.json();
        setCourse(data.course);
        setEnrollment(data.enrollment || null);
        setIsOwner(Boolean(data.isOwner));

        const sections = data.course?.sections || [];
        const firstLid = String(sections[0]?.lectures?.[0]?._id || '');
        const resumeLid = initialLectureParam || data.enrollment?.lastWatchedLectureId || firstLid;
        if (resumeLid && !activeLectureId) {
          setActiveLectureId(resumeLid);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [id, currentUser?.id, initialLectureParam, activeLectureId]);

  useEffect(() => {
    loadCourseAndEnrollment();
  }, [loadCourseAndEnrollment]);

  // Fetch protected signed URL when activeLectureId changes
  useEffect(() => {
    if (!id || !activeLectureId || !currentUser?.id) return;
    let mounted = true;
    setLoadingVideo(true);
    fetch(`${url}/courses/${id}/lectures/${activeLectureId}/playback?userId=${currentUser.id}&platform=${Platform.OS}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!mounted || !data) return;
        setPlaybackUrl(data.playbackUrl || '');
        setResourceUrl(data.resourceUrl || '');
        setResourceName(data.resourceName || '');
      })
      .finally(() => {
        if (mounted) setLoadingVideo(false);
      });
    return () => {
      mounted = false;
    };
  }, [id, activeLectureId, currentUser?.id]);

  // Apply playback speed on Web
  useEffect(() => {
    if (Platform.OS === 'web' && webVideoRef.current) {
      webVideoRef.current.playbackRate = playbackSpeed;
    } else if (Platform.OS !== 'web' && mobileWebViewRef.current) {
      mobileWebViewRef.current.injectJavaScript(
        `var v=document.getElementById('v');if(v){v.playbackRate=${playbackSpeed};}true;`
      );
    }
  }, [playbackSpeed, playbackUrl]);

  const markLectureComplete = async (lectureId: string, completed: boolean) => {
    if (!id || !currentUser?.id || isOwner) return;
    try {
      const res = await fetch(`${url}/courses/${id}/progress`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.id,
          lectureId,
          completed,
          lastWatchedLectureId: lectureId,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.enrollment) setEnrollment(data.enrollment);
      }
    } catch {}
  };

  const handleSaveNote = async () => {
    if (!id || !currentUser?.id || !activeLectureId || !noteText.trim()) return;
    try {
      const currentSec =
        Platform.OS === 'web' && webVideoRef.current
          ? Math.floor(webVideoRef.current.currentTime || 0)
          : 0;
      const res = await fetch(`${url}/courses/${id}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.id,
          lectureId: activeLectureId,
          text: noteText.trim(),
          timestampSec: currentSec,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setNoteText('');
        setEnrollment((prev) => (prev ? { ...prev, notes: data.notes } : prev));
      }
    } catch {}
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </View>
    );
  }

  if (!course) {
    return (
      <View style={styles.center}>
        <Text>Course not found.</Text>
      </View>
    );
  }

  const completedIds = enrollment?.completedLectureIds || [];
  const isCurrentDone = completedIds.includes(activeLectureId);
  const progressPct = enrollment?.progressPercent || 0;

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.root}>
        {/* Top Bar */}
        <View style={[styles.topBar, Platform.OS !== 'web' && { paddingTop: Math.max(insets.top, 8) + 8 }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <ArrowLeft size={18} color="#FFFFFF" />
            <Text style={styles.backText}>Back</Text>
          </TouchableOpacity>
          <Text style={styles.topTitle} numberOfLines={1}>
            {course.title}
          </Text>
          <View style={styles.progressBadge}>
            <Text style={styles.progressBadgeText}>{progressPct}% Done</Text>
          </View>
        </View>

        <View style={[styles.mainLayout, isDesktop && styles.mainLayoutDesktop]}>
          {/* Left / Main Video + Controls */}
          <ScrollView
            style={{ flex: 1.5 }}
            contentContainerStyle={{
              paddingBottom: Platform.OS === 'web' ? 32 : Math.max(insets.bottom, 16) + 20,
            }}
          >
            <View style={[styles.videoBox, { height: videoHeight }]}>
              {loadingVideo ? (
                <ActivityIndicator size="large" color="#FFFFFF" />
              ) : playbackUrl ? (
                Platform.OS === 'web' ? (
                  // @ts-ignore
                  <video
                    ref={webVideoRef}
                    key={playbackUrl}
                    src={playbackUrl}
                    controls
                    controlsList="nodownload noremoteplayback"
                    disablePictureInPicture
                    onContextMenu={(e: any) => e.preventDefault()}
                    autoPlay
                    onLoadedMetadata={() => {
                      if (
                        webVideoRef.current &&
                        enrollment?.lastWatchedLectureId === activeLectureId &&
                        enrollment?.lastPositionSec
                      ) {
                        webVideoRef.current.currentTime = enrollment.lastPositionSec;
                      }
                      if (webVideoRef.current) {
                        webVideoRef.current.playbackRate = playbackSpeed;
                      }
                    }}
                    onEnded={() => markLectureComplete(activeLectureId, true)}
                    style={{ width: '100%', height: '100%', backgroundColor: '#000' }}
                  />
                ) : (
                  <View style={{ width: '100%', height: videoHeight, alignSelf: 'stretch' }}>
                    <WebView
                      ref={mobileWebViewRef}
                      key={playbackUrl}
                      originWhitelist={['*']}
                      source={{
                        baseUrl: 'https://leteski.com',
                        html: `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0,user-scalable=no"></head><body style="margin:0;padding:0;background:#000;display:flex;align-items:center;justify-content:center;width:100vw;height:100vh;overflow:hidden;"><video id="v" controls playsinline webkit-playsinline preload="metadata" controlsList="nodownload noremoteplayback" disablePictureInPicture oncontextmenu="return false;" autoplay style="width:100%;height:100%;max-height:100%;background:#000;object-fit:contain;"></video><script>var v=document.getElementById('v');v.src=${JSON.stringify(playbackUrl)};v.playbackRate=${playbackSpeed};v.onended=function(){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage('ENDED');};</script></body></html>`,
                      }}
                      onMessage={(e) => {
                        if (e.nativeEvent.data === 'ENDED') {
                          markLectureComplete(activeLectureId, true);
                        }
                      }}
                      javaScriptEnabled
                      domStorageEnabled
                      allowsInlineMediaPlayback
                      allowsFullscreenVideo
                      mediaPlaybackRequiresUserAction={false}
                      mixedContentMode="always"
                      androidLayerType="hardware"
                      containerStyle={{ width: '100%', height: videoHeight, flex: 0 }}
                      style={{ width: '100%', height: videoHeight, backgroundColor: '#000' }}
                    />
                  </View>
                )
              ) : (
                <Text style={styles.noVideoText}>No video uploaded for this lecture yet.</Text>
              )}
            </View>

            {/* Controls Row */}
            <View style={styles.controlsCard}>
              <Text style={styles.activeLectureTitle}>
                {activeLecture?.title || 'Select a lecture'}
              </Text>

              <View style={styles.controlsRow}>
                {/* Speed Selector */}
                <View style={styles.speedRow}>
                  {[1, 1.25, 1.5, 2].map((spd) => (
                    <TouchableOpacity
                      key={spd}
                      style={[styles.speedBtn, playbackSpeed === spd && styles.speedBtnActive]}
                      onPress={() => setPlaybackSpeed(spd)}
                    >
                      <Text
                        style={[styles.speedText, playbackSpeed === spd && styles.speedTextActive]}
                      >
                        {spd}x
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {!isOwner && (
                  <TouchableOpacity
                    style={[styles.completeBtn, isCurrentDone && styles.completeBtnDone]}
                    onPress={() => markLectureComplete(activeLectureId, !isCurrentDone)}
                  >
                    <CheckCircle2 size={16} color={isCurrentDone ? '#065F46' : '#FFFFFF'} />
                    <Text
                      style={[styles.completeBtnText, isCurrentDone && { color: '#065F46' }]}
                    >
                      {isCurrentDone ? 'Completed ✓' : 'Mark Complete'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Prev / Next + Resource */}
              <View style={styles.navBtnsRow}>
                <TouchableOpacity
                  style={[styles.navBtn, activeIndex <= 0 && { opacity: 0.4 }]}
                  disabled={activeIndex <= 0}
                  onPress={() => setActiveLectureId(flatLectures[activeIndex - 1].lid)}
                >
                  <ChevronLeft size={16} color="#0F172A" />
                  <Text style={styles.navBtnText}>Previous</Text>
                </TouchableOpacity>

                {resourceUrl ? (
                  <TouchableOpacity
                    style={styles.pdfBtn}
                    onPress={() =>
                      Platform.OS === 'web'
                        ? window.open(resourceUrl, '_blank')
                        : Linking.openURL(resourceUrl)
                    }
                  >
                    <FileText size={15} color="#4F46E5" />
                    <Text style={styles.pdfBtnText} numberOfLines={1}>
                      {resourceName || 'Download Notes'}
                    </Text>
                  </TouchableOpacity>
                ) : null}

                <TouchableOpacity
                  style={[
                    styles.navBtn,
                    activeIndex >= flatLectures.length - 1 && { opacity: 0.4 },
                  ]}
                  disabled={activeIndex >= flatLectures.length - 1}
                  onPress={() => setActiveLectureId(flatLectures[activeIndex + 1].lid)}
                >
                  <Text style={styles.navBtnText}>Next</Text>
                  <ChevronRight size={16} color="#0F172A" />
                </TouchableOpacity>
              </View>

              {/* 100% Completion Certificate CTA */}
              {progressPct >= 100 && !isOwner && (
                <TouchableOpacity
                  style={styles.certBanner}
                  onPress={() => router.push('/(tabs)/profile' as any)}
                >
                  <Award size={22} color="#4F46E5" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.certBannerTitle}>Course 100% Completed! 🎉</Text>
                    <Text style={styles.certBannerSub}>
                      Take your Assessment in Profile to unlock your verified certificate.
                    </Text>
                  </View>
                  <ChevronRight size={18} color="#4F46E5" />
                </TouchableOpacity>
              )}

              {/* Notes Section */}
              {!isOwner && (
                <View style={styles.notesCard}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <StickyNote size={15} color="#4F46E5" />
                    <Text style={styles.notesHeading}>Lecture Notes</Text>
                  </View>
                  <View style={styles.noteInputRow}>
                    <TextInput
                      style={styles.noteInput}
                      placeholder="Write a quick note for this lecture..."
                      value={noteText}
                      onChangeText={setNoteText}
                    />
                    <TouchableOpacity style={styles.noteSaveBtn} onPress={handleSaveNote}>
                      <Text style={styles.noteSaveText}>Save</Text>
                    </TouchableOpacity>
                  </View>
                  {(enrollment?.notes || [])
                    .filter((n) => n.lectureId === activeLectureId)
                    .map((n, i) => (
                      <View key={n._id || i} style={styles.noteItem}>
                        <Text style={styles.noteTime}>{formatDuration(n.timestampSec)}</Text>
                        <Text style={styles.noteBody}>{n.text}</Text>
                      </View>
                    ))}
                </View>
              )}
            </View>
          </ScrollView>

          {/* Right / Bottom Curriculum Checklist */}
          <ScrollView
            style={[styles.sidebar, isDesktop && styles.sidebarDesktop]}
            contentContainerStyle={{
              padding: 14,
              paddingBottom: Platform.OS === 'web' ? 24 : Math.max(insets.bottom, 16) + 20,
            }}
          >
            <Text style={styles.sidebarTitle}>Course Content</Text>
            {(course.sections || []).map((sec, sIdx) => (
              <View key={sec._id || sIdx} style={styles.sideSection}>
                <Text style={styles.sideSectionTitle}>{sec.title}</Text>
                {(sec.lectures || []).map((lec, lIdx) => {
                  const lid = String(lec._id || lec.id || lIdx);
                  const isActive = lid === activeLectureId;
                  const done = completedIds.includes(lid);
                  return (
                    <TouchableOpacity
                      key={lid}
                      style={[styles.sideLecture, isActive && styles.sideLectureActive]}
                      onPress={() => setActiveLectureId(lid)}
                    >
                      {done ? (
                        <CheckCircle2 size={16} color="#10B981" />
                      ) : isActive ? (
                        <PlayCircle size={16} color="#4F46E5" />
                      ) : (
                        <Circle size={16} color="#94A3B8" />
                      )}
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.sideLectureTitle,
                            isActive && { color: '#4F46E5', fontWeight: '700' },
                          ]}
                          numberOfLines={2}
                        >
                          {lec.title}
                        </Text>
                        <Text style={styles.sideLectureDur}>{formatDuration(lec.durationSec)}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </ScrollView>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F8FAFC' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  backText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  topTitle: { flex: 1, color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  progressBadge: {
    backgroundColor: '#4F46E5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  progressBadgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  mainLayout: { flex: 1 },
  mainLayoutDesktop: { flexDirection: 'row' },
  videoBox: {
    width: '100%',
    height: 360,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  noVideoText: { color: '#CBD5E1', fontSize: 14 },
  controlsCard: { padding: 16, gap: 12 },
  activeLectureTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  controlsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  speedRow: { flexDirection: 'row', gap: 6 },
  speedBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
  },
  speedBtnActive: { backgroundColor: '#4F46E5' },
  speedText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  speedTextActive: { color: '#FFFFFF' },
  completeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#4F46E5',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  completeBtnDone: { backgroundColor: '#D1FAE5' },
  completeBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  navBtnsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    paddingTop: 6,
  },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  navBtnText: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  pdfBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  pdfBtnText: { fontSize: 12, fontWeight: '700', color: '#4F46E5' },
  certBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    borderRadius: 12,
    padding: 14,
  },
  certBannerTitle: { fontSize: 14, fontWeight: '800', color: '#312E81' },
  certBannerSub: { fontSize: 12, color: '#4338CA', marginTop: 2 },
  notesCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  notesHeading: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  noteInputRow: { flexDirection: 'row', gap: 8 },
  noteInput: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
  },
  noteSaveBtn: {
    backgroundColor: '#4F46E5',
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: 8,
  },
  noteSaveText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  noteItem: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  noteTime: { fontSize: 11, fontWeight: '700', color: '#4F46E5', backgroundColor: '#EEF2FF', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, alignSelf: 'flex-start' },
  noteBody: { flex: 1, fontSize: 13, color: '#334155' },
  sidebar: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  sidebarDesktop: {
    maxWidth: 360,
    borderTopWidth: 0,
    borderLeftWidth: 1,
    borderLeftColor: '#E2E8F0',
  },
  sidebarTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A', marginBottom: 12 },
  sideSection: { marginBottom: 14 },
  sideSectionTitle: { fontSize: 13, fontWeight: '800', color: '#475569', marginBottom: 6 },
  sideLecture: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 10,
    borderRadius: 10,
    marginBottom: 4,
  },
  sideLectureActive: { backgroundColor: '#EEF2FF' },
  sideLectureTitle: { fontSize: 13, color: '#1E293B', lineHeight: 18 },
  sideLectureDur: { fontSize: 11, color: '#64748B', marginTop: 2 },
});
