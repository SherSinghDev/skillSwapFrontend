import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { ArrowLeft, Video, CheckCircle, XCircle, Clock, RefreshCw } from 'lucide-react-native';
import url from '@/constants/backurl';
import { useSocket } from '@/providers/socket';

interface TeacherIntroVideoItem {
  id: string;
  userId: string;
  teacherName: string;
  teacherEmail: string;
  teacherAvatar?: string;
  videoUri: string;
  status: 'pending' | 'verified' | 'rejected';
  submittedAt: string;
}

export default function AdminIntroVideosPage() {
  const router = useRouter();
  const { socket } = useSocket();
  const [items, setItems] = useState<TeacherIntroVideoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'verified' | 'rejected'>('pending');

  const loadVideos = useCallback(async () => {
    setLoading(true);
    try {
      let merged: TeacherIntroVideoItem[] = [];
      try {
        const res = await fetch(`${url}/verifications/intro-videos`);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.videos)) merged = data.videos;
        }
      } catch {}

      const raw = await AsyncStorage.getItem('@leteski/teacher_intro_videos');
      if (raw) {
        const localList: TeacherIntroVideoItem[] = JSON.parse(raw);
        for (const item of localList) {
          if (!merged.some((m) => m.id === item.id)) {
            merged.push(item);
          }
        }
      }
      setItems(merged);
    } catch {
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVideos();
  }, [loadVideos]);

  useEffect(() => {
    if (!socket) return;
    const onRealtimeUpdate = () => loadVideos();
    socket.on('new_verification_request', onRealtimeUpdate);
    socket.on('intro_video_uploaded', onRealtimeUpdate);
    socket.on('verification_updated', onRealtimeUpdate);
    return () => {
      socket.off('new_verification_request', onRealtimeUpdate);
      socket.off('intro_video_uploaded', onRealtimeUpdate);
      socket.off('verification_updated', onRealtimeUpdate);
    };
  }, [socket, loadVideos]);

  const handleUpdateStatus = async (id: string, status: 'verified' | 'rejected') => {
    try {
      try {
        await fetch(`${url}/verifications/intro-videos/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        });
      } catch {}

      const updated = items.map((item) => (item.id === id ? { ...item, status } : item));
      setItems(updated);
      await AsyncStorage.setItem('@leteski/teacher_intro_videos', JSON.stringify(updated));
      Alert.alert(
        status === 'verified' ? 'Approved' : 'Rejected',
        `Teacher intro video has been ${status === 'verified' ? 'approved' : 'rejected'}.`
      );
    } catch {
      Alert.alert('Error', 'Could not update status.');
    }
  };

  const filteredItems = items.filter((i) => (filter === 'all' ? true : i.status === filter));

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={20} color="#0F172A" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Teacher Intro Videos</Text>
          <Text style={styles.headerSub}>Review and approve teacher intro video verifications</Text>
        </View>
        <TouchableOpacity onPress={loadVideos} style={styles.refreshBtn}>
          <RefreshCw size={18} color="#4F46E5" />
        </TouchableOpacity>
      </View>

      <View style={styles.filterRow}>
        {(['pending', 'verified', 'rejected', 'all'] as const).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.filterChip, filter === tab && styles.filterChipActive]}
            onPress={() => setFilter(tab)}
          >
            <Text style={[styles.filterText, filter === tab && styles.filterTextActive]}>
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.listContent}>
        {loading ? (
          <ActivityIndicator size="large" color="#4F46E5" style={{ marginTop: 40 }} />
        ) : filteredItems.length === 0 ? (
          <View style={styles.emptyBox}>
            <Video size={40} color="#94A3B8" />
            <Text style={styles.emptyTitle}>No {filter === 'all' ? '' : filter} intro videos</Text>
            <Text style={styles.emptySub}>Submitted teacher intro videos will appear here for review.</Text>
          </View>
        ) : (
          filteredItems.map((item) => (
            <View key={item.id} style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.teacherName}>{item.teacherName}</Text>
                  <Text style={styles.teacherEmail}>{item.teacherEmail || `User ID: ${item.userId}`}</Text>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    item.status === 'verified'
                      ? styles.statusVerified
                      : item.status === 'rejected'
                        ? styles.statusRejected
                        : styles.statusPending,
                  ]}
                >
                  {item.status === 'verified' ? (
                    <CheckCircle size={13} color="#065F46" />
                  ) : item.status === 'rejected' ? (
                    <XCircle size={13} color="#991B1B" />
                  ) : (
                    <Clock size={13} color="#92400E" />
                  )}
                  <Text style={styles.statusText}>{item.status.toUpperCase()}</Text>
                </View>
              </View>

              {Platform.OS === 'web' && item.videoUri ? (
                <video
                  src={item.videoUri}
                  controls
                  style={{ width: '100%', maxHeight: 260, borderRadius: 10, backgroundColor: '#000' }}
                />
              ) : (
                <View style={styles.videoPlaceholder}>
                  <Video size={24} color="#7C3AED" />
                  <Text style={styles.videoUriText} numberOfLines={1}>
                    {item.videoUri}
                  </Text>
                </View>
              )}

              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.approveBtn]}
                  onPress={() => handleUpdateStatus(item.id, 'verified')}
                >
                  <CheckCircle size={16} color="#FFFFFF" />
                  <Text style={styles.actionBtnText}>Approve</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.rejectBtn]}
                  onPress={() => handleUpdateStatus(item.id, 'rejected')}
                >
                  <XCircle size={16} color="#FFFFFF" />
                  <Text style={styles.actionBtnText}>Reject</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backBtn: { padding: 8, borderRadius: 10, backgroundColor: '#F1F5F9' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  headerSub: { fontSize: 12, color: '#64748B' },
  refreshBtn: { padding: 8, borderRadius: 10, backgroundColor: '#EEF2FF' },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
  },
  filterChipActive: { backgroundColor: '#4F46E5' },
  filterText: { fontSize: 13, fontWeight: '600', color: '#475569' },
  filterTextActive: { color: '#FFFFFF' },
  listContent: { padding: 20, gap: 16, maxWidth: 1120, width: '100%', alignSelf: 'center' },
  emptyBox: { alignItems: 'center', marginTop: 60, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  emptySub: { fontSize: 13, color: '#64748B', textAlign: 'center' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  teacherName: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  teacherEmail: { fontSize: 12, color: '#64748B' },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusPending: { backgroundColor: '#FEF3C7' },
  statusVerified: { backgroundColor: '#D1FAE5' },
  statusRejected: { backgroundColor: '#FEE2E2' },
  statusText: { fontSize: 11, fontWeight: '700', color: '#0F172A' },
  videoPlaceholder: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 10,
    backgroundColor: '#F5F3FF',
  },
  videoUriText: { flex: 1, fontSize: 12, color: '#5B21B6' },
  actionRow: { flexDirection: 'row', gap: 10 },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  approveBtn: { backgroundColor: '#10B981' },
  rejectBtn: { backgroundColor: '#EF4444' },
  actionBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
});
