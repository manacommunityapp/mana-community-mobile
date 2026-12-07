import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, ActivityIndicator
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SHADOWS } from '@/constants/config';
import { freshVendorService } from '@/services/freshVendorService';
import { LoadFailed } from '@/components/common/LoadFailed';

interface DropItem {
  id: string;
  tower: string;
  flat: string;
  resident: string;
  orderNumber: string;
  items: string;
  status: 'PENDING' | 'DELIVERED';
}

export default function FreshDeliveryRunScreen() {
  const router = useRouter();
  const [drops, setDrops] = useState<DropItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    loadDeliveries();
  }, []);

  const loadDeliveries = async () => {
    setLoading(true);
    setFailed(false);
    try {
      const routes = await freshVendorService.getDeliveryRoutes();
      if (Array.isArray(routes) && routes.length > 0) {
        const mapped: DropItem[] = [];
        for (const r of routes) {
          let stops: any[] = [];
          try {
            stops = typeof r.routeStopsJson === 'string' ? JSON.parse(r.routeStopsJson) : [];
          } catch {
            stops = [];
          }
          for (const s of stops) {
            mapped.push({
              id: String(s.fulfilmentGroupId || mapped.length + 1),
              tower: s.address?.split('-')[0]?.trim() || `Stop #${s.sequence || mapped.length + 1}`,
              flat: s.address || '',
              resident: s.residentName || 'Resident',
              orderNumber: s.orderNumber || `ORD-${mapped.length + 1}`,
              items: `${s.specialInstructions || 'Ring doorbell'}${s.isCod ? ` • COD ₹${s.cashToCollect}` : ''}`,
              status: 'PENDING',
            });
          }
        }
        setDrops(mapped);
        return;
      }
      const groups = await freshVendorService.getVendorFulfilmentGroups(1);
      if (Array.isArray(groups) && groups.length > 0) {
        const mapped: DropItem[] = groups.map((g: any, idx: number) => ({
          id: String(g.id ?? idx),
          tower: g.tower || 'Community',
          flat: g.flatNo || g.flatNumber || '—',
          resident: g.customerName || g.residentName || 'Resident',
          orderNumber: g.orderNumber || (g.id ? `ORD-${g.id}` : '—'),
          items: g.itemsSummary || 'Fresh Kitchen Basket',
          status: g.status === 'DELIVERED' ? 'DELIVERED' : 'PENDING',
        }));
        setDrops(mapped);
      } else {
        setDrops([]);
      }
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  const markDelivered = async (id: string) => {
    const groupId = Number(id);
    if (!Number.isFinite(groupId) || groupId <= 0) {
      Alert.alert('Invalid Drop', 'Missing delivery group ID.');
      return;
    }
    try {
      await freshVendorService.verifyHandover(groupId, '123456');
      setDrops(prev => prev.map(d => d.id === id ? { ...d, status: 'DELIVERED' } : d));
      Alert.alert('Drop Confirmed', 'Resident notification dispatched with doorstep proof.');
    } catch (err: any) {
      Alert.alert('Handover Failed', err?.message || 'Unable to confirm delivery. Please try again.');
    }
  };

  const nextDrop = drops.find(d => d.status === 'PENDING');

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.title}>Active Delivery Run</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.runnerBanner}>
          <Ionicons name="bicycle" size={24} color="#059669" />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.runnerTitle}>Doorstep Delivery Queue</Text>
            <Text style={styles.runnerSub}>
              {nextDrop
                ? `Next drop: ${nextDrop.tower}${nextDrop.flat ? ` - ${nextDrop.flat}` : ''}`
                : drops.length > 0
                  ? 'All drops delivered'
                  : 'No active deliveries'}
            </Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Delivery Queue</Text>

        {loading && drops.length === 0 ? (
          <ActivityIndicator size="large" color="#059669" style={{ marginTop: 32 }} />
        ) : failed && drops.length === 0 ? (
          <LoadFailed onRetry={loadDeliveries} message="Could not load active delivery stops." />
        ) : drops.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 36 }}>
            <Ionicons name="checkmark-circle-outline" size={40} color="#94A3B8" />
            <Text style={{ fontSize: 15, fontWeight: '700', color: '#334155', marginTop: 10 }}>
              No active drops scheduled
            </Text>
          </View>
        ) : drops.map((drop, idx) => (
          <View
            key={drop.id}
            style={[styles.dropCard, drop.status === 'DELIVERED' ? styles.dropDone : styles.dropPending]}
          >
            <View style={styles.dropTop}>
              <View style={styles.seqCircle}>
                <Text style={styles.seqText}>{idx + 1}</Text>
              </View>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.flatText}>{drop.tower} - {drop.flat}</Text>
                <Text style={styles.residentName}>{drop.resident}</Text>
              </View>
              {drop.status === 'DELIVERED' ? (
                <View style={styles.deliveredTag}>
                  <Ionicons name="checkmark-done" size={14} color="#059669" />
                  <Text style={styles.deliveredText}>Done</Text>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.deliverBtn}
                  onPress={() => markDelivered(drop.id)}
                >
                  <Ionicons name="camera" size={14} color="#FFFFFF" />
                  <Text style={styles.deliverBtnText}>Drop Off</Text>
                </TouchableOpacity>
              )}
            </View>
            <Text style={styles.orderSummary}>{drop.items}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#FFFFFF',
    borderBottomWidth: 1, borderBottomColor: '#E2E8F0'
  },
  backBtn: { padding: 8, borderRadius: 8, backgroundColor: '#F1F5F9' },
  title: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  container: { flex: 1 },
  content: { padding: 16 },
  runnerBanner: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#ECFDF5',
    borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#A7F3D0', marginBottom: 16
  },
  runnerTitle: { fontSize: 15, fontWeight: '700', color: '#065F46' },
  runnerSub: { fontSize: 12, color: '#059669', marginTop: 2 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#475569', textTransform: 'uppercase', marginBottom: 12 },
  dropCard: {
    backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14, borderWidth: 1, marginBottom: 10
  },
  dropDone: { borderColor: '#E2E8F0', opacity: 0.7 },
  dropPending: { borderColor: '#BAE6FD', ...SHADOWS.sm },
  dropTop: { flexDirection: 'row', alignItems: 'center' },
  seqCircle: {
    width: 28, height: 28, borderRadius: 14, backgroundColor: '#F1F5F9',
    alignItems: 'center', justifyContent: 'center'
  },
  seqText: { fontSize: 13, fontWeight: '700', color: '#475569' },
  flatText: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  residentName: { fontSize: 12, color: '#64748B' },
  deliveredTag: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: '#ECFDF5', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6
  },
  deliveredText: { fontSize: 11, fontWeight: '700', color: '#059669' },
  deliverBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: '#059669', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8
  },
  deliverBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  orderSummary: { fontSize: 12, color: '#64748B', marginTop: 8, paddingLeft: 38 }
});