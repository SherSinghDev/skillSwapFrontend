import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  RefreshCw,
  Sparkles,
  XCircle,
} from 'lucide-react-native';
import { useSafeTopInset } from '@/lib/safeArea';
import url from '@/constants/backurl';
import { useCurrentUser } from '@/providers/current-user';

interface AssessmentQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export default function AssessmentScreen() {
  const router = useRouter();
  const safeTopInset = useSafeTopInset();
  const { width: windowWidth } = useWindowDimensions();
  const isDesktop = windowWidth >= 840;
  const { currentUser } = useCurrentUser();

  const params = useLocalSearchParams<{
    certId?: string;
    topic?: string;
    category?: string;
    level?: string;
    teacher?: string;
  }>();

  const certId = String(params.certId || '');
  const topic = String(params.topic || 'Skill Assessment');
  const category = String(params.category || 'General');
  const level = String(params.level || 'Intermediate');
  const teacher = String(params.teacher || '');

  const [questions, setQuestions] = useState<AssessmentQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    score: number;
    total: number;
    passed: boolean;
    passingScore: number;
  } | null>(null);

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    setAnswers({});
    setCurrentIndex(0);
    try {
      const res = await fetch(`${url}/ai/assessment/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, category, level }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !Array.isArray(data.questions) || data.questions.length === 0) {
        setError(data.message || 'Could not generate assessment questions. Please try again.');
        return;
      }
      setQuestions(data.questions);
    } catch {
      setError('Network error while generating AI assessment.');
    } finally {
      setLoading(false);
    }
  }, [topic, category, level]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  const answeredCount = useMemo(() => Object.keys(answers).length, [answers]);
  const currentQ = questions[currentIndex];
  const progressPct = questions.length > 0 ? Math.round(((currentIndex + 1) / questions.length) * 100) : 0;

  const handleSelectOption = (qIdx: number, optIdx: number) => {
    setAnswers((prev) => ({ ...prev, [qIdx]: optIdx }));
  };

  const handleSubmit = async () => {
    if (questions.length === 0) return;
    let score = 0;
    questions.forEach((q, idx) => {
      if (answers[idx] === q.correctIndex) score += 1;
    });
    const total = questions.length;
    const passingScore = Math.ceil(total * 0.6);
    const passed = score >= passingScore;

    setSubmitting(true);
    try {
      if (currentUser?.id && certId) {
        await fetch(`${url}/ai/assessment/submit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: currentUser.id,
            certId,
            topic,
            category,
            level,
            score,
            totalQuestions: total,
          }),
        });
      }
    } catch {} finally {
      setSubmitting(false);
      setResult({ score, total, passed, passingScore });
    }
  };

  return (
    <View style={s.container}>
      <Stack.Screen options={{ headerShown: false }} />

      <LinearGradient
        colors={['#4F46E5', '#7C3AED']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[s.header, { paddingTop: safeTopInset + 10 }]}
      >
        <View style={[s.headerInner, isDesktop && { maxWidth: 820, width: '100%', alignSelf: 'center' }]}>
          <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
            <ArrowLeft size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.headerTitle} numberOfLines={1}>{topic}</Text>
            <Text style={s.headerSub} numberOfLines={1}>
              {category} • {level}{teacher ? ` • Teacher: ${teacher}` : ''}
            </Text>
          </View>
        </View>
      </LinearGradient>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          s.content,
          isDesktop && { maxWidth: 820, width: '100%', alignSelf: 'center', paddingHorizontal: 20 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <View style={s.centerCard}>
            <View style={s.aiIconCircle}>
              <Sparkles size={28} color="#4F46E5" />
            </View>
            <ActivityIndicator size="large" color="#4F46E5" style={{ marginTop: 8 }} />
            <Text style={s.loadingTitle}>Preparing Your 10-Question Assessment...</Text>
            <Text style={s.loadingSub}>
              Creating custom multiple-choice questions on "{topic}"
            </Text>
          </View>
        ) : error ? (
          <View style={s.centerCard}>
            <XCircle size={36} color="#EF4444" />
            <Text style={s.loadingTitle}>Could Not Load Assessment</Text>
            <Text style={s.loadingSub}>{error}</Text>
            <TouchableOpacity style={s.primaryBtn} onPress={loadQuestions}>
              <RefreshCw size={15} color="#FFFFFF" />
              <Text style={s.primaryBtnText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        ) : result ? (
          <View style={{ gap: 16 }}>
            {/* Score Summary Card */}
            <View style={s.resultCard}>
              <View style={[s.resultBadge, result.passed ? s.resultBadgePass : s.resultBadgeFail]}>
                {result.passed ? (
                  <Award size={32} color="#059669" />
                ) : (
                  <XCircle size={32} color="#DC2626" />
                )}
              </View>
              <Text style={s.resultTitle}>
                {result.passed ? 'Assessment Passed! 🎉' : 'Keep Practicing!'}
              </Text>
              <Text style={s.resultScore}>
                {result.score} / {result.total} ({Math.round((result.score / result.total) * 100)}%)
              </Text>
              <Text style={s.resultSub}>
                {result.passed
                  ? 'Congratulations! Your certificate is now unlocked and ready to view & download.'
                  : `You need at least ${result.passingScore}/${result.total} (60%) to unlock your certificate.`}
              </Text>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 6 }}>
                {result.passed && certId ? (
                  <TouchableOpacity
                    style={s.primaryBtn}
                    onPress={() => router.replace(`/certificate/${certId}` as any)}
                  >
                    <Award size={16} color="#FFFFFF" />
                    <Text style={s.primaryBtnText}>View Certificate →</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity style={s.primaryBtn} onPress={loadQuestions}>
                    <RefreshCw size={15} color="#FFFFFF" />
                    <Text style={s.primaryBtnText}>Retake Assessment</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={s.secondaryBtn} onPress={() => router.back()}>
                  <Text style={s.secondaryBtnText}>Back to Profile</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Answer Review */}
            <View style={s.reviewSection}>
              <Text style={s.reviewHeading}>Answer Review</Text>
              {questions.map((q, idx) => {
                const chosen = answers[idx];
                const isCorrect = chosen === q.correctIndex;
                return (
                  <View key={q.id} style={s.reviewCard}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <Text style={s.reviewQNum}>Question {idx + 1}</Text>
                      <View style={[s.pill, isCorrect ? s.pillPass : s.pillFail]}>
                        {isCorrect ? (
                          <CheckCircle2 size={12} color="#059669" />
                        ) : (
                          <XCircle size={12} color="#DC2626" />
                        )}
                        <Text style={[s.pillText, { color: isCorrect ? '#059669' : '#DC2626' }]}>
                          {isCorrect ? 'Correct' : 'Incorrect'}
                        </Text>
                      </View>
                    </View>
                    <Text style={s.reviewQText}>{q.question}</Text>
                    <Text style={s.reviewAnswer}>
                      Your answer: {chosen !== undefined ? `${OPTION_LETTERS[chosen]}. ${q.options[chosen]}` : 'Not answered'}
                    </Text>
                    {!isCorrect && (
                      <Text style={[s.reviewAnswer, { color: '#059669', fontWeight: '700' }]}>
                        Correct answer: {OPTION_LETTERS[q.correctIndex]}. {q.options[q.correctIndex]}
                      </Text>
                    )}
                    {!!q.explanation && <Text style={s.reviewExp}>{q.explanation}</Text>}
                  </View>
                );
              })}
            </View>
          </View>
        ) : currentQ ? (
          <View style={{ gap: 16 }}>
            {/* Progress Bar + Question Dots */}
            <View style={s.progressCard}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={s.progressText}>
                  Question {currentIndex + 1} of {questions.length}
                </Text>
                <Text style={s.progressSub}>
                  Answered: {answeredCount}/{questions.length}
                </Text>
              </View>
              <View style={s.progressTrack}>
                <View style={[s.progressFill, { width: `${progressPct}%` }]} />
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingTop: 4 }}>
                {questions.map((q, idx) => {
                  const isCurrent = idx === currentIndex;
                  const isAnswered = answers[idx] !== undefined;
                  return (
                    <TouchableOpacity
                      key={q.id}
                      style={[
                        s.dotBtn,
                        isAnswered && s.dotAnswered,
                        isCurrent && s.dotCurrent,
                      ]}
                      onPress={() => setCurrentIndex(idx)}
                    >
                      <Text
                        style={[
                          s.dotText,
                          isAnswered && { color: '#4F46E5' },
                          isCurrent && { color: '#FFFFFF' },
                        ]}
                      >
                        {idx + 1}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {/* Active Question Card */}
            <View style={s.questionCard}>
              <Text style={s.questionTitle}>{currentQ.question}</Text>
              <View style={{ gap: 10 }}>
                {currentQ.options.map((opt, optIdx) => {
                  const selected = answers[currentIndex] === optIdx;
                  return (
                    <TouchableOpacity
                      key={optIdx}
                      style={[s.optionCard, selected && s.optionCardSelected]}
                      onPress={() => handleSelectOption(currentIndex, optIdx)}
                      activeOpacity={0.8}
                    >
                      <View style={[s.optionBadge, selected && s.optionBadgeSelected]}>
                        <Text style={[s.optionBadgeText, selected && { color: '#FFFFFF' }]}>
                          {OPTION_LETTERS[optIdx]}
                        </Text>
                      </View>
                      <Text style={[s.optionText, selected && { color: '#1E1B4B', fontWeight: '700' }]}>
                        {opt}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Navigation Footer */}
            <View style={s.navRow}>
              <TouchableOpacity
                style={[s.secondaryBtn, currentIndex === 0 && { opacity: 0.45 }]}
                disabled={currentIndex === 0}
                onPress={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              >
                <ArrowLeft size={15} color="#334155" />
                <Text style={s.secondaryBtnText}>Previous</Text>
              </TouchableOpacity>

              {currentIndex < questions.length - 1 ? (
                <TouchableOpacity
                  style={s.primaryBtn}
                  onPress={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                >
                  <Text style={s.primaryBtnText}>Next</Text>
                  <ArrowRight size={15} color="#FFFFFF" />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[s.submitBtn, (answeredCount < questions.length || submitting) && { opacity: 0.65 }]}
                  disabled={submitting}
                  onPress={handleSubmit}
                >
                  {submitting ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <>
                      <CheckCircle2 size={16} color="#FFFFFF" />
                      <Text style={s.primaryBtnText}>
                        {answeredCount < questions.length
                          ? `Submit (${answeredCount}/${questions.length})`
                          : 'Submit Assessment'}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              )}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { paddingHorizontal: 16, paddingBottom: 16 },
  headerInner: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn: { padding: 8, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.2)' },
  headerBadge: { fontSize: 11, fontWeight: '700', color: '#FDE68A', textTransform: 'uppercase', letterSpacing: 0.5 },
  headerTitle: { fontSize: 20, fontWeight: '800', color: '#FFFFFF', marginTop: 2 },
  headerSub: { fontSize: 12.5, color: 'rgba(255,255,255,0.88)', marginTop: 2 },
  content: { padding: 16, paddingBottom: 48 },
  centerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 32,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 12,
  },
  aiIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A', textAlign: 'center', marginTop: 4 },
  loadingSub: { fontSize: 13.5, color: '#64748B', textAlign: 'center', lineHeight: 20 },
  progressCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  progressText: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  progressSub: { fontSize: 12.5, fontWeight: '600', color: '#64748B' },
  progressTrack: { height: 8, backgroundColor: '#E2E8F0', borderRadius: 999, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#4F46E5', borderRadius: 999 },
  dotBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotAnswered: { backgroundColor: '#EEF2FF', borderWidth: 1, borderColor: '#C7D2FE' },
  dotCurrent: { backgroundColor: '#4F46E5', borderColor: '#4F46E5' },
  dotText: { fontSize: 12, fontWeight: '700', color: '#64748B' },
  questionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
    gap: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  questionTitle: { fontSize: 17, fontWeight: '700', color: '#0F172A', lineHeight: 25 },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  optionCardSelected: { borderColor: '#4F46E5', backgroundColor: '#EEF2FF' },
  optionBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionBadgeSelected: { backgroundColor: '#4F46E5' },
  optionBadgeText: { fontSize: 13, fontWeight: '800', color: '#334155' },
  optionText: { flex: 1, fontSize: 14.5, color: '#334155', lineHeight: 21 },
  navRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#4F46E5',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#059669',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
  },
  secondaryBtnText: { color: '#334155', fontSize: 14, fontWeight: '700' },
  resultCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 26,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  resultBadge: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center' },
  resultBadgePass: { backgroundColor: '#D1FAE5' },
  resultBadgeFail: { backgroundColor: '#FEE2E2' },
  resultTitle: { fontSize: 21, fontWeight: '800', color: '#0F172A' },
  resultScore: { fontSize: 28, fontWeight: '800', color: '#4F46E5' },
  resultSub: { fontSize: 14, color: '#475569', textAlign: 'center', lineHeight: 20 },
  reviewSection: { gap: 10 },
  reviewHeading: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  reviewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  reviewQNum: { fontSize: 12, fontWeight: '700', color: '#64748B', textTransform: 'uppercase' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  pillPass: { backgroundColor: '#D1FAE5' },
  pillFail: { backgroundColor: '#FEE2E2' },
  pillText: { fontSize: 11, fontWeight: '700' },
  reviewQText: { fontSize: 14.5, fontWeight: '700', color: '#0F172A' },
  reviewAnswer: { fontSize: 13, color: '#475569' },
  reviewExp: { fontSize: 12.5, color: '#64748B', backgroundColor: '#F8FAFC', padding: 8, borderRadius: 8 },
});
