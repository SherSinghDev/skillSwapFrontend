import React, { useState, useEffect, useCallback } from 'react';
import { Image, ImageProps, StyleProp, ImageStyle } from 'react-native';
import { resolveImageUrl, MOCK_USER_AVATAR, DEFAULT_MOCK_AVATAR } from '@/lib/resolveImageUrl';

export { MOCK_USER_AVATAR, DEFAULT_MOCK_AVATAR };

// Generic SVG avatar data URI in case network is offline or remote CDN is unreachable
const FALLBACK_SVG_AVATAR = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 128 128' width='128' height='128'><circle cx='64' cy='64' r='64' fill='%23E2E8F0'/><path d='M64 28a24 24 0 100 48 24 24 0 000-48zm0 56c-26.7 0-48 16-48 36v8h96v-8c0-20-21.3-36-48-36z' fill='%2394A3B8'/></svg>";

export interface UserAvatarProps extends Omit<ImageProps, 'source'> {
  uri?: string | null;
  source?: ImageProps['source'];
  fallbackUri?: string;
  style?: StyleProp<ImageStyle>;
}

/**
 * Universal UserAvatar component.
 * Displays user avatar with automatic resolution.
 * If user image is not provided, is null/undefined, or fails to load (onError),
 * it automatically falls back to the mock user image.
 */
export function UserAvatar({
  uri,
  source,
  fallbackUri = MOCK_USER_AVATAR,
  style,
  onError,
  ...rest
}: UserAvatarProps) {
  const computeInitial = useCallback((): string => {
    if (typeof uri === 'string') {
      return resolveImageUrl(uri, fallbackUri) || fallbackUri;
    }
    if (source && typeof source === 'object' && 'uri' in source && (source as any).uri) {
      return resolveImageUrl((source as any).uri, fallbackUri) || fallbackUri;
    }
    return fallbackUri;
  }, [uri, source, fallbackUri]);

  const [imgSrc, setImgSrc] = useState<string>(computeInitial);

  useEffect(() => {
    setImgSrc(computeInitial());
  }, [computeInitial]);

  const handleError = useCallback((e: any) => {
    if (imgSrc !== fallbackUri) {
      setImgSrc(fallbackUri);
    } else if (imgSrc !== FALLBACK_SVG_AVATAR) {
      setImgSrc(FALLBACK_SVG_AVATAR);
    }
    onError?.(e);
  }, [imgSrc, fallbackUri, onError]);

  return (
    <Image
      {...rest}
      source={{ uri: imgSrc }}
      defaultSource={{ uri: fallbackUri }}
      style={style}
      onError={handleError}
    />
  );
}

export default UserAvatar;
