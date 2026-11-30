import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Animated, Platform } from 'react-native';
import { WebView } from 'react-native-webview';
import * as SplashScreen from 'expo-splash-screen';
import { SPLASH_HTML } from '@/constants/splashHtml';

export default function AppSplashScreen() {
  const [isVisible, setIsVisible] = useState(true);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const isDismissedRef = useRef(false);

  const dismissSplash = () => {
    if (isDismissedRef.current) return;
    isDismissedRef.current = true;

    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 350,
      useNativeDriver: true,
    }).start(() => {
      setIsVisible(false);
    });
  };

  useEffect(() => {
    // Safety fallback: auto-dismiss after 4.5 seconds maximum if webview does not report
    const fallbackTimer = setTimeout(() => {
      dismissSplash();
    }, 4500);

    return () => clearTimeout(fallbackTimer);
  }, []);

  const handleMessage = (event: any) => {
    const data = event?.nativeEvent?.data;
    if (data === 'splash_done') {
      dismissSplash();
    }
  };

  const handleLoadEnd = () => {
    // Once webview is rendered, hide native static OS splash
    try {
      SplashScreen.hideAsync().catch(() => {});
    } catch {}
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
      pointerEvents={isDismissedRef.current ? 'none' : 'auto'}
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
