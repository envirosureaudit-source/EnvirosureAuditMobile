import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { MenuItemId, SideDrawer } from '@/components/side-drawer';
import { ProfileMenu } from '@/components/profile-menu';
import { AuthUser } from '@/services/auth';
import { deleteAuthToken, deleteAuthUser, getAuthUser } from '@/services/storage';

export default function AdminPanelPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<MenuItemId>('dashboard');

  // Form states for demo interactivity
  const [species, setSpecies] = useState('');
  const [treeHeight, setTreeHeight] = useState('');
  const [treeGirth, setTreeGirth] = useState('');
  const [siteLocation, setSiteLocation] = useState('');

  useEffect(() => {
    async function loadUser() {
      try {
        const storedUser = await getAuthUser();
        setUser(storedUser as AuthUser | null);
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
    }
    loadUser();
  }, []);

  async function onLogout() {
    await deleteAuthToken();
    await deleteAuthUser();
    router.replace('/login');
  }

  const displayName = [user?.name, user?.lname].filter(Boolean).join(' ').trim() || 'Admin User';
  const roleName = ((user?.role as string) || 'admin').toUpperCase();

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Reusable Left Toggle Drawer */}
      <SideDrawer
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        activeItem={activeSection}
        onSelectItem={(item) => {
          if (item === 'dashboard') {
            router.push('/(tabs)');
          } else if (item === 'location') {
            router.push('/(tabs)/location');
          } else if (item === 'profile') {
            router.push('/(tabs)/profile');
          } else {
            setActiveSection(item);
          }
        }}
        user={user}
      />

      {/* Header Profile Dropdown Menu (My Profile, Settings, Logout) */}
      <ProfileMenu
        visible={profileMenuOpen}
        onClose={() => setProfileMenuOpen(false)}
        user={user}
        onSelectProfile={() => router.push('/(tabs)/profile')}
        onSelectSettings={() => setActiveSection('settings')}
        onLogout={onLogout}
      />

      <ScrollView contentContainerStyle={styles.container}>
        {/* Top App Header with Left Menu Toggle and Profile Logo */}
        <View style={styles.topNav}>
          <Pressable
            style={styles.menuToggleButton}
            onPress={() => setDrawerOpen(true)}
            hitSlop={8}>
            <MaterialIcons name="menu" size={26} color="#123524" />
          </Pressable>

          <View style={styles.topNavTitleBlock}>
            <Text style={styles.topNavTitle}>EnviroSure Audit</Text>
            <Text style={styles.topNavSectionBadge}>
              {activeSection.replace('_', ' ').toUpperCase()}
            </Text>
          </View>

          {/* Profile Logo Trigger for Header Dropdown */}
          <Pressable
            style={styles.profileBadgeBtn}
            onPress={() => setProfileMenuOpen((prev) => !prev)}
            hitSlop={8}>
            <View style={styles.profileBadgeAvatar}>
              <Text style={styles.profileBadgeInitial}>
                {(user?.name || 'A').charAt(0).toUpperCase()}
              </Text>
            </View>
          </Pressable>
        </View>

        {loading ? (
          <ActivityIndicator color="#1e7a4b" style={{ marginVertical: 40 }} />
        ) : (
          <>
            {/* SECTION 1: DASHBOARD */}
            {activeSection === 'dashboard' && (
              <View style={styles.card}>
                <View style={styles.headerRow}>
                  <View style={styles.headerTextCol}>
                    <Text style={styles.title}>Admin Dashboard</Text>
                    <Text style={styles.subtitle}>Welcome back, {displayName}</Text>
                  </View>
                  <View style={styles.roleBadge}>
                    <Text style={styles.roleBadgeText}>{roleName}</Text>
                  </View>
                </View>

                {/* Metrics Grid */}
                <View style={styles.statsGrid}>
                  <View style={styles.statCard}>
                    <MaterialIcons name="assessment" size={24} color="#1e7a4b" />
                    <Text style={styles.statNumber}>142</Text>
                    <Text style={styles.statLabel}>Total Audits</Text>
                  </View>
                  <View style={styles.statCard}>
                    <MaterialIcons name="check-circle" size={24} color="#1e7a4b" />
                    <Text style={styles.statNumber}>98%</Text>
                    <Text style={styles.statLabel}>Compliance</Text>
                  </View>
                  <View style={styles.statCard}>
                    <MaterialIcons name="park" size={24} color="#1e7a4b" />
                    <Text style={styles.statNumber}>1,280</Text>
                    <Text style={styles.statLabel}>Trees Logged</Text>
                  </View>
                  <View style={styles.statCard}>
                    <MaterialIcons name="place" size={24} color="#1e7a4b" />
                    <Text style={styles.statNumber}>12</Text>
                    <Text style={styles.statLabel}>Active Sites</Text>
                  </View>
                </View>

                {/* Quick Navigation Cards */}
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Quick Management</Text>
                  <View style={styles.actionGrid}>
                    <Pressable
                      style={styles.actionItem}
                      onPress={() => setActiveSection('tree_upload')}>
                      <MaterialIcons name="cloud-upload" size={22} color="#1e7a4b" />
                      <Text style={styles.actionItemText}>Tree Upload</Text>
                    </Pressable>
                    <Pressable
                      style={styles.actionItem}
                      onPress={() => setActiveSection('tree_records')}>
                      <MaterialIcons name="format-list-bulleted" size={22} color="#1e7a4b" />
                      <Text style={styles.actionItemText}>Tree Records</Text>
                    </Pressable>
                    <Pressable
                      style={styles.actionItem}
                      onPress={() => setActiveSection('location')}>
                      <MaterialIcons name="place" size={22} color="#1e7a4b" />
                      <Text style={styles.actionItemText}>Locations</Text>
                    </Pressable>
                    <Pressable
                      style={styles.actionItem}
                      onPress={() => setActiveSection('settings')}>
                      <MaterialIcons name="settings" size={22} color="#1e7a4b" />
                      <Text style={styles.actionItemText}>Settings</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            )}

            {/* SECTION 2: LOCATION */}
            {activeSection === 'location' && (
              <View style={styles.card}>
                <View style={styles.sectionHeaderRow}>
                  <MaterialIcons name="place" size={26} color="#1e7a4b" />
                  <Text style={styles.title}>Site Locations</Text>
                </View>
                <Text style={styles.subtitle}>
                  Manage GPS audit zones, industrial sites, and monitoring plots.
                </Text>

                <View style={styles.listContainer}>
                  <View style={styles.listItem}>
                    <View style={styles.listItemHeader}>
                      <Text style={styles.listItemTitle}>Sector 62 Eco Park</Text>
                      <Text style={styles.statusBadgeGreen}>Active</Text>
                    </View>
                    <Text style={styles.listItemSub}>Noida, Uttar Pradesh • Pin: 201301</Text>
                    <Text style={styles.listItemMeta}>Coords: 28.6280° N, 77.3649° E • 320 Trees</Text>
                  </View>

                  <View style={styles.listItem}>
                    <View style={styles.listItemHeader}>
                      <Text style={styles.listItemTitle}>Greenfield Industrial Zone</Text>
                      <Text style={styles.statusBadgeGreen}>Active</Text>
                    </View>
                    <Text style={styles.listItemSub}>Gurugram, Haryana • Pin: 122001</Text>
                    <Text style={styles.listItemMeta}>Coords: 28.4595° N, 77.0266° E • 580 Trees</Text>
                  </View>

                  <View style={styles.listItem}>
                    <View style={styles.listItemHeader}>
                      <Text style={styles.listItemTitle}>Yamuna Biodiversity Belt</Text>
                      <Text style={styles.statusBadgeYellow}>Review Due</Text>
                    </View>
                    <Text style={styles.listItemSub}>Delhi NCR • Pin: 110009</Text>
                    <Text style={styles.listItemMeta}>Coords: 28.7041° N, 77.1025° E • 380 Trees</Text>
                  </View>
                </View>

                <Pressable style={styles.primaryBtn} onPress={() => alert('Add Location Modal')}>
                  <MaterialIcons name="add-location-alt" size={20} color="#fff" />
                  <Text style={styles.primaryBtnText}>Add New Location</Text>
                </Pressable>
              </View>
            )}

            {/* SECTION 3: TREE UPLOAD */}
            {activeSection === 'tree_upload' && (
              <View style={styles.card}>
                <View style={styles.sectionHeaderRow}>
                  <MaterialIcons name="cloud-upload" size={26} color="#1e7a4b" />
                  <Text style={styles.title}>Tree Upload</Text>
                </View>
                <Text style={styles.subtitle}>
                  Record new tree measurements, health status, and site evidence.
                </Text>

                <View style={styles.formGroup}>
                  <Text style={styles.inputLabel}>Tree Species / Name</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. Azadirachta indica (Neem)"
                    value={species}
                    onChangeText={setSpecies}
                  />

                  <View style={styles.formRow}>
                    <View style={styles.formCol}>
                      <Text style={styles.inputLabel}>Height (meters)</Text>
                      <TextInput
                        style={styles.input}
                        placeholder="e.g. 12.5"
                        keyboardType="numeric"
                        value={treeHeight}
                        onChangeText={setTreeHeight}
                      />
                    </View>
                    <View style={styles.formCol}>
                      <Text style={styles.inputLabel}>Girth / DBH (cm)</Text>
                      <TextInput
                        style={styles.input}
                        placeholder="e.g. 45"
                        keyboardType="numeric"
                        value={treeGirth}
                        onChangeText={setTreeGirth}
                      />
                    </View>
                  </View>

                  <Text style={styles.inputLabel}>Select Site Location</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. Sector 62 Eco Park"
                    value={siteLocation}
                    onChangeText={setSiteLocation}
                  />

                  <Pressable style={styles.uploadBox} onPress={() => alert('Photo upload trigger')}>
                    <MaterialIcons name="add-a-photo" size={32} color="#1e7a4b" />
                    <Text style={styles.uploadBoxTitle}>Upload Tree Evidence Photo</Text>
                    <Text style={styles.uploadBoxSub}>Supports JPG, PNG with GPS metadata</Text>
                  </Pressable>

                  <Pressable
                    style={styles.primaryBtn}
                    onPress={() => alert('Tree record submitted successfully!')}>
                    <MaterialIcons name="check" size={20} color="#fff" />
                    <Text style={styles.primaryBtnText}>Submit Tree Record</Text>
                  </Pressable>
                </View>
              </View>
            )}

            {/* SECTION 4: TREE RECORDS */}
            {activeSection === 'tree_records' && (
              <View style={styles.card}>
                <View style={styles.sectionHeaderRow}>
                  <MaterialIcons name="format-list-bulleted" size={26} color="#1e7a4b" />
                  <Text style={styles.title}>Tree Records</Text>
                </View>
                <Text style={styles.subtitle}>
                  Audited tree inventory with health conditions and geo-tags.
                </Text>

                <View style={styles.listContainer}>
                  <View style={styles.treeRecordCard}>
                    <View style={styles.treeRecordTop}>
                      <Text style={styles.treeRecordId}>TR-2026-001</Text>
                      <Text style={styles.healthBadgeGood}>Healthy</Text>
                    </View>
                    <Text style={styles.treeRecordSpecies}>Neem (Azadirachta indica)</Text>
                    <Text style={styles.treeRecordMeta}>Height: 14.2m • Girth: 62cm</Text>
                    <Text style={styles.treeRecordLocation}>📍 Sector 62 Eco Park, Plot B</Text>
                  </View>

                  <View style={styles.treeRecordCard}>
                    <View style={styles.treeRecordTop}>
                      <Text style={styles.treeRecordId}>TR-2026-002</Text>
                      <Text style={styles.healthBadgeGood}>Healthy</Text>
                    </View>
                    <Text style={styles.treeRecordSpecies}>Peepal (Ficus religiosa)</Text>
                    <Text style={styles.treeRecordMeta}>Height: 18.0m • Girth: 110cm</Text>
                    <Text style={styles.treeRecordLocation}>📍 Greenfield Zone, Plot A1</Text>
                  </View>

                  <View style={styles.treeRecordCard}>
                    <View style={styles.treeRecordTop}>
                      <Text style={styles.treeRecordId}>TR-2026-003</Text>
                      <Text style={styles.healthBadgeWarning}>Needs Pruning</Text>
                    </View>
                    <Text style={styles.treeRecordSpecies}>Gulmohar (Delonix regia)</Text>
                    <Text style={styles.treeRecordMeta}>Height: 8.5m • Girth: 38cm</Text>
                    <Text style={styles.treeRecordLocation}>📍 Yamuna Biodiversity Belt</Text>
                  </View>
                </View>
              </View>
            )}

            {/* SECTION 5: MY PROFILE */}
            {activeSection === 'profile' && (
              <View style={styles.card}>
                <View style={styles.sectionHeaderRow}>
                  <MaterialIcons name="person" size={26} color="#1e7a4b" />
                  <Text style={styles.title}>My Profile</Text>
                </View>
                <Text style={styles.subtitle}>View and manage your account details.</Text>

                <View style={styles.profileHeaderBox}>
                  <View style={styles.profileAvatarLarge}>
                    <Text style={styles.profileAvatarTextLarge}>
                      {(user?.name || 'A').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.profileNameLarge}>{displayName}</Text>
                  <Text style={styles.profileEmailLarge}>
                    {user?.email || 'admin@envirosureaudit.com'}
                  </Text>
                  <View style={styles.roleBadge}>
                    <Text style={styles.roleBadgeText}>{roleName}</Text>
                  </View>
                </View>

                <View style={styles.profileBox}>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>User ID:</Text>
                    <Text style={styles.detailValue}>{String(user?.id ?? '1')}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>First Name:</Text>
                    <Text style={styles.detailValue}>{user?.name || 'Dharam'}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Last Name:</Text>
                    <Text style={styles.detailValue}>{user?.lname || 'vir'}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Email:</Text>
                    <Text style={styles.detailValue}>{user?.email || 'admin@envirosureaudit.com'}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Mobile No:</Text>
                    <Text style={styles.detailValue}>{String(user?.mobilno || '9654747646')}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Account Status:</Text>
                    <Text style={[styles.detailValue, { color: '#1e7a4b', fontWeight: '700' }]}>
                      {user?.status === 'yes' ? 'Active' : String(user?.status ?? 'Active')}
                    </Text>
                  </View>
                </View>
              </View>
            )}

            {/* SECTION 6: SETTINGS */}
            {activeSection === 'settings' && (
              <View style={styles.card}>
                <View style={styles.sectionHeaderRow}>
                  <MaterialIcons name="settings" size={26} color="#1e7a4b" />
                  <Text style={styles.title}>System Settings</Text>
                </View>
                <Text style={styles.subtitle}>Configure audit rules, reports, and notifications.</Text>

                <View style={styles.settingsList}>
                  <View style={styles.settingRow}>
                    <View style={styles.settingMeta}>
                      <Text style={styles.settingTitle}>GPS Auto-Tagging</Text>
                      <Text style={styles.settingSub}>Capture device coordinates on photo upload</Text>
                    </View>
                    <Text style={styles.settingValue}>Enabled</Text>
                  </View>

                  <View style={styles.settingRow}>
                    <View style={styles.settingMeta}>
                      <Text style={styles.settingTitle}>Audit PDF Auto-Generate</Text>
                      <Text style={styles.settingSub}>Create compliance summary automatically</Text>
                    </View>
                    <Text style={styles.settingValue}>Enabled</Text>
                  </View>

                  <View style={styles.settingRow}>
                    <View style={styles.settingMeta}>
                      <Text style={styles.settingTitle}>Compliance Threshold</Text>
                      <Text style={styles.settingSub}>Minimum required score for green badge</Text>
                    </View>
                    <Text style={styles.settingValue}>85%</Text>
                  </View>
                </View>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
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
  },
  topNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 18,
    shadowColor: '#c2d6c8',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  menuToggleButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#eaf6ee',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topNavTitleBlock: {
    alignItems: 'center',
  },
  topNavTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#123524',
  },
  topNavSectionBadge: {
    fontSize: 10,
    fontWeight: '700',
    color: '#1e7a4b',
    marginTop: 2,
    letterSpacing: 0.5,
  },
  profileBadgeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#1e7a4b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileBadgeAvatar: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileBadgeInitial: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 16,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 20,
    shadowColor: '#c2d6c8',
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    gap: 14,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerTextCol: {
    flex: 1,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0d2217',
  },
  subtitle: {
    fontSize: 14,
    color: '#4b5f54',
    marginTop: 2,
  },
  roleBadge: {
    backgroundColor: '#e6f4ea',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  roleBadgeText: {
    color: '#1e7a4b',
    fontWeight: '700',
    fontSize: 11,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#f4fbf7',
    padding: 14,
    borderRadius: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#dceee3',
    gap: 4,
  },
  statNumber: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1e7a4b',
  },
  statLabel: {
    fontSize: 12,
    color: '#4b5f54',
    fontWeight: '600',
  },
  section: {
    gap: 10,
    marginTop: 6,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#123524',
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  actionItem: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#f9fcfb',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#dbeef0',
    alignItems: 'center',
    gap: 6,
  },
  actionItemText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#17412d',
  },
  listContainer: {
    gap: 10,
    marginTop: 4,
  },
  listItem: {
    backgroundColor: '#f9fcfb',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2ece6',
    gap: 4,
  },
  listItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  listItemTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#123524',
  },
  listItemSub: {
    fontSize: 13,
    color: '#4b5f54',
  },
  listItemMeta: {
    fontSize: 12,
    color: '#718b7c',
    marginTop: 2,
  },
  statusBadgeGreen: {
    backgroundColor: '#e6f4ea',
    color: '#1e7a4b',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusBadgeYellow: {
    backgroundColor: '#fef3c7',
    color: '#b45309',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  formGroup: {
    gap: 12,
    marginTop: 6,
  },
  formRow: {
    flexDirection: 'row',
    gap: 10,
  },
  formCol: {
    flex: 1,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#123524',
    marginBottom: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: '#d8e4dc',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#123524',
    backgroundColor: '#ffffff',
  },
  uploadBox: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#a3d9bc',
    borderRadius: 14,
    backgroundColor: '#f4fbf7',
    padding: 20,
    alignItems: 'center',
    gap: 6,
    marginVertical: 6,
  },
  uploadBoxTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#123524',
  },
  uploadBoxSub: {
    fontSize: 11,
    color: '#657e72',
  },
  primaryBtn: {
    backgroundColor: '#1e7a4b',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
    marginTop: 6,
  },
  primaryBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },
  treeRecordCard: {
    backgroundColor: '#f8faf9',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2ece6',
    gap: 4,
  },
  treeRecordTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  treeRecordId: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1e7a4b',
  },
  healthBadgeGood: {
    backgroundColor: '#e6f4ea',
    color: '#1e7a4b',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  healthBadgeWarning: {
    backgroundColor: '#fef3c7',
    color: '#b45309',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  treeRecordSpecies: {
    fontSize: 15,
    fontWeight: '700',
    color: '#123524',
  },
  treeRecordMeta: {
    fontSize: 13,
    color: '#4b5f54',
  },
  treeRecordLocation: {
    fontSize: 12,
    color: '#657e72',
    marginTop: 2,
  },
  profileHeaderBox: {
    alignItems: 'center',
    backgroundColor: '#f4fbf7',
    borderRadius: 16,
    padding: 18,
    gap: 6,
    borderWidth: 1,
    borderColor: '#dceee3',
    marginVertical: 4,
  },
  profileAvatarLarge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#1e7a4b',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  profileAvatarTextLarge: {
    color: '#fff',
    fontSize: 26,
    fontWeight: '800',
  },
  profileNameLarge: {
    fontSize: 18,
    fontWeight: '800',
    color: '#123524',
  },
  profileEmailLarge: {
    fontSize: 13,
    color: '#4b5f54',
  },
  profileBox: {
    backgroundColor: '#f8faf9',
    borderRadius: 14,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: '#e8f0eb',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailLabel: {
    fontSize: 13,
    color: '#657e72',
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 13,
    color: '#123524',
    fontWeight: '600',
  },
  settingsList: {
    gap: 10,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f8faf9',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e8f0eb',
  },
  settingMeta: {
    flex: 1,
    gap: 2,
  },
  settingTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#123524',
  },
  settingSub: {
    fontSize: 12,
    color: '#657e72',
  },
  settingValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1e7a4b',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#fee2e2',
    paddingVertical: 12,
    borderRadius: 12,
  },
  logoutButtonText: {
    color: '#b91c1c',
    fontWeight: '700',
    fontSize: 14,
  },
});

