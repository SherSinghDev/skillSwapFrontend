import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  Megaphone,
  MousePointerClick,
  Pause,
  Play,
  RefreshCw,
  XCircle,
} from 'lucide-react-native';
import url from '@/constants/backurl';
import { useSocket } from '@/providers/socket';

type FilterTab = 'all' | 'live' | 'paused' | 'refund_queue' | 'cancelled' | 'expired';

export default function AdminPromotionsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { socket } = useSocket();
  const { width: windowWidth } = useWindowDimensions();
  const isDesktop = windowWidth >= 768;

  const [promotions, setPromotions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<FilterTab>('all');

  const [actionModal, setActionModal] = useState<{
    visible: boolean;
    promoId: string;
    action: 'pause' | 'resume' | 'cancel' | 'resolve_refund';
    title: string;
  }>({ visible: false, promoId: '', action: 'pause', title: '' });
  const [reasonInput, setReasonInput] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchAll = useCallback(async () => {
    try {
      const res = await fetch(`${url}/promotions/admin/all`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.promotions)) setPromotions(data.promotions);
      }
    } catch {} finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    if (!socket) return;
    const handlePromoUpdate = () => {
      fetchAll();
    };
    socket.on('promotion_updated', handlePromoUpdate);
    return () => {
      socket.off('promotion_updated', handlePromoUpdate);
    };
  }, [socket, fetchAll]);

  const filtered = useMemo(() => {
    if (filter === 'all') return promotions;
    if (filter === 'refund_queue') return promotions.filter((p) => p.refundReviewQueued);
    return promotions.filter((p) => p.status === filter);
  }, [promotions, filter]);

  const stats = useMemo(() => {
    const live = promotions.filter((p) => p.status === 'live').length;
    const paused = promotions.filter((p) => p.status === 'paused').length;
    const refundQueue = promotions.filter((p) => p.refundReviewQueued).length;
    const totalRevenueInr = promotions
      .filter((p) => p.status !== 'pending')
      .reduce((sum, p) => sum + Number(p.amountInr || 0), 0);
    return { live, paused, refundQueue, totalRevenueInr };
  }, [promotions]);

  const openActionModal = (promo: any, action: 'pause' | 'resume' | 'cancel' | 'resolve_refund') => {
    setReasonInput('');
    setActionModal({
      visible: true,
      promoId: String(promo._id),
      action,
      title: `${action.replace('_', ' ').toUpperCase()} — ${promo.targetTitle || promo.targetType}`,
    });
  };

  const submitAdminAction = async () => {
    if ((actionModal.action === 'pause' || actionModal.action === 'cancel') && !reasonInput.trim()) {
      if (Platform.OS === 'web') window.alert('Please enter a reason.');
      else Alert.alert('Reason required', 'Please enter a reason for this action.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`${url}/promotions/${actionModal.promoId}/admin`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: actionModal.action,
          reason: reasonInput.trim(),
          adminName: 'Admin',
        }),
      });
      if (res.ok) {
        setActionModal((prev) => ({ ...prev, visible: false }));
        await fetchAll();
      }
    } catch {} finally {
      setSaving(false);
    }
  };

  return (
    <View style={s.container}>
      <View style={[s.header, { paddingTop: insets.top + 12 }]}>
        <View style={[s.headerInner, isDesktop && { maxWidth: 1120, width: '100%', alignSelf: 'center' }]}>
          <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
            <ArrowLeft size={20} color="#0F172A" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.headerTitle}>Teacher Promotions</Text>
            <Text style={s.headerSub}>Manage sponsored profiles, classes, pauses &amp; refund review queue</Text>
          </View>
          <TouchableOpacity onPress={() => { setRefreshing(true); fetchAll(); }} style={s.refreshBtn}>
            <RefreshCw size={16} color="#4F46E5" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          s.content,
          isDesktop && { maxWidth: 1120, width: '100%', alignSelf: 'center', paddingHorizontal: 24 },
        ]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchAll(); }} />}
      >
        {/* Summary Stats */}
        <View style={s.statsRow}>
          <View style={s.statCard}>
            <Text style={s.statVal}>{stats.live}</Text>
            <Text style={s.statLbl}>Live Campaigns</Text>
          </View>
          <View style={s.statCard}>
            <Text style={[s.statVal, { color: '#D97706' }]}>{stats.paused}</Text>
            <Text style={s.statLbl}>Paused / Frozen</Text>
          </View>
          <View style={s.statCard}>
            <Text style={[s.statVal, { color: '#DC2626' }]}>{stats.refundQueue}</Text>
            <Text style={s.statLbl}>Refund Queue</Text>
          </View>
          <View style={s.statCard}>
            <Text style={[s.statVal, { color: '#059669' }]}>₹{stats.totalRevenueInr}</Text>
            <Text style={s.statLbl}>Total Paid</Text>
          </View>
        </View>

        {/* Filter Chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {(['all', 'live', 'paused', 'refund_queue', 'cancelled', 'expired'] as FilterTab[]).map((t) => (
            <TouchableOpacity
              key={t}
              style={[s.filterChip, filter === t && s.filterChipActive]}
              onPress={() => setFilter(t)}
            >
              <Text style={[s.filterChipText, filter === t && s.filterChipTextActive]}>
                {t === 'refund_queue' ? `Refund Queue (${stats.refundQueue})` : t.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {loading ? (
          <ActivityIndicator size="large" color="#4F46E5" style={{ marginTop: 32 }} />
        ) : filtered.length === 0 ? (
          <View style={s.emptyBox}>
            <Megaphone size={28} color="#94A3B8" />
            <Text style={s.emptyText}>No promotion campaigns match this filter.</Text>
          </View>
        ) : (
          filtered.map((p) => {
            const teacherName = p.teacherId?.name || 'Teacher';
            const teacherEmail = p.teacherId?.email || '';
            return (
              <View key={p._id} style={s.card}>
                <View style={s.cardTop}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={s.cardTitle}>{p.targetTitle || p.targetType}</Text>
                    <Text style={s.cardSub}>
                      {teacherName} {teacherEmail ? `(${teacherEmail})` : ''} • {p.targetType.toUpperCase()} • {p.planName} ({p.durationDays}d) • ₹{p.amountInr}
                    </Text>
                    {(p.startsAt || p.endsAt) && (
                      <Text style={s.cardDates}>
                        {p.startsAt ? `Start: ${new Date(p.startsAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })} IST` : ''}
                        {p.endsAt ? `  •  End: ${new Date(p.endsAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })} IST` : ''}
                      </Text>
                    )}
                  </View>
                  <View style={[s.badge, p.status === 'live' ? s.badgeLive : p.status === 'paused' ? s.badgePaused : s.badgeOther]}>
                    <Text style={s.badgeText}>{String(p.status).toUpperCase()}</Text>
                  </View>
                </View>

                <View style={s.metricsRow}>
                  <View style={s.metric}>
                    <Eye size={13} color="#64748B" />
                    <Text style={s.metricText}>{p.impressions ?? 0} views</Text>
                  </View>
                  <View style={s.metric}>
                    <MousePointerClick size={13} color="#64748B" />
                    <Text style={s.metricText}>{p.clicks ?? 0} clicks</Text>
                  </View>
                  <View style={s.metric}>
                    <CheckCircle2 size={13} color="#10B981" />
                    <Text style={s.metricText}>{p.conversions ?? 0} bookings</Text>
                  </View>
                </View>

                {!!p.pauseReason && (
                  <Text style={s.reasonBox}>
                    Reason: {p.pauseReason} {p.refundReviewQueued ? '• Refund Review Pending' : ''}
                  </Text>
                )}

                <View style={s.actionsRow}>
                  {p.status === 'live' && (
                    <TouchableOpacity style={s.actionBtnWarn} onPress={() => openActionModal(p, 'pause')}>
                      <Pause size={13} color="#B45309" />
                      <Text style={s.actionBtnWarnText}>Pause</Text>
                    </TouchableOpacity>
                  )}
                  {p.status === 'paused' && (
                    <TouchableOpacity style={s.actionBtnOk} onPress={() => openActionModal(p, 'resume')}>
                      <Play size={13} color="#047857" />
                      <Text style={s.actionBtnOkText}>Resume</Text>
                    </TouchableOpacity>
                  )}
                  {(p.status === 'live' || p.status === 'paused') && (
                    <TouchableOpacity style={s.actionBtnDanger} onPress={() => openActionModal(p, 'cancel')}>
                      <XCircle size={13} color="#DC2626" />
                      <Text style={s.actionBtnDangerText}>Cancel</Text>
                    </TouchableOpacity>
                  )}
                  {p.refundReviewQueued && (
                    <TouchableOpacity style={s.actionBtnOk} onPress={() => openActionModal(p, 'resolve_refund')}>
                      <CheckCircle2 size={13} color="#047857" />
                      <Text style={s.actionBtnOkText}>Mark Refund Reviewed</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal visible={actionModal.visible} transparent animationType="fade">
        <View style={s.modalBackdrop}>
          <View style={s.modalBox}>
            <Text style={s.modalTitle}>{actionModal.title}</Text>
            <TextInput
              style={s.modalInput}
              placeholder="Enter reason / audit note..."
              value={reasonInput}
              onChangeText={setReasonInput}
              multiline
            />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
              <TouchableOpacity
                style={s.modalCancel}
                onPress={() => setActionModal((prev) => ({ ...prev, visible: false }))}
              >
                <Text style={{ color: '#475569', fontWeight: '600' }}>Close</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.modalSubmit} onPress={submitAdminAction} disabled={saving}>
                <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{saving ? 'Saving...' : 'Confirm'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0', paddingHorizontal: 16, paddingBottom: 14 },
  headerInner: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn: { padding: 8, borderRadius: 10, backgroundColor: '#F1F5F9' },
  headerTitle: { fontSize: 20, fontWeight: '800', color: '#0F172A' },
  headerSub: { fontSize: 12.5, color: '#64748B' },
  refreshBtn: { padding: 9, borderRadius: 10, backgroundColor: '#EEF2FF' },
  content: { padding: 16, gap: 14, paddingBottom: 48 },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: { flex: 1, minWidth: 140, backgroundColor: '#FFFFFF', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#E2E8F0' },
  statVal: { fontSize: 22, fontWeight: '800', color: '#4F46E5' },
  statLbl: { fontSize: 12, color: '#64748B', marginTop: 2 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' },
  filterChipActive: { backgroundColor: '#4F46E5', borderColor: '#4F46E5' },
  filterChipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  filterChipTextActive: { color: '#FFFFFF' },
  emptyBox: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 32, alignItems: 'center', gap: 8, borderWidth: 1, borderColor: '#E2E8F0' },
  emptyText: { fontSize: 14, color: '#64748B' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, gap: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  cardSub: { fontSize: 12.5, color: '#475569' },
  cardDates: { fontSize: 11.5, color: '#64748B' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeLive: { backgroundColor: '#DCFCE7' },
  badgePaused: { backgroundColor: '#FEF3C7' },
  badgeOther: { backgroundColor: '#F1F5F9' },
  badgeText: { fontSize: 11, fontWeight: '800', color: '#0F172A' },
  metricsRow: { flexDirection: 'row', gap: 16 },
  metric: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metricText: { fontSize: 12.5, fontWeight: '600', color: '#334155' },
  reasonBox: { fontSize: 12, color: '#B45309', backgroundColor: '#FEF3C7', padding: 8, borderRadius: 8 },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  actionBtnWarn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#FEF3C7', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
  actionBtnWarnText: { fontSize: 12.5, fontWeight: '700', color: '#B45309' },
  actionBtnOk: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#D1FAE5', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
  actionBtnOkText: { fontSize: 12.5, fontWeight: '700', color: '#047857' },
  actionBtnDanger: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#FEE2E2', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
  actionBtnDangerText: { fontSize: 12.5, fontWeight: '700', color: '#DC2626' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalBox: { width: '100%', maxWidth: 420, backgroundColor: '#FFFFFF', borderRadius: 16, padding: 20, gap: 14 },
  modalTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  modalInput: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 12, minHeight: 80, textAlignVertical: 'top', color: '#0F172A' },
  modalCancel: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 8, backgroundColor: '#F1F5F9' },
  modalSubmit: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 8, backgroundColor: '#4F46E5' },
});
