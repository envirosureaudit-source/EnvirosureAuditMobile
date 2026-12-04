import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  ToastAndroid,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { AuthUser, resolveMediaUrl } from '@/services/auth';
import { deleteAuthToken, deleteAuthUser } from '@/services/storage';

interface ProfileMenuProps {
  visible: boolean;
  onClose: () => void;
  user: AuthUser | null;
  onSelectProfile?: () => void;
  onSelectSettings?: () => void;
  onLogout?: () => void;
}

export function ProfileMenu({
  visible,
  onClose,
  user,
  onSelectProfile,
  onSelectSettings,
  onLogout,
}: ProfileMenuProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scaleAnim = useRef(new Animated.Value(0.85)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 180,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(scaleAnim, {
          toValue: 0.85,
          duration: 140,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 0,
          duration: 140,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, scaleAnim, opacityAnim]);

  if (!visible && (opacityAnim as any)._value === 0) {
    return null;
  }

  const displayName = [user?.name, user?.lname].filter(Boolean).join(' ').trim() || 'Dharam vir';
  const email = user?.email || 'admin@envirosureaudit.com';
  const roleName = ((user?.role as string) || 'admin').toUpperCase();
  const initial = (user?.name || user?.email || 'D').charAt(0).toUpperCase();

  async function handleDefaultLogout() {
    onClose();
    if (onLogout) {
      onLogout();
    } else {
      await deleteAuthToken();
      await deleteAuthUser();
      if (Platform.OS === 'android') {
        ToastAndroid.show('Logged out successfully', ToastAndroid.SHORT);
      }
      router.replace('/login');
    }
  }

  function handleProfileClick() {
    onClose();
    if (onSelectProfile) {
      onSelectProfile();
    } else {
      router.push('/(tabs)/profile');
    }
  }

  function handleSettingsClick() {
    onClose();
    if (onSelectSettings) {
      onSelectSettings();
    } else {
      router.push('/(tabs)/tree-upload');
    }
  }

  return (
    <View style={styles.overlay} pointerEvents={visible ? 'auto' : 'none'}>
      {/* Backdrop overlay to close on tap outside */}
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

      {/* Dropdown Card */}
      <Animated.View
        style={[
          styles.dropdownContainer,
          {
            top: (insets.top || 16) + 56,
            opacity: opacityAnim,
            transform: [{ scale: scaleAnim }],
          },
        ]}>
        {/* User Summary Header */}
        <View style={styles.userHeader}>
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
              {email}
            </Text>
            <View style={styles.roleBadge}>
              <Text style={styles.roleBadgeText}>{roleName}</Text>
            </View>
          </View>
        </View>

        <View style={styles.divider} />

        {/* Menu Actions */}
        <View style={styles.menuList}>
          {/* Option 1: My Profile */}
          <Pressable
            style={styles.menuItem}
            onPress={handleProfileClick}>
            <View style={[styles.iconCircle, { backgroundColor: '#eaf6ee' }]}>
              <MaterialIcons name="person" size={20} color="#1e7a4b" />
            </View>
            <View style={styles.menuItemTextCol}>
              <Text style={styles.menuItemTitle}>My Profile</Text>
              <Text style={styles.menuItemSub}>Account details & stats</Text>
            </View>
            <MaterialIcons name="chevron-right" size={18} color="#94a39b" />
          </Pressable>

          {/* Option 2: Settings */}
          <Pressable
            style={styles.menuItem}
            onPress={handleSettingsClick}>
            <View style={[styles.iconCircle, { backgroundColor: '#eff6ff' }]}>
              <MaterialIcons name="settings" size={20} color="#2563eb" />
            </View>
            <View style={styles.menuItemTextCol}>
              <Text style={styles.menuItemTitle}>Settings</Text>
              <Text style={styles.menuItemSub}>Rules, alerts & preferences</Text>
            </View>
            <MaterialIcons name="chevron-right" size={18} color="#94a39b" />
          </Pressable>

          <View style={styles.divider} />

          {/* Option 3: Logout */}
          <Pressable
            style={[styles.menuItem, styles.logoutMenuItem]}
            onPress={handleDefaultLogout}>
            <View style={[styles.iconCircle, { backgroundColor: '#fef2f2' }]}>
              <MaterialIcons name="logout" size={20} color="#dc2626" />
            </View>
            <View style={styles.menuItemTextCol}>
              <Text style={styles.logoutTitle}>Sign Out</Text>
              <Text style={styles.logoutSub}>Log out of current session</Text>
            </View>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 99999,
    elevation: 9999,
  },
  dropdownContainer: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 70 : 64,
    right: 16,
    width: 280,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    shadowColor: '#071c10',
    shadowOpacity: 0.18,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10000,
    borderWidth: 1,
    borderColor: '#e8f0eb',
    zIndex: 100000,
  },
  userHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 4,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#1e7a4b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '800',
  },
  avatarImg: {
    width: 46,
    height: 46,
    borderRadius: 23,
  },
  userMeta: {
    flex: 1,
    gap: 2,
  },
  userName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#123524',
  },
  userEmail: {
    fontSize: 12,
    color: '#5b7668',
  },
  roleBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#eaf6ee',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 2,
  },
  roleBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#1e7a4b',
    letterSpacing: 0.4,
  },
  divider: {
    height: 1,
    backgroundColor: '#edf3f0',
    marginVertical: 10,
  },
  menuList: {
    gap: 4,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  logoutMenuItem: {
    backgroundColor: '#fff8f8',
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuItemTextCol: {
    flex: 1,
  },
  menuItemTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#123524',
  },
  menuItemSub: {
    fontSize: 11,
    color: '#64748b',
  },
  logoutTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#dc2626',
  },
  logoutSub: {
    fontSize: 11,
    color: '#ef4444',
  },
});
