import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  ToastAndroid,
  View,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { AppHeader } from '@/components/app-header';
import { api } from '@/services/api';
import { AuthUser, resolveMediaUrl } from '@/services/auth';
import { generateAndShareTreePdf } from '@/services/pdfGenerator';
import { getCachedActiveProject, onActiveProjectChange } from '@/services/project';
import { getAuthUser } from '@/services/storage';

export interface LocationItem {
  id: number | string;
  name: string;
  code: string;
  type?: string | null;
  projectName?: string | null;
  status: string;
  boundaries?: Array<{ id: number; name: string; area?: string | null }>;
  boundariesCount?: number;
  treesCount?: number;
}

export default function LocationScreen() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedLocForTrees, setSelectedLocForTrees] = useState<LocationItem | null>(null);
  const [locTreesModalVisible, setLocTreesModalVisible] = useState(false);
  const [locTrees, setLocTrees] = useState<any[]>([]);
  const [loadingLocTrees, setLoadingLocTrees] = useState(false);
  const [generatingPdfId, setGeneratingPdfId] = useState<number | null>(null);

  // Add Boundary Modal State for Users
  const [boundaryModalVisible, setBoundaryModalVisible] = useState(false);
  const [targetLocationForBoundary, setTargetLocationForBoundary] = useState<LocationItem | null>(null);
  const [newBoundaryName, setNewBoundaryName] = useState('');
  const [newBoundaryArea, setNewBoundaryArea] = useState('');
  const [newBoundaryNotes, setNewBoundaryNotes] = useState('');
  const [savingBoundary, setSavingBoundary] = useState(false);

  const handleOpenAddBoundary = (loc?: LocationItem) => {
    if (loc) {
      setTargetLocationForBoundary(loc);
    } else if (locations.length > 0) {
      setTargetLocationForBoundary(locations[0]);
    } else {
      setTargetLocationForBoundary(null);
    }
    setNewBoundaryName('');
    setNewBoundaryArea('');
    setNewBoundaryNotes('');
    setBoundaryModalVisible(true);
  };

  const handleSaveBoundary = async () => {
    if (!targetLocationForBoundary) {
      Alert.alert('Required', 'Please select a location first.');
      return;
    }
    if (!newBoundaryName.trim()) {
      Alert.alert('Required', 'Please enter a boundary name.');
      return;
    }
    setSavingBoundary(true);
    try {
      const storedUser = await getAuthUser();
      const currentUserId = (storedUser as any)?.id || user?.id;
      await api.post('/setup/boundary', {
        forestId: Number(targetLocationForBoundary.id),
        name: newBoundaryName.trim(),
        area: newBoundaryArea.trim() || null,
        notes: newBoundaryNotes.trim() || null,
        user_id: currentUserId,
        userId: currentUserId,
      });
      if (Platform.OS === 'android') {
        ToastAndroid.show('Boundary added successfully!', ToastAndroid.SHORT);
      } else {
        Alert.alert('Success', 'Boundary added successfully!');
      }
      setBoundaryModalVisible(false);
      setTargetLocationForBoundary(null);
      setNewBoundaryName('');
      setNewBoundaryArea('');
      setNewBoundaryNotes('');
      await fetchLocations();
    } catch (err: any) {
      console.error('[Locations] Add boundary error:', err);
      Alert.alert('Error', err?.message || 'Could not add boundary');
    } finally {
      setSavingBoundary(false);
    }
  };

  // Load user details
  useEffect(() => {
    async function loadUser() {
      try {
        const storedUser = await getAuthUser();
        setUser(storedUser);
      } catch (e) {
        console.error('Failed to load user:', e);
      }
    }
    loadUser();
  }, []);

  // Fetch locations from backend API (filtered by active project matching frontend)
  const fetchLocations = useCallback(async () => {
    try {
      const storedUser = (await getAuthUser()) as AuthUser | null;
      if (storedUser) {
        setUser(storedUser);
      }
      const activeProjId =
        storedUser?.active_project_id ||
        user?.active_project_id ||
        getCachedActiveProject()?.id;

      const url = activeProjId ? `/setup/forests?projectId=${activeProjId}` : '/setup/forests';

      // 1. Primary: fetch from /setup/forests?projectId=...
      let fetchedList: LocationItem[] = [];
      try {
        const res = await api.get(url);
        const rows = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        fetchedList = rows.map((item: any) => ({
          id: item.id,
          name: item.name,
          code: `LOC-${String(item.id).padStart(3, '0')}`,
          type: item.type || 'Forest Zone',
          projectName: item.project?.name || null,
          status: item.status === 'active' ? 'Active' : 'Inactive',
          boundaries: Array.isArray(item.boundaries) ? item.boundaries : [],
          boundariesCount: Array.isArray(item.boundaries) ? item.boundaries.length : 0,
          treesCount: 0,
        }));
      } catch (err) {
        console.warn('[Locations] /setup/forests call error:', err);
      }

      // Fetch user tree records to show live tree audit count per location
      let treeList: any[] = [];
      try {
        const treeUrl = activeProjId ? `/tree/me?limit=200&projectId=${activeProjId}` : '/tree/me?limit=200';
        const treeRes = await api.get(treeUrl);
        treeList = Array.isArray(treeRes?.data) ? treeRes.data : Array.isArray(treeRes) ? treeRes : [];
      } catch (tErr) {
        console.warn('[Locations] Could not fetch tree records for counts:', tErr);
      }

      const countTreesForLoc = (locName: string) => {
        const target = locName.toLowerCase().trim();
        return treeList.filter((t) => {
          if (!t.address) return false;
          const addr = t.address.toLowerCase().trim();
          if (addr.includes(target) || target.includes(addr)) return true;
          const tokens = target.split(/\s+/).filter((w) => w.length > 2);
          return tokens.some((tok) => addr.includes(tok));
        }).length;
      };

      // Assign real treesCount
      fetchedList = fetchedList.map((loc) => ({
        ...loc,
        treesCount: countTreesForLoc(loc.name),
      }));

      setLocations(fetchedList);
    } catch (error) {
      console.error('[Locations] Failed to fetch locations:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.active_project_id]);

  // Auto-fetch whenever the Location tab is focused (e.g. after adding location or returning to tab)
  useFocusEffect(
    useCallback(() => {
      fetchLocations();
    }, [fetchLocations])
  );

  // Listen for active project changes from SideDrawer
  useEffect(() => {
    const unsub = onActiveProjectChange((newProj) => {
      if (newProj) {
        setUser((prev) => (prev ? { ...prev, active_project_id: newProj.id, project_name: newProj.name } : prev));
        fetchLocations();
      }
    });
    return unsub;
  }, [fetchLocations]);

  async function handleOpenLocationTrees(loc: LocationItem) {
    setSelectedLocForTrees(loc);
    setLocTreesModalVisible(true);
    setLoadingLocTrees(true);
    try {
      const activeProjId =
        user?.active_project_id ||
        getCachedActiveProject()?.id ||
        (await getAuthUser())?.active_project_id;
      const url = activeProjId ? `/tree/me?limit=100&projectId=${activeProjId}` : '/tree/me?limit=100';
      const res = await api.get<{ status: boolean; data: any[] }>(url);
      const allTrees = Array.isArray(res) ? res : res?.data || [];
      const locTarget = loc.name.toLowerCase().trim();
      const matched = allTrees.filter((t: any) => {
        if (!t.address) return false;
        const addr = t.address.toLowerCase().trim();
        if (addr.includes(locTarget) || locTarget.includes(addr)) return true;
        const tokens = locTarget.split(/\s+/).filter((w) => w.length > 2);
        return tokens.some((tok) => addr.includes(tok));
      });
      setLocTrees(matched);
    } catch (err) {
      console.warn('[Locations] fetch location trees error:', err);
      setLocTrees([]);
    } finally {
      setLoadingLocTrees(false);
    }
  }

  async function handleDownloadTreePdf(tree: any) {
    try {
      setGeneratingPdfId(tree.id);
      await generateAndShareTreePdf(tree);
    } catch (err) {
      console.error('PDF generation error:', err);
    } finally {
      setGeneratingPdfId(null);
    }
  }

  useEffect(() => {
    fetchLocations();
  }, [fetchLocations]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchLocations();
  }, [fetchLocations]);

  const filteredLocations = locations.filter((loc) => {
    const q = searchQuery.toLowerCase();
    return (
      loc.name.toLowerCase().includes(q) ||
      loc.code.toLowerCase().includes(q) ||
      (loc.type && loc.type.toLowerCase().includes(q)) ||
      (loc.projectName && loc.projectName.toLowerCase().includes(q))
    );
  });

  return (
    <View style={styles.safeArea}>
      {/* Global Fixed Header */}
      <AppHeader activeScreen="location" user={user} />

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#1e7a4b']}
            tintColor="#1e7a4b"
          />
        }>

        {/* Top Action Header Bar with "Add Location" Button */}
        <View style={styles.topActionBar}>
          <View style={styles.topActionLeft}>
            <Text style={styles.topActionTitle}>Audit Locations</Text>
            <Text style={styles.topActionSubtitle}>
              {loading
                ? 'Syncing locations...'
                : `${locations.length} registered ${locations.length === 1 ? 'site' : 'sites'}`}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {/* Add Boundary Button for Users */}
            <Pressable
              style={({ pressed }) => [
                styles.addBoundaryBtn,
                pressed && styles.addBoundaryBtnPressed,
              ]}
              onPress={() => handleOpenAddBoundary()}>
              <MaterialIcons name="layers" size={17} color="#2563eb" />
              <Text style={styles.addBoundaryBtnText}>+ Boundary</Text>
            </Pressable>

            {/* Top Add Location Button */}
            <Pressable
              style={({ pressed }) => [
                styles.addLocationBtn,
                pressed && styles.addLocationBtnPressed,
              ]}
              onPress={() => router.push('/(tabs)/add-location')}>
              <MaterialIcons name="add-circle" size={18} color="#ffffff" />
              <Text style={styles.addLocationBtnText}>Add Location</Text>
            </Pressable>
          </View>
        </View>

        {/* Search Bar */}
        <View style={styles.searchBar}>
          <MaterialIcons name="search" size={20} color="#64748b" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search site name, code, type, or project..."
            placeholderTextColor="#94a3b8"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery ? (
            <Pressable onPress={() => setSearchQuery('')} hitSlop={6}>
              <MaterialIcons name="close" size={18} color="#64748b" />
            </Pressable>
          ) : null}
        </View>

        {/* Locations List Card */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardHeaderIcon}>
              <MaterialIcons name="place" size={22} color="#1e7a4b" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>GPS Audit Sites & Zones</Text>
              <Text style={styles.cardSub}>
                {filteredLocations.length} active environmental zones
              </Text>
            </View>
            {/* Quick mini Add button inside card */}
            <Pressable
              style={styles.miniAddBtn}
              onPress={() => router.push('/(tabs)/add-location')}
              hitSlop={8}>
              <MaterialIcons name="add" size={20} color="#1e7a4b" />
            </Pressable>
          </View>

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color="#1e7a4b" />
              <Text style={styles.loadingText}>Fetching audit locations from server...</Text>
            </View>
          ) : filteredLocations.length === 0 ? (
            <View style={styles.emptyBox}>
              <View style={styles.emptyIconCircle}>
                <MaterialIcons name="add-location-alt" size={32} color="#1e7a4b" />
              </View>
              <Text style={styles.emptyTitle}>
                {searchQuery ? 'No matching locations found' : 'No locations added yet'}
              </Text>
              <Text style={styles.emptyDesc}>
                {searchQuery
                  ? 'Try searching with a different keyword or clear your search query.'
                  : 'Start by creating your first audit location to organize your tree audits.'}
              </Text>
              <Pressable
                style={({ pressed }) => [
                  styles.emptyAddBtn,
                  pressed && styles.addLocationBtnPressed,
                ]}
                onPress={() => router.push('/(tabs)/add-location')}>
                <MaterialIcons name="add" size={18} color="#ffffff" />
                <Text style={styles.emptyAddBtnText}>+ Add First Location</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.locationList}>
              {filteredLocations.map((loc) => {
                const isActive = loc.status === 'Active';

                return (
                  <View key={String(loc.id)} style={styles.locationCard}>
                    {/* Top Row: Code & Status */}
                    <View style={styles.locationTopRow}>
                      <View style={styles.codeBadge}>
                        <MaterialIcons name="tag" size={12} color="#1e7a4b" />
                        <Text style={styles.codeBadgeText}>{loc.code}</Text>
                      </View>
                      <View
                        style={[
                          styles.statusBadge,
                          isActive ? styles.statusActive : styles.statusInactive,
                        ]}>
                        <View
                          style={[
                            styles.statusDot,
                            { backgroundColor: isActive ? '#1e7a4b' : '#94a3b8' },
                          ]}
                        />
                        <Text
                          style={[
                            styles.statusText,
                            isActive ? styles.statusTextActive : styles.statusTextInactive,
                          ]}>
                          {loc.status}
                        </Text>
                      </View>
                    </View>

                    {/* Location Name */}
                    <Text style={styles.locationName}>{loc.name}</Text>

                    {/* Details: Type & Project */}
                    <View style={styles.tagsRow}>
                      {loc.type ? (
                        <View style={styles.typeBadge}>
                          <MaterialIcons name="eco" size={13} color="#166534" />
                          <Text style={styles.typeBadgeText} numberOfLines={1}>
                            {loc.type}
                          </Text>
                        </View>
                      ) : null}

                      {loc.projectName ? (
                        <View style={styles.projectBadge}>
                          <MaterialIcons name="folder" size={13} color="#1e40af" />
                          <Text style={styles.projectBadgeText} numberOfLines={1}>
                            {loc.projectName}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    {/* Real Boundaries Tags from API */}
                    {loc.boundaries && loc.boundaries.length > 0 ? (
                      <View style={styles.boundariesBlock}>
                        <View style={styles.boundariesBlockHeader}>
                          <MaterialIcons name="layers" size={13} color="#2563eb" />
                          <Text style={styles.boundariesBlockTitle}>
                            Boundaries ({loc.boundaries.length}):
                          </Text>
                        </View>
                        <View style={styles.boundaryPillsWrap}>
                          {loc.boundaries.map((b) => (
                            <View key={b.id} style={styles.boundaryPill}>
                              <Text style={styles.boundaryPillText}>{b.name}</Text>
                              {b.area ? (
                                <Text style={styles.boundaryPillArea}>• {b.area}</Text>
                              ) : null}
                            </View>
                          ))}
                        </View>
                      </View>
                    ) : null}

                    {/* Footer Row: Boundary Count & Actions */}
                    <View style={styles.locationFooterRow}>
                      <View style={styles.boundaryInfo}>
                        <MaterialIcons name="layers" size={14} color="#64748b" />
                        <Text style={styles.boundaryInfoText}>
                          {loc.boundariesCount ?? 0} Plots
                        </Text>
                      </View>

                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        {/* + Plot Button for Users */}
                        <Pressable
                          style={styles.actionPillBoundary}
                          onPress={() => handleOpenAddBoundary(loc)}>
                          <MaterialIcons name="layers" size={13} color="#2563eb" />
                          <Text style={styles.actionPillBoundaryText}>+ Plot</Text>
                        </Pressable>

                        <Pressable
                          style={styles.actionPillTrees}
                          onPress={() => handleOpenLocationTrees(loc)}>
                          <MaterialIcons name="park" size={14} color="#15803d" />
                          <Text style={styles.actionPillTreesText}>
                            Trees ({loc.treesCount ?? 0})
                          </Text>
                          <MaterialIcons name="chevron-right" size={14} color="#15803d" />
                        </Pressable>

                        <Pressable
                          style={styles.actionPill}
                          onPress={() => router.push(`/(tabs)/tree-upload?location=${encodeURIComponent(loc.name)}`)}>
                          <Text style={styles.actionPillText}>Audit</Text>
                          <MaterialIcons name="add" size={14} color="#1e7a4b" />
                        </Pressable>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* ── Location Tree Records Modal (Direct Live API Data) ── */}
      <Modal
        visible={locTreesModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setLocTreesModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <MaterialIcons name="place" size={20} color="#15803d" />
                  <Text style={styles.modalTitle} numberOfLines={1}>
                    {selectedLocForTrees?.name || 'Site Trees'}
                  </Text>
                </View>
                <Text style={styles.modalSubtitle}>
                  Live Audited Trees from Field API
                </Text>
              </View>
              <Pressable
                onPress={() => setLocTreesModalVisible(false)}
                style={styles.modalCloseBtn}>
                <MaterialIcons name="close" size={20} color="#64748b" />
              </Pressable>
            </View>

            {/* Live Aggregate Metrics for this Location */}
            <View style={styles.modalMetricsRow}>
              <View style={styles.modalMetricItem}>
                <Text style={styles.modalMetricVal}>{locTrees.length}</Text>
                <Text style={styles.modalMetricLbl}>Trees Audited</Text>
              </View>
              <View style={styles.modalMetricItem}>
                <Text style={[styles.modalMetricVal, { color: '#0284c7' }]}>
                  {Math.round(locTrees.reduce((acc, t) => acc + (Number(t.carbon) || 0), 0) * 10) / 10} kg
                </Text>
                <Text style={styles.modalMetricLbl}>CO₂ / yr (IPCC)</Text>
              </View>
              <View style={styles.modalMetricItem}>
                <Text style={[styles.modalMetricVal, { color: '#d97706' }]}>
                  {Math.round(locTrees.reduce((acc, t) => acc + (Number(t.oxygen) || 0), 0) * 10) / 10} kg
                </Text>
                <Text style={styles.modalMetricLbl}>O₂ Produced / yr</Text>
              </View>
            </View>

            {/* Tree Records List */}
            {loadingLocTrees ? (
              <View style={styles.modalLoadingBox}>
                <ActivityIndicator size="large" color="#1e7a4b" />
                <Text style={styles.modalLoadingText}>Loading location trees from API...</Text>
              </View>
            ) : locTrees.length === 0 ? (
              <View style={styles.modalEmptyBox}>
                <View style={styles.modalEmptyIcon}>
                  <MaterialIcons name="park" size={32} color="#94a3b8" />
                </View>
                <Text style={styles.modalEmptyTitle}>No trees logged for this site yet</Text>
                <Text style={styles.modalEmptySub}>
                  Be the first to record and audit trees at {selectedLocForTrees?.name}.
                </Text>
                <Pressable
                  style={styles.modalAuditNowBtn}
                  onPress={() => {
                    setLocTreesModalVisible(false);
                    router.push(
                      `/(tabs)/tree-upload?location=${encodeURIComponent(selectedLocForTrees?.name || '')}`
                    );
                  }}>
                  <MaterialIcons name="add" size={16} color="#ffffff" />
                  <Text style={styles.modalAuditNowBtnText}>Audit Tree Now</Text>
                </Pressable>
              </View>
            ) : (
              <ScrollView
                style={styles.modalTreeList}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 16, gap: 10 }}>
                {locTrees.map((tree) => (
                  <View key={tree.id} style={styles.treeRecordCard}>
                    <View style={styles.treeRecordTop}>
                      {tree.images && tree.images.length > 0 ? (
                        <Image
                          source={{ uri: resolveMediaUrl(tree.images[0]) || '' }}
                          style={styles.treeRecordThumb}
                          contentFit="cover"
                        />
                      ) : (
                        <View style={styles.treeRecordIcon}>
                          <MaterialIcons name="park" size={20} color="#15803d" />
                        </View>
                      )}

                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                          <Text style={styles.treeRecordName} numberOfLines={1}>
                            {tree.tree_name}
                          </Text>
                          {tree.category ? (
                            <View style={styles.treeRecordCategoryChip}>
                              <Text style={styles.treeRecordCategoryText}>{tree.category}</Text>
                            </View>
                          ) : null}
                        </View>
                        {tree.scientific_name ? (
                          <Text style={styles.treeRecordScientific} numberOfLines={1}>
                            {tree.scientific_name}
                          </Text>
                        ) : null}
                      </View>

                      {/* Download PDF Button */}
                      <Pressable
                        style={[styles.treeRecordPdfBtn, generatingPdfId === tree.id && { opacity: 0.7 }]}
                        onPress={() => handleDownloadTreePdf(tree)}
                        disabled={generatingPdfId === tree.id}>
                        {generatingPdfId === tree.id ? (
                          <ActivityIndicator size="small" color="#ffffff" />
                        ) : (
                          <>
                            <MaterialIcons name="picture-as-pdf" size={13} color="#ffffff" />
                            <Text style={styles.treeRecordPdfBtnText}>PDF</Text>
                          </>
                        )}
                      </Pressable>
                    </View>

                    {/* Meta info */}
                    <View style={styles.treeRecordMetaRow}>
                      {tree.age ? (
                        <Text style={styles.treeRecordMetaText}>• {tree.age} yrs</Text>
                      ) : null}
                      {tree.height ? (
                        <Text style={styles.treeRecordMetaText}>• {tree.height}m height</Text>
                      ) : null}
                      {tree.diameter ? (
                        <Text style={styles.treeRecordMetaText}>• {tree.diameter}cm DBH</Text>
                      ) : null}
                      {tree.health_condition ? (
                        <Text style={styles.treeRecordMetaText}>• {tree.health_condition}</Text>
                      ) : null}
                    </View>

                    {/* Environmental Sequestration Badges */}
                    <View style={styles.treeRecordFooter}>
                      <View style={styles.treeCo2Badge}>
                        <Text style={styles.treeCo2Text}>CO₂: {tree.carbon || 0} kg/yr</Text>
                      </View>
                      <View style={styles.treeO2Badge}>
                        <Text style={styles.treeO2Text}>O₂: {tree.oxygen || 0} kg/yr</Text>
                      </View>
                      {tree.address ? (
                        <Text style={styles.treeAddressText} numberOfLines={1}>
                          📍 {tree.address}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                ))}
              </ScrollView>
            )}

            {/* Bottom Modal Footer Actions */}
            <View style={styles.modalFooterRow}>
              <Pressable
                style={styles.modalActionFullRegistry}
                onPress={() => {
                  setLocTreesModalVisible(false);
                  router.push(
                    `/(tabs)/tree-records?location=${encodeURIComponent(selectedLocForTrees?.name || '')}`
                  );
                }}>
                <MaterialIcons name="open-in-new" size={15} color="#15803d" />
                <Text style={styles.modalActionFullRegistryText}>Open in Registry</Text>
              </Pressable>

              <Pressable
                style={styles.modalActionAddTree}
                onPress={() => {
                  setLocTreesModalVisible(false);
                  router.push(
                    `/(tabs)/tree-upload?location=${encodeURIComponent(selectedLocForTrees?.name || '')}`
                  );
                }}>
                <MaterialIcons name="add" size={16} color="#ffffff" />
                <Text style={styles.modalActionAddTreeText}>Audit Tree</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* ─── ADD BOUNDARY MODAL (For Users) ─── */}
      <Modal
        visible={boundaryModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setBoundaryModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { backgroundColor: '#ffffff', width: '100%', maxHeight: '90%' }]}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderTitleBox}>
                <View style={[styles.modalHeaderIcon, { backgroundColor: '#eff6ff' }]}>
                  <MaterialIcons name="layers" size={22} color="#2563eb" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle}>Add Boundary Plot</Text>
                  <Text style={styles.modalSubtitle}>
                    {targetLocationForBoundary
                      ? `Attach to: ${targetLocationForBoundary.name}`
                      : 'Create boundary under location'}
                  </Text>
                </View>
              </View>
              <Pressable
                style={styles.modalCloseBtn}
                onPress={() => setBoundaryModalVisible(false)}
                hitSlop={8}>
                <MaterialIcons name="close" size={22} color="#64748b" />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              style={{ backgroundColor: '#ffffff' }}
              contentContainerStyle={{ paddingBottom: 20 }}>
              {/* Target Location Selector */}
              <Text style={styles.fieldLabel}>Selected Location *</Text>
              <View style={styles.locationSelectorWrap}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {locations.map((l) => {
                    const isSelected = targetLocationForBoundary?.id === l.id;
                    return (
                      <Pressable
                        key={String(l.id)}
                        onPress={() => setTargetLocationForBoundary(l)}
                        style={[
                          styles.locationChip,
                          isSelected && styles.locationChipSelected,
                        ]}>
                        <MaterialIcons
                          name="place"
                          size={14}
                          color={isSelected ? '#ffffff' : '#1e7a4b'}
                        />
                        <Text
                          style={[
                            styles.locationChipText,
                            isSelected && styles.locationChipTextSelected,
                          ]}>
                          {l.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Boundary Name */}
              <Text style={styles.fieldLabel}>Boundary Name *</Text>
              <TextInput
                style={styles.formInput}
                placeholder="e.g. Zone A, North Ridge Plot..."
                placeholderTextColor="#94a3b8"
                value={newBoundaryName}
                onChangeText={setNewBoundaryName}
              />

              {/* Area */}
              <Text style={styles.fieldLabel}>Area (Optional)</Text>
              <TextInput
                style={styles.formInput}
                placeholder="e.g. 2.4 ha, 50 Acres..."
                placeholderTextColor="#94a3b8"
                value={newBoundaryArea}
                onChangeText={setNewBoundaryArea}
              />

              {/* Notes */}
              <Text style={styles.fieldLabel}>Notes (Optional)</Text>
              <TextInput
                style={[styles.formInput, { height: 70, textAlignVertical: 'top' }]}
                placeholder="Landmarks, soil remarks, survey notes..."
                placeholderTextColor="#94a3b8"
                multiline
                numberOfLines={3}
                value={newBoundaryNotes}
                onChangeText={setNewBoundaryNotes}
              />

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 16, marginBottom: 20 }}>
                <Pressable
                  style={styles.modalCancelBtn}
                  onPress={() => setBoundaryModalVisible(false)}
                  disabled={savingBoundary}>
                  <Text style={styles.modalCancelBtnText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={[
                    styles.modalSaveBtn,
                    (!newBoundaryName.trim() || savingBoundary) && { opacity: 0.6 },
                  ]}
                  onPress={handleSaveBoundary}
                  disabled={!newBoundaryName.trim() || savingBoundary}>
                  {savingBoundary ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Text style={styles.modalSaveBtnText}>Save Boundary</Text>
                  )}
                </Pressable>
              </View>
            </ScrollView>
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
  container: {
    flexGrow: 1,
    padding: 16,
    gap: 14,
    paddingBottom: 40,
  },

  /* Top Action Bar */
  topActionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#edf2ee',
    shadowColor: '#0a1d12',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  topActionLeft: {
    flex: 1,
  },
  topActionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
  },
  topActionSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  addLocationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1e7a4b',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    shadowColor: '#1e7a4b',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  addLocationBtnPressed: {
    backgroundColor: '#166534',
  },
  addLocationBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },

  /* Search Bar */
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 12 : 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 10,
    shadowColor: '#0a1d12',
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
  },

  /* Sites Card Container */
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: '#edf2ee',
    shadowColor: '#0a1d12',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  cardHeaderIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#eaf6ee',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  cardSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 1,
  },
  miniAddBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#eaf6ee',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Location Cards List */
  locationList: {
    gap: 12,
  },
  locationCard: {
    backgroundColor: '#f8faf9',
    borderRadius: 14,
    padding: 14,
    gap: 8,
    borderWidth: 1,
    borderColor: '#e7ede9',
  },
  locationTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  codeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#eaf6ee',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  codeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1e7a4b',
    letterSpacing: 0.3,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusActive: {
    backgroundColor: '#dcfce7',
  },
  statusInactive: {
    backgroundColor: '#f1f5f9',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusTextActive: {
    color: '#15803d',
  },
  statusTextInactive: {
    color: '#64748b',
  },
  locationName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginVertical: 2,
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f0fdf4',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#dcfce7',
  },
  typeBadgeText: {
    fontSize: 11,
    color: '#166534',
    fontWeight: '600',
  },
  projectBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  projectBadgeText: {
    fontSize: 11,
    color: '#1e40af',
    fontWeight: '600',
  },
  locationFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#edf2ee',
  },
  boundaryInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  boundaryInfoText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#ffffff',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#cde8d5',
  },
  actionPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1e7a4b',
  },
  actionPillTrees: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#eaf6ee',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  actionPillTreesText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803d',
  },

  /* Loading and Empty states */
  loadingBox: {
    paddingVertical: 36,
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 13,
    color: '#64748b',
  },
  emptyBox: {
    paddingVertical: 32,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 8,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#eaf6ee',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 280,
  },
  emptyAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1e7a4b',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 10,
  },
  emptyAddBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },

  /* Boundaries Display Block */
  boundariesBlock: {
    backgroundColor: '#eff6ff',
    borderRadius: 8,
    padding: 8,
    gap: 5,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  boundariesBlockHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  boundariesBlockTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1e40af',
  },
  boundaryPillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  boundaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#ffffff',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  boundaryPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#1e3a8a',
  },
  boundaryPillArea: {
    fontSize: 10,
    color: '#3b82f6',
    fontWeight: '500',
  },

  /* ── Location Trees Modal Styles ── */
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
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#123524',
    flex: 1,
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalMetricsRow: {
    flexDirection: 'row',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    justifyContent: 'space-around',
  },
  modalMetricItem: {
    alignItems: 'center',
  },
  modalMetricVal: {
    fontSize: 14,
    fontWeight: '800',
    color: '#15803d',
  },
  modalMetricLbl: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 2,
  },
  modalLoadingBox: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 10,
  },
  modalLoadingText: {
    fontSize: 13,
    color: '#64748b',
  },
  modalEmptyBox: {
    paddingVertical: 36,
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  modalEmptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  modalEmptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1e293b',
    textAlign: 'center',
  },
  modalEmptySub: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 14,
  },
  modalAuditNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1e7a4b',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  modalAuditNowBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  modalTreeList: {
    maxHeight: 360,
  },
  treeRecordCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  treeRecordTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  treeRecordThumb: {
    width: 36,
    height: 36,
    borderRadius: 8,
  },
  treeRecordIcon: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#eaf6ee',
    alignItems: 'center',
    justifyContent: 'center',
  },
  treeRecordName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    flex: 1,
  },
  treeRecordScientific: {
    fontSize: 11,
    fontStyle: 'italic',
    color: '#64748b',
  },
  treeRecordCategoryChip: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginLeft: 6,
  },
  treeRecordCategoryText: {
    fontSize: 9.5,
    color: '#475569',
    fontWeight: '600',
  },
  treeRecordPdfBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#166534',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  treeRecordPdfBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  treeRecordMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  treeRecordMetaText: {
    fontSize: 11,
    color: '#64748b',
  },
  treeRecordFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  treeCo2Badge: {
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  treeCo2Text: {
    fontSize: 10,
    color: '#0369a1',
    fontWeight: '600',
  },
  treeO2Badge: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  treeO2Text: {
    fontSize: 10,
    color: '#b45309',
    fontWeight: '600',
  },
  treeAddressText: {
    fontSize: 10,
    color: '#64748b',
    flex: 1,
    textAlign: 'right',
  },
  modalFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  modalActionFullRegistry: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#f0fdf4',
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  modalActionFullRegistryText: {
    color: '#15803d',
    fontSize: 12.5,
    fontWeight: '700',
  },
  modalActionAddTree: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#1e7a4b',
    paddingVertical: 11,
    borderRadius: 12,
  },
  modalActionAddTreeText: {
    color: '#ffffff',
    fontSize: 12.5,
    fontWeight: '700',
  },

  /* User Add Boundary Button */
  addBoundaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#eff6ff',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  addBoundaryBtnPressed: {
    opacity: 0.8,
    backgroundColor: '#dbeafe',
  },
  addBoundaryBtnText: {
    color: '#1d4ed8',
    fontSize: 12.5,
    fontWeight: '700',
  },

  /* Card Action Pill Boundary */
  actionPillBoundary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  actionPillBoundaryText: {
    color: '#2563eb',
    fontSize: 11,
    fontWeight: '700',
  },

  /* Boundary Modal Form Styles */
  modalCard: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 18,
    paddingHorizontal: 18,
    overflow: 'hidden',
  },
  modalHeaderTitleBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  modalHeaderIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
    marginTop: 10,
  },
  formInput: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: '#0f172a',
  },
  locationSelectorWrap: {
    marginBottom: 4,
  },
  locationChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  locationChipSelected: {
    backgroundColor: '#1e7a4b',
    borderColor: '#1e7a4b',
  },
  locationChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  locationChipTextSelected: {
    color: '#ffffff',
  },
  modalCancelBtn: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748b',
  },
  modalSaveBtn: {
    flex: 2,
    backgroundColor: '#1e7a4b',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSaveBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },
});
