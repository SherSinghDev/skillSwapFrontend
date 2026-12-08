import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Animated } from 'react-native';
import { WebView } from 'react-native-webview';
import * as SplashScreen from 'expo-splash-screen';
import { SPLASH_HTML } from '@/constants/splashHtml';

export default function AppSplashScreen() {
  const [isVisible, setIsVisible] = useState(true);
  const [isDismissing, setIsDismissing] = useState(false);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const isDismissedRef = useRef(false);
  const postLoadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissSplash = () => {
    if (isDismissedRef.current) return;
    isDismissedRef.current = true;
    setIsDismissing(true);

    if (postLoadTimerRef.current) clearTimeout(postLoadTimerRef.current);
    if (safetyTimerRef.current) clearTimeout(safetyTimerRef.current);

    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 350,
      useNativeDriver: true,
    }).start(() => {
      setIsVisible(false);
    });
  };

  useEffect(() => {
    try {
      SplashScreen.hideAsync().catch(() => {});
    } catch {}

    // Hard safety fallback in case WebView never triggers onLoadEnd or splash_done
    safetyTimerRef.current = setTimeout(() => {
      try {
        SplashScreen.hideAsync().catch(() => {});
      } catch {}
      dismissSplash();
    }, 8000);

    return () => {
      if (postLoadTimerRef.current) clearTimeout(postLoadTimerRef.current);
      if (safetyTimerRef.current) clearTimeout(safetyTimerRef.current);
    };
  }, []);

  const handleMessage = (event: any) => {
    const data = event?.nativeEvent?.data;
    if (data === 'splash_done') {
      dismissSplash();
    }
  };

  const handleLoadEnd = () => {
    // Wait one frame so WebView's #17136b background + SVG is painted before hiding native OS splash
    requestAnimationFrame(() => {
      try {
        SplashScreen.hideAsync().catch(() => {});
      } catch {}
    });

    // Start the post-load fallback timer only after WebView actually renders
    if (!postLoadTimerRef.current && !isDismissedRef.current) {
      postLoadTimerRef.current = setTimeout(() => {
        dismissSplash();
      }, 5400);
    }
  };

  if (!isVisible) {
    return null;
  }

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity: fadeAnim,
        },
      ]}
      pointerEvents={isDismissing ? 'none' : 'auto'}
    >
      <WebView
        originWhitelist={['*']}
        source={{ html: SPLASH_HTML }}
        style={styles.webview}
        onMessage={handleMessage}
        onLoadEnd={handleLoadEnd}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    zIndex: 999999,
    backgroundColor: '#17136b',
  },
  webview: {
    flex: 1,
    backgroundColor: '#17136b',
  },
});
