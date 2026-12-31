import React from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

export function RootContainer({ children, style }: { children: React.ReactNode; style?: any }) {
  return <GestureHandlerRootView style={style}>{children}</GestureHandlerRootView>;
}
