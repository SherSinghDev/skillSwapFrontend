import { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { Platform, Vibration } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import createContextHook from '@nkzw/create-context-hook';
import { useRouter } from 'expo-router';
import { mockUsers, mockClasses, mockEnrollments } from '../mocks/data';
import type { GroupClass, ClassEnrollment, ClassWithTeacher, ClassStatus, ClassSessionType, ClassBillingCycle, SkillCategory, SkillLevel } from '../types';
import { useCurrentUser } from './current-user';
import { useEarnings } from './earnings';
import { useNotifications } from './notifications';
import { useSafety } from './safety';
import { useSocket } from './socket';
import { useAlert } from './alert';
import { getClassEnrollmentCost, getClassTeacherEarnings } from '../lib/payments';
import { logCoursePurchase } from '@/lib/analytics';
import url from '@/constants/backurl';

interface CreateClassInput {
  skillId?: string;
  title: string;
  description: string;
  category: SkillCategory;
  subCategory?: string;
  level: SkillLevel;
  coverImageUrl: string;
  startISO: string;
  endISO: string;
  sessionType?: ClassSessionType;
  billingCycle?: ClassBillingCycle;
  scheduleDays?: string[];
  maxCapacity: number;
  seatPriceCredits: number;
}

function computeSessionCount(
  sessionType?: ClassSessionType,
  startISO?: string,
  endISO?: string,
  scheduleDays?: string[],
): number {
  if (!sessionType || sessionType === 'single') return 1;
  if (!startISO || !endISO) return 1;
  const start = new Date(startISO);
  const end = new Date(endISO);
  const dayMs = 86400000;
  const days = Math.max(1, Math.floor((end.getTime() - start.getTime()) / dayMs) + 1);
  if (sessionType === 'daily') return days;
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const selected = scheduleDays?.length ? scheduleDays : ['Mon'];
  let count = 0;
  for (let i = 0; i < days; i++) {
    const d = new Date(start.getTime() + i * dayMs);
    if (selected.includes(dayNames[d.getDay()])) count++;
  }
  return count || 1;
}

/**
 * Calculates the exact upcoming session date for a class (single, daily, or weekly).
 */
export function getNextClassSessionDate(cls: GroupClass, nowMs: number = Date.now()): Date | null {
  if (!cls || cls.status === 'cancelled' || cls.status === 'completed' || !cls.startISO) {
    return null;
  }
  const startDate = new Date(cls.startISO);
  if (isNaN(startDate.getTime())) return null;

  // Single session or unspecified
  if (!cls.sessionType || cls.sessionType === 'single') {
    return startDate;
  }

  const startHour = startDate.getHours();
  const startMinute = startDate.getMinutes();
  const startSecond = startDate.getSeconds();

  const endDate = cls.endISO ? new Date(cls.endISO) : null;
  const nowDate = new Date(nowMs);

  // Daily recurring
  if (cls.sessionType === 'daily') {
    const todaySession = new Date(nowDate);
    todaySession.setHours(startHour, startMinute, startSecond, 0);

    if (todaySession.getTime() - nowMs > -60000) {
      if (!endDate || todaySession.getTime() <= endDate.getTime() + 86400000) {
        return todaySession;
      }
    }
    const tomorrowSession = new Date(todaySession.getTime() + 86400000);
    if (!endDate || tomorrowSession.getTime() <= endDate.getTime() + 86400000) {
      return tomorrowSession;
    }
    return null;
  }

  // Weekly recurring
  if (cls.sessionType === 'weekly') {
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const activeDays = (cls.scheduleDays && cls.scheduleDays.length > 0) ? cls.scheduleDays : [dayNames[startDate.getDay()]];

    for (let dayOffset = 0; dayOffset <= 7; dayOffset++) {
      const candidate = new Date(nowDate.getTime() + dayOffset * 86400000);
      const dayName = dayNames[candidate.getDay()];
      if (activeDays.includes(dayName)) {
        candidate.setHours(startHour, startMinute, startSecond, 0);
        if (candidate.getTime() - nowMs > -60000) {
          if (!endDate || candidate.getTime() <= endDate.getTime() + 86400000) {
            return candidate;
          }
        }
      }
    }
  }

  return startDate;
}

interface ClassesContextValue {
  classes: GroupClass[];
  enrollments: ClassEnrollment[];
  openClasses: GroupClass[];
  getClassesWithTeachers: () => ClassWithTeacher[];
  getClassById: (id: string) => ClassWithTeacher | undefined;
  getMyTeachingClasses: () => ClassWithTeacher[];
  getClassesByTeacher: (teacherId: string) => ClassWithTeacher[];
  getMyEnrolledClasses: () => ClassWithTeacher[];
  getEnrollmentsForClass: (classId: string) => ClassEnrollment[];
  isEnrolled: (classId: string, studentId: string) => boolean;
  createClass: (input: CreateClassInput) => GroupClass;
  enrollInClass: (classId: string) => { success: boolean; error?: string };
  cancelEnrollment: (classId: string) => { success: boolean; error?: string };
  completeClass: (classId: string) => void;
  cancelClass: (classId: string) => void;
  deleteClass: (classId: string) => Promise<{ success: boolean; error?: string }>;
  refreshClasses: () => Promise<void>;
  getNextSessionDate: (cls: GroupClass) => Date | null;
}

const generateId = (prefix: string): string =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export const [ClassesProvider, useClasses] = createContextHook<ClassesContextValue>(() => {
  const router = useRouter();
  const { showAlert } = useAlert();
  const { currentUser, allUsers, spendCredits, earnCredits, loadUser } = useCurrentUser();
  const { awardPoints, refreshUserEarnings } = useEarnings();
  const { addNotification } = useNotifications();
  const { socket } = useSocket();

  const [classes, setClasses] = useState<GroupClass[]>(() => mockClasses.map(c => ({ ...c })));
  const [enrollments, setEnrollments] = useState<ClassEnrollment[]>(() => mockEnrollments.map(e => ({ ...e })));
  const alertedClassRemindersRef = useRef<Set<string>>(new Set<string>());

  const shouldSkipPublicWebFetch = useCallback(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
    const token = window.localStorage ? window.localStorage.getItem('@skillswap/auth_token') : null;
    if (token || currentUser?.id) return false;
    const path = window.location?.pathname || '/';
    const publicMarketingRoutes = ['/', '/swap', '/learn', '/teach', '/about', '/contact', '/help', '/privacy', '/terms', '/login'];
    return publicMarketingRoutes.includes(path) || path.startsWith('/blogs');
  }, [currentUser?.id]);

  // Fetch classes and enrollments from backend API
  const fetchClassesFromBackend = useCallback(async (force = false) => {
    // Web performance: Do not fetch heavy class catalog on public landing/marketing pages for unauthenticated visitors
    if (!force && shouldSkipPublicWebFetch()) {
      return;
    }
    try {
      let authToken: string | null = null;
      try {
        authToken = await AsyncStorage.getItem('@skillswap/auth_token');
      } catch {
        authToken = null;
      }
      const resClasses = await fetch(`${url}/classes`, {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
      });
      if (resClasses.ok) {
        const dataClasses = await resClasses.json();
        if (Array.isArray(dataClasses)) {
          setClasses(dataClasses);
        }
      }
      if (authToken) {
        const resEnrollments = await fetch(`${url}/classes/enrollments`, {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (resEnrollments.ok) {
          const dataEnrollments = await resEnrollments.json();
          if (Array.isArray(dataEnrollments)) {
            setEnrollments(dataEnrollments);
          }
        }
      } else {
        setEnrollments([]);
      }
    } catch (err) {
      console.warn('[ClassesProvider] Failed to fetch classes from backend:', err);
    }
  }, [shouldSkipPublicWebFetch]);

  useEffect(() => {
    fetchClassesFromBackend();
  }, [fetchClassesFromBackend]);

  // Real-time updates via Socket.IO
  useEffect(() => {
    if (!socket) return;

    const handleClassUpdated = () => {
      fetchClassesFromBackend(true);
    };

    socket.on('class_updated', handleClassUpdated);
    socket.on('class_started', handleClassUpdated);
    socket.on('class_call_started', handleClassUpdated);
    socket.on('class_ended', handleClassUpdated);
    return () => {
      socket.off('class_updated', handleClassUpdated);
      socket.off('class_started', handleClassUpdated);
      socket.off('class_call_started', handleClassUpdated);
      socket.off('class_ended', handleClassUpdated);
    };
  }, [socket, fetchClassesFromBackend]);

  // Periodic polling fallback to guarantee real-time sync across all clients
  useEffect(() => {
    if (shouldSkipPublicWebFetch()) return;
    const interval = setInterval(() => {
      fetchClassesFromBackend();
    }, 4000);
    return () => clearInterval(interval);
  }, [fetchClassesFromBackend, shouldSkipPublicWebFetch]);

  // Automated background monthly subscription check for monthly classes
  useEffect(() => {
    if (!currentUser?.id || currentUser?.id === '1') return;

    const checkMonthlyClasses = async () => {
      const now = Date.now();
      const monthMs = 30 * 24 * 60 * 60 * 1000;

      for (const enr of enrollments) {
        if (String(enr.studentId) !== String(currentUser.id) || enr.status !== 'enrolled') continue;

        const cls = classes.find(c => String(c.id) === String(enr.classId) || String((c as any)._id) === String(enr.classId));
        if (!cls || cls.billingCycle !== 'monthly' || cls.seatPriceCredits <= 0) continue;

        const enrolledTime = new Date(enr.enrolledAt).getTime();
        if (now - enrolledTime >= monthMs) {
          const checkKey = `@skillswap_class_monthly_${enr.id}_${Math.floor(now / monthMs)}`;
          const alreadyChecked = await AsyncStorage.getItem(checkKey);
          if (!alreadyChecked) {
            await AsyncStorage.setItem(checkKey, 'true');
            const monthlyCost = cls.seatPriceCredits;
            if ((currentUser.credits || 0) < monthlyCost) {
              // Insufficient credits! Emit failed event to alert both student and teacher
              if (socket) {
                socket.emit('subscription_debit_failed', {
                  studentId: currentUser.id,
                  teacherId: cls.teacherId,
                  amount: monthlyCost,
                  title: cls.title,
                  studentName: currentUser.name,
                  studentUsername: currentUser.username,
                  isClass: true,
                });
              }
            } else {
              spendCredits(monthlyCost);
              if (socket) {
                socket.emit('subscription_debit_success', {
                  studentId: currentUser.id,
                  teacherId: cls.teacherId,
                  amount: monthlyCost,
                  title: cls.title,
                  studentName: currentUser.name,
                  studentUsername: currentUser.username,
                  isClass: true,
                });
              }
            }
          }
        }
      }
    };

    checkMonthlyClasses();
    const interval = setInterval(checkMonthlyClasses, 60000);
    return () => clearInterval(interval);
  }, [enrollments, classes, currentUser, socket, spendCredits]);

  // Automated 5-minute reminder check for enrolled students across all classes
  useEffect(() => {
    if (!currentUser?.id || currentUser?.id === '1' || (currentUser as any).isDemo) return;

    const checkClassReminders = async () => {
      const now = Date.now();
      const studentId = String(currentUser.id || (currentUser as any)._id);

      for (const enr of enrollments) {
        if (String(enr.studentId) !== studentId || enr.status !== 'enrolled') continue;

        const cls = classes.find(c => String(c.id) === String(enr.classId) || String((c as any)._id) === String(enr.classId));
        if (!cls || cls.status === 'cancelled' || cls.status === 'completed' || !cls.startISO) continue;

        const sessionDate = getNextClassSessionDate(cls, now);
        if (!sessionDate) continue;

        const sessionTime = sessionDate.getTime();
        const diffMs = sessionTime - now;

        // Trigger when class starts within 5 minutes (0 < diffMs <= 300,000 ms)
        if (diffMs > 0 && diffMs <= 5 * 60 * 1000) {
          const sessionDateStr = sessionDate.toISOString().slice(0, 16);
          const alertKey = `@skillswap_class_reminder_5m_${cls.id}_${sessionDateStr}_${studentId}`;

          if (alertedClassRemindersRef.current.has(alertKey)) continue;
          alertedClassRemindersRef.current.add(alertKey);

          try {
            const stored = await AsyncStorage.getItem(alertKey);
            if (stored) continue;
            await AsyncStorage.setItem(alertKey, 'true');
          } catch {}

          const formattedTime = sessionDate.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
          const minutesRemaining = Math.max(1, Math.ceil(diffMs / 60000));
          const teacher = allUsers.find(u => String(u.id) === String(cls.teacherId)) || (cls as any).teacher;
          const teacherName = teacher?.name || 'your teacher';

          // 1. Notification in tab & Push Notification
          addNotification({
            category: 'class',
            title: `⏰ Class Starts in ${minutesRemaining} Minute${minutesRemaining === 1 ? '' : 's'}!`,
            body: `"${cls.title}" begins at ${formattedTime} with ${teacherName}. Get your notes ready and be prepared to join!`,
            metadata: {
              classId: cls.id,
              type: 'class-video-call',
              isClass: true,
              isSocketEvent: true,
              startsAt: sessionDate.toISOString(),
            },
            skipPopup: false,
            eventKey: alertKey,
          });

          // 2. Device Vibration on Mobile
          if (Platform.OS !== 'web') {
            try {
              Vibration.vibrate([0, 500, 200, 500]);
            } catch {}
          }

          // 3. Interactive Pop Up Alert Dialog
          showAlert(
            `⏰ Class Starts in ${minutesRemaining} Min!`,
            `Your enrolled class "${cls.title}" begins at ${formattedTime}${teacherName ? ` (hosted by ${teacherName})` : ''}.\n\nPlease get ready to join!`,
            [
              {
                text: 'Dismiss',
                style: 'cancel',
              },
              {
                text: 'Open Class',
                style: 'default',
                onPress: () => {
                  router.push(`/class/${cls.id}` as any);
                },
              },
              ...(cls.isLive || cls.hasStarted ? [{
                text: 'Join Live Call',
                style: 'default' as const,
                onPress: () => {
                  router.push(`/call/${cls.id}?mode=video` as any);
                },
              }] : []),
            ]
          );
        }
      }
    };

    checkClassReminders();
    const interval = setInterval(checkClassReminders, 15000);
    return () => clearInterval(interval);
  }, [enrollments, classes, currentUser, allUsers, addNotification, showAlert, router]);

  const activeEnrollments = useCallback(
    (classId: string) => enrollments.filter(e => e.classId === classId && e.status === 'enrolled'),
    [enrollments],
  );

  const getEnrollmentsForClass = useCallback(
    (classId: string) => enrollments.filter(e => e.classId === classId),
    [enrollments],
  );

  const isEnrolled = useCallback(
    (classId: string, studentId: string) =>
      enrollments.some(e => String(e.classId) === String(classId) && String(e.studentId) === String(studentId) && e.status === 'enrolled'),
    [enrollments],
  );

  const buildClassWithTeacher = useCallback(
    (cls: GroupClass): ClassWithTeacher => {
      const matchedUser = allUsers.find(
        u => String(u.id || (u as any)._id) === String(cls.teacherId)
      );
      const populatedTeacher = (cls as any).teacher;
      const isSelf = currentUser?.id && String(currentUser.id) === String(cls.teacherId);
      const teacher = matchedUser || populatedTeacher || (isSelf ? currentUser : {
        id: String(cls.teacherId || 'teacher'),
        name: 'Community Teacher',
        username: 'teacher',
        avatarUrl: '',
        bio: '',
        location: '',
        skillsOffered: [],
        skillsWanted: [],
        rating: 5.0,
        totalSwaps: 0,
        joinedDate: '',
        credits: 0,
      });
      const clsEnrollments = enrollments.filter(e => String(e.classId) === String(cls.id) && e.status === 'enrolled');
      return { ...cls, teacher: teacher as any, enrolledCount: clsEnrollments.length, enrollments: clsEnrollments };
    },
    [allUsers, currentUser, enrollments],
  );

  const getClassesWithTeachers = useCallback((): ClassWithTeacher[] => {
    return classes.map(buildClassWithTeacher);
  }, [classes, buildClassWithTeacher]);

  const getClassById = useCallback(
    (id: string): ClassWithTeacher | undefined => {
      const cls = classes.find(c => String(c.id) === String(id) || String((c as any)._id) === String(id));
      return cls ? buildClassWithTeacher(cls) : undefined;
    },
    [classes, buildClassWithTeacher],
  );

  const getMyTeachingClasses = useCallback((): ClassWithTeacher[] => {
    if (!currentUser) return [];
    return classes.filter(c => String(c.teacherId) === String(currentUser.id)).map(buildClassWithTeacher);
  }, [classes, currentUser, buildClassWithTeacher]);

  const getClassesByTeacher = useCallback(
    (teacherId: string): ClassWithTeacher[] => {
      return classes
        .filter(c => (String(c.teacherId) === String(teacherId) || String((c as any)._id) === String(teacherId)) && c.status === 'open')
        .map(buildClassWithTeacher);
    },
    [classes, buildClassWithTeacher],
  );

  const getMyEnrolledClasses = useCallback((): ClassWithTeacher[] => {
    if (!currentUser) return [];
    const myEnrollmentClassIds = enrollments
      .filter(e => String(e.studentId) === String(currentUser.id) && e.status !== 'cancelled')
      .map(e => String(e.classId));
    return classes
      .filter(c => myEnrollmentClassIds.includes(String(c.id)) || myEnrollmentClassIds.includes(String((c as any)._id)))
      .map(buildClassWithTeacher);
  }, [classes, enrollments, currentUser, buildClassWithTeacher]);

  const openClasses = useMemo(() => classes.filter(c => c.status === 'open'), [classes]);

  const createClass = useCallback((input: CreateClassInput): GroupClass => {
    const currentUserId = currentUser?.id ?? '1';
    const tempId = generateId('class');
    const sType = input.sessionType ?? 'single';
    const bCycle = input.billingCycle ?? 'one_time';
    const sCount = computeSessionCount(sType, input.startISO, input.endISO, input.scheduleDays);

    const cls: GroupClass = {
      id: tempId,
      teacherId: currentUserId,
      title: input.title,
      description: input.description,
      category: input.category,
      subCategory: input.subCategory || '',
      level: input.level,
      coverImageUrl: input.coverImageUrl,
      startISO: input.startISO,
      endISO: input.endISO,
      sessionType: sType,
      billingCycle: bCycle,
      sessionCount: sCount,
      scheduleDays: sType === 'weekly' ? input.scheduleDays : undefined,
      maxCapacity: input.maxCapacity,
      seatPriceCredits: input.seatPriceCredits,
      status: 'open',
      createdAt: new Date().toISOString(),
    };

    setClasses(prev => [cls, ...prev]);

    // Backend sync
    fetch(`${url}/classes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        teacherId: currentUserId,
        ...(input.skillId ? { skillId: input.skillId } : {}),
        title: input.title,
        description: input.description,
        category: input.category,
        subCategory: input.subCategory || '',
        level: input.level,
        coverImageUrl: input.coverImageUrl,
        startISO: input.startISO,
        endISO: input.endISO,
        sessionType: sType,
        billingCycle: bCycle,
        sessionCount: sCount,
        scheduleDays: sType === 'weekly' ? input.scheduleDays : undefined,
        maxCapacity: input.maxCapacity,
        seatPriceCredits: input.seatPriceCredits,
      }),
    })
      .then(async res => {
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          setClasses(prev => prev.filter(c => c.id !== tempId));
          console.error('[ClassesProvider] Create class rejected:', data?.error || res.status);
          return;
        }
        if (data && (data.id || data._id)) {
          const created: GroupClass = { ...cls, id: data.id || data._id };
          setClasses(prev => prev.map(c => c.id === tempId ? created : c));
        }
      })
      .catch(err => console.error('[ClassesProvider] Create class API error:', err));

    addNotification({
      title: 'Class created',
      body: `Your class "${input.title}" is now live and accepting enrollments.`,
      category: 'class',
    });
    return cls;
  }, [currentUser, addNotification]);

  const { isBlocked } = useSafety();

  const enrollInClass = useCallback((classId: string): { success: boolean; error?: string } => {
    if (!currentUser) return { success: false, error: 'User not authenticated' };
    const cls = classes.find(c => String(c.id) === String(classId) || String((c as any)._id) === String(classId));
    if (!cls) return { success: false, error: 'Class not found' };
    if (cls.status !== 'open') return { success: false, error: 'Class is no longer open' };

    const teacherId = cls.teacherId ? String(cls.teacherId) : '';
    if (teacherId && isBlocked(teacherId)) {
      return { success: false, error: 'You cannot enroll in a class hosted by a user you have blocked.' };
    }

    if (isEnrolled(classId, currentUser.id)) {
      return { success: false, error: 'You are already enrolled' };
    }

    const enrolledCount = activeEnrollments(classId).length;
    if (enrolledCount >= cls.maxCapacity) {
      return { success: false, error: 'Class is full' };
    }

    const cost = getClassEnrollmentCost(cls.seatPriceCredits, currentUser);
    if (cost > 0) {
      if (currentUser.credits < cost) {
        return { success: false, error: 'Not enough credits' };
      }
      spendCredits(cost);
    }

    const enr: ClassEnrollment = {
      id: generateId('enr'),
      classId: cls.id,
      studentId: currentUser.id,
      enrolledAt: new Date().toISOString(),
      status: 'enrolled',
    };
    setEnrollments(prev => [...prev, enr]);

    // 📊 Track course purchase in Firebase Analytics
    logCoursePurchase(cls.id, cost, 'INR');

    // Backend sync
    fetch(`${url}/classes/${cls.id}/enroll`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentId: currentUser.id }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          console.warn('[ClassesProvider] Enroll error from backend:', data);
          // Rollback enrollment
          setEnrollments((prev) => prev.filter((e) => e.id !== enr.id));
          if (cost > 0 && earnCredits) {
            earnCredits(cost);
          }
        } else {
          if (loadUser) loadUser();
          if (refreshUserEarnings) refreshUserEarnings(currentUser.id);
        }
      })
      .catch(err => console.error('[ClassesProvider] Enroll API error:', err));

    // Notify user / teacher
    if (String(cls.teacherId) === String(currentUser.id)) {
      addNotification({
        title: 'New enrollment',
        body: `${currentUser.name} enrolled in your class "${cls.title}"`,
        category: 'class',
      });
    } else {
      addNotification({
        title: 'Enrolled in class',
        body: `You enrolled in "${cls.title}"`,
        category: 'class',
      });
    }

    return { success: true };
  }, [classes, isEnrolled, isBlocked, currentUser, activeEnrollments, spendCredits, earnCredits, addNotification, loadUser, refreshUserEarnings]);

  const cancelEnrollment = useCallback((classId: string): { success: boolean; error?: string } => {
    if (!currentUser) return { success: false, error: 'Not authenticated' };
    const cls = classes.find(c => String(c.id) === String(classId) || String((c as any)._id) === String(classId));
    if (!cls) return { success: false, error: 'Class not found' };

    if ((cls as any).hasStarted || (cls as any).isLive || (cls as any).startedAt) {
      return { success: false, error: 'Cannot cancel enrollment. The class has already started.' };
    }

    setEnrollments(prev =>
      prev.map(e =>
        String(e.classId) === String(classId) && String(e.studentId) === String(currentUser.id) && e.status === 'enrolled'
          ? { ...e, status: 'cancelled' as const }
          : e,
      ),
    );

    const cost = getClassEnrollmentCost(cls.seatPriceCredits, currentUser);
    if (cost > 0) {
      earnCredits(cost);
    }

    // Backend sync
    fetch(`${url}/classes/${cls.id}/cancel-enrollment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentId: currentUser.id }),
    })
      .then(() => {
        if (loadUser) loadUser();
        if (refreshUserEarnings) refreshUserEarnings(currentUser.id);
      })
      .catch(err => console.error('[ClassesProvider] Cancel enrollment API error:', err));

    addNotification({
      title: 'Enrollment cancelled',
      body: `You cancelled enrollment in "${cls.title}". ${cost > 0 ? `${cost} credits refunded.` : ''}`,
      category: 'class',
    });

    return { success: true };
  }, [classes, currentUser, earnCredits, addNotification, loadUser, refreshUserEarnings]);

  const completeClass = useCallback((classId: string) => {
    if (!currentUser) return;
    const cls = classes.find(c => String(c.id) === String(classId) || String((c as any)._id) === String(classId));
    if (!cls || cls.status !== 'open') return;

    const active = activeEnrollments(classId);
    const enrolledCount = active.length;

    setClasses(prev =>
      prev.map(c => String(c.id) === String(classId) ? { ...c, status: 'completed' as ClassStatus } : c),
    );
    setEnrollments(prev =>
      prev.map(e =>
        String(e.classId) === String(classId) && e.status === 'enrolled'
          ? { ...e, status: 'attended' as const }
          : e,
      ),
    );

    // Process teacher earnings locally
    const teacherEarned = getClassTeacherEarnings(cls.seatPriceCredits, enrolledCount);
    if (String(cls.teacherId) === String(currentUser.id)) {
      earnCredits(teacherEarned);
    }

    // Award learner bonus locally if current user is student
    active.forEach(enr => {
      if (String(enr.studentId) === String(currentUser.id)) {
        earnCredits(10);
      }
    });

    // Backend sync
    fetch(`${url}/classes/${cls.id}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ teacherId: currentUser.id }),
    })
      .then(() => {
        if (loadUser) loadUser();
        if (refreshUserEarnings) refreshUserEarnings(currentUser.id);
      })
      .catch(err => console.error('[ClassesProvider] Complete class API error:', err));

    addNotification({
      title: 'Class completed',
      body: `"${cls.title}" marked complete. ${enrolledCount} student${enrolledCount === 1 ? '' : 's'} attended. You earned ${teacherEarned} credits.`,
      category: 'class',
    });
  }, [classes, activeEnrollments, currentUser, earnCredits, addNotification, loadUser, refreshUserEarnings]);

  const cancelClass = useCallback((classId: string) => {
    const targetId = String(classId);
    const cls = classes.find(c => String(c.id) === targetId || String((c as any)._id) === targetId);
    if (!cls || cls.status !== 'open') return;

    const active = activeEnrollments(classId);

    setClasses(prev =>
      prev.map(c => (String(c.id) === targetId || String((c as any)._id) === targetId) ? { ...c, status: 'cancelled' as ClassStatus } : c),
    );
    setEnrollments(prev =>
      prev.map(e =>
        String(e.classId) === targetId && e.status === 'enrolled'
          ? { ...e, status: 'cancelled' as const }
          : e,
      ),
    );

    // Refund all enrolled students
    const cost = getClassEnrollmentCost(cls.seatPriceCredits);
    active.forEach(enr => {
      if (currentUser && String(enr.studentId) === String(currentUser.id) && cost > 0) {
        earnCredits(cost);
      }
    });

    // Backend sync
    const apiClassId = (cls as any)._id || cls.id;
    fetch(`${url}/classes/${apiClassId}/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    })
      .then(res => res.json())
      .then(() => {
        if (loadUser) void loadUser();
        if (currentUser && refreshUserEarnings) void refreshUserEarnings(currentUser.id);
        void fetchClassesFromBackend();
      })
      .catch(err => console.error('[ClassesProvider] Cancel class API error:', err));

    addNotification({
      title: 'Class cancelled',
      body: `"${cls.title}" has been cancelled. ${active.length} student${active.length === 1 ? '' : 's'} refunded.`,
      category: 'class',
    });
  }, [classes, activeEnrollments, currentUser, earnCredits, addNotification, loadUser, refreshUserEarnings, fetchClassesFromBackend]);

  const deleteClass = useCallback(async (classId: string): Promise<{ success: boolean; error?: string }> => {
    const targetId = String(classId);
    const cls = classes.find(c => String(c.id) === targetId || String((c as any)._id) === targetId);
    if (!cls) {
      return { success: false, error: 'Class not found.' };
    }

    const isCancelled = cls.status === 'cancelled';
    const active = activeEnrollments(classId);
    if (!isCancelled && (active.length > 0 || ((cls as any).enrolledCount || 0) > 0)) {
      return { success: false, error: 'Cannot delete a class that has enrolled students.' };
    }

    try {
      let authToken: string | null = null;
      try {
        authToken = await AsyncStorage.getItem('@skillswap/auth_token');
      } catch {
        authToken = null;
      }

      const apiClassId = (cls as any)._id || cls.id;
      const teacherId = currentUser?.id ? `?teacherId=${encodeURIComponent(String(currentUser.id))}` : '';
      const res = await fetch(`${url}/classes/${apiClassId}${teacherId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({ teacherId: currentUser?.id }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { success: false, error: data?.error || data?.message || 'Failed to delete class.' };
      }

      setClasses(prev =>
        prev.filter(c => String(c.id) !== targetId && String((c as any)._id) !== targetId),
      );
      setEnrollments(prev => prev.filter(e => String(e.classId) !== targetId));
      void fetchClassesFromBackend(true);

      addNotification({
        title: 'Class deleted',
        body: `"${cls.title}" has been deleted.`,
        category: 'class',
      });

      return { success: true };
    } catch (err: any) {
      console.error('[ClassesProvider] Delete class API error:', err);
      return { success: false, error: err?.message || 'Network error while deleting class.' };
    }
  }, [classes, activeEnrollments, currentUser?.id, fetchClassesFromBackend, addNotification]);

  const refreshClasses = useCallback(() => fetchClassesFromBackend(true), [fetchClassesFromBackend]);

  const value: ClassesContextValue = useMemo(() => ({
    classes,
    enrollments,
    openClasses,
    getClassesWithTeachers,
    getClassById,
    getMyTeachingClasses,
    getClassesByTeacher,
    getMyEnrolledClasses,
    getEnrollmentsForClass,
    isEnrolled,
    createClass,
    enrollInClass,
    cancelEnrollment,
    completeClass,
    cancelClass,
    deleteClass,
    refreshClasses,
    getNextSessionDate: getNextClassSessionDate,
  }), [
    classes, enrollments, openClasses, getClassesWithTeachers, getClassById,
    getMyTeachingClasses, getClassesByTeacher, getMyEnrolledClasses, getEnrollmentsForClass, isEnrolled,
    createClass, enrollInClass, cancelEnrollment, completeClass, cancelClass, deleteClass, refreshClasses,
  ]);

  return value;
});
