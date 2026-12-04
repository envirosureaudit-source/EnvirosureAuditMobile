import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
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
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { AppHeader } from '@/components/app-header';
import { api } from '@/services/api';
import { AuthUser } from '@/services/auth';
import { calculateIpccImpact, IpccImpactResult } from '@/services/ipccCalculator';
import {
  ProjectItem,
  loadUserProjects,
  switchUserProject,
  getCachedActiveProject,
  onActiveProjectChange,
} from '@/services/project';
import { getAuthUser } from '@/services/storage';

export interface TreeMasterItem {
  id: number;
  category_name: string;
  scientific_name?: string | null;
  family?: string | null;
  category?: string | null;
  benefits?: string | null;
  native_region?: string | null;
  description?: string | null;
}

export interface UploadLocationItem {
  id: number;
  name: string;
  type?: string | null;
  boundaries?: Array<{
    id: number;
    name: string;
    area?: string | null;
    notes?: string | null;
  }>;
}

export interface UploadBoundaryItem {
  id: number;
  name: string;
  area?: string | null;
  notes?: string | null;
}

const TREE_CATEGORY_OPTIONS = ['Shade', 'Fruit', 'Timber', 'Ornamental', 'Medicinal', 'Mangrove'];
const HEALTH_OPTIONS = ['Excellent', 'Good', 'Moderate', 'Poor', 'Critical'];
const SOIL_TYPE_OPTIONS = ['Loamy', 'Sandy', 'Clay', 'Silty', 'Peaty', 'Chalky', 'Red Laterite'];
const CLIMATE_ZONE_OPTIONS = ['Tropical', 'Subtropical', 'Arid', 'Semi-Arid', 'Temperate', 'Alpine'];

export default function TreeUploadScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ location?: string }>();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [hasPhoto, setHasPhoto] = useState(false);
  const [gpsLocked, setGpsLocked] = useState(false);
  const [treePhotoUri, setTreePhotoUri] = useState<string | null>(null);
  const [capturingLocation, setCapturingLocation] = useState(false);
  const [photoModalVisible, setPhotoModalVisible] = useState(false);
  const [forestSites, setForestSites] = useState<string[]>([]);

  // ── Project Scope State (Matching Web Parity) ──
  const [userProjects, setUserProjects] = useState<ProjectItem[]>([]);
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [projectPickerVisible, setProjectPickerVisible] = useState(false);

  // ── Location / Field Site State (Matching Web Parity) ──
  const [locationsList, setLocationsList] = useState<UploadLocationItem[]>([]);
  const [loadingLocations, setLoadingLocations] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<UploadLocationItem | null>(null);
  const [locationPickerVisible, setLocationPickerVisible] = useState(false);
  const [locationSearchText, setLocationSearchText] = useState('');

  // ── Boundary / Plot State (Matching Web Parity) ──
  const [selectedBoundary, setSelectedBoundary] = useState<UploadBoundaryItem | null>(null);
  const [boundaryPickerVisible, setBoundaryPickerVisible] = useState(false);

  // ── Master Tree Catalog State ──
  const [treeMasterList, setTreeMasterList] = useState<TreeMasterItem[]>([]);
  const [loadingTrees, setLoadingTrees] = useState(false);
  const [treePickerVisible, setTreePickerVisible] = useState(false);
  const [treeSearchText, setTreeSearchText] = useState('');

  // ── IPCC Environmental Impact State ──
  const [impactResult, setImpactResult] = useState<IpccImpactResult | null>(null);
  const [impactModalVisible, setImpactModalVisible] = useState(false);

  // ── Tree Details ──
  const [treeName, setTreeName] = useState('');
  const [scientificName, setScientificName] = useState('');
  const [treeCategory, setTreeCategory] = useState('');
  const [treeAge, setTreeAge] = useState('');
  const [treeHeight, setTreeHeight] = useState('');
  const [trunkDiameter, setTrunkDiameter] = useState('');
  const [canopyWidth, setCanopyWidth] = useState('');
  const [coverArea, setCoverArea] = useState('');
  const [healthCondition, setHealthCondition] = useState('Excellent');
  const [address, setAddress] = useState('');

  // ── Environmental Inputs ──
  const [soilType, setSoilType] = useState('');
  const [annualRainfall, setAnnualRainfall] = useState('');
  const [regionClimate, setRegionClimate] = useState('Tropical');
  const [treeDensity, setTreeDensity] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');

  // Boundary options for the selected location
  const boundaryOptions: UploadBoundaryItem[] = useMemo(() => {
    if (!selectedLocation || !Array.isArray(selectedLocation.boundaries)) {
      return [];
    }
    return selectedLocation.boundaries;
  }, [selectedLocation]);

  // Filtered locations for search modal
  const filteredLocations = useMemo(() => {
    const q = locationSearchText.toLowerCase().trim();
    if (!q) return locationsList;
    return locationsList.filter((l) => l.name.toLowerCase().includes(q));
  }, [locationsList, locationSearchText]);

  // Load locations from API scoped to active project
  const loadForests = useCallback(async (overrideProjId?: number) => {
    try {
      setLoadingLocations(true);
      const storedUser = await getAuthUser();
      const activeProjId =
        overrideProjId ||
        selectedProject?.id ||
        (storedUser as any)?.active_project_id ||
        getCachedActiveProject()?.id;
      const url = activeProjId
        ? `/setup/forests?projectId=${activeProjId}`
        : '/setup/forests';
      const res = await api.get(url);
      const rows = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      setLocationsList(rows);
      setForestSites(rows.map((f: any) => f.name).filter(Boolean));
    } catch (err) {
      console.warn('[TreeUpload] loadForests error:', err);
      setLocationsList([]);
      setForestSites([]);
    } finally {
      setLoadingLocations(false);
    }
  }, [selectedProject?.id]);

  // Load user projects
  const loadProjects = useCallback(async () => {
    try {
      const { activeProject, projects } = await loadUserProjects();
      setUserProjects(projects);
      if (activeProject) {
        setSelectedProject(activeProject);
        await loadForests(activeProject.id);
      } else {
        await loadForests();
      }
    } catch (err) {
      console.warn('[TreeUpload] loadProjects error:', err);
    }
  }, [loadForests]);

  // Auto-reload projects, forests, and fetch live GPS on screen focus
  useFocusEffect(
    useCallback(() => {
      loadProjects();
      fetchLiveLocation(true);
    }, [loadProjects])
  );

  // Listen for project switch from side drawer
  useEffect(() => {
    const unsub = onActiveProjectChange((newProj) => {
      if (newProj) {
        setSelectedProject(newProj);
        setSelectedLocation(null);
        setSelectedBoundary(null);
        loadForests(newProj.id);
      }
    });
    return unsub;
  }, [loadForests]);

  // Pre-fill location if passed via router params (e.g. from location audit button)
  useEffect(() => {
    if (params?.location && locationsList.length > 0) {
      const target = String(params.location).toLowerCase().trim();
      const matched = locationsList.find(
        (l) => l.name.toLowerCase().trim() === target
      );
      if (matched) {
        setSelectedLocation(matched);
        setAddress(matched.name);
      } else {
        setAddress(String(params.location));
      }
    }
  }, [params?.location, locationsList]);

  // Switch project handler
  async function handleSelectProject(proj: ProjectItem) {
    setSelectedProject(proj);
    setProjectPickerVisible(false);
    setSelectedLocation(null);
    setSelectedBoundary(null);
    await switchUserProject(proj.id);
    await loadForests(proj.id);
  }

  // Select location handler
  function handleSelectLocation(loc: UploadLocationItem) {
    setSelectedLocation(loc);
    setLocationPickerVisible(false);
    setSelectedBoundary(null);
    if (!address.trim() || locationsList.some((l) => l.name === address.trim())) {
      setAddress(loc.name);
    }
  }

  // Select boundary handler
  function handleSelectBoundary(b: UploadBoundaryItem | null) {
    setSelectedBoundary(b);
    setBoundaryPickerVisible(false);
  }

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

  useEffect(() => {
    async function fetchTreeCatalog() {
      try {
        setLoadingTrees(true);
        const res = await api.get('/category/getcategory');
        const items = Array.isArray(res) ? res : res?.data || [];
        setTreeMasterList(items);
      } catch (err) {
        console.warn('[TreeUpload] Error fetching tree catalog:', err);
      } finally {
        setLoadingTrees(false);
      }
    }
    fetchTreeCatalog();
  }, []);

  const filteredTrees = useMemo(() => {
    const q = treeSearchText.toLowerCase().trim();
    if (!q) return treeMasterList;
    return treeMasterList.filter(
      (t) =>
        t.category_name.toLowerCase().includes(q) ||
        (t.scientific_name && t.scientific_name.toLowerCase().includes(q)) ||
        (t.category && t.category.toLowerCase().includes(q)) ||
        (t.family && t.family.toLowerCase().includes(q))
    );
  }, [treeMasterList, treeSearchText]);

  function handleSelectTree(tree: TreeMasterItem) {
    setTreeName(tree.category_name);
    if (tree.scientific_name) setScientificName(tree.scientific_name);
    if (tree.category) setTreeCategory(tree.category);
    setTreePickerVisible(false);
    setTreeSearchText('');
  }

  // ── Real Live GPS Location Capture (Auto-captured without asking) ──
  async function fetchLiveLocation(isSilent = false): Promise<{ latitude: number; longitude: number; addressText?: string } | null> {
    try {
      setCapturingLocation(true);
      let { status } = await Location.getForegroundPermissionsAsync();
      if (status !== 'granted') {
        const req = await Location.requestForegroundPermissionsAsync();
        status = req.status;
      }
      if (status !== 'granted') {
        if (!isSilent) {
          Alert.alert(
            'Location Permission Needed',
            'GPS location access is needed to automatically geo-tag the tree.'
          );
        }
        return null;
      }

      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const latStr = loc.coords.latitude.toFixed(6);
      const lonStr = loc.coords.longitude.toFixed(6);

      setLatitude(latStr);
      setLongitude(lonStr);
      setGpsLocked(true);

      let addressText = '';
      try {
        const reverse = await Location.reverseGeocodeAsync({
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
        });
        if (reverse && reverse[0]) {
          const r = reverse[0];
          const parts = [
            r.name,
            r.street,
            r.subregion || r.district,
            r.city,
            r.region,
            r.postalCode,
          ].filter((p) => p && typeof p === 'string' && p.trim().length > 0);
          const uniqueParts = parts.filter((item, pos, arr) => !pos || item !== arr[pos - 1]);
          addressText = uniqueParts.join(', ');
          if (addressText) {
            setAddress((prev) => (!prev.trim() ? addressText : prev));
          }
        }
      } catch (revErr) {
        console.warn('[TreeUpload] Reverse geocoding optional notice:', revErr);
      }

      if (!isSilent && Platform.OS === 'android') {
        ToastAndroid.show(`GPS Tagged: ${latStr}, ${lonStr}`, ToastAndroid.SHORT);
      }

      return { latitude: loc.coords.latitude, longitude: loc.coords.longitude, addressText };
    } catch (err: any) {
      console.warn('[TreeUpload] GPS location fetch error:', err);
      if (!isSilent) {
        Alert.alert('GPS Error', err?.message || 'Could not fetch device GPS position.');
      }
      return null;
    } finally {
      setCapturingLocation(false);
    }
  }

  async function handleCaptureLocation() {
    await fetchLiveLocation(false);
  }

  // ── Live Camera Capture with Auto-GPS tagging ──
  async function handleLaunchCamera() {
    setPhotoModalVisible(false);

    // Prompt and fetch device live location as requested
    await fetchLiveLocation();

    // Request Camera permissions and open live camera
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Camera Permission Needed', 'Please allow camera access to take a photo of the tree.');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const capturedUri = result.assets[0].uri;
        setTreePhotoUri(capturedUri);
        setHasPhoto(true);

        if (Platform.OS === 'android') {
          ToastAndroid.show('Tree photo captured with GPS!', ToastAndroid.SHORT);
        }
      }
    } catch (err: any) {
      console.error('[TreeUpload Camera Error]:', err);
      Alert.alert('Camera Error', err?.message || 'Could not open camera.');
    }
  }

  // ── Gallery Selection with Auto-GPS tagging ──
  async function handleLaunchGallery() {
    setPhotoModalVisible(false);

    // If GPS is not locked yet, fetch live location
    if (!gpsLocked) {
      await fetchLiveLocation();
    }

    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Gallery Permission Needed', 'Please grant photo library access to pick an image.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const pickedUri = result.assets[0].uri;
        setTreePhotoUri(pickedUri);
        setHasPhoto(true);
      }
    } catch (err: any) {
      console.error('[TreeUpload Gallery Error]:', err);
      Alert.alert('Gallery Error', err?.message || 'Could not access photo library.');
    }
  }

  function handleResetForm() {
    setTreeName('');
    setScientificName('');
    setTreeCategory('');
    setTreeAge('');
    setTreeHeight('');
    setTrunkDiameter('');
    setCanopyWidth('');
    setCoverArea('');
    setHealthCondition('Excellent');
    setAddress('');
    setSoilType('');
    setAnnualRainfall('');
    setRegionClimate('Tropical');
    setTreeDensity('');
    setLatitude('');
    setLongitude('');
    setSelectedLocation(null);
    setSelectedBoundary(null);
    setTreePhotoUri(null);
    setHasPhoto(false);
    setGpsLocked(false);
    setImpactResult(null);
    fetchLiveLocation(true);
  }

  function handleCalculateImpact() {
    const targetName = treeName.trim() || scientificName.trim();
    if (!targetName) {
      Alert.alert('Missing Information', 'Please select a Tree Name or enter a Scientific Name first.');
      return;
    }

    const res = calculateIpccImpact({
      treeName: targetName,
      scientificName,
      category: treeCategory,
      diameter: trunkDiameter,
      height: treeHeight,
      age: treeAge,
      canopyWidth,
      coverArea,
      healthCondition,
      annualRainfall,
    });
    setImpactResult(res);
    setImpactModalVisible(true);
  }

  async function handleSaveRecord() {
    const targetName = treeName.trim() || scientificName.trim();
    if (!targetName) {
      Alert.alert('Validation Error', 'Please select or enter the Tree Name to save.');
      return;
    }

    setSubmitting(true);
    try {
      const impact = impactResult || calculateIpccImpact({
        treeName: targetName,
        scientificName,
        category: treeCategory,
        diameter: trunkDiameter,
        height: treeHeight,
        age: treeAge,
        canopyWidth,
        coverArea,
        healthCondition,
        annualRainfall,
      });

      const formData = new FormData();
      formData.append('treeName', targetName);
      if (scientificName.trim()) formData.append('scientificName', scientificName.trim());
      if (treeCategory.trim()) formData.append('category', treeCategory.trim());
      formData.append('age', String(Number(treeAge) || 0));
      formData.append('height', String(Number(treeHeight) || 0));
      formData.append('diameter', String(Number(trunkDiameter) || 0));
      formData.append('canopyWidth', String(Number(canopyWidth) || 0));
      formData.append('coverArea', String(Number(coverArea) || 0));
      formData.append('healthCondition', healthCondition.toLowerCase());
      if (address.trim()) formData.append('address', address.trim());
      if (soilType.trim()) formData.append('soilType', soilType.trim());
      if (annualRainfall.trim()) formData.append('annualRainfall', annualRainfall.trim());
      if (regionClimate.trim()) formData.append('climateZone', regionClimate.trim());
      if (treeDensity.trim()) formData.append('treeDensity', treeDensity.trim());
      if (latitude.trim()) formData.append('latitude', latitude.trim());
      if (longitude.trim()) formData.append('longitude', longitude.trim());
      formData.append('oxygen', String(impact.annualOxygenProduction));
      formData.append('carbon', String(impact.annualCarbonSequestration));
      formData.append('healthScore', String(impact.healthScore));
      formData.append('ownerName', user?.name || user?.email || 'Field Auditor');
      formData.append('ownerEmail', user?.email || '');

      const storedUser = await getAuthUser();
      const activeProjId =
        selectedProject?.id ||
        user?.active_project_id ||
        (storedUser as any)?.active_project_id ||
        getCachedActiveProject()?.id;
      if (activeProjId) {
        formData.append('projectId', String(activeProjId));
      }

      if (selectedLocation?.id) {
        formData.append('forestId', String(selectedLocation.id));
        formData.append('location', selectedLocation.name);
      } else if (address.trim()) {
        formData.append('location', address.trim());
      }

      if (selectedBoundary?.id) {
        formData.append('boundaryId', String(selectedBoundary.id));
        formData.append('boundary', selectedBoundary.name);
        formData.append('plot', selectedBoundary.name);
      }

      // Attach captured tree image if present
      if (treePhotoUri) {
        const filename = treePhotoUri.split('/').pop() || `tree_${Date.now()}.jpg`;
        const match = /\.(\w+)$/.exec(filename);
        const ext = match ? match[1].toLowerCase() : 'jpg';
        const mimeType = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';

        // @ts-ignore: React Native FormData file shape
        formData.append('images', {
          uri: treePhotoUri,
          name: filename,
          type: mimeType,
        });
      }

      await api.upload('/tree', formData);

      if (Platform.OS === 'android') {
        ToastAndroid.show('Tree record & photo saved successfully!', ToastAndroid.SHORT);
      }

      Alert.alert(
        '✅ Tree Saved Successfully!',
        `"${targetName}" has been uploaded to the EnviroSure server with IPCC carbon sequestration ratings.`,
        [
          {
            text: 'View in Tree Records',
            onPress: () => {
              handleResetForm();
              router.push('/(tabs)/tree-records');
            },
          },
          {
            text: 'Upload Another',
            onPress: () => handleResetForm(),
          },
        ]
      );
    } catch (err: any) {
      console.error('[TreeUpload] Save failed:', err);
      Alert.alert(
        'Save Failed',
        err?.message || 'Could not connect to backend server. Please verify your connection.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.safeArea}>
      {/* Global Fixed Header (Matches Dashboard) */}
      <AppHeader activeScreen="tree_upload" user={user} />

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>

        {/* ═════════════════════════════════════════════════════
            TARGET PROJECT SCOPE BANNER (Matching Web Parity)
        ═════════════════════════════════════════════════════ */}
        <View style={styles.projectBannerCard}>
          <View style={styles.projectBannerLeft}>
            <View style={styles.projectBannerIconBox}>
              <MaterialIcons name="folder-shared" size={22} color="#15803d" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.projectBannerEyebrow}>TARGET PROJECT SCOPE</Text>
              <Text style={styles.projectBannerTitle} numberOfLines={1}>
                {selectedProject?.name || 'All Assigned Projects'}
              </Text>
              <Text style={styles.projectBannerSub}>
                {locationsList.length} {locationsList.length === 1 ? 'location available' : 'locations available'}
              </Text>
            </View>
          </View>

          {userProjects.length > 1 ? (
            <Pressable
              style={styles.switchProjectBtn}
              onPress={() => setProjectPickerVisible(true)}>
              <Text style={styles.switchProjectBtnText}>Switch</Text>
              <MaterialIcons name="swap-horiz" size={16} color="#15803d" />
            </Pressable>
          ) : null}
        </View>

        {/* ═══════════════════════════════
            LEFT CARD — Tree Details
        ═══════════════════════════════ */}
        <View style={styles.sectionCard}>
          <View style={styles.cardHeader}>
            <MaterialIcons name="park" size={20} color="#1e7a4b" />
            <View>
              <Text style={styles.cardTitle}>Tree Details</Text>
              <Text style={styles.cardSub}>Basic tree metadata for upload and record keeping.</Text>
            </View>
          </View>

          {/* Tree Name */}
          <View style={styles.fieldBlock}>
            <Text style={styles.label}>
              Tree Name <Text style={{ color: '#ef4444' }}>*</Text>
            </Text>
            <Pressable
              style={styles.selectBox}
              onPress={() => setTreePickerVisible(true)}>
              {treeName ? (
                <View style={styles.selectedTreeRow}>
                  <MaterialIcons name="park" size={18} color="#1e7a4b" />
                  <Text style={styles.selectedTreeText} numberOfLines={1}>
                    {treeName}
                  </Text>
                  {scientificName ? (
                    <Text style={styles.selectedTreeSciText} numberOfLines={1}>
                      ({scientificName})
                    </Text>
                  ) : null}
                </View>
              ) : (
                <Text style={styles.selectPlaceholder}>
                  {loadingTrees ? 'Loading tree catalog...' : 'Search & select tree name...'}
                </Text>
              )}
              <MaterialIcons name="search" size={20} color="#1e7a4b" />
            </Pressable>
            <Text style={styles.fieldHint}>
              Tap to search from approved tree species or enter botanical name below.
            </Text>
          </View>

          {/* Scientific Name */}
          <View style={styles.fieldBlock}>
            <Text style={styles.label}>Scientific Name</Text>
            <TextInput
              style={styles.input}
              placeholder="Azadirachta indica"
              placeholderTextColor="#94a3b8"
              value={scientificName}
              onChangeText={setScientificName}
            />
          </View>

          {/* Tree Category + Tree Age */}
          <View style={styles.row}>
            <View style={[styles.fieldBlock, styles.flex1]}>
              <Text style={styles.label}>Tree Category</Text>
              <TextInput
                style={styles.input}
                placeholder="Shade / Fruit / Timber"
                placeholderTextColor="#94a3b8"
                value={treeCategory}
                onChangeText={setTreeCategory}
              />
            </View>
            <View style={[styles.fieldBlock, styles.flex1]}>
              <Text style={styles.label}>Tree Age (Years)</Text>
              <TextInput
                style={styles.input}
                placeholder="8"
                placeholderTextColor="#94a3b8"
                keyboardType="numeric"
                value={treeAge}
                onChangeText={setTreeAge}
              />
            </View>
          </View>

          {/* Tree Height + Trunk Diameter */}
          <View style={styles.row}>
            <View style={[styles.fieldBlock, styles.flex1]}>
              <Text style={styles.label}>Tree Height (Meters)</Text>
              <TextInput
                style={styles.input}
                placeholder="3.6"
                placeholderTextColor="#94a3b8"
                keyboardType="numeric"
                value={treeHeight}
                onChangeText={setTreeHeight}
              />
            </View>
            <View style={[styles.fieldBlock, styles.flex1]}>
              <Text style={styles.label}>Trunk Diameter (cm)</Text>
              <TextInput
                style={styles.input}
                placeholder="32"
                placeholderTextColor="#94a3b8"
                keyboardType="numeric"
                value={trunkDiameter}
                onChangeText={setTrunkDiameter}
              />
            </View>
          </View>

          {/* Canopy Width + Cover Area */}
          <View style={styles.row}>
            <View style={[styles.fieldBlock, styles.flex1]}>
              <Text style={styles.label}>Canopy Width (Meters)</Text>
              <TextInput
                style={styles.input}
                placeholder="4.2"
                placeholderTextColor="#94a3b8"
                keyboardType="numeric"
                value={canopyWidth}
                onChangeText={setCanopyWidth}
              />
            </View>
            <View style={[styles.fieldBlock, styles.flex1]}>
              <Text style={styles.label}>Cover Area (Sq. Meters)</Text>
              <TextInput
                style={styles.input}
                placeholder="18"
                placeholderTextColor="#94a3b8"
                keyboardType="numeric"
                value={coverArea}
                onChangeText={setCoverArea}
              />
            </View>
          </View>

          {/* Health Condition */}
          <View style={styles.fieldBlock}>
            <Text style={styles.label}>Health Condition</Text>
            <View style={styles.healthRow}>
              {HEALTH_OPTIONS.map((opt) => (
                <Pressable
                  key={opt}
                  style={[
                    styles.healthChip,
                    healthCondition === opt && styles.healthChipActive,
                  ]}
                  onPress={() => setHealthCondition(opt)}>
                  <Text
                    style={[
                      styles.healthChipText,
                      healthCondition === opt && styles.healthChipTextActive,
                    ]}>
                    {opt}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Location / Field Site (Matching Web Parity) */}
          <View style={styles.fieldBlock}>
            <View style={styles.fieldHeaderRow}>
              <Text style={styles.label}>
                Location / Field Site <Text style={{ color: '#ef4444' }}>*</Text>
              </Text>
              {selectedLocation ? (
                <Pressable
                  onPress={() => {
                    setSelectedLocation(null);
                    setSelectedBoundary(null);
                  }}>
                  <Text style={styles.clearBtnText}>Clear</Text>
                </Pressable>
              ) : null}
            </View>

            <Pressable
              style={[
                styles.selectBox,
                !selectedLocation && { borderColor: '#cbd5e1' },
              ]}
              onPress={() => {
                setLocationSearchText('');
                setLocationPickerVisible(true);
              }}>
              {selectedLocation ? (
                <View style={styles.selectedTreeRow}>
                  <MaterialIcons name="place" size={18} color="#15803d" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.selectedTreeText}>{selectedLocation.name}</Text>
                    {selectedLocation.boundaries && selectedLocation.boundaries.length > 0 ? (
                      <Text style={styles.selectedTreeSciText}>
                        {selectedLocation.boundaries.length} {selectedLocation.boundaries.length === 1 ? 'plot available' : 'plots available'}
                      </Text>
                    ) : null}
                  </View>
                </View>
              ) : (
                <View style={styles.placeholderRow}>
                  <MaterialIcons name="add-location-alt" size={18} color="#94a3b8" />
                  <Text style={styles.placeholderText}>
                    {loadingLocations ? 'Loading sites...' : 'Select registered location / site'}
                  </Text>
                </View>
              )}
              <MaterialIcons name="keyboard-arrow-down" size={20} color="#64748b" />
            </Pressable>

            {/* Quick Field Sites Chips */}
            {locationsList.length > 0 ? (
              <View style={{ marginTop: 8 }}>
                <Text style={styles.quickSelectLabel}>Quick Select Field Site:</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingTop: 4 }}>
                  {locationsList.map((loc) => {
                    const isSelected = selectedLocation?.id === loc.id;
                    return (
                      <Pressable
                        key={loc.id}
                        style={[
                          styles.quickChip,
                          isSelected && styles.quickChipActive,
                        ]}
                        onPress={() => handleSelectLocation(loc)}>
                        <MaterialIcons
                          name="place"
                          size={13}
                          color={isSelected ? '#ffffff' : '#15803d'}
                        />
                        <Text
                          style={[
                            styles.quickChipText,
                            isSelected && styles.quickChipTextActive,
                          ]}>
                          {loc.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}
          </View>

          {/* Boundary / Plot (Matching Web Parity) */}
          <View style={styles.fieldBlock}>
            <View style={styles.fieldHeaderRow}>
              <Text style={styles.label}>Boundary / Plot</Text>
              {selectedBoundary ? (
                <Pressable onPress={() => setSelectedBoundary(null)}>
                  <Text style={styles.clearBtnText}>Clear</Text>
                </Pressable>
              ) : null}
            </View>

            <Pressable
              style={[
                styles.selectBox,
                !selectedLocation && { backgroundColor: '#f8fafc', opacity: 0.7 },
              ]}
              disabled={!selectedLocation}
              onPress={() => setBoundaryPickerVisible(true)}>
              {selectedBoundary ? (
                <View style={styles.selectedTreeRow}>
                  <MaterialIcons name="layers" size={18} color="#2563eb" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.selectedTreeText}>{selectedBoundary.name}</Text>
                    {selectedBoundary.area ? (
                      <Text style={styles.selectedTreeSciText}>Area: {selectedBoundary.area}</Text>
                    ) : null}
                  </View>
                </View>
              ) : (
                <View style={styles.placeholderRow}>
                  <MaterialIcons name="layers" size={18} color="#94a3b8" />
                  <Text style={styles.placeholderText}>
                    {!selectedLocation
                      ? 'Select a location first'
                      : boundaryOptions.length === 0
                      ? 'No boundaries in this location'
                      : 'Select boundary / plot'}
                  </Text>
                </View>
              )}
              <MaterialIcons name="keyboard-arrow-down" size={20} color="#64748b" />
            </Pressable>

            {/* Quick Boundary Chips */}
            {boundaryOptions.length > 0 ? (
              <View style={{ marginTop: 8 }}>
                <Text style={styles.quickSelectLabel}>Available Plots in this Site:</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingTop: 4 }}>
                  {boundaryOptions.map((b) => {
                    const isSelected = selectedBoundary?.id === b.id;
                    return (
                      <Pressable
                        key={b.id}
                        style={[
                          styles.quickChipBoundary,
                          isSelected && styles.quickChipBoundaryActive,
                        ]}
                        onPress={() => handleSelectBoundary(b)}>
                        <MaterialIcons
                          name="layers"
                          size={12}
                          color={isSelected ? '#ffffff' : '#2563eb'}
                        />
                        <Text
                          style={[
                            styles.quickChipBoundaryText,
                            isSelected && styles.quickChipBoundaryTextActive,
                          ]}>
                          {b.name}{b.area ? ` (${b.area})` : ''}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}
          </View>

          {/* Street Address / Landmark Notes */}
          <View style={styles.fieldBlock}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <Text style={styles.label}>Street Address / Landmark Notes</Text>
              {address ? (
                <Pressable onPress={() => setAddress('')}>
                  <Text style={{ fontSize: 11, color: '#dc2626', fontWeight: '600' }}>Clear</Text>
                </Pressable>
              ) : null}
            </View>

            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Street, landmark, or specific tree spot details"
              placeholderTextColor="#94a3b8"
              multiline
              numberOfLines={2}
              value={address}
              onChangeText={setAddress}
              textAlignVertical="top"
            />
          </View>
        </View>

        {/* ═══════════════════════════════
            RIGHT CARD — Environmental Inputs
        ═══════════════════════════════ */}
        <View style={styles.sectionCard}>
          <View style={styles.cardHeader}>
            <MaterialIcons name="eco" size={20} color="#1e7a4b" />
            <View>
              <Text style={styles.cardTitle}>Environmental Inputs</Text>
              <Text style={styles.cardSub}>Site and climate details for impact calculation.</Text>
            </View>
          </View>

          {/* Soil Type + Annual Rainfall */}
          <View style={styles.row}>
            <View style={[styles.fieldBlock, styles.flex1]}>
              <Text style={styles.label}>Soil Type</Text>
              <TextInput
                style={styles.input}
                placeholder="Loamy"
                placeholderTextColor="#94a3b8"
                value={soilType}
                onChangeText={setSoilType}
              />
            </View>
            <View style={[styles.fieldBlock, styles.flex1]}>
              <Text style={styles.label}>Annual Rainfall (mm)</Text>
              <TextInput
                style={styles.input}
                placeholder="950"
                placeholderTextColor="#94a3b8"
                keyboardType="numeric"
                value={annualRainfall}
                onChangeText={setAnnualRainfall}
              />
            </View>
          </View>

          {/* Region / Climate Zone + Tree Density */}
          <View style={styles.row}>
            <View style={[styles.fieldBlock, styles.flex1]}>
              <Text style={styles.label}>Region / Climate Zone</Text>
              <TextInput
                style={styles.input}
                placeholder="Tropical"
                placeholderTextColor="#94a3b8"
                value={regionClimate}
                onChangeText={setRegionClimate}
              />
              <Text style={styles.fieldHint}>e.g. Tropical, Arid, Temperate</Text>
            </View>
            <View style={[styles.fieldBlock, styles.flex1]}>
              <Text style={styles.label}>Tree Density</Text>
              <TextInput
                style={styles.input}
                placeholder="120"
                placeholderTextColor="#94a3b8"
                keyboardType="numeric"
                value={treeDensity}
                onChangeText={setTreeDensity}
              />
            </View>
          </View>

          {/* Latitude + Longitude (Locked / Non-editable) */}
          <View style={styles.row}>
            <View style={[styles.fieldBlock, styles.flex1]}>
              <View style={styles.lockedHeaderRow}>
                <Text style={styles.label}>Latitude</Text>
                <View style={styles.lockedBadge}>
                  <MaterialIcons name="lock" size={10} color="#15803d" />
                  <Text style={styles.lockedBadgeText}>Auto GPS</Text>
                </View>
              </View>
              <TextInput
                style={[styles.input, styles.lockedInput]}
                placeholder={capturingLocation ? "Acquiring GPS..." : "Auto-detecting..."}
                placeholderTextColor="#94a3b8"
                editable={false}
                value={latitude}
              />
            </View>
            <View style={[styles.fieldBlock, styles.flex1]}>
              <View style={styles.lockedHeaderRow}>
                <Text style={styles.label}>Longitude</Text>
                <View style={styles.lockedBadge}>
                  <MaterialIcons name="lock" size={10} color="#15803d" />
                  <Text style={styles.lockedBadgeText}>Auto GPS</Text>
                </View>
              </View>
              <TextInput
                style={[styles.input, styles.lockedInput]}
                placeholder={capturingLocation ? "Acquiring GPS..." : "Auto-detecting..."}
                placeholderTextColor="#94a3b8"
                editable={false}
                value={longitude}
              />
            </View>
          </View>

          {/* GPS Capture / Refresh Button */}
          <Pressable
            style={[styles.gpsBtn, capturingLocation && { opacity: 0.7 }]}
            onPress={() => fetchLiveLocation(false)}
            disabled={capturingLocation}>
            {capturingLocation ? (
              <ActivityIndicator color={gpsLocked ? '#ffffff' : '#1e7a4b'} size="small" />
            ) : (
              <MaterialIcons
                name={gpsLocked ? 'gps-fixed' : 'gps-not-fixed'}
                size={18}
                color={gpsLocked ? '#ffffff' : '#1e7a4b'}
              />
            )}
            <Text style={[styles.gpsBtnText, gpsLocked && styles.gpsBtnTextActive]}>
              {capturingLocation
                ? 'Acquiring Live GPS Position...'
                : gpsLocked
                ? `GPS Auto-Locked (${latitude}, ${longitude}) • Tap to Refresh`
                : 'Auto-detecting GPS (Tap to Retry)'}
            </Text>
          </Pressable>

          {/* Upload Tree Image */}
          <View style={styles.fieldBlock}>
            <Text style={styles.label}>Tree Photo (Live Camera)</Text>

            {treePhotoUri ? (
              <View style={styles.photoPreviewCard}>
                <Image
                  source={{ uri: treePhotoUri }}
                  style={styles.photoPreviewImg}
                  contentFit="cover"
                />
                {gpsLocked && latitude && longitude ? (
                  <View style={styles.gpsPhotoPill}>
                    <MaterialIcons name="place" size={13} color="#ffffff" />
                    <Text style={styles.gpsPhotoPillText}>
                      GPS: {latitude}, {longitude}
                    </Text>
                  </View>
                ) : null}

                <View style={styles.photoPreviewActionsRow}>
                  <Pressable
                    style={styles.retakeBtn}
                    onPress={() => setPhotoModalVisible(true)}>
                    <MaterialIcons name="photo-camera" size={16} color="#1e7a4b" />
                    <Text style={styles.retakeBtnText}>Retake Photo</Text>
                  </Pressable>
                  <Pressable
                    style={styles.removeBtn}
                    onPress={() => {
                      setTreePhotoUri(null);
                      setHasPhoto(false);
                    }}>
                    <MaterialIcons name="delete-outline" size={16} color="#ef4444" />
                    <Text style={styles.removeBtnText}>Remove</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <Pressable
                style={styles.uploadBox}
                onPress={() => setPhotoModalVisible(true)}>
                <View style={styles.uploadIconCircle}>
                  <MaterialIcons
                    name="add-a-photo"
                    size={26}
                    color="#1e7a4b"
                  />
                </View>
                <View style={styles.uploadTextCol}>
                  <Text style={styles.uploadTitle}>
                    Capture Live Tree Photo
                  </Text>
                  <Text style={styles.uploadSub}>
                    Opens camera & automatically attaches device GPS location
                  </Text>
                </View>
                <MaterialIcons name="chevron-right" size={20} color="#94a39b" />
              </Pressable>
            )}
          </View>
        </View>

        {/* ═══════════════════════════════
            ACTION BUTTONS
        ═══════════════════════════════ */}
        <View style={styles.actionsRow}>
          <Pressable style={styles.resetBtn} onPress={handleResetForm}>
            <MaterialIcons name="refresh" size={18} color="#5b7668" />
            <Text style={styles.resetBtnText}>Reset Form</Text>
          </Pressable>

          <Pressable style={styles.calcBtn} onPress={handleCalculateImpact}>
            <MaterialIcons name="eco" size={18} color="#ffffff" />
            <Text style={styles.calcBtnText}>Calculate Environmental Impact</Text>
          </Pressable>

          <Pressable
            style={[styles.saveBtn, submitting && { opacity: 0.7 }]}
            onPress={handleSaveRecord}
            disabled={submitting}>
            {submitting ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <>
                <MaterialIcons name="save" size={18} color="#ffffff" />
                <Text style={styles.saveBtnText}>Save Record</Text>
              </>
            )}
          </Pressable>
        </View>

        {/* ═══════════════════════════════
            INLINE IPCC IMPACT SUMMARY CARD
        ═══════════════════════════════ */}
        {impactResult && (
          <View style={styles.inlineImpactSection}>
            <View style={styles.inlineImpactHeader}>
              <View style={styles.inlineImpactHeaderLeft}>
                <MaterialIcons name="eco" size={20} color="#166534" />
                <Text style={styles.inlineImpactTitle}>IPCC Impact Summary</Text>
              </View>
              <View style={styles.ipccBadge}>
                <Text style={styles.ipccBadgeText}>IPCC AFOLU 2019</Text>
              </View>
            </View>

            <View style={styles.inlineImpactGrid}>
              <View style={styles.inlineImpactCard}>
                <Text style={styles.inlineImpactVal}>{impactResult.annualCarbonSequestration} kg/yr</Text>
                <Text style={styles.inlineImpactLbl}>CO₂ Sequestration</Text>
              </View>
              <View style={styles.inlineImpactCard}>
                <Text style={styles.inlineImpactVal}>{impactResult.annualOxygenProduction} kg/yr</Text>
                <Text style={styles.inlineImpactLbl}>Oxygen Output</Text>
              </View>
              <View style={styles.inlineImpactCard}>
                <Text style={styles.inlineImpactVal}>{impactResult.totalBiomass} kg</Text>
                <Text style={styles.inlineImpactLbl}>Dry Biomass</Text>
              </View>
              <View style={styles.inlineImpactCard}>
                <Text style={styles.inlineImpactVal}>{impactResult.healthScore} / 100</Text>
                <Text style={styles.inlineImpactLbl}>Ecological Score</Text>
              </View>
            </View>

            <Text style={styles.inlineImpactCitation}>
              Standard: Chave Pantropical Allometry (ρ=0.60 g/cm³, CF=0.47, R=0.26)
            </Text>
          </View>
        )}
      </ScrollView>

      {/* ═══════════════════════════════
          TREE SELECTOR MODAL
      ═══════════════════════════════ */}
      <Modal
        visible={treePickerVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setTreePickerVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Select Tree Species</Text>
                <Text style={styles.modalSub}>Search approved botanical master catalog</Text>
              </View>
              <Pressable
                onPress={() => setTreePickerVisible(false)}
                style={styles.modalCloseBtn}>
                <MaterialIcons name="close" size={22} color="#64748b" />
              </Pressable>
            </View>

            {/* Live Search Input */}
            <View style={styles.modalSearchBox}>
              <MaterialIcons name="search" size={20} color="#94a3b8" />
              <TextInput
                style={styles.modalSearchInput}
                placeholder="Search by common, scientific name or category..."
                placeholderTextColor="#94a3b8"
                value={treeSearchText}
                onChangeText={setTreeSearchText}
                autoFocus
              />
              {treeSearchText ? (
                <Pressable onPress={() => setTreeSearchText('')}>
                  <MaterialIcons name="close" size={18} color="#94a3b8" />
                </Pressable>
              ) : null}
            </View>

            {/* Tree List */}
            {loadingTrees ? (
              <View style={styles.modalLoadingBox}>
                <ActivityIndicator size="small" color="#1e7a4b" />
                <Text style={styles.modalLoadingText}>Loading tree catalog...</Text>
              </View>
            ) : filteredTrees.length === 0 ? (
              <View style={styles.modalEmptyBox}>
                <MaterialIcons name="park" size={36} color="#cbd5e1" />
                <Text style={styles.modalEmptyText}>
                  No trees found matching "{treeSearchText}"
                </Text>
              </View>
            ) : (
              <FlatList
                data={filteredTrees}
                keyExtractor={(item) => String(item.id)}
                showsVerticalScrollIndicator={false}
                style={styles.modalList}
                renderItem={({ item }) => {
                  const isSelected = treeName === item.category_name;
                  return (
                    <Pressable
                      style={[
                        styles.treeItemRow,
                        isSelected && styles.treeItemRowSelected,
                      ]}
                      onPress={() => handleSelectTree(item)}>
                      <View style={styles.treeItemIconCircle}>
                        <MaterialIcons name="park" size={18} color="#1e7a4b" />
                      </View>
                      <View style={styles.treeItemTextCol}>
                        <View style={styles.treeItemTopRow}>
                          <Text style={styles.treeItemName}>{item.category_name}</Text>
                          {item.category ? (
                            <View style={styles.treeItemCatBadge}>
                              <Text style={styles.treeItemCatText}>{item.category}</Text>
                            </View>
                          ) : null}
                        </View>
                        {item.scientific_name ? (
                          <Text style={styles.treeItemScientific}>
                            {item.scientific_name}
                          </Text>
                        ) : null}
                      </View>
                      {isSelected ? (
                        <MaterialIcons name="check-circle" size={20} color="#1e7a4b" />
                      ) : (
                        <MaterialIcons name="chevron-right" size={18} color="#cbd5e1" />
                      )}
                    </Pressable>
                  );
                }}
              />
            )}
          </View>
        </View>
      </Modal>

      {/* ═══════════════════════════════
          PROJECT SELECTOR MODAL
      ═══════════════════════════════ */}
      <Modal
        visible={projectPickerVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setProjectPickerVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Select Target Project</Text>
                <Text style={styles.modalSub}>Scope your tree audit to an assigned project</Text>
              </View>
              <Pressable
                onPress={() => setProjectPickerVisible(false)}
                style={styles.modalCloseBtn}>
                <MaterialIcons name="close" size={22} color="#64748b" />
              </Pressable>
            </View>

            <FlatList
              data={userProjects}
              keyExtractor={(item) => String(item.id)}
              showsVerticalScrollIndicator={false}
              style={styles.modalList}
              renderItem={({ item }) => {
                const isSelected = selectedProject?.id === item.id;
                return (
                  <Pressable
                    style={[
                      styles.treeItemRow,
                      isSelected && styles.treeItemRowSelected,
                    ]}
                    onPress={() => handleSelectProject(item)}>
                    <View style={styles.treeItemIconCircle}>
                      <MaterialIcons name="folder-shared" size={20} color="#15803d" />
                    </View>
                    <View style={styles.treeItemTextCol}>
                      <Text style={styles.treeItemName}>{item.name}</Text>
                      {item.description ? (
                        <Text style={styles.treeItemScientific} numberOfLines={1}>
                          {item.description}
                        </Text>
                      ) : null}
                    </View>
                    {isSelected ? (
                      <MaterialIcons name="check-circle" size={20} color="#15803d" />
                    ) : (
                      <MaterialIcons name="chevron-right" size={18} color="#cbd5e1" />
                    )}
                  </Pressable>
                );
              }}
            />
          </View>
        </View>
      </Modal>

      {/* ═══════════════════════════════
          LOCATION SELECTOR MODAL
      ═══════════════════════════════ */}
      <Modal
        visible={locationPickerVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setLocationPickerVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Select Field Site / Location</Text>
                <Text style={styles.modalSub}>
                  {selectedProject ? `Sites in ${selectedProject.name}` : 'Registered audit zones'}
                </Text>
              </View>
              <Pressable
                onPress={() => setLocationPickerVisible(false)}
                style={styles.modalCloseBtn}>
                <MaterialIcons name="close" size={22} color="#64748b" />
              </Pressable>
            </View>

            {/* Location Search Input */}
            <View style={styles.modalSearchBox}>
              <MaterialIcons name="search" size={20} color="#94a3b8" />
              <TextInput
                style={styles.modalSearchInput}
                placeholder="Search registered location sites..."
                placeholderTextColor="#94a3b8"
                value={locationSearchText}
                onChangeText={setLocationSearchText}
              />
              {locationSearchText ? (
                <Pressable onPress={() => setLocationSearchText('')}>
                  <MaterialIcons name="close" size={18} color="#94a3b8" />
                </Pressable>
              ) : null}
            </View>

            {loadingLocations ? (
              <View style={styles.modalLoadingBox}>
                <ActivityIndicator size="small" color="#1e7a4b" />
                <Text style={styles.modalLoadingText}>Loading locations...</Text>
              </View>
            ) : filteredLocations.length === 0 ? (
              <View style={styles.modalEmptyBox}>
                <MaterialIcons name="place" size={36} color="#cbd5e1" />
                <Text style={styles.modalEmptyText}>
                  {locationSearchText
                    ? `No locations found matching "${locationSearchText}"`
                    : 'No locations found in this project. Please add one from the Locations tab.'}
                </Text>
              </View>
            ) : (
              <FlatList
                data={filteredLocations}
                keyExtractor={(item) => String(item.id)}
                showsVerticalScrollIndicator={false}
                style={styles.modalList}
                renderItem={({ item }) => {
                  const isSelected = selectedLocation?.id === item.id;
                  const bCount = Array.isArray(item.boundaries) ? item.boundaries.length : 0;
                  return (
                    <Pressable
                      style={[
                        styles.treeItemRow,
                        isSelected && styles.treeItemRowSelected,
                      ]}
                      onPress={() => handleSelectLocation(item)}>
                      <View style={styles.treeItemIconCircle}>
                        <MaterialIcons name="place" size={20} color="#15803d" />
                      </View>
                      <View style={styles.treeItemTextCol}>
                        <View style={styles.treeItemTopRow}>
                          <Text style={styles.treeItemName}>{item.name}</Text>
                          <View style={styles.treeItemCatBadge}>
                            <Text style={styles.treeItemCatText}>
                              {bCount} {bCount === 1 ? 'plot' : 'plots'}
                            </Text>
                          </View>
                        </View>
                        {item.type ? (
                          <Text style={styles.treeItemScientific}>Type: {item.type}</Text>
                        ) : null}
                      </View>
                      {isSelected ? (
                        <MaterialIcons name="check-circle" size={20} color="#15803d" />
                      ) : (
                        <MaterialIcons name="chevron-right" size={18} color="#cbd5e1" />
                      )}
                    </Pressable>
                  );
                }}
              />
            )}
          </View>
        </View>
      </Modal>

      {/* ═══════════════════════════════
          BOUNDARY / PLOT SELECTOR MODAL
      ═══════════════════════════════ */}
      <Modal
        visible={boundaryPickerVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setBoundaryPickerVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Select Boundary / Plot</Text>
                <Text style={styles.modalSub}>
                  {selectedLocation ? `Plots in ${selectedLocation.name}` : 'Select a plot'}
                </Text>
              </View>
              <Pressable
                onPress={() => setBoundaryPickerVisible(false)}
                style={styles.modalCloseBtn}>
                <MaterialIcons name="close" size={22} color="#64748b" />
              </Pressable>
            </View>

            {boundaryOptions.length === 0 ? (
              <View style={styles.modalEmptyBox}>
                <MaterialIcons name="layers" size={36} color="#cbd5e1" />
                <Text style={styles.modalEmptyText}>
                  No boundaries registered for this location yet. You can still save the tree with the location name.
                </Text>
              </View>
            ) : (
              <FlatList
                data={boundaryOptions}
                keyExtractor={(item) => String(item.id)}
                showsVerticalScrollIndicator={false}
                style={styles.modalList}
                ListHeaderComponent={
                  <Pressable
                    style={[
                      styles.treeItemRow,
                      !selectedBoundary && styles.treeItemRowSelected,
                      { marginBottom: 8, borderColor: '#e2e8f0' },
                    ]}
                    onPress={() => handleSelectBoundary(null)}>
                    <View style={[styles.treeItemIconCircle, { backgroundColor: '#f1f5f9' }]}>
                      <MaterialIcons name="check" size={18} color="#64748b" />
                    </View>
                    <View style={styles.treeItemTextCol}>
                      <Text style={styles.treeItemName}>Whole Location (No Specific Plot)</Text>
                      <Text style={styles.treeItemScientific}>Associate tree with the general site</Text>
                    </View>
                    {!selectedBoundary ? (
                      <MaterialIcons name="check-circle" size={20} color="#15803d" />
                    ) : null}
                  </Pressable>
                }
                renderItem={({ item }) => {
                  const isSelected = selectedBoundary?.id === item.id;
                  return (
                    <Pressable
                      style={[
                        styles.treeItemRow,
                        isSelected && styles.treeItemRowSelected,
                      ]}
                      onPress={() => handleSelectBoundary(item)}>
                      <View style={[styles.treeItemIconCircle, { backgroundColor: '#eff6ff' }]}>
                        <MaterialIcons name="layers" size={18} color="#2563eb" />
                      </View>
                      <View style={styles.treeItemTextCol}>
                        <View style={styles.treeItemTopRow}>
                          <Text style={styles.treeItemName}>{item.name}</Text>
                          {item.area ? (
                            <View style={[styles.treeItemCatBadge, { backgroundColor: '#dbeafe' }]}>
                              <Text style={[styles.treeItemCatText, { color: '#1d4ed8' }]}>
                                {item.area}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                        {item.notes ? (
                          <Text style={styles.treeItemScientific}>{item.notes}</Text>
                        ) : null}
                      </View>
                      {isSelected ? (
                        <MaterialIcons name="check-circle" size={20} color="#2563eb" />
                      ) : (
                        <MaterialIcons name="chevron-right" size={18} color="#cbd5e1" />
                      )}
                    </Pressable>
                  );
                }}
              />
            )}
          </View>
        </View>
      </Modal>

      {/* ═══════════════════════════════
          IPCC ENVIRONMENTAL IMPACT MODAL
      ═══════════════════════════════ */}
      <Modal
        visible={impactModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setImpactModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>IPCC AFOLU Sequestration</Text>
                <Text style={styles.modalSub}>{treeName || scientificName || 'Tree'}</Text>
              </View>
              <Pressable
                onPress={() => setImpactModalVisible(false)}
                style={styles.modalCloseBtn}>
                <MaterialIcons name="close" size={22} color="#64748b" />
              </Pressable>
            </View>

            {impactResult && (
              <View style={styles.impactCardBox}>
                <View style={styles.impactGrid2}>
                  <View style={styles.impactStatCell}>
                    <Text style={styles.impactStatVal}>
                      {impactResult.annualCarbonSequestration} kg
                    </Text>
                    <Text style={styles.impactStatLbl}>CO₂ / year absorbed</Text>
                  </View>

                  <View style={styles.impactStatCell}>
                    <Text style={styles.impactStatVal}>
                      {impactResult.annualOxygenProduction} kg
                    </Text>
                    <Text style={styles.impactStatLbl}>O₂ / year generated</Text>
                  </View>

                  <View style={styles.impactStatCell}>
                    <Text style={styles.impactStatVal}>
                      {impactResult.totalBiomass} kg
                    </Text>
                    <Text style={styles.impactStatLbl}>Total Dry Biomass</Text>
                  </View>

                  <View style={styles.impactStatCell}>
                    <Text style={styles.impactStatVal}>
                      {impactResult.healthScore} / 100
                    </Text>
                    <Text style={styles.impactStatLbl}>Ecological Score</Text>
                  </View>
                </View>

                <View style={styles.methodNoteBox}>
                  <MaterialIcons name="verified" size={14} color="#166534" />
                  <Text style={styles.methodNoteText}>
                    {impactResult.methodology}
                  </Text>
                </View>
              </View>
            )}

            <Pressable
              style={styles.modalDoneBtn}
              onPress={() => setImpactModalVisible(false)}>
              <Text style={styles.modalDoneText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* ═══════════════════════════════════════════════════════════════════
          TREE PHOTO PICKER MODAL (LIVE CAMERA + GPS AUTO-ATTACH)
      ═══════════════════════════════════════════════════════════════════ */}
      <Modal
        visible={photoModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPhotoModalVisible(false)}>
        <Pressable
          style={styles.sheetBackdrop}
          onPress={() => setPhotoModalVisible(false)}>
          <View style={styles.photoSheetCard}>
            <View style={styles.sheetHandle} />

            <Text style={styles.sheetTitle}>Capture Tree Photo</Text>
            <Text style={styles.sheetSubtitle}>
              Take a live photo with camera. GPS permission will be prompted and your device coordinates will be automatically geo-tagged.
            </Text>

            <View style={styles.sheetOptionsContainer}>
              {/* Option 1: Live Camera */}
              <Pressable
                style={({ pressed }) => [
                  styles.sheetOptionBtn,
                  pressed && styles.sheetOptionBtnPressed,
                ]}
                onPress={handleLaunchCamera}>
                <View style={[styles.sheetOptionIconBox, { backgroundColor: '#eaf6ee' }]}>
                  <MaterialIcons name="photo-camera" size={24} color="#1e7a4b" />
                </View>
                <View style={styles.sheetOptionTextCol}>
                  <Text style={styles.sheetOptionLabel}>Take Live Photo (Camera)</Text>
                  <Text style={styles.sheetOptionSub}>
                    Opens camera & automatically attaches GPS location
                  </Text>
                </View>
                <MaterialIcons name="chevron-right" size={20} color="#94a39b" />
              </Pressable>

              {/* Option 2: Gallery */}
              <Pressable
                style={({ pressed }) => [
                  styles.sheetOptionBtn,
                  pressed && styles.sheetOptionBtnPressed,
                ]}
                onPress={handleLaunchGallery}>
                <View style={[styles.sheetOptionIconBox, { backgroundColor: '#eff6ff' }]}>
                  <MaterialIcons name="photo-library" size={24} color="#2563eb" />
                </View>
                <View style={styles.sheetOptionTextCol}>
                  <Text style={styles.sheetOptionLabel}>Choose from Gallery</Text>
                  <Text style={styles.sheetOptionSub}>Select an existing image from device</Text>
                </View>
                <MaterialIcons name="chevron-right" size={20} color="#94a39b" />
              </Pressable>
            </View>

            {/* Cancel Button */}
            <Pressable
              style={styles.sheetCancelBtn}
              onPress={() => setPhotoModalVisible(false)}>
              <Text style={styles.sheetCancelBtnText}>Cancel</Text>
            </Pressable>
          </View>
        </Pressable>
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
    paddingBottom: 36,
  },

  // ── Top Nav ──
  topNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    shadowColor: '#0a1d12',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  menuBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#f0f6f2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    paddingHorizontal: 10,
  },
  navLogo: {
    width: 32,
    height: 32,
    borderRadius: 8,
  },
  navTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#123524',
  },
  navSub: {
    fontSize: 11,
    color: '#64748b',
  },
  profileBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#1e7a4b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileBtnText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 15,
  },

  // ── Section Card ──
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 18,
    gap: 10,
    shadowColor: '#0a1d12',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#edf3f0',
    paddingBottom: 10,
    marginBottom: 4,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#123524',
  },
  cardSub: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },

  // ── Fields ──
  fieldBlock: {
    gap: 4,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 2,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8faf9',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#123524',
  },
  textArea: {
    height: 80,
    paddingTop: 10,
  },
  selectBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8faf9',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  selectPlaceholder: {
    fontSize: 13,
    color: '#94a3b8',
  },
  selectedTreeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  selectedTreeText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#123524',
  },
  selectedTreeSciText: {
    fontSize: 12,
    fontStyle: 'italic',
    color: '#64748b',
    flexShrink: 1,
  },
  selectInput: {
    flex: 1,
    fontSize: 14,
    color: '#123524',
    paddingVertical: 8,
  },
  fieldHint: {
    fontSize: 10,
    color: '#1e7a4b',
    lineHeight: 14,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  flex1: {
    flex: 1,
  },

  // ── Health Condition Chips ──
  healthRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
  },
  healthChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8faf9',
  },
  healthChipActive: {
    backgroundColor: '#1e7a4b',
    borderColor: '#1e7a4b',
  },
  healthChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  healthChipTextActive: {
    color: '#ffffff',
  },

  // ── GPS ──
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#edf5f0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#c3ddd0',
  },
  gpsBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1e7a4b',
  },
  gpsBtnTextActive: {
    color: '#0d5c35',
  },

  // ── Photo Upload ──
  uploadBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#c3ddd0',
    backgroundColor: '#f3f9f5',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  uploadBoxDone: {
    backgroundColor: '#edf8f1',
    borderColor: '#1e7a4b',
    borderStyle: 'solid',
  },
  uploadIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#eaf6ee',
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadTextCol: {
    flex: 1,
  },
  uploadTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#123524',
  },
  uploadSub: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  photoPreviewCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#cde8d5',
    position: 'relative',
    shadowColor: '#0a1d12',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  photoPreviewImg: {
    width: '100%',
    height: 190,
  },
  gpsPhotoPill: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(18, 53, 36, 0.85)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
  },
  gpsPhotoPillText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  photoPreviewActionsRow: {
    flexDirection: 'row',
    padding: 10,
    gap: 10,
    backgroundColor: '#f8faf9',
    borderTopWidth: 1,
    borderTopColor: '#edf3f0',
  },
  retakeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#eaf6ee',
    paddingVertical: 9,
    borderRadius: 10,
  },
  retakeBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1e7a4b',
  },
  removeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#fef2f2',
  },
  removeBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ef4444',
  },

  // ── Bottom Sheet Modal for Tree Photo ──
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  photoSheetCard: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 34 : 24,
    gap: 12,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#cbd5e1',
    alignSelf: 'center',
    marginBottom: 4,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#123524',
  },
  sheetSubtitle: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 17,
  },
  sheetOptionsContainer: {
    gap: 10,
    marginTop: 4,
  },
  sheetOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#f8fafc',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  sheetOptionBtnPressed: {
    backgroundColor: '#f1f5f9',
  },
  sheetOptionIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetOptionTextCol: {
    flex: 1,
    gap: 2,
  },
  sheetOptionLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: '#123524',
  },
  sheetOptionSub: {
    fontSize: 11,
    color: '#64748b',
  },
  sheetCancelBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    marginTop: 4,
  },
  sheetCancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },

  // ── Action Buttons ──
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8faf9',
  },
  resetBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#5b7668',
  },
  calcBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#1e7a4b',
    shadowColor: '#0a3d22',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  calcBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff',
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#123524',
    shadowColor: '#071912',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  saveBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#ffffff',
  },

  // ── Modal Styles ──
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalBox: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '82%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#123524',
  },
  modalSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 12,
  },
  modalSearchInput: {
    flex: 1,
    fontSize: 14,
    color: '#1e293b',
    padding: 0,
  },
  modalList: {
    maxHeight: 340,
  },
  modalLoadingBox: {
    paddingVertical: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalLoadingText: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 8,
  },
  modalEmptyBox: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalEmptyText: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 8,
    textAlign: 'center',
  },
  treeItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  treeItemRowSelected: {
    backgroundColor: '#eaf6ee',
  },
  treeItemIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#eaf6ee',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  treeItemTextCol: {
    flex: 1,
  },
  treeItemTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  treeItemName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#123524',
  },
  treeItemCatBadge: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  treeItemCatText: {
    fontSize: 9.5,
    fontWeight: '600',
    color: '#475569',
  },
  treeItemScientific: {
    fontSize: 11.5,
    fontStyle: 'italic',
    color: '#64748b',
    marginTop: 1,
  },
  impactCardBox: {
    gap: 12,
    marginBottom: 16,
  },
  impactGrid2: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  impactStatCell: {
    width: '48%',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  impactStatVal: {
    fontSize: 16,
    fontWeight: '800',
    color: '#15803d',
  },
  impactStatLbl: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  methodNoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#f0fdf4',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  methodNoteText: {
    fontSize: 10,
    color: '#166534',
    fontWeight: '500',
    flex: 1,
  },
  modalDoneBtn: {
    backgroundColor: '#1e7a4b',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalDoneText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
  },
  inlineImpactSection: {
    marginTop: 18,
    marginBottom: 20,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#86efac',
    shadowColor: '#1e7a4b',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  inlineImpactHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  inlineImpactHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  inlineImpactTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#14532d',
  },
  ipccBadge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  ipccBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#15803d',
  },
  inlineImpactGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  inlineImpactCard: {
    width: '48%',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  inlineImpactVal: {
    fontSize: 15,
    fontWeight: '800',
    color: '#166534',
  },
  inlineImpactLbl: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  inlineImpactCitation: {
    marginTop: 10,
    fontSize: 10,
    color: '#64748b',
    fontStyle: 'italic',
    textAlign: 'center',
  },

  // ── Project Scope Banner ──
  projectBannerCard: {
    backgroundColor: '#f0fdf4',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#bbf7d0',
    padding: 12,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  projectBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  projectBannerIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#dcfce7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  projectBannerEyebrow: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#15803d',
    letterSpacing: 0.8,
  },
  projectBannerTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
    marginTop: 1,
  },
  projectBannerSub: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  switchProjectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ffffff',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  switchProjectBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803d',
  },

  // ── Quick Select Chips & Field Headers ──
  fieldHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  clearBtnText: {
    fontSize: 11,
    color: '#dc2626',
    fontWeight: '600',
  },
  placeholderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  placeholderText: {
    fontSize: 13,
    color: '#94a3b8',
  },
  quickSelectLabel: {
    fontSize: 10.5,
    color: '#64748b',
    fontWeight: '600',
    marginBottom: 4,
  },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f0fdf4',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  quickChipActive: {
    backgroundColor: '#166534',
    borderColor: '#166534',
  },
  quickChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#166534',
  },
  quickChipTextActive: {
    color: '#ffffff',
  },
  quickChipBoundary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#eff6ff',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  quickChipBoundaryActive: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  quickChipBoundaryText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#2563eb',
  },
  quickChipBoundaryTextActive: {
    color: '#ffffff',
  },
  lockedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  lockedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#dcfce7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  lockedBadgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#15803d',
  },
  lockedInput: {
    backgroundColor: '#f1f5f9',
    borderColor: '#cbd5e1',
    color: '#334155',
    fontWeight: '600',
  },
});
