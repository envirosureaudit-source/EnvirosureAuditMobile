import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { AppHeader } from '@/components/app-header';
import { api } from '@/services/api';
import { AuthUser } from '@/services/auth';
import { getAuthUser } from '@/services/storage';

export interface WorkspaceOverviewData {
  auditsCompleted: {
    value: string;
    rawNumber: number;
    trend: string;
    label: string;
  };
  complianceRate: {
    value: string;
    rawNumber: number;
    badge: string;
    label: string;
  };
  gpsSites: {
    value: string;
    rawNumber: number;
    badge: string;
    label: string;
  };
  treesLogged: {
    value: string;
    rawNumber: number;
    trend: string;
    label: string;
  };
  carbonSequestered?: {
    value: string;
    rawNumber: number;
    label: string;
  };
  oxygenProduced?: {
    value: string;
    rawNumber: number;
    label: string;
  };
  hero: {
    trees: string;
    sites: string;
    score: string;
    description: string;
  };
}

const DEFAULT_OVERVIEW: WorkspaceOverviewData = {
  auditsCompleted: { value: '0', rawNumber: 0, trend: '0 wk', label: 'Audits Completed' },
  complianceRate: { value: '100%', rawNumber: 100, badge: 'High', label: 'Compliance Rate' },
  gpsSites: { value: '0', rawNumber: 0, badge: 'Active', label: 'GPS Field Sites' },
  treesLogged: { value: '0', rawNumber: 0, trend: 'Target 1.5k', label: 'Trees Logged' },
  hero: {
    trees: '0 Trees',
    sites: '0 Sites',
    score: '100% Score',
    description: 'Field compliance and environmental sequestration metrics.',
  },
};

export default function DashboardScreen() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [overview, setOverview] = useState<WorkspaceOverviewData>(DEFAULT_OVERVIEW);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchOverview = useCallback(async () => {
    try {
      const res = await api.get<{ status: boolean; data: WorkspaceOverviewData }>('/dashboard/overview');
      if (res && res.data) {
        setOverview(res.data);
      }
    } catch (err: any) {
      console.warn('[Dashboard] Failed to fetch workspace overview:', err?.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadInitialData = useCallback(async () => {
    try {
      setLoading(true);
      const storedUser = await getAuthUser();
      setUser(storedUser as AuthUser | null);
      await fetchOverview();
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [fetchOverview]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Auto-refresh dashboard when tab is focused
  useFocusEffect(
    useCallback(() => {
      fetchOverview();
    }, [fetchOverview])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    const storedUser = await getAuthUser().catch(() => null);
    setUser(storedUser as AuthUser | null);
    await fetchOverview();
    setRefreshing(false);
  }, [fetchOverview]);

  const displayName = [user?.name, user?.lname].filter(Boolean).join(' ').trim() || 'Auditor';
  const roleName = ((user?.role as string) || 'admin').toUpperCase();

  const currentHour = new Date().getHours();
  const greeting =
    currentHour < 12 ? 'Good morning,' : currentHour < 17 ? 'Good afternoon,' : 'Good evening,';

  return (
    <View style={styles.rootContainer}>
      {/* Global Fixed Header (Unified across all screens) */}
      <AppHeader activeScreen="dashboard" user={user} />

      {/* ========================================================================= */}
      {/* SCROLLABLE DASHBOARD CONTENT                                             */}
      {/* ========================================================================= */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#1e7a4b']} />
        }>
        {loading && !refreshing ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator color="#1e7a4b" size="large" />
            <Text style={styles.loadingText}>Loading audit workspace...</Text>
          </View>
        ) : (
          <>
            {/* =================================================================== */}
            {/* 1. Welcome Hero Card (Unique Forest Green Theme)                   */}
            {/* =================================================================== */}
            <View style={styles.heroCard}>
              {/* Background decorative ambient circles */}
              <View style={styles.heroGlowCircle} />

              {/* Hero Header Strip */}
              <View style={styles.heroTopRow}>
                <View style={styles.heroRoleBadge}>
                  <View style={styles.heroRoleDot} />
                  <Text style={styles.heroRoleText}>{roleName} PORTAL</Text>
                </View>
                <View style={styles.heroCycleBadge}>
                  <MaterialIcons name="verified" size={13} color="#86efac" />
                  <Text style={styles.heroCycleText}>Cycle 2026</Text>
                </View>
              </View>

              {/* Greeting & Auditor Identity */}
              <View style={styles.heroBody}>
                <Text style={styles.heroGreetingText}>{greeting}</Text>
                <Text style={styles.heroNameText} numberOfLines={1}>
                  {displayName}
                </Text>
                <Text style={styles.heroDescriptionText}>
                  {overview.hero.description}
                </Text>
              </View>

              {/* Quick Highlight Metrics inside Hero */}
              <View style={styles.heroMetricsStrip}>
                <View style={styles.heroMetricChip}>
                  <MaterialIcons name="park" size={13} color="#86efac" />
                  <Text style={styles.heroMetricChipText} numberOfLines={1}>
                    {overview.hero.trees}
                  </Text>
                </View>
                <View style={styles.heroMetricChip}>
                  <MaterialIcons name="place" size={13} color="#93c5fd" />
                  <Text style={styles.heroMetricChipText} numberOfLines={1}>
                    {overview.hero.sites}
                  </Text>
                </View>
                <View style={styles.heroMetricChip}>
                  <MaterialIcons name="task-alt" size={13} color="#fde047" />
                  <Text style={styles.heroMetricChipText} numberOfLines={1}>
                    {overview.hero.score}
                  </Text>
                </View>
              </View>
            </View>

            {/* =================================================================== */}
            {/* 1.5 Quick Action Banner: Add Locations & Upload Tree               */}
            {/* =================================================================== */}
            <View style={styles.quickActionsContainer}>
              <Pressable
                style={({ pressed }) => [
                  styles.quickActionButton,
                  styles.quickActionLocation,
                  pressed && styles.quickActionPressed,
                ]}
                onPress={() => router.push('/(tabs)/add-location')}>
                <View style={styles.quickActionIconCircle}>
                  <MaterialIcons name="add-location-alt" size={20} color="#ffffff" />
                </View>
                <View style={styles.quickActionTextBox}>
                  <Text style={styles.quickActionTitle}>Add Locations</Text>
                  <Text style={styles.quickActionSub}>+ Register GPS site</Text>
                </View>
                <MaterialIcons name="chevron-right" size={18} color="#ffffff" />
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.quickActionButton,
                  styles.quickActionUpload,
                  pressed && styles.quickActionPressed,
                ]}
                onPress={() => router.push('/(tabs)/tree-upload')}>
                <View style={[styles.quickActionIconCircle, { backgroundColor: '#15803d' }]}>
                  <MaterialIcons name="cloud-upload" size={20} color="#ffffff" />
                </View>
                <View style={styles.quickActionTextBox}>
                  <Text style={styles.quickActionTitle}>Tree Upload</Text>
                  <Text style={styles.quickActionSub}>Field tree audit</Text>
                </View>
                <MaterialIcons name="chevron-right" size={18} color="#ffffff" />
              </Pressable>
            </View>

            {/* =================================================================== */}
            {/* 2. Real-Time Stats Overview (Two div boxes per row)                 */}
            {/* =================================================================== */}
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeaderRow}>
                <View>
                  <Text style={styles.sectionTitle}>Workspace Overview</Text>
                  <Text style={styles.sectionSubtitle}>Real-time field compliance data</Text>
                </View>
                <Pressable
                  style={styles.liveIndicatorBadge}
                  onPress={onRefresh}
                  disabled={refreshing}>
                  <View style={styles.livePulseDot} />
                  <Text style={styles.liveIndicatorText}>
                    {refreshing ? 'Syncing...' : 'Live Sync'}
                  </Text>
                </Pressable>
              </View>

              <View style={styles.statsRowContainer}>
                {/* Row 1: Two div boxes */}
                <View style={styles.statsRow}>
                  {/* Stat 1: Audits Completed */}
                  <Pressable
                    style={({ pressed }) => [
                      styles.statCard,
                      styles.statCardEmerald,
                      pressed && styles.buttonPressed,
                    ]}
                    onPress={() => router.push('/(tabs)/tree-records')}>
                    <View style={styles.statCardTop}>
                      <View style={[styles.statIconBadge, { backgroundColor: '#eaf6ee' }]}>
                        <MaterialIcons name="assessment" size={20} color="#1e7a4b" />
                      </View>
                      <View style={[styles.trendBadge, { backgroundColor: '#dcfce7' }]}>
                        <Text style={[styles.trendText, { color: '#15803d' }]}>
                          {overview.auditsCompleted.trend}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.statLargeNumber}>{overview.auditsCompleted.value}</Text>
                    <Text style={styles.statLabelText}>Audits Completed</Text>
                  </Pressable>

                  {/* Stat 2: Compliance Score */}
                  <View style={[styles.statCard, styles.statCardTeal]}>
                    <View style={styles.statCardTop}>
                      <View style={[styles.statIconBadge, { backgroundColor: '#f0fdfa' }]}>
                        <MaterialIcons name="check-circle" size={20} color="#0d9488" />
                      </View>
                      <View
                        style={[
                          styles.trendBadge,
                          {
                            backgroundColor:
                              overview.complianceRate.rawNumber >= 80
                                ? '#ccfbf1'
                                : overview.complianceRate.rawNumber >= 60
                                ? '#fef3c7'
                                : '#fee2e2',
                          },
                        ]}>
                        <Text
                          style={[
                            styles.trendText,
                            {
                              color:
                                overview.complianceRate.rawNumber >= 80
                                  ? '#0f766e'
                                  : overview.complianceRate.rawNumber >= 60
                                  ? '#b45309'
                                  : '#b91c1c',
                            },
                          ]}>
                          {overview.complianceRate.badge}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.statLargeNumber}>{overview.complianceRate.value}</Text>
                    <Text style={styles.statLabelText}>Compliance Rate</Text>
                  </View>
                </View>

                {/* Row 2: Two div boxes */}
                <View style={styles.statsRow}>
                  {/* Stat 3: GPS Sites */}
                  <Pressable
                    style={({ pressed }) => [
                      styles.statCard,
                      styles.statCardBlue,
                      pressed && styles.buttonPressed,
                    ]}
                    onPress={() => router.push('/(tabs)/location')}>
                    <View style={styles.statCardTop}>
                      <View style={[styles.statIconBadge, { backgroundColor: '#eff6ff' }]}>
                        <MaterialIcons name="place" size={20} color="#2563eb" />
                      </View>
                      <View style={[styles.trendBadge, { backgroundColor: '#dbeafe' }]}>
                        <Text style={[styles.trendText, { color: '#1d4ed8' }]}>
                          {overview.gpsSites.badge}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.statLargeNumber}>{overview.gpsSites.value}</Text>
                    <Text style={styles.statLabelText}>GPS Field Sites</Text>
                  </Pressable>

                  {/* Stat 4: Trees Logged */}
                  <Pressable
                    style={({ pressed }) => [
                      styles.statCard,
                      styles.statCardAmber,
                      pressed && styles.buttonPressed,
                    ]}
                    onPress={() => router.push('/(tabs)/tree-records')}>
                    <View style={styles.statCardTop}>
                      <View style={[styles.statIconBadge, { backgroundColor: '#fefce8' }]}>
                        <MaterialIcons name="park" size={20} color="#b45309" />
                      </View>
                      <View style={[styles.trendBadge, { backgroundColor: '#fef3c7' }]}>
                        <Text style={[styles.trendText, { color: '#92400e' }]}>
                          {overview.treesLogged.trend}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.statLargeNumber}>{overview.treesLogged.value}</Text>
                    <Text style={styles.statLabelText}>Trees Logged</Text>
                  </Pressable>
                </View>
              </View>
            </View>

            {/* =================================================================== */}
            {/* 3. Quick Navigation Modules (Interactive Action Cards)             */}
            {/* =================================================================== */}
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeaderRow}>
                <View>
                  <Text style={styles.sectionTitle}>Main Navigation</Text>
                  <Text style={styles.sectionSubtitle}>Tap to jump directly to field modules</Text>
                </View>
              </View>

              <View style={styles.navigationStack}>
                {/* Module 0: Add Locations (Direct Action) */}
                <Pressable
                  style={({ pressed }) => [
                    styles.navModuleCard,
                    styles.navModuleCardAddLocation,
                    pressed && styles.navModuleCardPressed,
                  ]}
                  onPress={() => router.push('/(tabs)/add-location')}>
                  <View style={[styles.moduleIconBox, { backgroundColor: '#eaf6ee' }]}>
                    <MaterialIcons name="add-location-alt" size={24} color="#1e7a4b" />
                  </View>
                  <View style={styles.moduleTextColumn}>
                    <View style={styles.moduleHeaderLine}>
                      <Text style={styles.moduleTitle}>Add Locations</Text>
                      <View style={[styles.modulePill, { backgroundColor: '#dcfce7' }]}>
                        <Text style={[styles.modulePillText, { color: '#15803d' }]}>+ Create Site</Text>
                      </View>
                    </View>
                    <Text style={styles.moduleDesc}>
                      Register new forest zones, biodiversity parks & audit plots
                    </Text>
                  </View>
                  <View style={[styles.chevronCircle, { backgroundColor: '#eaf6ee' }]}>
                    <MaterialIcons name="chevron-right" size={20} color="#1e7a4b" />
                  </View>
                </Pressable>

                {/* Module 1: Location & GPS */}
                <Pressable
                  style={({ pressed }) => [
                    styles.navModuleCard,
                    pressed && styles.navModuleCardPressed,
                  ]}
                  onPress={() => router.push('/(tabs)/location')}>
                  <View style={[styles.moduleIconBox, { backgroundColor: '#eff6ff' }]}>
                    <MaterialIcons name="place" size={24} color="#2563eb" />
                  </View>
                  <View style={styles.moduleTextColumn}>
                    <View style={styles.moduleHeaderLine}>
                      <Text style={styles.moduleTitle}>Location & Zones</Text>
                      <View style={[styles.modulePill, { backgroundColor: '#eff6ff' }]}>
                        <Text style={[styles.modulePillText, { color: '#2563eb' }]}>View All</Text>
                      </View>
                    </View>
                    <Text style={styles.moduleDesc}>
                      GPS Audit sites, geo-fenced boundaries & coordinate maps
                    </Text>
                  </View>
                  <View style={styles.chevronCircle}>
                    <MaterialIcons name="chevron-right" size={20} color="#64748b" />
                  </View>
                </Pressable>

                {/* Module 2: Tree Upload (Featured Primary Action) */}
                <Pressable
                  style={({ pressed }) => [
                    styles.navModuleCard,
                    styles.navModuleCardFeatured,
                    pressed && styles.navModuleCardPressed,
                  ]}
                  onPress={() => router.push('/(tabs)/tree-upload')}>
                  <View style={[styles.moduleIconBox, { backgroundColor: '#eaf6ee' }]}>
                    <MaterialIcons name="cloud-upload" size={24} color="#1e7a4b" />
                  </View>
                  <View style={styles.moduleTextColumn}>
                    <View style={styles.moduleHeaderLine}>
                      <Text style={styles.moduleTitle}>Tree Upload & Audit</Text>
                      <View style={[styles.modulePill, { backgroundColor: '#eaf6ee' }]}>
                        <Text style={[styles.modulePillText, { color: '#1e7a4b' }]}>+ New Entry</Text>
                      </View>
                    </View>
                    <Text style={styles.moduleDesc}>
                      Submit tree measurements, species data & geo-tagged photos
                    </Text>
                  </View>
                  <View style={[styles.chevronCircle, { backgroundColor: '#eaf6ee' }]}>
                    <MaterialIcons name="chevron-right" size={20} color="#1e7a4b" />
                  </View>
                </Pressable>

                {/* Module 3: Profile & Auditor Stats */}
                <Pressable
                  style={({ pressed }) => [
                    styles.navModuleCard,
                    pressed && styles.navModuleCardPressed,
                  ]}
                  onPress={() => router.push('/(tabs)/profile')}>
                  <View style={[styles.moduleIconBox, { backgroundColor: '#fdf2f8' }]}>
                    <MaterialIcons name="person" size={24} color="#db2777" />
                  </View>
                  <View style={styles.moduleTextColumn}>
                    <View style={styles.moduleHeaderLine}>
                      <Text style={styles.moduleTitle}>My Profile</Text>
                      <View style={[styles.modulePill, { backgroundColor: '#fdf2f8' }]}>
                        <Text style={[styles.modulePillText, { color: '#db2777' }]}>Account</Text>
                      </View>
                    </View>
                    <Text style={styles.moduleDesc}>
                      Auditor credentials, historical records & account details
                    </Text>
                  </View>
                  <View style={styles.chevronCircle}>
                    <MaterialIcons name="chevron-right" size={20} color="#64748b" />
                  </View>
                </Pressable>
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: '#f8faf9',
  },

  /* ========================================================================= */
  /* FIXED HEADER STYLES (Pinned top, does not scroll away)                     */
  /* ========================================================================= */
  fixedHeader: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#edf2ee',
    shadowColor: '#0a1d12',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
    zIndex: 10,
  },
  headerInnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  menuToggleButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#f0f5f2',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e5ece7',
  },
  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandLogo: {
    width: 32,
    height: 32,
    borderRadius: 8,
  },
  brandTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#123524',
    letterSpacing: -0.2,
  },
  brandSubtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 1,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#1e7a4b',
  },
  brandSubtitle: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
  },
  profileAvatarBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#1e7a4b',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    shadowColor: '#1e7a4b',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  profileAvatarInitial: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 16,
  },
  avatarOnlinePip: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#22c55e',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  buttonPressed: {
    opacity: 0.78,
    transform: [{ scale: 0.96 }],
  },

  /* ========================================================================= */
  /* SCROLL CONTAINER                                                          */
  /* ========================================================================= */
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 18,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 50,
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '600',
  },

  /* ========================================================================= */
  /* 1. WELCOME HERO CARD STYLES                                               */
  /* ========================================================================= */
  heroCard: {
    backgroundColor: '#0d3320',
    borderRadius: 22,
    padding: 20,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: '#194c32',
    shadowColor: '#071c10',
    shadowOpacity: 0.16,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  heroGlowCircle: {
    position: 'absolute',
    top: -40,
    right: -40,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(30, 122, 75, 0.25)',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  heroRoleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  heroRoleDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#86efac',
  },
  heroRoleText: {
    color: '#86efac',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  heroCycleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  heroCycleText: {
    color: '#e2e8f0',
    fontSize: 11,
    fontWeight: '700',
  },
  heroBody: {
    marginBottom: 16,
  },
  heroGreetingText: {
    fontSize: 13,
    color: '#86efac',
    fontWeight: '600',
    marginBottom: 2,
  },
  heroNameText: {
    fontSize: 23,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  heroDescriptionText: {
    fontSize: 12,
    color: '#cbd5e1',
    lineHeight: 18,
  },
  heroMetricsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.12)',
    paddingTop: 12,
    width: '100%',
  },
  heroMetricChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    paddingHorizontal: 4,
    paddingVertical: 7,
    borderRadius: 8,
  },
  heroMetricChipText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },

  /* ========================================================================= */
  /* SECTION COMMON STYLES (No outer card - cards sit directly on page)         */
  /* ========================================================================= */
  sectionBlock: {
    gap: 12,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    marginBottom: 2,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#123524',
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  liveIndicatorBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#eaf6ee',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
  },
  livePulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#1e7a4b',
  },
  liveIndicatorText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#1e7a4b',
  },

  /* ========================================================================= */
  /* 2. REAL-TIME STATS (TWO BOXES PER ROW) STYLES                            */
  /* ========================================================================= */
  statsRowContainer: {
    gap: 10,
    width: '100%',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  statCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: '#edf2ee',
    shadowColor: '#0a1d12',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  statCardEmerald: {
    borderColor: '#dcfce7',
  },
  statCardTeal: {
    borderColor: '#ccfbf1',
  },
  statCardBlue: {
    borderColor: '#dbeafe',
  },
  statCardAmber: {
    borderColor: '#fef08a',
  },
  statCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  statIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trendBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  trendText: {
    fontSize: 9,
    fontWeight: '800',
  },
  statLargeNumber: {
    fontSize: 20,
    fontWeight: '800',
    color: '#123524',
    letterSpacing: -0.3,
  },
  statLabelText: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
  },

  /* ========================================================================= */
  /* 3. QUICK NAVIGATION MODULES STYLES                                        */
  /* ========================================================================= */
  navigationStack: {
    gap: 10,
  },
  navModuleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: '#edf2ee',
    shadowColor: '#0a1d12',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  navModuleCardFeatured: {
    borderColor: '#bbf7d0',
  },
  navModuleCardPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.985 }],
  },
  moduleIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moduleTextColumn: {
    flex: 1,
    gap: 3,
  },
  moduleHeaderLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  moduleTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#123524',
  },
  modulePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  modulePillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  moduleDesc: {
    fontSize: 11,
    color: '#64748b',
    lineHeight: 15,
  },
  chevronCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#edf2ee',
  },

  /* Quick Actions Bar Styles */
  quickActionsContainer: {
    flexDirection: 'row',
    gap: 10,
    marginTop: -4,
  },
  quickActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 14,
    gap: 8,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  quickActionLocation: {
    backgroundColor: '#0f766e',
  },
  quickActionUpload: {
    backgroundColor: '#1e7a4b',
  },
  quickActionPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  quickActionIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#0d5d57',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickActionTextBox: {
    flex: 1,
  },
  quickActionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#ffffff',
  },
  quickActionSub: {
    fontSize: 10,
    color: '#e6fffa',
    marginTop: 1,
    fontWeight: '500',
  },
  navModuleCardAddLocation: {
    borderLeftWidth: 3,
    borderLeftColor: '#1e7a4b',
  },
});
