import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { AppHeader } from '@/components/app-header';
import { api } from '@/services/api';
import { AuthUser, resolveMediaUrl } from '@/services/auth';
import { generateAndShareOverallProjectPdf, generateAndShareTreePdf } from '@/services/pdfGenerator';
import { getCachedActiveProject, onActiveProjectChange } from '@/services/project';
import { getAuthUser } from '@/services/storage';

export interface MobileTreeRecord {
  id: number;
  user_id: number;
  owner_name?: string | null;
  owner_email?: string | null;
  tree_name: string;
  scientific_name?: string | null;
  category?: string | null;
  age?: number;
  height?: number;
  diameter?: number;
  canopy_width?: number;
  cover_area?: number;
  health_condition?: string | null;
  latitude?: string | null;
  longitude?: string | null;
  address?: string | null;
  soil_type?: string | null;
  annual_rainfall?: string | null;
  climate_zone?: string | null;
  tree_density?: string | null;
  oxygen?: number;
  carbon?: number;
  health_score?: number;
  images?: string[];
  status?: string;
  createdAt?: string;
}

export default function TreeRecordsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ location?: string }>();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [records, setRecords] = useState<MobileTreeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<string>('all');
  const [groupByLocation, setGroupByLocation] = useState<boolean>(false);
  const [forestSites, setForestSites] = useState<string[]>([]);
  const [selectedRecord, setSelectedRecord] = useState<MobileTreeRecord | null>(null);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [generatingPdfId, setGeneratingPdfId] = useState<number | null>(null);
  const [generatingProjectPdf, setGeneratingProjectPdf] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // Sync initial location param from router if provided
  useEffect(() => {
    if (params?.location) {
      setSelectedLocation(params.location);
    }
  }, [params?.location]);

  useEffect(() => {
    async function loadUser() {
      try {
        const storedUser = await getAuthUser();
        setUser(storedUser as AuthUser | null);
      } catch {
        setUser(null);
      }
    }
    loadUser();
  }, []);

  // Fetch registered forest sites from backend to provide comprehensive location chips (filtered by active project)
  async function loadForests() {
    try {
      const storedUser = await getAuthUser();
      const activeProjId =
        storedUser?.active_project_id || getCachedActiveProject()?.id;
      const url = activeProjId
        ? `/setup/forests?projectId=${activeProjId}`
        : '/setup/forests';
      const res = await api.get(url);
      const rows = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      if (rows.length > 0) {
        setForestSites(rows.map((f: any) => f.name).filter(Boolean));
      } else {
        setForestSites([]);
      }
    } catch (err) {
      console.warn('[TreeRecords] fetchForests error:', err);
    }
  }

  useEffect(() => {
    loadForests();
  }, []);

  // Listen for project switch from side drawer
  useEffect(() => {
    const unsub = onActiveProjectChange(() => {
      loadForests();
      fetchRecords();
    });
    return unsub;
  }, []);

  const fetchRecords = useCallback(async () => {
    try {
      setLoading(true);
      const storedUser = await getAuthUser();
      const activeProjId = storedUser?.active_project_id || getCachedActiveProject()?.id;
      const url = activeProjId ? `/tree/me?limit=100&projectId=${activeProjId}` : '/tree/me?limit=100';
      const res = await api.get<{ status: boolean; data: MobileTreeRecord[] }>(url);
      const items = Array.isArray(res) ? res : res?.data || [];
      setRecords(items);
    } catch (err: any) {
      console.warn('[TreeRecords] Failed to fetch:', err?.message);
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Auto-refresh tree records and forests whenever this tab is focused
  useFocusEffect(
    useCallback(() => {
      loadForests();
      fetchRecords();
    }, [fetchRecords])
  );

  async function onRefresh() {
    setRefreshing(true);
    await fetchRecords();
    setRefreshing(false);
  }

  async function handleDownloadPdf(record: MobileTreeRecord) {
    try {
      setGeneratingPdfId(record.id);
      await generateAndShareTreePdf(record);
    } catch (err: any) {
      console.error('PDF error:', err);
    } finally {
      setGeneratingPdfId(null);
    }
  }

  async function handleDownloadOverallProjectPdf() {
    const exportList = filteredRecords.length > 0 ? filteredRecords : records;
    if (!exportList || exportList.length === 0) {
      Alert.alert('No Records', 'Please upload or fetch tree records first to generate the project report.');
      return;
    }
    try {
      setGeneratingProjectPdf(true);
      const locLabel = selectedLocation !== 'all' ? ` (${selectedLocation})` : '';
      await generateAndShareOverallProjectPdf({
        records: exportList,
        user,
        projectName: `Envirosure Environmental Tree Registry${locLabel}`,
      });
    } catch (err: any) {
      console.error('Overall Project PDF error:', err);
      Alert.alert('Report Error', err?.message || 'Failed to generate project report.');
    } finally {
      setGeneratingProjectPdf(false);
    }
  }

  // Build complete list of locations with live tree counts
  const locationOptions = useMemo(() => {
    const counts = new Map<string, number>();
    records.forEach((r) => {
      const loc = r.address?.trim() || 'Unassigned Location';
      counts.set(loc, (counts.get(loc) || 0) + 1);
    });

    const list: { name: string; count: number }[] = [];
    counts.forEach((count, name) => {
      list.push({ name, count });
    });

    // Also include forest sites from DB that might not have trees logged yet
    forestSites.forEach((fs) => {
      if (!list.some((item) => item.name.toLowerCase() === fs.toLowerCase())) {
        list.push({ name: fs, count: 0 });
      }
    });

    return list;
  }, [records, forestSites]);

  // Filter records by selected location and search text
  const filteredRecords = useMemo(() => {
    let result = records;

    // 1. Filter by location
    if (selectedLocation !== 'all') {
      const locTarget = selectedLocation.toLowerCase().trim();
      result = result.filter((r) => {
        if (selectedLocation === 'Unassigned Location') {
          return !r.address || !r.address.trim();
        }
        if (!r.address) return false;
        const addr = r.address.toLowerCase().trim();
        if (addr.includes(locTarget) || locTarget.includes(addr)) return true;
        const tokens = locTarget.split(/\s+/).filter((w) => w.length > 2);
        return tokens.some((tok) => addr.includes(tok));
      });
    }

    // 2. Filter by search keywords
    const q = searchQuery.toLowerCase().trim();
    if (q) {
      result = result.filter(
        (r) =>
          r.tree_name.toLowerCase().includes(q) ||
          (r.scientific_name && r.scientific_name.toLowerCase().includes(q)) ||
          (r.category && r.category.toLowerCase().includes(q)) ||
          (r.address && r.address.toLowerCase().includes(q))
      );
    }
    return result;
  }, [records, selectedLocation, searchQuery]);

  // Grouped records for Location Section view
  const groupedSections = useMemo(() => {
    const groups: { [locName: string]: MobileTreeRecord[] } = {};
    filteredRecords.forEach((r) => {
      const loc = r.address?.trim() || 'Unassigned Location';
      if (!groups[loc]) groups[loc] = [];
      groups[loc].push(r);
    });
    return Object.keys(groups).map((locationName) => {
      const trees = groups[locationName];
      const carbon = Math.round(trees.reduce((acc, t) => acc + (Number(t.carbon) || 0), 0) * 10) / 10;
      const oxygen = Math.round(trees.reduce((acc, t) => acc + (Number(t.oxygen) || 0), 0) * 10) / 10;
      return {
        locationName,
        trees,
        count: trees.length,
        carbon,
        oxygen,
      };
    });
  }, [filteredRecords]);

  // Aggregate stats (dynamically reflects filtered location trees)
  const totals = useMemo(() => {
    let totalCarbon = 0;
    let totalOxygen = 0;
    filteredRecords.forEach((r) => {
      totalCarbon += Number(r.carbon) || 0;
      totalOxygen += Number(r.oxygen) || 0;
    });
    return {
      count: filteredRecords.length,
      carbon: Math.round(totalCarbon * 10) / 10,
      oxygen: Math.round(totalOxygen * 10) / 10,
    };
  }, [filteredRecords]);

  function openDetail(record: MobileTreeRecord) {
    setSelectedRecord(record);
    setDetailModalVisible(true);
  }

  function handleViewOnMap(record: MobileTreeRecord) {
    const lat = record.latitude ? parseFloat(record.latitude) : null;
    const lng = record.longitude ? parseFloat(record.longitude) : null;
    if (!lat || !lng || isNaN(lat) || isNaN(lng)) {
      Alert.alert('No Coordinates', 'This tree record does not have valid GPS coordinates saved.');
      return;
    }
    const label = encodeURIComponent(record.tree_name || 'Tree Location');
    const url = Platform.select({
      ios: `maps:0,0?q=${label}@${lat},${lng}`,
      android: `geo:0,0?q=${lat},${lng}(${label})`,
      default: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
    });
    Linking.openURL(url!).catch(() => {
      Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`);
    });
  }

  function handleDeleteTreeRecord(record: MobileTreeRecord) {
    Alert.alert(
      'Delete Tree Record',
      `Are you sure you want to delete "${record.tree_name}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeletingId(record.id);
            try {
              const res = await api.delete(`/tree/${record.id}`);
              if (res && res.status !== false) {
                setRecords((prev) => prev.filter((r) => r.id !== record.id));
                setDetailModalVisible(false);
                Alert.alert('Deleted', 'Tree record has been deleted successfully.');
              } else {
                Alert.alert('Delete Failed', res?.message || 'Could not delete tree record.');
              }
            } catch (err: any) {
              Alert.alert('Delete Failed', err?.message || 'Could not delete tree record.');
            } finally {
              setDeletingId(null);
            }
          },
        },
      ]
    );
  }

  function formatDate(iso?: string) {
    if (!iso) return '-';
    try {
      const d = new Date(iso);
      return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch {
      return iso;
    }
  }

  function renderTreeCard(item: MobileTreeRecord) {
    return (
      <Pressable key={item.id} style={styles.card} onPress={() => openDetail(item)}>
        <View style={styles.cardTop}>
          <View style={styles.treeIconCircle}>
            {item.images && item.images.length > 0 ? (
              <Image
                source={{ uri: resolveMediaUrl(item.images[0]) || '' }}
                style={{ width: 38, height: 38, borderRadius: 19 }}
                contentFit="cover"
              />
            ) : (
              <MaterialIcons name="park" size={20} color="#1e7a4b" />
            )}
          </View>
          <View style={styles.cardMainCol}>
            <View style={styles.titleRow}>
              <Text style={styles.treeName} numberOfLines={1}>
                {item.tree_name}
              </Text>
              {item.category ? (
                <View style={styles.categoryChip}>
                  <Text style={styles.categoryText}>{item.category}</Text>
                </View>
              ) : null}
            </View>
            {item.scientific_name ? (
              <Text style={styles.scientificName} numberOfLines={1}>
                {item.scientific_name}
              </Text>
            ) : null}
          </View>

          {/* Top-Right Report Button with PDF & Download Icon */}
          <Pressable
            style={[styles.cardTopReportBtn, generatingPdfId === item.id && { opacity: 0.7 }]}
            onPress={(e) => {
              // @ts-ignore
              e?.stopPropagation?.();
              handleDownloadPdf(item);
            }}
            disabled={generatingPdfId === item.id}>
            {generatingPdfId === item.id ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <>
                <MaterialIcons name="picture-as-pdf" size={13} color="#ffffff" />
                <Text style={styles.cardTopReportText}>Report</Text>
                <MaterialIcons name="file-download" size={14} color="#ffffff" />
              </>
            )}
          </Pressable>
        </View>

        {/* Meta details */}
        <View style={styles.metaRow}>
          {item.age ? (
            <View style={styles.metaItem}>
              <MaterialIcons name="schedule" size={13} color="#64748b" />
              <Text style={styles.metaText}>{item.age} yrs</Text>
            </View>
          ) : null}

          {item.height ? (
            <View style={styles.metaItem}>
              <MaterialIcons name="height" size={13} color="#64748b" />
              <Text style={styles.metaText}>{item.height} m</Text>
            </View>
          ) : null}

          {item.diameter ? (
            <View style={styles.metaItem}>
              <MaterialIcons name="straighten" size={13} color="#64748b" />
              <Text style={styles.metaText}>{item.diameter} cm DBH</Text>
            </View>
          ) : null}

          <View style={styles.metaItem}>
            <MaterialIcons name="calendar-today" size={13} color="#64748b" />
            <Text style={styles.metaText}>{formatDate(item.createdAt)}</Text>
          </View>
        </View>

        {/* Location / Address Row with Quick Filter */}
        {item.address ? (
          <Pressable
            style={styles.addressRow}
            onPress={() => setSelectedLocation(item.address || 'Unassigned Location')}>
            <MaterialIcons name="place" size={13} color="#15803d" />
            <Text style={styles.addressText} numberOfLines={1}>
              {item.address}
            </Text>
            <View style={styles.addressFilterBadge}>
              <Text style={styles.addressFilterBadgeText}>Filter</Text>
            </View>
          </Pressable>
        ) : null}

        {/* Bottom IPCC Sequestration Badges */}
        <View style={styles.cardFooter}>
          <View style={styles.badgeCo2}>
            <Text style={styles.badgeCo2Text}>
              CO₂: <Text style={{ fontWeight: '700' }}>{item.carbon || 0}</Text> kg/yr
            </Text>
          </View>
          <View style={styles.badgeO2}>
            <Text style={styles.badgeO2Text}>
              O₂: <Text style={{ fontWeight: '700' }}>{item.oxygen || 0}</Text> kg/yr
            </Text>
          </View>
          {item.health_score ? (
            <View style={styles.badgeScore}>
              <Text style={styles.badgeScoreText}>Score: {item.health_score}</Text>
            </View>
          ) : null}

          <MaterialIcons name="chevron-right" size={20} color="#94a3b8" style={{ marginLeft: 'auto' }} />
        </View>
      </Pressable>
    );
  }

  return (
    <View style={styles.safeArea}>
      <AppHeader activeScreen="tree_records" user={user} />

      <FlatList
        data={groupByLocation ? (groupedSections as any) : filteredRecords}
        keyExtractor={(item: any) => (groupByLocation ? `grp-${item.locationName}` : String(item.id))}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#1e7a4b']} />
        }
        ListHeaderComponent={
          <View style={styles.headerContainer}>
            {/* Header & Subtitle */}
            <View style={styles.topBar}>
              <View style={styles.topBarTextCol}>
                <Text style={styles.screenTitle} numberOfLines={1}> Tree Records</Text>
                <Text style={styles.screenSub} numberOfLines={1}>Audited field trees & environmental sequestration.</Text>
              </View>
              <View style={styles.topBarActions}>
                <Pressable
                  style={styles.uploadNewBtn}
                  onPress={() => router.push('/(tabs)/tree-upload')}>
                  <MaterialIcons name="add" size={18} color="#ffffff" />
                  <Text style={styles.uploadNewText}>Upload</Text>
                </Pressable>
              </View>
            </View>

            {/* Aggregate Stats Cards */}
            <View style={styles.statsRow}>
              <View style={styles.statCard}>
                <View style={styles.statIconBadge}>
                  <MaterialIcons name="park" size={16} color="#1e7a4b" />
                </View>
                <Text style={styles.statVal}>{totals.count}</Text>
                <Text style={styles.statLbl}>
                  {selectedLocation !== 'all' ? 'Site Trees' : 'Trees Audited'}
                </Text>
              </View>

              <View style={styles.statCard}>
                <View style={[styles.statIconBadge, { backgroundColor: '#e0f2fe' }]}>
                  <MaterialIcons name="eco" size={16} color="#0284c7" />
                </View>
                <Text style={styles.statVal}>{totals.carbon} kg</Text>
                <Text style={styles.statLbl}>CO₂ / yr (IPCC)</Text>
              </View>

              <View style={styles.statCard}>
                <View style={[styles.statIconBadge, { backgroundColor: '#fef3c7' }]}>
                  <MaterialIcons name="air" size={16} color="#d97706" />
                </View>
                <Text style={styles.statVal}>{totals.oxygen} kg</Text>
                <Text style={styles.statLbl}>O₂ Produced / yr</Text>
              </View>
            </View>

            {/* Overall Project Report Banner */}
            <View style={styles.projectReportCard}>
              <View style={styles.projectReportInfo}>
                <View style={styles.projectBadgeRow}>
                  <View style={styles.projectTagPill}>
                    <MaterialIcons name="verified" size={12} color="#15803d" />
                    <Text style={styles.projectTagText}>
                      {selectedLocation !== 'all' ? 'SITE AUDIT REPORT' : 'OFFICIAL PROJECT AUDIT'}
                    </Text>
                  </View>
                  <Text style={styles.projectSpecimenCount}>{totals.count} Audited Trees</Text>
                </View>
                <Text style={styles.projectReportCardTitle}>
                  {selectedLocation !== 'all' ? `${selectedLocation} Report (PDF)` : 'Overall Project Report (PDF)'}
                </Text>
                <Text style={styles.projectReportCardSub}>
                  {selectedLocation !== 'all'
                    ? `Certified IPCC stand report specifically for ${selectedLocation}.`
                    : 'Certified IPCC carbon sequestration ledger & comprehensive stand inventory with Envirosure logo.'}
                </Text>
              </View>

              <Pressable
                style={[
                  styles.projectDownloadBtn,
                  (generatingProjectPdf || totals.count === 0) && { opacity: 0.65 },
                ]}
                onPress={handleDownloadOverallProjectPdf}
                disabled={generatingProjectPdf || totals.count === 0}>
                {generatingProjectPdf ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <MaterialIcons name="picture-as-pdf" size={16} color="#ffffff" />
                    <Text style={styles.projectDownloadBtnText}>Download PDF</Text>
                  </>
                )}
              </Pressable>
            </View>

            {/* Search Bar */}
            <View style={styles.searchBox}>
              <MaterialIcons name="search" size={20} color="#94a3b8" />
              <TextInput
                style={styles.searchInput}
                placeholder="Search by tree name, species, location..."
                placeholderTextColor="#94a3b8"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery ? (
                <Pressable onPress={() => setSearchQuery('')}>
                  <MaterialIcons name="close" size={18} color="#94a3b8" />
                </Pressable>
              ) : null}
            </View>

            {/* ── LOCATION CONTROLS & FILTER CHIPS ── */}
            <View style={styles.locationControlsRow}>
              <View style={styles.locationTitleBox}>
                <MaterialIcons name="place" size={16} color="#166534" />
                <Text style={styles.locationTitleText}>Filter by Location</Text>
                {selectedLocation !== 'all' ? (
                  <Pressable
                    style={styles.resetFilterPill}
                    onPress={() => setSelectedLocation('all')}>
                    <Text style={styles.resetFilterText} numberOfLines={1}>
                      Clear
                    </Text>
                    <MaterialIcons name="close" size={12} color="#15803d" />
                  </Pressable>
                ) : null}
              </View>

              {/* View Mode Toggle: List vs Grouped */}
              <View style={styles.viewModeToggle}>
                <Pressable
                  style={[styles.viewModeBtn, !groupByLocation && styles.viewModeBtnActive]}
                  onPress={() => setGroupByLocation(false)}>
                  <MaterialIcons
                    name="view-list"
                    size={14}
                    color={!groupByLocation ? '#ffffff' : '#64748b'}
                  />
                  <Text
                    style={[
                      styles.viewModeBtnText,
                      !groupByLocation && styles.viewModeBtnTextActive,
                    ]}>
                    List
                  </Text>
                </Pressable>

                <Pressable
                  style={[styles.viewModeBtn, groupByLocation && styles.viewModeBtnActive]}
                  onPress={() => setGroupByLocation(true)}>
                  <MaterialIcons
                    name="domain"
                    size={14}
                    color={groupByLocation ? '#ffffff' : '#64748b'}
                  />
                  <Text
                    style={[
                      styles.viewModeBtnText,
                      groupByLocation && styles.viewModeBtnTextActive,
                    ]}>
                    Grouped
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Horizontal Location Chips Carousel */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.locationChipsScroll}>
              <Pressable
                style={[
                  styles.locationChip,
                  selectedLocation === 'all' && styles.locationChipActive,
                ]}
                onPress={() => setSelectedLocation('all')}>
                <MaterialIcons
                  name="public"
                  size={14}
                  color={selectedLocation === 'all' ? '#ffffff' : '#166534'}
                />
                <Text
                  style={[
                    styles.locationChipText,
                    selectedLocation === 'all' && styles.locationChipTextActive,
                  ]}>
                  All Sites
                </Text>
                <View
                  style={[
                    styles.locationCountBadge,
                    selectedLocation === 'all' && styles.locationCountBadgeActive,
                  ]}>
                  <Text
                    style={[
                      styles.locationCountBadgeText,
                      selectedLocation === 'all' && styles.locationCountBadgeTextActive,
                    ]}>
                    {records.length}
                  </Text>
                </View>
              </Pressable>

              {locationOptions.map((loc) => {
                const isSelected = selectedLocation.toLowerCase() === loc.name.toLowerCase();
                return (
                  <Pressable
                    key={loc.name}
                    style={[styles.locationChip, isSelected && styles.locationChipActive]}
                    onPress={() => setSelectedLocation(loc.name)}>
                    <MaterialIcons
                      name="place"
                      size={14}
                      color={isSelected ? '#ffffff' : '#166534'}
                    />
                    <Text
                      style={[
                        styles.locationChipText,
                        isSelected && styles.locationChipTextActive,
                      ]}
                      numberOfLines={1}>
                      {loc.name}
                    </Text>
                    <View
                      style={[
                        styles.locationCountBadge,
                        isSelected && styles.locationCountBadgeActive,
                      ]}>
                      <Text
                        style={[
                          styles.locationCountBadgeText,
                          isSelected && styles.locationCountBadgeTextActive,
                        ]}>
                        {loc.count}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        }
        ListEmptyComponent={
          loading && !refreshing ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color="#1e7a4b" />
              <Text style={styles.loadingText}>Loading your tree records...</Text>
            </View>
          ) : (
            <View style={styles.emptyBox}>
              <View style={styles.emptyIconCircle}>
                <MaterialIcons name="park" size={36} color="#5b7668" />
              </View>
              <Text style={styles.emptyTitle}>
                {searchQuery
                  ? 'No matching records found'
                  : selectedLocation !== 'all'
                  ? `No tree records found for "${selectedLocation}"`
                  : 'No tree records yet'}
              </Text>
              <Text style={styles.emptySub}>
                {searchQuery
                  ? 'Try adjusting your search keywords.'
                  : selectedLocation !== 'all'
                  ? 'Try selecting All Sites or audit new trees at this location.'
                  : 'Upload your first tree audit record from the field.'}
              </Text>
              {selectedLocation !== 'all' ? (
                <Pressable
                  style={styles.emptyUploadBtn}
                  onPress={() => setSelectedLocation('all')}>
                  <MaterialIcons name="refresh" size={18} color="#ffffff" />
                  <Text style={styles.emptyUploadText}>Show All Locations</Text>
                </Pressable>
              ) : !searchQuery ? (
                <Pressable
                  style={styles.emptyUploadBtn}
                  onPress={() => router.push('/(tabs)/tree-upload')}>
                  <MaterialIcons name="cloud-upload" size={18} color="#ffffff" />
                  <Text style={styles.emptyUploadText}>Upload First Tree</Text>
                </Pressable>
              ) : null}
            </View>
          )
        }
        renderItem={({ item }) => {
          if (groupByLocation) {
            const group = item as {
              locationName: string;
              trees: MobileTreeRecord[];
              count: number;
              carbon: number;
              oxygen: number;
            };
            return (
              <View style={styles.locationGroupSection}>
                <View style={styles.locationGroupHeader}>
                  <View style={styles.locationGroupLeft}>
                    <View style={styles.locationGroupIcon}>
                      <MaterialIcons name="place" size={16} color="#15803d" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.locationGroupTitle} numberOfLines={1}>
                        {group.locationName}
                      </Text>
                      <Text style={styles.locationGroupMeta}>
                        {group.count} Tree{group.count === 1 ? '' : 's'} • {group.carbon} kg CO₂/yr • {group.oxygen} kg O₂/yr
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    style={styles.groupFocusBtn}
                    onPress={() => {
                      setSelectedLocation(group.locationName);
                      setGroupByLocation(false);
                    }}>
                    <Text style={styles.groupFocusBtnText}>Filter Site</Text>
                    <MaterialIcons name="chevron-right" size={14} color="#15803d" />
                  </Pressable>
                </View>

                {group.trees.map((tree) => renderTreeCard(tree))}
              </View>
            );
          }

          return renderTreeCard(item as MobileTreeRecord);
        }}
      />

      {/* ── Detail Modal ── */}
      <Modal
        visible={detailModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setDetailModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>{selectedRecord?.tree_name}</Text>
                {selectedRecord?.scientific_name ? (
                  <Text style={styles.modalScientific}>{selectedRecord.scientific_name}</Text>
                ) : null}
              </View>
              <Pressable onPress={() => setDetailModalVisible(false)} style={styles.modalCloseBtn}>
                <MaterialIcons name="close" size={20} color="#64748b" />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 10 }}
              style={styles.modalScrollBody}>
              {/* Tree Photo Banner if uploaded */}
              {selectedRecord?.images && selectedRecord.images.length > 0 ? (
                <Image
                  source={{ uri: resolveMediaUrl(selectedRecord.images[0]) || '' }}
                  style={{
                    width: '100%',
                    height: 180,
                    borderRadius: 14,
                    marginBottom: 14,
                    borderWidth: 1,
                    borderColor: '#cde8d5',
                  }}
                  contentFit="cover"
                />
              ) : null}

              {/* IPCC Environmental Sequestration Box */}
              <View style={styles.ipccBanner}>
                <View style={styles.ipccBannerHeader}>
                  <MaterialIcons name="eco" size={16} color="#1e7a4b" />
                  <Text style={styles.ipccBannerTitle}>IPCC AFOLU Environmental Metrics</Text>
                </View>

                <View style={styles.ipccGrid}>
                  <View style={styles.ipccCell}>
                    <Text style={styles.ipccVal}>{selectedRecord?.carbon ?? 0} kg</Text>
                    <Text style={styles.ipccLbl}>Annual CO₂ Absorbed</Text>
                  </View>
                  <View style={styles.ipccCell}>
                    <Text style={styles.ipccVal}>{selectedRecord?.oxygen ?? 0} kg</Text>
                    <Text style={styles.ipccLbl}>Annual O₂ Produced</Text>
                  </View>
                  <View style={styles.ipccCell}>
                    <Text style={styles.ipccVal}>{selectedRecord?.health_score ?? 0} / 100</Text>
                    <Text style={styles.ipccLbl}>Health Score</Text>
                  </View>
                  <View style={styles.ipccCell}>
                    <Text style={styles.ipccVal}>{selectedRecord?.health_condition || 'Good'}</Text>
                    <Text style={styles.ipccLbl}>Condition</Text>
                  </View>
                </View>

                <Text style={styles.ipccMethodNote}>
                  Calculated using IPCC Chave Allometric Biomass Model (CF=0.47, R=0.26)
                </Text>
              </View>

              {/* Physical Dimensions */}
              <View style={styles.detailGrid}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Tree Age:</Text>
                  <Text style={styles.detailVal}>{selectedRecord?.age ? `${selectedRecord.age} Years` : '-'}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Tree Height:</Text>
                  <Text style={styles.detailVal}>{selectedRecord?.height ? `${selectedRecord.height} m` : '-'}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Trunk Diameter (DBH):</Text>
                  <Text style={styles.detailVal}>{selectedRecord?.diameter ? `${selectedRecord.diameter} cm` : '-'}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Canopy Width:</Text>
                  <Text style={styles.detailVal}>{selectedRecord?.canopy_width ? `${selectedRecord.canopy_width} m` : '-'}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Cover Area:</Text>
                  <Text style={styles.detailVal}>{selectedRecord?.cover_area ? `${selectedRecord.cover_area} sq.m` : '-'}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>GPS Coordinates:</Text>
                  <Text style={styles.detailVal}>
                    {selectedRecord?.latitude && selectedRecord?.longitude
                      ? `${selectedRecord.latitude}, ${selectedRecord.longitude}`
                      : '-'}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Location Address:</Text>
                  <Text style={styles.detailVal}>{selectedRecord?.address || '-'}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Audit Date:</Text>
                  <Text style={styles.detailVal}>{formatDate(selectedRecord?.createdAt)}</Text>
                </View>
              </View>
            </ScrollView>

            {/* Three Managed Action Buttons */}
            <View style={styles.modalActionRow}>
              {/* Button 1: Download PDF Report */}
              <Pressable
                style={[
                  styles.modalActionBtn,
                  styles.modalPdfBtn,
                  generatingPdfId === selectedRecord?.id && { opacity: 0.7 },
                ]}
                onPress={() => selectedRecord && handleDownloadPdf(selectedRecord)}
                disabled={generatingPdfId === selectedRecord?.id || deletingId === selectedRecord?.id}>
                {generatingPdfId === selectedRecord?.id ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <MaterialIcons name="picture-as-pdf" size={17} color="#ffffff" />
                    <Text style={styles.modalBtnText} numberOfLines={1}>
                      PDF Report
                    </Text>
                  </>
                )}
              </Pressable>

              {/* Button 2: View on Map */}
              <Pressable
                style={[styles.modalActionBtn, styles.modalMapBtn]}
                onPress={() => selectedRecord && handleViewOnMap(selectedRecord)}
                disabled={generatingPdfId === selectedRecord?.id || deletingId === selectedRecord?.id}>
                <MaterialIcons name="place" size={17} color="#ffffff" />
                <Text style={styles.modalBtnText} numberOfLines={1}>
                  View Map
                </Text>
              </Pressable>

              {/* Button 3: Delete Tree Record */}
              <Pressable
                style={[
                  styles.modalActionBtn,
                  styles.modalDeleteBtn,
                  deletingId === selectedRecord?.id && { opacity: 0.7 },
                ]}
                onPress={() => selectedRecord && handleDeleteTreeRecord(selectedRecord)}
                disabled={generatingPdfId === selectedRecord?.id || deletingId === selectedRecord?.id}>
                {deletingId === selectedRecord?.id ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <MaterialIcons name="delete-outline" size={17} color="#ffffff" />
                    <Text style={styles.modalBtnText} numberOfLines={1}>
                      Delete
                    </Text>
                  </>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f4f8f6',
  },
  headerContainer: {
    marginBottom: 2,
  },
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  topBarTextCol: {
    flex: 1,
    paddingRight: 10,
  },
  screenTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#123524',
  },
  screenSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  topBarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  quickProjectReportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#166534',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
  },
  quickProjectReportText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  uploadNewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1e7a4b',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  uploadNewText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  projectReportCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderLeftWidth: 4,
    borderLeftColor: '#16a34a',
    marginBottom: 12,
    shadowColor: '#16a34a',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  projectReportInfo: {
    flex: 1,
  },
  projectBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  projectTagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#dcfce7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  projectTagText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#15803d',
    letterSpacing: 0.3,
  },
  projectSpecimenCount: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748b',
  },
  projectReportCardTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f2e1e',
    marginBottom: 2,
  },
  projectReportCardSub: {
    fontSize: 10.5,
    color: '#64748b',
    lineHeight: 14,
  },
  projectDownloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#166534',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    shadowColor: '#166534',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 3,
  },
  projectDownloadBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#ffffff',
  },
  statCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  statIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#eaf6ee',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  statVal: {
    fontSize: 14,
    fontWeight: '800',
    color: '#123524',
  },
  statLbl: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 1,
    textAlign: 'center',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 0,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#1e293b',
    padding: 0,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 40,
    gap: 10,
  },
  loadingBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 13,
    color: '#64748b',
  },
  emptyBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#eaf6ee',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1e293b',
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  emptyUploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1e7a4b',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  emptyUploadText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 13,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  treeIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#eaf6ee',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardMainCol: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  treeName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#123524',
    flex: 1,
  },
  categoryChip: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  categoryText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#475569',
  },
  scientificName: {
    fontSize: 12,
    fontStyle: 'italic',
    color: '#64748b',
    marginTop: 1,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 11,
    color: '#64748b',
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    backgroundColor: '#f8fafc',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  addressText: {
    fontSize: 11,
    color: '#334155',
    fontWeight: '500',
    flex: 1,
  },
  addressFilterBadge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  addressFilterBadgeText: {
    fontSize: 9.5,
    color: '#15803d',
    fontWeight: '700',
  },
  locationControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    marginBottom: 8,
  },
  locationTitleBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  locationTitleText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#123524',
  },
  resetFilterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    maxWidth: 130,
  },
  resetFilterText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#15803d',
  },
  viewModeToggle: {
    flexDirection: 'row',
    backgroundColor: '#e2e8f0',
    borderRadius: 8,
    padding: 2,
  },
  viewModeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  viewModeBtnActive: {
    backgroundColor: '#1e7a4b',
    shadowColor: '#1e7a4b',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  viewModeBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
  },
  viewModeBtnTextActive: {
    color: '#ffffff',
  },
  locationChipsScroll: {
    gap: 8,
    paddingBottom: 6,
  },
  locationChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ffffff',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  locationChipActive: {
    backgroundColor: '#166534',
    borderColor: '#166534',
  },
  locationChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#166534',
    maxWidth: 160,
  },
  locationChipTextActive: {
    color: '#ffffff',
  },
  locationCountBadge: {
    backgroundColor: '#eaf6ee',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
  },
  locationCountBadgeActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  locationCountBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#15803d',
  },
  locationCountBadgeTextActive: {
    color: '#ffffff',
  },
  locationGroupSection: {
    marginBottom: 16,
    gap: 10,
  },
  locationGroupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#cde8d5',
    borderLeftWidth: 4,
    borderLeftColor: '#166534',
    shadowColor: '#0a1d12',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  locationGroupLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  locationGroupIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#eaf6ee',
    alignItems: 'center',
    justifyContent: 'center',
  },
  locationGroupTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#123524',
  },
  locationGroupMeta: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  groupFocusBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#f0fdf4',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  groupFocusBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803d',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  badgeCo2: {
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeCo2Text: {
    fontSize: 10,
    color: '#0369a1',
  },
  badgeO2: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeO2Text: {
    fontSize: 10,
    color: '#b45309',
  },
  badgeScore: {
    backgroundColor: '#eaf6ee',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeScoreText: {
    fontSize: 10,
    color: '#15803d',
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalBox: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: Platform.OS === 'ios' ? 28 : 18,
    maxHeight: '88%',
  },
  modalScrollBody: {
    maxHeight: '75%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#123524',
  },
  modalScientific: {
    fontSize: 13,
    fontStyle: 'italic',
    color: '#64748b',
    marginTop: 2,
  },
  modalCloseBtn: {
    padding: 4,
  },
  ipccBanner: {
    backgroundColor: '#f0fdf4',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#bbf7d0',
    marginBottom: 14,
  },
  ipccBannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  ipccBannerTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#166534',
  },
  ipccGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  ipccCell: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: '#dcfce7',
  },
  ipccVal: {
    fontSize: 13,
    fontWeight: '700',
    color: '#15803d',
  },
  ipccLbl: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 2,
  },
  ipccMethodNote: {
    fontSize: 9.5,
    color: '#4ade80',
    marginTop: 8,
    fontStyle: 'italic',
  },
  detailGrid: {
    gap: 8,
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  detailKey: {
    fontSize: 12,
    color: '#64748b',
  },
  detailVal: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1e293b',
    maxWidth: '60%',
    textAlign: 'right',
  },
  modalActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  modalActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 4,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  modalPdfBtn: {
    backgroundColor: '#166534',
    shadowColor: '#166534',
  },
  modalMapBtn: {
    backgroundColor: '#0284c7',
    shadowColor: '#0284c7',
  },
  modalDeleteBtn: {
    backgroundColor: '#dc2626',
    shadowColor: '#dc2626',
  },
  modalBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 12.5,
  },
  cardTopReportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#166534',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
    shadowColor: '#166534',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  cardTopReportText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
  },
});
