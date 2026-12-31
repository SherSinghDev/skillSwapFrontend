import React from 'react';
import { View } from 'react-native';

export function RootContainer({ children, style }: { children: React.ReactNode; style?: any }) {
  return <View style={style}>{children}</View>;
}
