import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  ToastAndroid,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { api } from '@/services/api';
import { getAuthUser } from '@/services/storage';

interface ProjectOption {
  id: number;
  name: string;
  description?: string | null;
  status?: string;
}

interface BoundaryOption {
  id: number;
  name: string;
  area?: string | null;
  notes?: string | null;
  forest_id?: number | null;
  project_id?: number | null;
  forest?: { id: number; name: string } | null;
  project?: { id: number; name: string } | null;
}

export default function AddLocationScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [currentUser, setCurrentUser] = useState<any>(null);

  // Projects State
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [projectModalVisible, setProjectModalVisible] = useState(false);
  const [projectSearchText, setProjectSearchText] = useState('');

  // Boundaries State (fetched from API)
  const [boundaries, setBoundaries] = useState<BoundaryOption[]>([]);
  const [loadingBoundaries, setLoadingBoundaries] = useState(false);
  const [selectedBoundaryId, setSelectedBoundaryId] = useState<number | 'new' | null>(null);
  const [boundaryModalVisible, setBoundaryModalVisible] = useState(false);
  const [boundarySearchText, setBoundarySearchText] = useState('');

  // Form Fields
  const [boundaryChoice, setBoundaryChoice] = useState<'new' | 'existing' | 'none'>('new');
  const [locationName, setLocationName] = useState('');
  const [customBoundaryName, setCustomBoundaryName] = useState('');
  const [boundaryArea, setBoundaryArea] = useState('');
  const [cityOrArea, setCityOrArea] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    getAuthUser().then((u) => {
      if (u) setCurrentUser(u);
    });
  }, []);

  // Load Projects from API (strictly user assigned projects from profile)
  const loadProjects = async () => {
    try {
      setLoadingProjects(true);
      // 1. Primary: load user's assigned projects from /profile/me
      const profile = await api.get('/profile/me');
      const userProjects = profile?.projects || profile?.data?.projects || [];
      if (Array.isArray(userProjects) && userProjects.length > 0) {
        const mapped = userProjects.map((p: any) => ({
          id: p.id,
          name: p.name,
          description: p.description,
          status: p.status,
        }));
        setProjects(mapped);
        const activeProjId = profile?.user?.active_project_id || profile?.data?.user?.active_project_id;
        if (activeProjId && mapped.some((p: any) => p.id === activeProjId)) {
          setSelectedProjectId(activeProjId);
        } else if (!selectedProjectId) {
          setSelectedProjectId(mapped[0].id);
        }
        return;
      }

      // 2. Fallback: check setup projects
      const res = await api.get('/setup/projects?limit=50');
      const rows = res?.data || (Array.isArray(res) ? res : []);
      if (Array.isArray(rows) && rows.length > 0) {
        const mapped = rows.map((p: any) => ({
          id: p.id,
          name: p.name,
          description: p.description,
          status: p.status,
        }));
        setProjects(mapped);
        if (!selectedProjectId) {
          setSelectedProjectId(mapped[0].id);
        }
      }
    } catch (err) {
      console.warn('[AddLocation] Failed to load projects:', err);
    } finally {
      setLoadingProjects(false);
    }
  };

  // Load Boundaries from API (GET /setup/boundaries or fallback to /profile/me)
  const loadBoundaries = async () => {
    try {
      setLoadingBoundaries(true);
      // 1. Try primary endpoint /setup/boundaries
      try {
        const res = await api.get('/setup/boundaries');
        const rows = res?.data || (Array.isArray(res) ? res : []);
        if (Array.isArray(rows) && rows.length > 0) {
          setBoundaries(rows);
          return;
        }
      } catch (e) {
        console.warn('[AddLocation] /setup/boundaries call failed, trying profile:', e);
      }

      // 2. Fallback: load from profile/me
      const profile = await api.get('/profile/me');
      const userBoundaries = profile?.boundaries || profile?.data?.boundaries || [];
      if (Array.isArray(userBoundaries) && userBoundaries.length > 0) {
        setBoundaries(userBoundaries);
        return;
      }

      // 3. Fallback: load from /setup/tree
      const treeRes = await api.get('/setup/tree');
      const projectsList = Array.isArray(treeRes?.data) ? treeRes.data : [];
      const extracted: BoundaryOption[] = [];
      for (const p of projectsList) {
        if (Array.isArray(p.forests)) {
          for (const f of p.forests) {
            if (Array.isArray(f.boundaries)) {
              for (const b of f.boundaries) {
                extracted.push({
                  id: b.id,
                  name: b.name,
                  area: b.area,
                  notes: b.notes,
                  forest_id: f.id,
                  project_id: p.id,
                  forest: { id: f.id, name: f.name },
                  project: { id: p.id, name: p.name },
                });
              }
            }
          }
        }
      }
      if (extracted.length > 0) {
        setBoundaries(extracted);
      }
    } catch (err) {
      console.warn('[AddLocation] Failed to load boundaries:', err);
    } finally {
      setLoadingBoundaries(false);
    }
  };

  useEffect(() => {
    loadProjects();
    loadBoundaries();
  }, []);

  const selectedProject = projects.find((p) => p.id === selectedProjectId) || null;

  // Filter boundaries by selected project if project is chosen
  const scopedBoundaries = selectedProjectId
    ? boundaries.filter((b) => !b.project_id || b.project_id === selectedProjectId)
    : boundaries;

  const filteredProjects = projects.filter((p) =>
    p.name.toLowerCase().includes(projectSearchText.toLowerCase())
  );

  const filteredBoundaries = scopedBoundaries.filter((b) => {
    const q = boundarySearchText.toLowerCase();
    return (
      b.name.toLowerCase().includes(q) ||
      (b.area && b.area.toLowerCase().includes(q)) ||
      (b.forest?.name && b.forest.name.toLowerCase().includes(q))
    );
  });

  const selectedBoundary =
    selectedBoundaryId && selectedBoundaryId !== 'new'
      ? boundaries.find((b) => b.id === selectedBoundaryId) || null
      : null;

  const handleSaveLocation = async () => {
    const trimmedName = locationName.trim();
    if (!trimmedName) {
      if (Platform.OS === 'android') {
        ToastAndroid.show('Please enter a location name', ToastAndroid.SHORT);
      } else {
        Alert.alert('Required Field', 'Please enter a location name.');
      }
      return;
    }

    setSubmitting(true);
    try {
      // Determine boundary name & area
      let effectiveBoundaryName = '';
      let effectiveBoundaryArea = boundaryArea.trim();

      if (boundaryChoice === 'new' && customBoundaryName.trim()) {
        effectiveBoundaryName = customBoundaryName.trim();
      } else if (boundaryChoice === 'existing' && selectedBoundary) {
        effectiveBoundaryName = selectedBoundary.name;
        if (!effectiveBoundaryArea && selectedBoundary.area) {
          effectiveBoundaryArea = selectedBoundary.area;
        }
      } else if (customBoundaryName.trim()) {
        effectiveBoundaryName = customBoundaryName.trim();
      }

      const storedUser = await getAuthUser();
      const currentUserId = (storedUser as any)?.id || currentUser?.id;

      const payload: {
        name: string;
        type?: string;
        projectId?: number;
        boundaryName?: string;
        boundaryArea?: string;
        boundaryNotes?: string;
        user_id?: number;
        userId?: number;
      } = {
        name: trimmedName,
        type: effectiveBoundaryName
          ? `Boundary: ${effectiveBoundaryName}`
          : cityOrArea.trim()
            ? `Zone - ${cityOrArea.trim()}`
            : 'Forest Zone',
        user_id: currentUserId,
        userId: currentUserId,
      };

      if (selectedProjectId) {
        payload.projectId = selectedProjectId;
      }

      if (effectiveBoundaryName) {
        payload.boundaryName = effectiveBoundaryName;
        if (effectiveBoundaryArea) {
          payload.boundaryArea = effectiveBoundaryArea;
        }
        if (notes.trim()) {
          payload.boundaryNotes = notes.trim();
        }
      }

      await api.post('/setup/forest', payload);

      if (Platform.OS === 'android') {
        ToastAndroid.show('Location created successfully!', ToastAndroid.LONG);
      } else {
        Alert.alert('Success', 'Location added successfully!');
      }

      // Navigate to the Location tab so user sees the newly added location
      router.replace('/(tabs)/location');
    } catch (err: any) {
      console.error('[AddLocation] Error creating location:', err);
      const errMsg = err?.message || 'Failed to save location. Please try again.';
      if (Platform.OS === 'android') {
        ToastAndroid.show(errMsg, ToastAndroid.LONG);
      } else {
        Alert.alert('Error', errMsg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.keyboardRoot}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.root, { paddingTop: Math.max(insets.top, 12) }]}>
        {/* Custom Header with Back Button */}
        <View style={styles.headerBar}>
          <Pressable
            style={({ pressed }) => [styles.backBtn, pressed && styles.backBtnPressed]}
            onPress={() => router.back()}
            hitSlop={8}>
            <MaterialIcons name="arrow-back" size={24} color="#0f172a" />
          </Pressable>
          <View style={styles.headerTitleBox}>
            <Text style={styles.headerTitle}>Add New Location</Text>
            <Text style={styles.headerSubtitle}>Create a field audit site or forest zone</Text>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 24) + 40 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">

          {/* Banner Card */}
          <View style={styles.infoBanner}>
            <View style={styles.infoIconBox}>
              <MaterialIcons name="add-location-alt" size={26} color="#1e7a4b" />
            </View>
            <View style={styles.infoTextBox}>
              <Text style={styles.infoTitle}>GPS Zone & Forest Site Setup</Text>
              <Text style={styles.infoDesc}>
                This location will be immediately available in your mobile audits and tree uploads.
              </Text>
            </View>
          </View>

          {/* Form Card */}
          <View style={styles.card}>
            {/* 1. Location Name */}
            <View style={styles.formGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.inputLabel}>Location / Forest Name</Text>
                <Text style={styles.requiredStar}>*</Text>
              </View>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Central Eco Ridge, Sector 62 Park..."
                placeholderTextColor="#94a3b8"
                value={locationName}
                onChangeText={setLocationName}
                autoFocus={true}
              />
            </View>

            {/* 2. Assign Project Select Field */}
            <View style={styles.formGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.inputLabel}>Assign to Project</Text>
                <Text style={styles.optionalTag}>(Tap to select)</Text>
              </View>

              <Pressable
                style={({ pressed }) => [
                  styles.selectField,
                  pressed && styles.selectFieldPressed,
                ]}
                onPress={() => {
                  setProjectSearchText('');
                  setProjectModalVisible(true);
                }}>
                <View style={styles.selectFieldLeft}>
                  <View style={styles.selectFieldIcon}>
                    <MaterialIcons name="folder" size={20} color="#1e7a4b" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.selectFieldValue,
                        !selectedProject && styles.selectFieldPlaceholder,
                      ]}
                      numberOfLines={1}>
                      {selectedProject ? selectedProject.name : 'Select or assign a project...'}
                    </Text>
                    {selectedProject ? (
                      <Text style={styles.selectFieldSub}>
                        Active project ID: {selectedProject.id}
                      </Text>
                    ) : null}
                  </View>
                </View>

                <View style={styles.selectFieldRight}>
                  {loadingProjects ? (
                    <ActivityIndicator size="small" color="#1e7a4b" />
                  ) : (
                    <MaterialIcons name="arrow-drop-down" size={26} color="#64748b" />
                  )}
                </View>
              </Pressable>
            </View>

            {/* 3. Boundaries Section (Direct New Plot or Existing) */}
            <View style={styles.formGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.inputLabel}>Initial Boundary Plot</Text>
                <Text style={styles.optionalTag}>(Optional)</Text>
              </View>

              {/* Segmented Choice Buttons: New Plot | Existing | Skip */}
              <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
                <Pressable
                  onPress={() => setBoundaryChoice('new')}
                  style={[
                    styles.choiceTab,
                    boundaryChoice === 'new' && styles.choiceTabActive,
                  ]}>
                  <Text
                    style={[
                      styles.choiceTabText,
                      boundaryChoice === 'new' && styles.choiceTabTextActive,
                    ]}>
                    + New Plot
                  </Text>
                </Pressable>

                {boundaries.length > 0 && (
                  <Pressable
                    onPress={() => setBoundaryChoice('existing')}
                    style={[
                      styles.choiceTab,
                      boundaryChoice === 'existing' && styles.choiceTabActive,
                    ]}>
                    <Text
                      style={[
                        styles.choiceTabText,
                        boundaryChoice === 'existing' && styles.choiceTabTextActive,
                      ]}>
                      Existing ({boundaries.length})
                    </Text>
                  </Pressable>
                )}

                <Pressable
                  onPress={() => setBoundaryChoice('none')}
                  style={[
                    styles.choiceTab,
                    boundaryChoice === 'none' && styles.choiceTabActive,
                  ]}>
                  <Text
                    style={[
                      styles.choiceTabText,
                      boundaryChoice === 'none' && styles.choiceTabTextActive,
                    ]}>
                    Skip
                  </Text>
                </Pressable>
              </View>

              {boundaryChoice === 'new' && (
                <View style={styles.newBoundaryBox}>
                  <Text style={styles.fieldSubLabel}>Plot / Boundary Name</Text>
                  <TextInput
                    style={[styles.textInput, { marginBottom: 8 }]}
                    placeholder="e.g. North Plot / Zone A..."
                    placeholderTextColor="#94a3b8"
                    value={customBoundaryName}
                    onChangeText={setCustomBoundaryName}
                  />
                  <Text style={styles.fieldSubLabel}>Plot Area (Optional)</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. 2.4 ha / 50 Acres..."
                    placeholderTextColor="#94a3b8"
                    value={boundaryArea}
                    onChangeText={setBoundaryArea}
                  />
                </View>
              )}

              {boundaryChoice === 'existing' && (
                <Pressable
                  style={({ pressed }) => [
                    styles.selectField,
                    pressed && styles.selectFieldPressed,
                  ]}
                  onPress={() => {
                    setBoundarySearchText('');
                    setBoundaryModalVisible(true);
                  }}>
                  <View style={styles.selectFieldLeft}>
                    <View style={[styles.selectFieldIcon, { backgroundColor: '#eff6ff' }]}>
                      <MaterialIcons name="layers" size={20} color="#2563eb" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.selectFieldValue,
                          !selectedBoundary && styles.selectFieldPlaceholder,
                        ]}
                        numberOfLines={1}>
                        {selectedBoundary
                          ? selectedBoundary.name
                          : 'Select an existing boundary...'}
                      </Text>
                      <Text style={styles.selectFieldSub}>
                        {selectedBoundary
                          ? `${selectedBoundary.area ? `Area: ${selectedBoundary.area} • ` : ''}${selectedBoundary.forest?.name || 'Assigned'}`
                          : `${scopedBoundaries.length} user boundaries available`}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.selectFieldRight}>
                    <MaterialIcons name="arrow-drop-down" size={26} color="#64748b" />
                  </View>
                </Pressable>
              )}
            </View>

            {/* 4. City / Area / Region */}
            <View style={styles.formGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.inputLabel}>City / Area</Text>
                <Text style={styles.optionalTag}>(Optional)</Text>
              </View>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. New Delhi, NCR, Noida..."
                placeholderTextColor="#94a3b8"
                value={cityOrArea}
                onChangeText={setCityOrArea}
              />
            </View>

            {/* 5. Additional Notes */}
            <View style={styles.formGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.inputLabel}>Audit Notes / Boundary Details</Text>
                <Text style={styles.optionalTag}>(Optional)</Text>
              </View>
              <TextInput
                style={[styles.textInput, styles.textArea]}
                placeholder="Add landmarks, target species, or special instructions..."
                placeholderTextColor="#94a3b8"
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                value={notes}
                onChangeText={setNotes}
              />
            </View>
          </View>

          {/* Submit Button */}
          <Pressable
            style={({ pressed }) => [
              styles.submitBtn,
              submitting && styles.submitBtnDisabled,
              pressed && styles.submitBtnPressed,
            ]}
            onPress={handleSaveLocation}
            disabled={submitting}>
            {submitting ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <>
                <MaterialIcons name="check-circle" size={20} color="#ffffff" />
                <Text style={styles.submitBtnText}>Save & Register Location</Text>
              </>
            )}
          </Pressable>
        </ScrollView>
      </View>

      {/* ═══════════════════════════════════════════════
          PROJECT SELECTOR POPUP MODAL
      ═══════════════════════════════════════════════ */}
      <Modal
        visible={projectModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setProjectModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Select Project</Text>
                <Text style={styles.modalSub}>Choose project to assign this location</Text>
              </View>
              <Pressable
                onPress={() => setProjectModalVisible(false)}
                style={styles.modalCloseBtn}
                hitSlop={8}>
                <MaterialIcons name="close" size={22} color="#64748b" />
              </Pressable>
            </View>

            <View style={styles.modalSearchBox}>
              <MaterialIcons name="search" size={20} color="#94a3b8" />
              <TextInput
                style={styles.modalSearchInput}
                placeholder="Search projects..."
                placeholderTextColor="#94a3b8"
                value={projectSearchText}
                onChangeText={setProjectSearchText}
              />
              {projectSearchText ? (
                <Pressable onPress={() => setProjectSearchText('')} hitSlop={6}>
                  <MaterialIcons name="close" size={18} color="#94a3b8" />
                </Pressable>
              ) : null}
            </View>

            <ScrollView style={styles.modalList} showsVerticalScrollIndicator={false}>
              <Pressable
                style={({ pressed }) => [
                  styles.modalItem,
                  selectedProjectId === null && styles.modalItemActive,
                  pressed && styles.modalItemPressed,
                ]}
                onPress={() => {
                  setSelectedProjectId(null);
                  setProjectModalVisible(false);
                }}>
                <View
                  style={[
                    styles.modalItemIconCircle,
                    selectedProjectId === null && styles.modalItemIconCircleActive,
                  ]}>
                  <MaterialIcons
                    name="auto-awesome"
                    size={20}
                    color={selectedProjectId === null ? '#1e7a4b' : '#64748b'}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.modalItemTitle,
                      selectedProjectId === null && styles.modalItemTitleActive,
                    ]}>
                    Default Project (Auto-Assign)
                  </Text>
                  <Text style={styles.modalItemSub}>
                    Uses your active organization project automatically
                  </Text>
                </View>
                <MaterialIcons
                  name={
                    selectedProjectId === null
                      ? 'radio-button-checked'
                      : 'radio-button-unchecked'
                  }
                  size={22}
                  color={selectedProjectId === null ? '#1e7a4b' : '#cbd5e1'}
                />
              </Pressable>

              {loadingProjects ? (
                <View style={styles.modalLoadingBox}>
                  <ActivityIndicator size="small" color="#1e7a4b" />
                  <Text style={styles.modalLoadingText}>Loading projects...</Text>
                </View>
              ) : filteredProjects.length === 0 ? (
                <View style={styles.modalEmptyBox}>
                  <MaterialIcons name="folder-off" size={32} color="#94a3b8" />
                  <Text style={styles.modalEmptyText}>
                    {projectSearchText
                      ? 'No projects match your search.'
                      : 'No other projects found.'}
                  </Text>
                  <Pressable style={styles.modalReloadBtn} onPress={loadProjects}>
                    <MaterialIcons name="refresh" size={16} color="#1e7a4b" />
                    <Text style={styles.modalReloadBtnText}>Reload Projects</Text>
                  </Pressable>
                </View>
              ) : (
                filteredProjects.map((p) => {
                  const isSelected = selectedProjectId === p.id;
                  return (
                    <Pressable
                      key={p.id}
                      style={({ pressed }) => [
                        styles.modalItem,
                        isSelected && styles.modalItemActive,
                        pressed && styles.modalItemPressed,
                      ]}
                      onPress={() => {
                        setSelectedProjectId(p.id);
                        setProjectModalVisible(false);
                      }}>
                      <View
                        style={[
                          styles.modalItemIconCircle,
                          isSelected && styles.modalItemIconCircleActive,
                        ]}>
                        <MaterialIcons
                          name="folder"
                          size={20}
                          color={isSelected ? '#1e7a4b' : '#3b82f6'}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.modalItemTitle,
                            isSelected && styles.modalItemTitleActive,
                          ]}>
                          {p.name}
                        </Text>
                        <Text style={styles.modalItemSub}>
                          {p.description || `Project ID #${p.id}`}
                        </Text>
                      </View>
                      <MaterialIcons
                        name={isSelected ? 'radio-button-checked' : 'radio-button-unchecked'}
                        size={22}
                        color={isSelected ? '#1e7a4b' : '#cbd5e1'}
                      />
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ═══════════════════════════════════════════════
          BOUNDARY SELECTOR POPUP MODAL ("boundaries": [])
      ═══════════════════════════════════════════════ */}
      <Modal
        visible={boundaryModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setBoundaryModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Select Boundary / Zone</Text>
                <Text style={styles.modalSub}>
                  Loaded from system boundaries API ({scopedBoundaries.length} total)
                </Text>
              </View>
              <Pressable
                onPress={() => setBoundaryModalVisible(false)}
                style={styles.modalCloseBtn}
                hitSlop={8}>
                <MaterialIcons name="close" size={22} color="#64748b" />
              </Pressable>
            </View>

            <View style={styles.modalSearchBox}>
              <MaterialIcons name="search" size={20} color="#94a3b8" />
              <TextInput
                style={styles.modalSearchInput}
                placeholder="Search boundaries or plots..."
                placeholderTextColor="#94a3b8"
                value={boundarySearchText}
                onChangeText={setBoundarySearchText}
              />
              {boundarySearchText ? (
                <Pressable onPress={() => setBoundarySearchText('')} hitSlop={6}>
                  <MaterialIcons name="close" size={18} color="#94a3b8" />
                </Pressable>
              ) : null}
            </View>

            <ScrollView style={styles.modalList} showsVerticalScrollIndicator={false}>
              {/* Option 1: None / Skip Boundary */}
              <Pressable
                style={({ pressed }) => [
                  styles.modalItem,
                  selectedBoundaryId === null && styles.modalItemActive,
                  pressed && styles.modalItemPressed,
                ]}
                onPress={() => {
                  setSelectedBoundaryId(null);
                  setBoundaryModalVisible(false);
                }}>
                <View
                  style={[
                    styles.modalItemIconCircle,
                    selectedBoundaryId === null && styles.modalItemIconCircleActive,
                  ]}>
                  <MaterialIcons
                    name="not-interested"
                    size={20}
                    color={selectedBoundaryId === null ? '#1e7a4b' : '#64748b'}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.modalItemTitle,
                      selectedBoundaryId === null && styles.modalItemTitleActive,
                    ]}>
                    No Boundary Assigned
                  </Text>
                  <Text style={styles.modalItemSub}>Create location without specific boundary</Text>
                </View>
                <MaterialIcons
                  name={
                    selectedBoundaryId === null
                      ? 'radio-button-checked'
                      : 'radio-button-unchecked'
                  }
                  size={22}
                  color={selectedBoundaryId === null ? '#1e7a4b' : '#cbd5e1'}
                />
              </Pressable>

              {/* Option 2: + Create New Custom Boundary */}
              <Pressable
                style={({ pressed }) => [
                  styles.modalItem,
                  selectedBoundaryId === 'new' && styles.modalItemActive,
                  pressed && styles.modalItemPressed,
                ]}
                onPress={() => {
                  setSelectedBoundaryId('new');
                  setBoundaryModalVisible(false);
                }}>
                <View
                  style={[
                    styles.modalItemIconCircle,
                    selectedBoundaryId === 'new' && styles.modalItemIconCircleActive,
                  ]}>
                  <MaterialIcons
                    name="add"
                    size={20}
                    color={selectedBoundaryId === 'new' ? '#1e7a4b' : '#166534'}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.modalItemTitle,
                      selectedBoundaryId === 'new' && styles.modalItemTitleActive,
                    ]}>
                    + Create New Boundary / Plot
                  </Text>
                  <Text style={styles.modalItemSub}>Enter custom boundary name and area</Text>
                </View>
                <MaterialIcons
                  name={
                    selectedBoundaryId === 'new'
                      ? 'radio-button-checked'
                      : 'radio-button-unchecked'
                  }
                  size={22}
                  color={selectedBoundaryId === 'new' ? '#1e7a4b' : '#cbd5e1'}
                />
              </Pressable>

              {/* Real Boundaries from API */}
              {loadingBoundaries ? (
                <View style={styles.modalLoadingBox}>
                  <ActivityIndicator size="small" color="#2563eb" />
                  <Text style={styles.modalLoadingText}>Loading boundaries from server...</Text>
                </View>
              ) : filteredBoundaries.length === 0 ? (
                <View style={styles.modalEmptyBox}>
                  <MaterialIcons name="layers-clear" size={32} color="#94a3b8" />
                  <Text style={styles.modalEmptyText}>
                    {boundarySearchText
                      ? 'No boundaries match your search.'
                      : 'No boundaries available for this project.'}
                  </Text>
                  <Pressable style={styles.modalReloadBtn} onPress={loadBoundaries}>
                    <MaterialIcons name="refresh" size={16} color="#1e7a4b" />
                    <Text style={styles.modalReloadBtnText}>Reload Boundaries</Text>
                  </Pressable>
                </View>
              ) : (
                filteredBoundaries.map((b) => {
                  const isSelected = selectedBoundaryId === b.id;
                  return (
                    <Pressable
                      key={b.id}
                      style={({ pressed }) => [
                        styles.modalItem,
                        isSelected && styles.modalItemActive,
                        pressed && styles.modalItemPressed,
                      ]}
                      onPress={() => {
                        setSelectedBoundaryId(b.id);
                        setBoundaryModalVisible(false);
                      }}>
                      <View
                        style={[
                          styles.modalItemIconCircle,
                          isSelected && styles.modalItemIconCircleActive,
                          { backgroundColor: '#eff6ff' },
                        ]}>
                        <MaterialIcons
                          name="layers"
                          size={20}
                          color={isSelected ? '#1e7a4b' : '#2563eb'}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.modalItemTitle,
                            isSelected && styles.modalItemTitleActive,
                          ]}>
                          {b.name}
                        </Text>
                        <Text style={styles.modalItemSub}>
                          {b.area ? `Area: ${b.area} • ` : ''}
                          {b.forest?.name ? `Plot: ${b.forest.name}` : `Boundary ID #${b.id}`}
                        </Text>
                      </View>
                      <MaterialIcons
                        name={isSelected ? 'radio-button-checked' : 'radio-button-unchecked'}
                        size={22}
                        color={isSelected ? '#1e7a4b' : '#cbd5e1'}
                      />
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardRoot: {
    flex: 1,
    backgroundColor: '#f4f8f6',
  },
  root: {
    flex: 1,
    backgroundColor: '#f4f8f6',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#edf2ee',
    gap: 12,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnPressed: {
    backgroundColor: '#e2e8f0',
  },
  headerTitleBox: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 16,
  },
  infoBanner: {
    flexDirection: 'row',
    backgroundColor: '#eaf6ee',
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: '#cde8d5',
  },
  infoIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoTextBox: {
    flex: 1,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1e7a4b',
  },
  infoDesc: {
    fontSize: 12,
    color: '#2d6a4f',
    marginTop: 2,
    lineHeight: 16,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 18,
    gap: 16,
    shadowColor: '#0a1d12',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#f0f4f1',
  },
  formGroup: {
    gap: 8,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1e293b',
  },
  requiredStar: {
    fontSize: 13,
    fontWeight: '800',
    color: '#dc2626',
  },
  optionalTag: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '500',
  },
  textInput: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: '#0f172a',
  },
  textArea: {
    minHeight: 80,
    paddingTop: 12,
  },

  /* Select Field Trigger */
  selectField: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  selectFieldPressed: {
    backgroundColor: '#f1f5f9',
    borderColor: '#1e7a4b',
  },
  selectFieldLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  selectFieldIcon: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#eaf6ee',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectFieldValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  selectFieldPlaceholder: {
    fontWeight: '500',
    color: '#94a3b8',
  },
  selectFieldSub: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  selectFieldRight: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* New Boundary Custom Input Box */
  newBoundaryBox: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#dcfce7',
    borderRadius: 12,
    padding: 12,
    marginTop: 6,
  },
  newBoundaryTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#15803d',
    marginBottom: 8,
  },

  submitBtn: {
    flexDirection: 'row',
    backgroundColor: '#1e7a4b',
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#1e7a4b',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  submitBtnDisabled: {
    opacity: 0.7,
  },
  submitBtnPressed: {
    backgroundColor: '#166534',
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.3,
  },

  /* Modal Styles */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  modalBox: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '80%',
    paddingBottom: 24,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
  },
  modalSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 10 : 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
  },
  modalSearchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
  },
  modalList: {
    paddingHorizontal: 16,
    maxHeight: 360,
  },
  modalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    gap: 12,
    marginVertical: 3,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  modalItemActive: {
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0',
  },
  modalItemPressed: {
    backgroundColor: '#f8fafc',
  },
  modalItemIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalItemIconCircleActive: {
    backgroundColor: '#dcfce7',
  },
  modalItemTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1e293b',
  },
  modalItemTitleActive: {
    color: '#15803d',
    fontWeight: '800',
  },
  modalItemSub: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  modalLoadingBox: {
    paddingVertical: 28,
    alignItems: 'center',
    gap: 8,
  },
  modalLoadingText: {
    fontSize: 13,
    color: '#64748b',
  },
  modalEmptyBox: {
    paddingVertical: 32,
    alignItems: 'center',
    gap: 8,
  },
  modalEmptyText: {
    fontSize: 13,
    color: '#64748b',
  },
  modalReloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#eaf6ee',
    marginTop: 4,
  },
  modalReloadBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1e7a4b',
  },

  /* Segmented Choice Tabs */
  choiceTab: {
    flex: 1,
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceTabActive: {
    backgroundColor: '#1e7a4b',
  },
  choiceTabText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748b',
  },
  choiceTabTextActive: {
    color: '#ffffff',
  },
  fieldSubLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
    marginBottom: 4,
  },
});
