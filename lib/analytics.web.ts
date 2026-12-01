/**
 * Web-optimized analytics implementation.
 * Completely eliminates @react-native-firebase/analytics from the web bundle,
 * saving hundreds of KB of unused JS and preventing main-thread bloat.
 */

export async function logEvent(eventName: string, params?: Record<string, any>): Promise<void> {
  if (__DEV__) {
    console.log(`[Analytics:Web] 📊 Event "${eventName}":`, params || {});
  }
  if (typeof window !== 'undefined' && (window as any).gtag) {
    try {
      (window as any).gtag('event', eventName, params);
    } catch {}
  }
}

export async function logScreenView(screenName: string, screenClass?: string): Promise<void> {
  if (__DEV__) {
    console.log(`[Analytics:Web] 📱 Screen View: "${screenName}"`);
  }
  if (typeof window !== 'undefined' && (window as any).gtag) {
    try {
      (window as any).gtag('event', 'page_view', {
        page_title: screenName,
        page_location: window.location.href,
        page_path: window.location.pathname,
      });
    } catch {}
  }
}

export async function setUserId(userId: string | null): Promise<void> {
  if (__DEV__) {
    console.log(`[Analytics:Web] 👤 Set User ID:`, userId);
  }
  if (typeof window !== 'undefined' && (window as any).gtag && userId) {
    try {
      (window as any).gtag('set', { user_id: userId });
    } catch {}
  }
}

export async function setUserProperty(name: string, value: string | null): Promise<void> {
  if (typeof window !== 'undefined' && (window as any).gtag && value) {
    try {
      (window as any).gtag('set', 'user_properties', { [name]: value });
    } catch {}
  }
}

export async function logLogin(method: string): Promise<void> {
  await logEvent('login', { method });
}

export async function logSignUp(method: string): Promise<void> {
  await logEvent('sign_up', { method });
}

export async function logClassView(classId: string, title?: string, teacherName?: string, category?: string): Promise<void> {
  await logEvent('view_item', {
    item_id: classId,
    item_name: title,
    item_category: category,
    teacher: teacherName,
  });
}

export async function logClassBooking(classId: string, title?: string, price?: number): Promise<void> {
  await logEvent('purchase', {
    item_id: classId,
    item_name: title,
    value: price || 0,
    currency: 'INR',
  });
}

export async function logSwapRequest(toUserId: string, offeredSkill?: string, wantedSkill?: string): Promise<void> {
  await logEvent('swap_request_sent', {
    to_user_id: toUserId,
    offered_skill: offeredSkill,
    wanted_skill: wantedSkill,
  });
}

export async function logSearch(searchTerm: string, category?: string): Promise<void> {
  await logEvent('search', {
    search_term: searchTerm,
    category: category || 'all',
  });
}

export async function logCourseView(courseId: string, courseName: string): Promise<void> {
  await logEvent('course_view', {
    course_id: String(courseId),
    course_name: String(courseName),
  });
}

export async function logCoursePurchase(courseId: string, value: number, currency: string = 'INR'): Promise<void> {
  await logEvent('course_purchase', {
    course_id: String(courseId),
    value: Number(value),
    currency: currency || 'INR',
  });
}

export async function logSkillSwapRequest(skillOffered: string, skillWanted: string): Promise<void> {
  await logEvent('skill_swap_request', {
    skill_offered: String(skillOffered),
    skill_wanted: String(skillWanted),
  });
}

export async function setAnalyticsCollectionEnabled(_enabled: boolean): Promise<void> {
  // No-op on web unless gtag consent mode is configured
}

export function analytics() {
  return {
    logEvent,
    logScreenView,
    setUserId,
    setUserProperty,
    logLogin,
    logSignUp,
    logCourseView,
    logCoursePurchase,
    logSkillSwapRequest,
    logClassView,
    logClassBooking,
    logSwapRequest,
    logSearch,
    setAnalyticsCollectionEnabled,
  };
}

export default analytics;
