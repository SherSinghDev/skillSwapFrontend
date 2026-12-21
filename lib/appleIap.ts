import { Platform } from 'react-native';
import url from '@/constants/backurl';

export const APPLE_CREDIT_PRODUCT_IDS: Record<string, string> = {
  starter: 'com.leteski.community.credits.starter',
  basic: 'com.leteski.community.credits.basic',
  popular: 'com.leteski.community.credits.popular',
  pro: 'com.leteski.community.credits.pro',
  premium: 'com.leteski.community.credits.premium',
  ultimate: 'com.leteski.community.credits.ultimate',
};

export const APPLE_SUBSCRIPTION_PRODUCT_IDS: Record<'monthly' | 'quarterly' | 'yearly', string> = {
  monthly: 'com.leteski.community.premium.monthly',
  quarterly: 'com.leteski.community.premium.quarterly',
  yearly: 'com.leteski.community.premium.yearly',
};

function getRniap(): any {
  if (Platform.OS !== 'ios') return null;
  try {
    return require('react-native-iap');
  } catch (err) {
    console.warn('[AppleIAP] Failed to load react-native-iap:', err);
    return null;
  }
}

export async function initAppleIap(): Promise<boolean> {
  const RNIap = getRniap();
  if (!RNIap) return false;
  try {
    await RNIap.initConnection();
    return true;
  } catch (err) {
    console.warn('[AppleIAP] initConnection error:', err);
    return false;
  }
}

export async function endAppleIap(): Promise<void> {
  const RNIap = getRniap();
  if (!RNIap) return;
  try {
    await RNIap.endConnection();
  } catch {}
}

export async function fetchAppleStoreProducts(): Promise<Record<string, { localizedPrice: string; title: string }>> {
  const RNIap = getRniap();
  if (!RNIap) return {};
  const map: Record<string, { localizedPrice: string; title: string }> = {};
  try {
    const creditSkus = Object.values(APPLE_CREDIT_PRODUCT_IDS);
    const subSkus = Object.values(APPLE_SUBSCRIPTION_PRODUCT_IDS);

    const [products, subs] = await Promise.all([
      RNIap.getProducts({ skus: creditSkus }).catch(() => []),
      RNIap.getSubscriptions({ skus: subSkus }).catch(() => []),
    ]);

    for (const p of [...(products || []), ...(subs || [])]) {
      if (p?.productId) {
        map[p.productId] = {
          localizedPrice: p.localizedPrice || '',
          title: p.title || '',
        };
      }
    }
  } catch (err) {
    console.warn('[AppleIAP] fetchAppleStoreProducts error:', err);
  }
  return map;
}

export async function verifyAndFinishApplePurchase({
  purchase,
  userId,
}: {
  purchase: any;
  userId: string;
}): Promise<{ success: boolean; credits?: number; premiumTier?: string; message?: string }> {
  const RNIap = getRniap();
  const productId = purchase?.productId;
  const transactionId =
    purchase?.transactionId || purchase?.originalTransactionIdentifierIOS || `tx_${Date.now()}`;
  const transactionReceipt = purchase?.transactionReceipt || '';

  const res = await fetch(`${url}/payments/apple-iap/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userId,
      productId,
      transactionId,
      transactionReceipt,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Apple purchase verification failed');
  }

  if (RNIap) {
    const isConsumable = Object.values(APPLE_CREDIT_PRODUCT_IDS).includes(productId);
    try {
      await RNIap.finishTransaction({ purchase, isConsumable });
    } catch (finishErr) {
      console.warn('[AppleIAP] finishTransaction warning:', finishErr);
    }
  }

  return data;
}

export async function requestApplePurchase({
  sku,
  isSubscription,
}: {
  sku: string;
  isSubscription: boolean;
}): Promise<any> {
  const RNIap = getRniap();
  if (!RNIap) {
    throw new Error('Apple In-App Purchase is only available on iOS devices.');
  }
  if (isSubscription) {
    return RNIap.requestSubscription({ sku });
  }
  return RNIap.requestPurchase({ sku });
}

export async function restoreApplePurchases(userId: string): Promise<{ restoredCount: number }> {
  const RNIap = getRniap();
  if (!RNIap) {
    throw new Error('Restore Purchases is only available on iOS.');
  }
  const available = await RNIap.getAvailablePurchases();
  const res = await fetch(`${url}/payments/apple-iap/restore`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userId,
      purchases: (available || []).map((p: any) => ({
        productId: p.productId,
        transactionId: p.transactionId || p.originalTransactionIdentifierIOS,
        transactionReceipt: p.transactionReceipt || '',
      })),
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Could not restore purchases');
  }
  return { restoredCount: data.restoredCount || 0 };
}
