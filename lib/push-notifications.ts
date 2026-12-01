import { useState, useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';

const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

let Notifications: any = null;
if (Platform.OS !== 'web') {
  try {
    Notifications = require('expo-notifications');
  } catch (error) {
    console.warn('[PushNotifications] Failed to load expo-notifications:', error);
  }
}

if (Notifications) {
  Notifications.setNotificationHandler({
    handleNotification: async (notification: any) => {
      const isRemotePush = notification?.request?.trigger?.type === 'push';
      // In foreground, Socket.IO already delivers real-time banners/alerts + local notification.
      // Suppress duplicate OS alert for remote pushes only when app is actively in foreground.
      if (isRemotePush && AppState.currentState === 'active') {
        return {
          shouldShowAlert: false,
          shouldPlaySound: false,
          shouldSetBadge: true,
          shouldShowBanner: false,
          shouldShowList: false,
        };
      }
      return {
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
      };
    },
  });
}

export interface UsePushNotificationsOptions {
  shouldRegister?: boolean;
  onNotificationTap?: (data: Record<string, any>) => void;
}

export function usePushNotifications(options?: UsePushNotificationsOptions) {
  const shouldRegister = Boolean(options?.shouldRegister);
  const [expoPushToken, setExpoPushToken] = useState<string>('');
  const [notification, setNotification] = useState<any>(null);
  const notificationListener = useRef<any>(undefined);
  const responseListener = useRef<any>(undefined);
  const onTapRef = useRef(options?.onNotificationTap);
  const handledResponseIdRef = useRef<string | null>(null);

  useEffect(() => {
    onTapRef.current = options?.onNotificationTap;
  }, [options?.onNotificationTap]);

  useEffect(() => {
    if (Platform.OS === 'web' || !Notifications) {
      return;
    }

    const handleResponse = (response: any) => {
      const id = response?.notification?.request?.identifier || null;
      if (id && handledResponseIdRef.current === id) return;
      if (id) handledResponseIdRef.current = id;

      const data = response?.notification?.request?.content?.data;
      if (data && typeof data === 'object' && onTapRef.current) {
        onTapRef.current(data as Record<string, any>);
      }
    };

    notificationListener.current = Notifications.addNotificationReceivedListener((incoming: any) => {
      setNotification(incoming);
    });

    responseListener.current = Notifications.addNotificationResponseReceivedListener((response: any) => {
      handleResponse(response);
    });

    // Check if app was launched from a closed/killed state by tapping a notification
    if (typeof Notifications.getLastNotificationResponseAsync === 'function') {
      Notifications.getLastNotificationResponseAsync()
        .then((lastResponse: any) => {
          if (lastResponse) {
            handleResponse(lastResponse);
          }
        })
        .catch(() => {});
    }

    return () => {
      if (notificationListener.current) {
        notificationListener.current.remove();
      }
      if (responseListener.current) {
        responseListener.current.remove();
      }
    };
  }, []);

  // Register device Expo Push Token once authenticated user has completed onboarding
  useEffect(() => {
    if (Platform.OS === 'web' || !Notifications || !shouldRegister) {
      return;
    }

    let cancelled = false;
    registerForPushNotificationsAsync()
      .then((token) => {
        if (!cancelled && token) {
          setExpoPushToken(token);
        }
      })
      .catch((err) => {
        console.warn('[PushNotifications] Registration error:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [shouldRegister]);

  const appMountTimeRef = useRef<number>(Date.now());

  const schedulePushNotification = async (title: string, body: string, data?: Record<string, unknown>, trigger?: any) => {
    // Ignore any notification schedule calls during initial startup/mount
    if (Date.now() - appMountTimeRef.current < 5000) {
      return;
    }

    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        const handleNotificationClick = function (this: Notification) {
          window.focus();
          if (data?.swapId) {
            window.location.href = `/#/swaps/${data.swapId}`;
          } else if (data?.userId) {
            window.location.href = `/#/profile/${data.userId}`;
          }
          this.close();
        };

        if (Notification.permission === 'granted') {
          const n = new Notification(title, { body, data: data as any });
          n.onclick = handleNotificationClick;
        }
      }
      return;
    }

    if (!Notifications) {
      return;
    }

    try {
      const isCall = data?.type === 'video-call' || data?.type === 'class-video-call';
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          data: data ?? {},
          sound: true,
          channelId: isCall ? 'calls' : 'default',
        },
        trigger: trigger !== undefined ? trigger : null,
      });
    } catch (error) {
      console.error('[PushNotifications] Failed to schedule notification:', error);
    }
  };

  return {
    expoPushToken,
    notification,
    schedulePushNotification,
  };
}

export async function registerForPushNotificationsAsync(): Promise<string | undefined> {
  if (Platform.OS === 'web' || !Notifications) return undefined;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'General Notifications',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#38BDF8',
    });

    await Notifications.setNotificationChannelAsync('calls', {
      name: 'Incoming Video Calls & Live Classes',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 400, 250, 400],
      lightColor: '#6366F1',
      sound: 'default',
    });
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: true,
        allowSound: true,
      },
    });
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    console.log('[PushNotifications] Notification permission not granted');
    return undefined;
  }

  if (!Device.isDevice && isExpoGo) {
    console.log('[PushNotifications] Must use physical device for Push Notifications in Expo Go');
    return undefined;
  }

  try {
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId;
    const tokenRes = projectId
      ? await Notifications.getExpoPushTokenAsync({ projectId })
      : await Notifications.getExpoPushTokenAsync();
    console.log('[PushNotifications] Obtained Expo push token');
    return tokenRes?.data;
  } catch (error) {
    console.warn('[PushNotifications] Failed to get Expo push token:', error);
    return undefined;
  }
}
