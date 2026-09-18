import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { AuthUser, resolveMediaUrl } from '@/services/auth';
import { deleteAuthToken, deleteAuthUser } from '@/services/storage';

export type MenuItemId =
  | 'dashboard'
  | 'location'
  | 'tree_upload'
  | 'tree_records'
  | 'profile'
  | 'settings';

export interface MenuItem {
  id: MenuItemId;
  label: string;
  iconName: keyof typeof MaterialIcons.glyphMap;
  badge?: string;
  subLabel?: string;
}

export const MENU_ITEMS: MenuItem[] = [
  { id: 'dashboard', label: 'Dashboard', iconName: 'dashboard', subLabel: 'Overview & Statistics' },
  { id: 'location', label: 'Location', iconName: 'place', subLabel: 'GPS Audit Sites' },
  { id: 'tree_upload', label: 'Tree Upload', iconName: 'cloud-upload', subLabel: 'Inspection & Photos' },
  { id: 'tree_records', label: 'Tree Records', iconName: 'format-list-bulleted', subLabel: 'Audited Inventory' },
  { id: 'profile', label: 'My Profile', iconName: 'person', subLabel: 'Account Details' },
  { id: 'settings', label: 'Settings', iconName: 'settings', subLabel: 'Rules & Preferences' },
];

interface SideDrawerProps {
  visible: boolean;
  onClose: () => void;
  activeItem?: MenuItemId;
  onSelectItem?: (item: MenuItemId) => void;
  user?: AuthUser | null;
}

const DRAWER_WIDTH = 300;

export function SideDrawer({
  visible,
  onClose,
  activeItem = 'dashboard',
  onSelectItem,
  user,
}: SideDrawerProps) {
  const router = useRouter();
  const slideAnim = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 250,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: -DRAWER_WIDTH,
          duration: 200,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, slideAnim, fadeAnim]);

  async function handleLogout() {
    onClose();
    await deleteAuthToken();
    await deleteAuthUser();
    router.replace('/login');
  }

  function handleItemPress(item: MenuItemId) {
    if (onSelectItem) {
      onSelectItem(item);
    } else {
      if (item === 'dashboard') {
        router.push('/(tabs)');
      } else if (item === 'location') {
        router.push('/(tabs)/location');
      } else if (item === 'profile') {
        router.push('/(tabs)/profile');
      } else if (item === 'tree_upload' || item === 'tree_records' || item === 'settings') {
        router.push('/(tabs)/tree-upload');
      }
    }
    onClose();
  }

  if (!visible && (slideAnim as any)._value === -DRAWER_WIDTH) {
    return null;
  }

  const displayName = [user?.name, user?.lname].filter(Boolean).join(' ').trim() || 'Admin User';
  const roleName = ((user?.role as string) || 'admin').toUpperCase();
  const initial = (user?.name || user?.email || 'A').charAt(0).toUpperCase();

  return (
    <View style={styles.overlayContainer} pointerEvents={visible ? 'auto' : 'none'}>
      {/* Backdrop */}
      <Animated.View style={[styles.backdrop, { opacity: fadeAnim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>

      {/* Drawer Panel */}
      <Animated.View style={[styles.drawerPanel, { transform: [{ translateX: slideAnim }] }]}>
        <SafeAreaView style={styles.drawerSafeArea}>
          {/* Fixed Drawer Header */}
          <View style={styles.drawerHeader}>
            <View style={styles.brandRow}>
              {/* <Image source={require('@/assets/images/icon.png')} style={styles.brandLogo} /> */}
              <View>
                <Text style={styles.brandTitle}>
                  <Text style={{ color: '#1b8b26', fontWeight: '900' }}>ENVIRO</Text>
                  <Text style={{ color: '#006aa6', fontWeight: '900' }}>SURE</Text>
                </Text>
                <Text style={styles.brandSubtitle}>Environment. Assessment. Sequestration.</Text>
              </View>
            </View>
            <Pressable style={styles.closeButton} onPress={onClose} hitSlop={8}>
              <MaterialIcons name="close" size={20} color="#123524" />
            </Pressable>
          </View>

          {/* Scrollable Drawer Body with Full Scroll Support */}
          <ScrollView
            style={styles.scrollArea}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={true}
            bounces={true}
            keyboardShouldPersistTaps="handled">
            {/* User Profile Card */}
            <View style={styles.userCard}>
              <View style={styles.avatar}>
                {user?.profileImage ? (
                  <Image
                    source={{ uri: resolveMediaUrl(user.profileImage) || '' }}
                    style={styles.avatarImg}
                    contentFit="cover"
                  />
                ) : (
                  <Text style={styles.avatarText}>{initial}</Text>
                )}
              </View>
              <View style={styles.userMeta}>
                <Text style={styles.userName} numberOfLines={1}>
                  {displayName}
                </Text>
                <Text style={styles.userEmail} numberOfLines={1}>
                  {user?.email || 'admin@envirosureaudit.com'}
                </Text>
                <View style={styles.roleBadge}>
                  <Text style={styles.roleBadgeText}>{roleName}</Text>
                </View>
              </View>
            </View>

            {/* Section Header */}
            <Text style={styles.menuSectionHeader}>MAIN MENU</Text>

            {/* Menu Items List */}
            <View style={styles.menuList}>
              {MENU_ITEMS.map((item) => {
                const isActive = activeItem === item.id;
                return (
                  <Pressable
                    key={item.id}
                    style={[styles.menuItem, isActive && styles.menuItemActive]}
                    onPress={() => handleItemPress(item.id)}>
                    <View style={[styles.iconWrapper, isActive && styles.iconWrapperActive]}>
                      <MaterialIcons
                        name={item.iconName}
                        size={22}
                        color={isActive ? '#ffffff' : '#2b533e'}
                      />
                    </View>
                    <View style={styles.menuTextCol}>
                      <Text style={[styles.menuItemText, isActive && styles.menuItemTextActive]}>
                        {item.label}
                      </Text>
                      {item.subLabel ? (
                        <Text style={styles.menuItemSub}>{item.subLabel}</Text>
                      ) : null}
                    </View>
                    {item.badge ? (
                      <View style={styles.itemBadge}>
                        <Text style={styles.itemBadgeText}>{item.badge}</Text>
                      </View>
                    ) : null}
                    {isActive ? (
                      <View style={styles.activeIndicator} />
                    ) : (
                      <MaterialIcons name="chevron-right" size={18} color="#94a39b" />
                    )}
                  </Pressable>
                );
              })}
            </View>

            {/* Quick Info Box */}
            <View style={styles.helpBox}>
              <MaterialIcons name="security" size={18} color="#1e7a4b" />
              <Text style={styles.helpBoxText}>
                ISO 14001 Environmental Audit Compliant
              </Text>
            </View>

            {/* Drawer Footer / Logout */}
            <View style={styles.drawerFooter}>
              <Pressable style={styles.logoutButton} onPress={handleLogout}>
                <MaterialIcons name="logout" size={20} color="#dc2626" />
                <Text style={styles.logoutButtonText}>Sign Out</Text>
              </Pressable>
              <Text style={styles.versionText}>v1.0.0 • EnviroSure Audit Portal</Text>
            </View>
          </ScrollView>
        </SafeAreaView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlayContainer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 99999,
    elevation: 9999,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(10, 26, 18, 0.45)',
    zIndex: 99998,
  },
  drawerPanel: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: DRAWER_WIDTH,
    backgroundColor: '#ffffff',
    shadowColor: '#0a1d12',
    shadowOpacity: 0.25,
    shadowRadius: 20,
    shadowOffset: { width: 6, height: 0 },
    elevation: 10000,
    zIndex: 100000,
  },
  drawerSafeArea: {
    flex: 1,
    paddingTop: Platform.OS === 'android' ? 36 : 12,
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#edf3f0',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 36,
    gap: 10,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandLogo: {
    width: 38,
    height: 38,
    borderRadius: 10,
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#123524',
  },
  brandSubtitle: {
    fontSize: 11,
    color: '#5b7668',
    fontWeight: '500',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#edf4f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f4fbf7',
    borderRadius: 14,
    padding: 12,
    gap: 12,
    borderWidth: 1,
    borderColor: '#dceee3',
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1e7a4b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
  },
  avatarImg: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  userMeta: {
    flex: 1,
    gap: 2,
  },
  userName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f2b1c',
  },
  userEmail: {
    fontSize: 12,
    color: '#5b7668',
  },
  roleBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#e3f3ea',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 2,
  },
  roleBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#1e7a4b',
  },
  menuSectionHeader: {
    fontSize: 11,
    fontWeight: '800',
    color: '#829b8d',
    letterSpacing: 1,
    marginTop: 6,
    marginBottom: 2,
    paddingHorizontal: 4,
  },
  menuList: {
    gap: 6,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 14,
    gap: 10,
  },
  menuItemActive: {
    backgroundColor: '#eaf6ee',
  },
  iconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#edf5f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapperActive: {
    backgroundColor: '#1e7a4b',
  },
  menuTextCol: {
    flex: 1,
  },
  menuItemText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#263b30',
  },
  menuItemTextActive: {
    color: '#1e7a4b',
    fontWeight: '800',
  },
  menuItemSub: {
    fontSize: 11,
    color: '#6e8578',
    marginTop: 1,
  },
  itemBadge: {
    backgroundColor: '#1e7a4b',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  itemBadgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
  activeIndicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#1e7a4b',
  },
  helpBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f8faf9',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e8f0eb',
    marginTop: 6,
  },
  helpBoxText: {
    flex: 1,
    fontSize: 11,
    color: '#4f6c5c',
    fontWeight: '600',
    lineHeight: 15,
  },
  drawerFooter: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#edf3f0',
    gap: 10,
    marginTop: 4,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#fef2f2',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  logoutButtonText: {
    color: '#dc2626',
    fontWeight: '700',
    fontSize: 14,
  },
  versionText: {
    textAlign: 'center',
    fontSize: 11,
    color: '#8ba295',
  },
});
