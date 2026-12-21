import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Image,
  Switch,
  Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Upload,
  Video,
  FileText,
  CheckCircle2,
  Save,
  Send,
} from 'lucide-react-native';
import url from '@/constants/backurl';
import { useCurrentUser } from '@/providers/current-user';
import {
  COURSE_LEVELS,
  CourseSection,
  uploadFileDirectToS3,
  resolveCourseAssetUrl,
} from '@/lib/courses';
import {
  MAIN_CATEGORIES,
  getSubcategoriesForCategory,
} from '@/constants/categories';

export default function CreateCourseScreen() {
  const router = useRouter();
  const { courseId } = useLocalSearchParams<{ courseId?: string }>();
  const { currentUser } = useCurrentUser();
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(Boolean(courseId));
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>('Technology');
  const [customCategory, setCustomCategory] = useState<string>('');
  const [useCustomCategory, setUseCustomCategory] = useState<boolean>(false);
  const [subCategory, setSubCategory] = useState<string>('');
  const [customSubCategory, setCustomSubCategory] = useState<string>('');
  const [useCustomSubCategory, setUseCustomSubCategory] = useState<boolean>(false);
  const [level, setLevel] = useState<string>('Beginner');
  const [language, setLanguage] = useState('English');
  const [priceInr, setPriceInr] = useState('499');
  const [thumbnail, setThumbnail] = useState('');
  const [thumbUploadingPct, setThumbUploadingPct] = useState<number | null>(null);
  const [promoVideoKey, setPromoVideoKey] = useState('');
  const [promoUploadPct, setPromoUploadPct] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string>('');
  const [learnPointsText, setLearnPointsText] = useState('');
  const [sections, setSections] = useState<CourseSection[]>([
    {
      title: 'Section 1: Introduction',
      lectures: [
        {
          title: 'Welcome & Course Overview',
          description: '',
          videoKey: '',
          resourceKey: '',
          resourceName: '',
          durationSec: 0,
          isFreePreview: true,
        },
      ],
    },
  ]);

  // Track per-lecture upload progress e.g. "0-0": 45
  const [uploadProgressMap, setUploadProgressMap] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!courseId) return;
    let mounted = true;
    fetch(`${url}/courses/${courseId}?userId=${currentUser?.id || ''}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!mounted || !data?.course) return;
        const c = data.course;
        setTitle(c.title || '');
        setSubtitle(c.subtitle || '');
        setDescription(c.description || '');
        const loadedCat = c.category || 'Technology';
        if (MAIN_CATEGORIES.includes(loadedCat)) {
          setCategory(loadedCat);
          setUseCustomCategory(false);
        } else {
          setCustomCategory(loadedCat);
          setUseCustomCategory(true);
        }
        const loadedSub = c.subCategory || '';
        const knownSubs = getSubcategoriesForCategory(loadedCat);
        if (!loadedSub || knownSubs.includes(loadedSub)) {
          setSubCategory(loadedSub);
          setUseCustomSubCategory(false);
        } else {
          setCustomSubCategory(loadedSub);
          setUseCustomSubCategory(true);
        }
        setLevel(c.level || 'Beginner');
        setLanguage(c.language || 'English');
        setPriceInr(String(c.priceInr ?? 0));
        setThumbnail(c.thumbnail || '');
        setPromoVideoKey(c.promoVideoKey || '');
        setLearnPointsText(Array.isArray(c.whatYouWillLearn) ? c.whatYouWillLearn.join('\n') : '');
        if (Array.isArray(c.sections) && c.sections.length > 0) {
          setSections(c.sections);
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [courseId, currentUser?.id]);

  const showFeedback = (titleText: string, messageText: string) => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.alert(`${titleText}\n\n${messageText}`);
    } else {
      Alert.alert(titleText, messageText);
    }
  };

  const handlePickThumbnail = async () => {
    try {
      setUploadError('');
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: Platform.OS !== 'web',
        aspect: [16, 9],
        quality: 0.85,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      setThumbUploadingPct(1);
      const uploaded = await uploadFileDirectToS3({
        uri: asset.uri,
        file: (asset as any).file,
        filename: asset.fileName || 'thumbnail.jpg',
        contentType: asset.mimeType || 'image/jpeg',
        prefix: 'thumb',
        onProgress: (pct) => setThumbUploadingPct(pct),
      });
      setThumbnail(uploaded.publicPath);
      setThumbUploadingPct(null);
    } catch (e: any) {
      setThumbUploadingPct(null);
      const msg = e?.message || 'Could not upload thumbnail';
      setUploadError(msg);
      showFeedback('Upload Failed', msg);
    }
  };

  const handlePickPromoVideo = async () => {
    try {
      setUploadError('');
      const res = await DocumentPicker.getDocumentAsync({
        type: 'video/*',
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      setPromoUploadPct(1);
      const uploaded = await uploadFileDirectToS3({
        uri: asset.uri,
        file: (asset as any).file,
        filename: asset.name || 'promo.mp4',
        contentType: asset.mimeType || 'video/mp4',
        prefix: 'promo',
        onProgress: (pct) => setPromoUploadPct(pct),
      });
      setPromoVideoKey(uploaded.key);
      setPromoUploadPct(null);
    } catch (e: any) {
      setPromoUploadPct(null);
      const msg = e?.message || 'Could not upload promo video';
      setUploadError(msg);
      showFeedback('Upload Failed', msg);
    }
  };

  const detectVideoDurationSec = (uri?: string, file?: any): Promise<number | null> => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      try {
        const videoEl = document.createElement('video');
        videoEl.preload = 'metadata';
        let objUrl = '';
        if (file instanceof Blob) {
          objUrl = URL.createObjectURL(file);
          videoEl.src = objUrl;
        } else if (uri) {
          videoEl.src = uri;
        } else {
          resolve(null);
          return;
        }
        const cleanup = () => {
          if (objUrl) URL.revokeObjectURL(objUrl);
        };
        videoEl.onloadedmetadata = () => {
          const d = Number.isFinite(videoEl.duration) ? Math.round(videoEl.duration) : null;
          cleanup();
          resolve(d && d > 0 ? d : null);
        };
        videoEl.onerror = () => {
          cleanup();
          resolve(null);
        };
      } catch {
        resolve(null);
      }
    });
  };

  const handlePickLectureVideo = async (sIdx: number, lIdx: number) => {
    const mapKey = `vid-${sIdx}-${lIdx}`;
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: 'video/*',
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      setUploadProgressMap((p) => ({ ...p, [mapKey]: 1 }));
      const [detectedDur, uploaded] = await Promise.all([
        detectVideoDurationSec(asset.uri, (asset as any).file),
        uploadFileDirectToS3({
          uri: asset.uri,
          file: (asset as any).file,
          filename: asset.name || 'lecture.mp4',
          contentType: asset.mimeType || 'video/mp4',
          prefix: 'lecture',
          onProgress: (pct) => setUploadProgressMap((p) => ({ ...p, [mapKey]: pct })),
        }),
      ]);
      setSections((prev) =>
        prev.map((sec, i) =>
          i !== sIdx
            ? sec
            : {
                ...sec,
                lectures: sec.lectures.map((lec, j) =>
                  j !== lIdx
                    ? lec
                    : {
                        ...lec,
                        videoKey: uploaded.key,
                        ...(detectedDur !== null ? { durationSec: detectedDur } : {}),
                      }
                ),
              }
        )
      );
      setUploadProgressMap((p) => {
        const next = { ...p };
        delete next[mapKey];
        return next;
      });
    } catch (e: any) {
      setUploadProgressMap((p) => {
        const next = { ...p };
        delete next[mapKey];
        return next;
      });
      const msg = e?.message || 'Could not upload lecture video to S3';
      setUploadError(msg);
      showFeedback('Video Upload Failed', msg);
    }
  };

  const handlePickLectureResource = async (sIdx: number, lIdx: number) => {
    const mapKey = `pdf-${sIdx}-${lIdx}`;
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', '*/*'],
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      setUploadProgressMap((p) => ({ ...p, [mapKey]: 1 }));
      const uploaded = await uploadFileDirectToS3({
        uri: asset.uri,
        file: (asset as any).file,
        filename: asset.name || 'notes.pdf',
        contentType: asset.mimeType || 'application/pdf',
        prefix: 'resource',
        onProgress: (pct) => setUploadProgressMap((p) => ({ ...p, [mapKey]: pct })),
      });
      setSections((prev) =>
        prev.map((sec, i) =>
          i !== sIdx
            ? sec
            : {
                ...sec,
                lectures: sec.lectures.map((lec, j) =>
                  j !== lIdx
                    ? lec
                    : { ...lec, resourceKey: uploaded.key, resourceName: asset.name || 'Course Notes.pdf' }
                ),
              }
        )
      );
      setUploadProgressMap((p) => {
        const next = { ...p };
        delete next[mapKey];
        return next;
      });
    } catch (e: any) {
      setUploadProgressMap((p) => {
        const next = { ...p };
        delete next[mapKey];
        return next;
      });
      const msg = e?.message || 'Could not upload PDF resource';
      setUploadError(msg);
      showFeedback('Upload Failed', msg);
    }
  };

  const addSection = () => {
    setSections((prev) => [
      ...prev,
      {
        title: `Section ${prev.length + 1}: New Module`,
        lectures: [
          {
            title: 'New Lecture',
            description: '',
            videoKey: '',
            resourceKey: '',
            resourceName: '',
            durationSec: 0,
            isFreePreview: false,
          },
        ],
      },
    ]);
  };

  const addLecture = (sIdx: number) => {
    setSections((prev) =>
      prev.map((sec, i) =>
        i !== sIdx
          ? sec
          : {
              ...sec,
              lectures: [
                ...sec.lectures,
                {
                  title: `Lecture ${sec.lectures.length + 1}`,
                  description: '',
                  videoKey: '',
                  resourceKey: '',
                  resourceName: '',
                  durationSec: 0,
                  isFreePreview: false,
                },
              ],
            }
      )
    );
  };

  const handleSave = async (targetStatus: 'draft' | 'published') => {
    if (!currentUser?.id) {
      Alert.alert('Login Required', 'Please log in as a teacher.');
      return;
    }
    if (!title.trim()) {
      Alert.alert('Missing Title', 'Please enter a course title.');
      return;
    }

    setSaving(true);
    try {
      const finalCategory = useCustomCategory
        ? customCategory.trim() || 'General'
        : category;
      const finalSubCategory = useCustomSubCategory
        ? customSubCategory.trim()
        : subCategory.trim();

      const payload = {
        teacherId: currentUser.id,
        title: title.trim(),
        subtitle: subtitle.trim(),
        description: description.trim(),
        category: finalCategory,
        subCategory: finalSubCategory,
        level,
        language: language.trim() || 'English',
        priceInr: Math.max(0, Number(priceInr || 0)),
        thumbnail,
        promoVideoKey,
        whatYouWillLearn: learnPointsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        status: targetStatus,
        sections,
      };

      const endpoint = courseId ? `${url}/courses/${courseId}` : `${url}/courses`;
      const method = courseId ? 'PUT' : 'POST';
      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        Alert.alert('Error', data.message || 'Failed to save course');
        return;
      }

      Alert.alert(
        targetStatus === 'published' ? 'Course Published!' : 'Draft Saved',
        targetStatus === 'published'
          ? 'Your course is now live for learners and swappers.'
          : 'Your course draft has been saved.',
        [{ text: 'OK', onPress: () => router.replace('/(tabs)/courses' as any) }]
      );
      if (Platform.OS === 'web') {
        router.replace('/(tabs)/courses' as any);
      }
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Network error while saving course');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.root}>
        {/* Top Bar */}
        <View style={[styles.topBar, Platform.OS !== 'web' && { paddingTop: Math.max(insets.top, 8) + 8 }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <ArrowLeft size={18} color="#0F172A" />
            <Text style={styles.backText}>Back</Text>
          </TouchableOpacity>
          <Text style={styles.topTitle}>{courseId ? 'Edit Course' : 'Course Builder'}</Text>
          <View style={styles.topActions}>
            <TouchableOpacity
              style={styles.draftBtn}
              onPress={() => handleSave('draft')}
              disabled={saving}
            >
              <Save size={15} color="#4F46E5" />
              <Text style={styles.draftBtnText}>Save Draft</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.publishBtn}
              onPress={() => handleSave('published')}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Send size={15} color="#FFFFFF" />
                  <Text style={styles.publishBtnText}>Publish</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            Platform.OS !== 'web' && { paddingBottom: Math.max(insets.bottom, 16) + 32 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.container}>
            {/* Basic Info Card */}
            <View style={styles.card}>
              <Text style={styles.cardHeading}>1. Course Details & Pricing (INR)</Text>

              <Text style={styles.label}>Course Title *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Complete React Native & Expo Bootcamp"
                value={title}
                onChangeText={setTitle}
              />

              <Text style={styles.label}>Subtitle</Text>
              <TextInput
                style={styles.input}
                placeholder="Short catchy summary for learners"
                value={subtitle}
                onChangeText={setSubtitle}
              />

              <Text style={styles.label}>Description</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Detailed course overview..."
                value={description}
                onChangeText={setDescription}
                multiline
              />

              <View style={styles.row2}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Price in INR (₹) — 0 for Free</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="499"
                    keyboardType="numeric"
                    value={priceInr}
                    onChangeText={setPriceInr}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Language</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="English / Hindi"
                    value={language}
                    onChangeText={setLanguage}
                  />
                </View>
              </View>

              <Text style={styles.label}>Category</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                {MAIN_CATEGORIES.map((cat) => {
                  const active = !useCustomCategory && category === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => {
                        setUseCustomCategory(false);
                        setCategory(cat);
                        setSubCategory('');
                        setUseCustomSubCategory(false);
                      }}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                <TouchableOpacity
                  style={[styles.chip, useCustomCategory && styles.chipActive]}
                  onPress={() => {
                    setUseCustomCategory(true);
                    setSubCategory('');
                  }}
                >
                  <Text style={[styles.chipText, useCustomCategory && styles.chipTextActive]}>
                    + Add Category
                  </Text>
                </TouchableOpacity>
              </ScrollView>

              {useCustomCategory && (
                <TextInput
                  style={styles.input}
                  placeholder="Enter custom category (e.g. Robotics, Vedic Maths)"
                  value={customCategory}
                  onChangeText={setCustomCategory}
                />
              )}

              <Text style={styles.label}>Subcategory (Optional)</Text>
              {!useCustomCategory && getSubcategoriesForCategory(category).length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                  {getSubcategoriesForCategory(category).map((sub) => {
                    const active = !useCustomSubCategory && subCategory === sub;
                    return (
                      <TouchableOpacity
                        key={sub}
                        style={[styles.chip, active && styles.chipActive]}
                        onPress={() => {
                          setUseCustomSubCategory(false);
                          setSubCategory(active ? '' : sub);
                        }}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>
                          {sub}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                  <TouchableOpacity
                    style={[styles.chip, useCustomSubCategory && styles.chipActive]}
                    onPress={() => setUseCustomSubCategory(true)}
                  >
                    <Text style={[styles.chipText, useCustomSubCategory && styles.chipTextActive]}>
                      + Add Subcategory
                    </Text>
                  </TouchableOpacity>
                </ScrollView>
              )}

              {(useCustomCategory || useCustomSubCategory || getSubcategoriesForCategory(category).length === 0) && (
                <TextInput
                  style={styles.input}
                  placeholder="Enter subcategory manually (e.g. Next.js, UI Animation)"
                  value={useCustomSubCategory ? customSubCategory : subCategory}
                  onChangeText={(txt) => {
                    if (useCustomSubCategory) setCustomSubCategory(txt);
                    else setSubCategory(txt);
                  }}
                />
              )}

              <Text style={styles.label}>Level</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                {COURSE_LEVELS.filter((l) => l !== 'All').map((lvl) => (
                  <TouchableOpacity
                    key={lvl}
                    style={[styles.chip, level === lvl && styles.chipActive]}
                    onPress={() => setLevel(lvl)}
                  >
                    <Text style={[styles.chipText, level === lvl && styles.chipTextActive]}>
                      {lvl}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>What students will learn (one point per line)</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Build real-world apps&#10;Master state management"
                value={learnPointsText}
                onChangeText={setLearnPointsText}
                multiline
              />

              {/* Thumbnail & Promo Video */}
              <View style={styles.row2}>
                <TouchableOpacity
                  style={[styles.uploadBox, thumbnail && { borderColor: '#10B981', backgroundColor: '#ECFDF5' }]}
                  onPress={handlePickThumbnail}
                  disabled={thumbUploadingPct !== null}
                >
                  <Upload size={18} color={thumbnail ? '#059669' : '#4F46E5'} />
                  <Text style={[styles.uploadBoxText, thumbnail && { color: '#065F46' }]}>
                    {thumbUploadingPct !== null
                      ? `Uploading ${thumbUploadingPct}%...`
                      : thumbnail
                      ? 'Thumbnail Uploaded ✓ (Change)'
                      : 'Upload Thumbnail (16:9)'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.uploadBox, promoVideoKey && { borderColor: '#10B981', backgroundColor: '#ECFDF5' }]}
                  onPress={handlePickPromoVideo}
                  disabled={promoUploadPct !== null}
                >
                  <Video size={18} color={promoVideoKey ? '#059669' : '#4F46E5'} />
                  <Text style={[styles.uploadBoxText, promoVideoKey && { color: '#065F46' }]}>
                    {promoUploadPct !== null
                      ? `Uploading Promo ${promoUploadPct}%...`
                      : promoVideoKey
                      ? 'Promo Video Uploaded ✓'
                      : 'Upload Promo Video'}
                  </Text>
                </TouchableOpacity>
              </View>

              {uploadError ? (
                <View style={{ marginTop: 10, padding: 10, borderRadius: 8, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA' }}>
                  <Text style={{ fontSize: 12, color: '#B91C1C', fontWeight: '600' }}>{uploadError}</Text>
                </View>
              ) : null}

              {thumbnail ? (
                <Image
                  source={{ uri: resolveCourseAssetUrl(thumbnail) }}
                  style={styles.thumbPreview}
                  resizeMode="cover"
                />
              ) : null}
            </View>

            {/* Curriculum Builder */}
            <View style={styles.card}>
              <View style={styles.curriculumHeader}>
                <Text style={styles.cardHeading}>2. Curriculum (Sections & Lectures)</Text>
                <TouchableOpacity style={styles.addSectionBtn} onPress={addSection}>
                  <Plus size={15} color="#4F46E5" />
                  <Text style={styles.addSectionBtnText}>Add Section</Text>
                </TouchableOpacity>
              </View>

              {sections.map((sec, sIdx) => (
                <View key={sIdx} style={styles.sectionBox}>
                  <View style={styles.sectionTop}>
                    <TextInput
                      style={styles.sectionTitleInput}
                      value={sec.title}
                      onChangeText={(txt) =>
                        setSections((prev) =>
                          prev.map((s, i) => (i === sIdx ? { ...s, title: txt } : s))
                        )
                      }
                      placeholder="Section title"
                    />
                    {sections.length > 1 && (
                      <TouchableOpacity
                        onPress={() =>
                          setSections((prev) => prev.filter((_, i) => i !== sIdx))
                        }
                      >
                        <Trash2 size={16} color="#EF4444" />
                      </TouchableOpacity>
                    )}
                  </View>

                  {sec.lectures.map((lec, lIdx) => {
                    const vidPct = uploadProgressMap[`vid-${sIdx}-${lIdx}`];
                    const pdfPct = uploadProgressMap[`pdf-${sIdx}-${lIdx}`];
                    return (
                      <View key={lIdx} style={styles.lectureBox}>
                        <View style={styles.lectureTop}>
                          <Text style={styles.lectureNum}>Lecture {lIdx + 1}</Text>
                          {sec.lectures.length > 1 && (
                            <TouchableOpacity
                              onPress={() =>
                                setSections((prev) =>
                                  prev.map((s, i) =>
                                    i !== sIdx
                                      ? s
                                      : {
                                          ...s,
                                          lectures: s.lectures.filter((_, j) => j !== lIdx),
                                        }
                                  )
                                )
                              }
                            >
                              <Trash2 size={14} color="#EF4444" />
                            </TouchableOpacity>
                          )}
                        </View>

                        <TextInput
                          style={styles.input}
                          placeholder="Lecture title"
                          value={lec.title}
                          onChangeText={(txt) =>
                            setSections((prev) =>
                              prev.map((s, i) =>
                                i !== sIdx
                                  ? s
                                  : {
                                      ...s,
                                      lectures: s.lectures.map((l, j) =>
                                        j === lIdx ? { ...l, title: txt } : l
                                      ),
                                    }
                              )
                            )
                          }
                        />

                        <View style={styles.row2}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.smallLabel}>Duration (seconds)</Text>
                            <TextInput
                              style={styles.input}
                              keyboardType="numeric"
                              value={String(lec.durationSec || 0)}
                              onChangeText={(txt) =>
                                setSections((prev) =>
                                  prev.map((s, i) =>
                                    i !== sIdx
                                      ? s
                                      : {
                                          ...s,
                                          lectures: s.lectures.map((l, j) =>
                                            j === lIdx
                                              ? { ...l, durationSec: Number(txt || 0) }
                                              : l
                                          ),
                                        }
                                  )
                                )
                              }
                            />
                          </View>

                          <View style={styles.previewToggleBox}>
                            <Text style={styles.smallLabel}>Free Preview</Text>
                            <Switch
                              value={Boolean(lec.isFreePreview)}
                              onValueChange={(val) =>
                                setSections((prev) =>
                                  prev.map((s, i) =>
                                    i !== sIdx
                                      ? s
                                      : {
                                          ...s,
                                          lectures: s.lectures.map((l, j) =>
                                            j === lIdx ? { ...l, isFreePreview: val } : l
                                          ),
                                        }
                                  )
                                )
                              }
                            />
                          </View>
                        </View>

                        <View style={styles.row2}>
                          <TouchableOpacity
                            style={[
                              styles.uploadLectureBtn,
                              lec.videoKey && { borderColor: '#10B981', backgroundColor: '#ECFDF5' },
                            ]}
                            onPress={() => handlePickLectureVideo(sIdx, lIdx)}
                          >
                            {lec.videoKey ? (
                              <CheckCircle2 size={15} color="#059669" />
                            ) : (
                              <Video size={15} color="#4F46E5" />
                            )}
                            <Text style={styles.uploadLectureText}>
                              {vidPct !== undefined
                                ? `Uploading ${vidPct}%...`
                                : lec.videoKey
                                ? 'Video Uploaded ✓'
                                : 'Upload Video (S3)'}
                            </Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={[
                              styles.uploadLectureBtn,
                              lec.resourceKey && { borderColor: '#10B981', backgroundColor: '#ECFDF5' },
                            ]}
                            onPress={() => handlePickLectureResource(sIdx, lIdx)}
                          >
                            <FileText size={15} color={lec.resourceKey ? '#059669' : '#4F46E5'} />
                            <Text style={styles.uploadLectureText} numberOfLines={1}>
                              {pdfPct !== undefined
                                ? `Uploading ${pdfPct}%...`
                                : lec.resourceKey
                                ? lec.resourceName || 'PDF Attached ✓'
                                : 'Attach PDF / Notes'}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })}

                  <TouchableOpacity
                    style={styles.addLectureBtn}
                    onPress={() => addLecture(sIdx)}
                  >
                    <Plus size={14} color="#4F46E5" />
                    <Text style={styles.addLectureText}>Add Lecture</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          </View>
        </ScrollView>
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
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
  },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  backText: { fontSize: 14, fontWeight: '600', color: '#0F172A' },
  topTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  topActions: { flexDirection: 'row', gap: 8 },
  draftBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#C7D2FE',
    backgroundColor: '#EEF2FF',
  },
  draftBtnText: { fontSize: 13, fontWeight: '700', color: '#4F46E5' },
  publishBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#4F46E5',
  },
  publishBtnText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  scrollContent: { padding: 16, paddingBottom: 48 },
  container: { maxWidth: 900, width: '100%', alignSelf: 'center', gap: 16 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardHeading: { fontSize: 17, fontWeight: '800', color: '#0F172A', marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '700', color: '#334155', marginBottom: 6 },
  smallLabel: { fontSize: 12, fontWeight: '600', color: '#475569', marginBottom: 4 },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
    marginBottom: 12,
  },
  textArea: { minHeight: 84, textAlignVertical: 'top' },
  row2: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    marginRight: 8,
  },
  chipActive: { backgroundColor: '#4F46E5', borderColor: '#4F46E5' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  chipTextActive: { color: '#FFFFFF' },
  uploadBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#6366F1',
    backgroundColor: '#EEF2FF',
  },
  uploadBoxText: { fontSize: 13, fontWeight: '700', color: '#4F46E5' },
  thumbPreview: { width: '100%', height: 180, borderRadius: 12, marginTop: 12 },
  curriculumHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  addSectionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  addSectionBtnText: { fontSize: 12, fontWeight: '700', color: '#4F46E5' },
  sectionBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  sectionTop: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  sectionTitleInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  lectureBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  lectureTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  lectureNum: { fontSize: 12, fontWeight: '800', color: '#4F46E5' },
  previewToggleBox: { alignItems: 'center', marginBottom: 12 },
  uploadLectureBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#C7D2FE',
    backgroundColor: '#EEF2FF',
  },
  uploadLectureText: { fontSize: 12, fontWeight: '700', color: '#3730A3' },
  addLectureBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  addLectureText: { fontSize: 12, fontWeight: '700', color: '#4F46E5' },
});
