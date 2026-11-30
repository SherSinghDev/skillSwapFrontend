import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { SPLASH_HTML } from '@/constants/splashHtml';

export default function AppSplashScreen() {
  const [isVisible, setIsVisible] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        const seen = window.sessionStorage.getItem('leteski_splash_seen');
        return !seen;
      } catch {
        return false;
      }
    }
    return false;
  });

  const [opacity, setOpacity] = useState(1);
  const isDismissedRef = useRef(false);

  const dismissSplash = () => {
    if (isDismissedRef.current) return;
    isDismissedRef.current = true;
    setOpacity(0);
    setTimeout(() => {
      setIsVisible(false);
      try {
        if (typeof window !== 'undefined' && window.sessionStorage) {
          window.sessionStorage.setItem('leteski_splash_seen', '1');
        }
      } catch {}
    }, 400);
  };

  useEffect(() => {
    if (!isVisible) return;

    const handleMessage = (e: MessageEvent) => {
      if (e.data === 'splash_done') {
        dismissSplash();
      }
    };

    window.addEventListener('message', handleMessage);

    // Fallback: auto dismiss after 3.8 seconds maximum
    const timer = setTimeout(dismissSplash, 3800);

    return () => {
      window.removeEventListener('message', handleMessage);
      clearTimeout(timer);
    };
  }, [isVisible]);

  if (!isVisible) {
    return null;
  }

  return (
    <View
      style={[
        styles.overlay,
        {
          opacity,
          pointerEvents: isDismissedRef.current ? 'none' : 'auto',
          // @ts-ignore Web-only CSS transition
          transition: 'opacity 0.4s ease-out',
        },
      ]}
    >
      <iframe
        srcDoc={SPLASH_HTML}
        title="Leteski Splash"
        style={{
          width: '100%',
          height: '100%',
          border: 'none',
          backgroundColor: '#17136b',
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'fixed' as any,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    zIndex: 999999,
    backgroundColor: '#17136b',
  },
});
