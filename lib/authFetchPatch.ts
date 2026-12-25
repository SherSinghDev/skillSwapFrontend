import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import url from '@/constants/backurl';

const AUTH_TOKEN_KEY = '@skillswap/auth_token';
const ADMIN_TOKEN_KEY = '@skillswap/admin_token';

const ADMIN_PATH_PREFIXES = [
  '/admin',
  '/api/admin',
  '/reports',
  '/earnings/admin',
  '/verifications/intro-videos',
  '/promotions/admin',
];

function isAdminEndpoint(pathname: string): boolean {
  return ADMIN_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix)) ||
    pathname.includes('/certifications/') && (pathname.endsWith('/approve') || pathname.endsWith('/reject')) ||
    pathname.includes('/certificate/approve') ||
    pathname.includes('/certificate/reject');
}

async function getStoredToken(preferAdmin: boolean): Promise<string | null> {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
    const primary = window.localStorage.getItem(preferAdmin ? ADMIN_TOKEN_KEY : AUTH_TOKEN_KEY);
    if (primary) return primary;
    const secondary = window.localStorage.getItem(preferAdmin ? AUTH_TOKEN_KEY : ADMIN_TOKEN_KEY);
    return secondary || null;
  }
  const primary = await AsyncStorage.getItem(preferAdmin ? ADMIN_TOKEN_KEY : AUTH_TOKEN_KEY).catch(() => null);
  if (primary) return primary;
  const secondary = await AsyncStorage.getItem(preferAdmin ? AUTH_TOKEN_KEY : ADMIN_TOKEN_KEY).catch(() => null);
  return secondary || null;
}

const g = globalThis as any;
if (!g.__leteskiAuthFetchPatched && typeof g.fetch === 'function') {
  g.__leteskiAuthFetchPatched = true;
  const originalFetch = g.fetch.bind(globalThis);

  g.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    try {
      const targetUrl =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.toString()
            : input && typeof (input as any).url === 'string'
              ? (input as any).url
              : '';

      if (targetUrl && url && targetUrl.startsWith(url)) {
        const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
        if (!headers.has('Authorization') && !headers.has('authorization')) {
          let pathname = '';
          try {
            pathname = new URL(targetUrl).pathname;
          } catch {
            pathname = targetUrl.slice(url.length);
          }
          const token = await getStoredToken(isAdminEndpoint(pathname));
          if (token) {
            headers.set('Authorization', `Bearer ${token}`);
          }
        }
        return originalFetch(input, { ...(init || {}), headers });
      }
    } catch {
      // Fallback to unmodified fetch on any unexpected URL/header error
    }
    return originalFetch(input, init);
  };
}
