import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Tabs, useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HapticTab } from '@/components/haptic-tab';
import { getAuthToken } from '@/services/storage';

function TabIcon({
  name,
  focused,
  color,
}: {
  name: React.ComponentProps<typeof MaterialIcons>['name'];
  focused: boolean;
  color: string;
}) {
  return (
    <View style={[styles.iconBadge, focused && styles.iconBadgeActive]}>
      <MaterialIcons
        size={22}
        name={name}
        color={focused ? '#1e7a4b' : color}
      />
    </View>
  );
}

function CenterUploadIcon({
  focused,
}: {
  focused: boolean;
}) {
  return (
    <View
      style={[
        styles.centerUploadBadge,
        focused && styles.centerUploadBadgeActive,
      ]}
    >
      <MaterialIcons
        size={24}
        name="cloud-upload"
        color={focused ? '#ffffff' : '#1e7a4b'}
      />
    </View>
  );
}

export default function TabLayout() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  // Route protection: If no token found, redirect user to login
  useEffect(() => {
    async function checkSession() {
      try {
        const token = await getAuthToken();
        if (!token) {
          router.replace('/login');
        }
      } catch (e) {
        console.warn('[TabLayout] Auth check error:', e);
      }
    }
    checkSession();
  }, [router]);

  // Ensure ample bottom clearance so mobile navigation buttons / home indicator never block the tabs
  const bottomPadding = Math.max(
    insets.bottom,
    Platform.OS === 'android' ? 14 : 20
  );
  const tabHeight = 60 + bottomPadding;

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#1e7a4b',
        tabBarInactiveTintColor: '#64748b',
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarStyle: {
          backgroundColor: '#ffffff',
          borderTopColor: '#f1f5f9',
          borderTopWidth: 1,
          height: tabHeight,
          paddingTop: 8,
          paddingBottom: bottomPadding,
          shadowColor: '#0f172a',
          shadowOpacity: 0.08,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: -4 },
          elevation: 10,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          marginTop: 2,
        },
        tabBarItemStyle: {
          paddingVertical: 2,
        },
      }}
    >
      {/* ===== HOME TAB ===== */}
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="home" focused={focused} color={color} />
          ),
        }}
      />

      {/* ===== LOCATION TAB ===== */}
      <Tabs.Screen
        name="location"
        options={{
          title: 'Location',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="place" focused={focused} color={color} />
          ),
        }}
      />

      {/* ===== TREE UPLOAD (CENTER UNIQUE TAB) ===== */}
      <Tabs.Screen
        name="tree-upload"
        options={{
          title: 'Upload',
          tabBarIcon: ({ focused }) => (
            <CenterUploadIcon focused={focused} />
          ),
        }}
      />

      {/* ===== PROFILE TAB ===== */}
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="person" focused={focused} color={color} />
          ),
        }}
      />

      {/* ===== HIDDEN TABS (no tab bar entry) ===== */}
      <Tabs.Screen
        name="tree-records"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="add-location"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="admin"
        options={{
          href: null,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconBadge: {
    width: 40,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconBadgeActive: {
    backgroundColor: '#eaf6ee',
  },
  centerUploadBadge: {
    width: 44,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#eaf6ee',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#cde8d5',
  },
  centerUploadBadgeActive: {
    backgroundColor: '#1e7a4b',
    borderColor: '#1e7a4b',
    shadowColor: '#1e7a4b',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
});
