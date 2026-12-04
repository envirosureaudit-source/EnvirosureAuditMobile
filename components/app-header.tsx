import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { ProfileMenu } from '@/components/profile-menu';
import { MenuItemId, SideDrawer } from '@/components/side-drawer';
import { AuthUser, resolveMediaUrl } from '@/services/auth';
import { deleteAuthToken, deleteAuthUser, getAuthUser } from '@/services/storage';

export interface AppHeaderProps {
  activeScreen?: MenuItemId;
  title?: string;
  title2?: string;
  subtitle?: string;
  user?: AuthUser | null;
  onMenuToggle?: () => void;
  onProfileToggle?: () => void;
}

export function AppHeader({
  activeScreen = 'dashboard',
  title = 'Enviro',
  title2 = 'Sure',
  subtitle = 'Environment. Assessment. Sequestration.',
  user: initialUser,
}: AppHeaderProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [user, setUser] = useState<AuthUser | null>(initialUser ?? null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  useEffect(() => {
    if (!initialUser) {
      async function loadUser() {
        try {
          const stored = await getAuthUser();
          setUser(stored as AuthUser | null);
        } catch {
          // ignore
        }
      }
      loadUser();
    } else {
      setUser(initialUser);
    }
  }, [initialUser]);

  async function onLogout() {
    setProfileMenuOpen(false);
    await deleteAuthToken();
    await deleteAuthUser();
    router.replace('/login');
  }

  function handleMenuSelect(itemId: MenuItemId) {
    setDrawerOpen(false);
    if (itemId === 'dashboard') {
      router.push('/(tabs)');
    } else if (itemId === 'location') {
      router.push('/(tabs)/location');
    } else if (itemId === 'profile') {
      router.push('/(tabs)/profile');
    } else if (itemId === 'tree_records') {
      router.push('/(tabs)/tree-records');
    } else if (itemId === 'tree_upload' || itemId === 'settings') {
      router.push('/(tabs)/tree-upload');
    }
  }

  const initial = (user?.name || user?.email || 'A').charAt(0).toUpperCase();

  const topInset =
    Platform.OS === 'android'
      ? Math.max(insets.top, StatusBar.currentHeight || 0)
      : insets.top;

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" translucent={false} />

      {/* Pinned / Fixed Global Header Container (zIndex: 50) */}
      <View style={[styles.fixedHeader, { paddingTop: topInset + 6 }]}>
        <View style={styles.headerInnerRow}>
          {/* Hamburger Menu Toggle Button */}
          <Pressable
            style={({ pressed }) => [
              styles.menuToggleButton,
              pressed && styles.buttonPressed,
            ]}
            onPress={() => setDrawerOpen(true)}
            hitSlop={8}
            accessibilityLabel="Open Navigation Menu">
            <MaterialIcons name="menu" size={24} color="#123524" />
          </Pressable>

          {/* Brand Identity & Title matching Logo */}
          <View style={styles.brandContainer}>
            <Image
              source={require('@/assets/images/icon.png')}
              style={styles.brandLogo}
              contentFit="contain"
            />
            <View style={styles.brandTextColumn}>
              <Text style={styles.brandTitleText}>
                <Text style={styles.brandTitleEnviro}>{(title || '').toUpperCase()}</Text>
                <Text style={styles.brandTitleSure}>{(title2 || '').toUpperCase()}</Text>
              </Text>
              <Text style={styles.brandSubtitleText} numberOfLines={1}>
                {subtitle}
              </Text>
            </View>
          </View>

          {/* User Profile Avatar Trigger */}
          <Pressable
            style={({ pressed }) => [
              styles.profileAvatarBtn,
              pressed && styles.buttonPressed,
            ]}
            onPress={() => setProfileMenuOpen((prev) => !prev)}
            hitSlop={8}
            accessibilityLabel="Open Profile Menu">
            {user?.profileImage ? (
              <Image
                source={{ uri: resolveMediaUrl(user.profileImage) || '' }}
                style={styles.headerAvatarImg}
                contentFit="cover"
              />
            ) : (
              <Text style={styles.profileAvatarInitial}>{initial}</Text>
            )}
            <View style={styles.avatarOnlinePip} />
          </Pressable>
        </View>
      </View>

      {/* Side Navigation Drawer (Rendered AFTER header, zIndex: 99999 to cover full screen) */}
      <SideDrawer
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        activeItem={activeScreen}
        onSelectItem={handleMenuSelect}
        user={user}
      />

      {/* Profile Dropdown Menu (Rendered AFTER header, zIndex: 99999) */}
      <ProfileMenu
        visible={profileMenuOpen}
        onClose={() => setProfileMenuOpen(false)}
        user={user}
        onSelectProfile={() => {
          setProfileMenuOpen(false);
          router.push('/(tabs)/profile');
        }}
        onSelectSettings={() => {
          setProfileMenuOpen(false);
          router.push('/(tabs)/tree-upload');
        }}
        onLogout={onLogout}
      />
    </>
  );
}

const styles = StyleSheet.create({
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
    zIndex: 50,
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
    gap: 8,
  },
  brandLogo: {
    width: 32,
    height: 32,
  },
  brandTextColumn: {
    justifyContent: 'center',
  },
  brandTitleText: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 0.5,
    lineHeight: 26,
  },
  brandTitleEnviro: {
    color: '#1b8b26', // Vibrant Forest Green from Logo
    fontWeight: '900',
  },
  brandTitleSure: {
    color: '#006aa6', // Rich Ocean Blue from Logo
    fontWeight: '900',
  },
  brandSubtitleText: {
    fontSize: 8.5,
    color: '#555555', // Slate Gray from Logo
    fontWeight: '600',
    letterSpacing: 0.2,
    marginTop: 1,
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
  headerAvatarImg: {
    width: 42,
    height: 42,
    borderRadius: 21,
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
});
