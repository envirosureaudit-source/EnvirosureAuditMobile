import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { getMyProfile } from '@/services/auth';
import { deleteAuthToken, deleteAuthUser, getAuthToken, saveAuthUser } from '@/services/storage';

const { width } = Dimensions.get('window');

export default function OpeningScreen() {
  const router = useRouter();
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  // Auto-login check: If user already has a saved token, verify it with backend profile API
  useEffect(() => {
    let isMounted = true;

    async function verifySavedToken() {
      try {
        const token = await getAuthToken();
        if (!token) {
          if (isMounted) {
            setIsCheckingAuth(false);
          }
          return;
        }

        console.log('[OpeningScreen] Stored token found. Verifying session via /profile/me...');
        // Call backend to verify token validity
        const profileData = await getMyProfile();

        if (profileData && (profileData.status || profileData.user)) {
          if (profileData.user) {
            await saveAuthUser(profileData.user);
          }
          console.log('[OpeningScreen] Active session verified, navigating to /(tabs)...');
          router.replace('/(tabs)');
          return;
        } else {
          console.warn('[OpeningScreen] Session verification returned false status. Logging out...');
          await deleteAuthToken();
          await deleteAuthUser();
          if (isMounted) {
            setIsCheckingAuth(false);
          }
        }
      } catch (err: any) {
        console.warn('[OpeningScreen] Session verification failed:', err?.message || err);
        // If 401 Unauthorized or expired token, delete stale tokens
        if (err?.status === 401 || err?.message?.toLowerCase?.()?.includes?.('expired')) {
          await deleteAuthToken();
          await deleteAuthUser();
        }
        if (isMounted) {
          setIsCheckingAuth(false);
        }
      }
    }

    verifySavedToken();
    return () => {
      isMounted = false;
    };
  }, [router]);

  // Loading state while checking token
  if (isCheckingAuth) {
    return (
      <View style={styles.splashContainer}>
        <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
        <Image
          source={require('@/assets/images/icon.png')}
          style={styles.splashLogo}
          contentFit="contain"
        />
        <Text style={styles.splashBrand}>EnviroSure Audit</Text>
        <ActivityIndicator color="#1e7a4b" size="small" style={{ marginTop: 20 }} />
        <Text style={styles.splashSubtitle}>Verifying secure session...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces={false}>
        
        {/* Top Minimal Brand Row */}
        <View style={styles.topBar}>
          <View style={styles.topPill}>
            <View style={styles.topDot} />
            <Text style={styles.topPillText}>ENVIRONMENTAL AUDIT PORTAL</Text>
          </View>
        </View>

        {/* Hero Visual Area */}
        <View style={styles.heroVisualArea}>
          <View style={styles.glowAura} />
          <View style={styles.logoBadgeContainer}>
            <Image
              source={require('@/assets/images/icon.png')}
              style={styles.mainLogo}
              contentFit="contain"
            />
          </View>
        </View>

        {/* Brand Titles & Pitch */}
        <View style={styles.headingSection}>
          <Text style={styles.brandTitle}>EnviroSure Audit</Text>
          <Text style={styles.brandTagline}>
            Smart Field Intelligence & Tree Canopy Compliance
          </Text>
          <Text style={styles.brandDescription}>
            Professional mobile platform for GPS-verified tree inspections, boundary surveys, and real-time environmental compliance reporting.
          </Text>
        </View>

        {/* 3 Value Pillars */}
        <View style={styles.featuresStack}>
          <View style={styles.featureRow}>
            <View style={[styles.featureIconBox, { backgroundColor: '#eaf6ee' }]}>
              <MaterialIcons name="park" size={22} color="#1e7a4b" />
            </View>
            <View style={styles.featureTextBox}>
              <Text style={styles.featureTitle}>Geo-Tagged Tree Audits</Text>
              <Text style={styles.featureSubtitle}>
                Capture girth, height, species, and live geo-coordinates seamlessly.
              </Text>
            </View>
          </View>

          <View style={styles.featureRow}>
            <View style={[styles.featureIconBox, { backgroundColor: '#eff6ff' }]}>
              <MaterialIcons name="place" size={22} color="#2563eb" />
            </View>
            <View style={styles.featureTextBox}>
              <Text style={styles.featureTitle}>GPS Site Boundaries</Text>
              <Text style={styles.featureSubtitle}>
                Instant field tracking and geo-fencing for audited environmental zones.
              </Text>
            </View>
          </View>

          <View style={styles.featureRow}>
            <View style={[styles.featureIconBox, { backgroundColor: '#fdf2f8' }]}>
              <MaterialIcons name="verified" size={22} color="#db2777" />
            </View>
            <View style={styles.featureTextBox}>
              <Text style={styles.featureTitle}>Compliance & Real-Time Sync</Text>
              <Text style={styles.featureSubtitle}>
                Automated scores, instant export, and cloud synchronization.
              </Text>
            </View>
          </View>
        </View>

        {/* Action Buttons Section */}
        <View style={styles.actionSection}>
          <Pressable
            style={({ pressed }) => [
              styles.primaryBtn,
              pressed && styles.btnPressed,
            ]}
            onPress={() => router.push('/login')}>
            <Text style={styles.primaryBtnText}>Sign In to Portal</Text>
            <MaterialIcons name="arrow-forward" size={18} color="#ffffff" />
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.secondaryBtn,
              pressed && styles.btnPressed,
            ]}
            onPress={() => router.push('/register')}>
            <Text style={styles.secondaryBtnText}>Create New Account</Text>
          </Pressable>
        </View>

        {/* Bottom Version / Footer */}
        <View style={styles.footerContainer}>
          <Text style={styles.footerText}>EnviroSure Audit • Field Auditor v2.0</Text>
          <Text style={styles.footerSubText}>Encrypted & Secure Local Storage</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  splashContainer: {
    flex: 1,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  splashLogo: {
    width: 72,
    height: 72,
    borderRadius: 18,
    marginBottom: 12,
  },
  splashBrand: {
    fontSize: 22,
    fontWeight: '800',
    color: '#123524',
    letterSpacing: -0.3,
  },
  splashSubtitle: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 8,
    fontWeight: '500',
  },
  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: 16,
    paddingBottom: 36,
  },
  topBar: {
    alignItems: 'center',
    marginVertical: 10,
  },
  topPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#f0f7f3',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#d8e9df',
  },
  topDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#1e7a4b',
  },
  topPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#1e7a4b',
    letterSpacing: 0.6,
  },
  heroVisualArea: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 20,
    position: 'relative',
  },
  glowAura: {
    position: 'absolute',
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: 'rgba(30, 122, 75, 0.12)',
  },
  logoBadgeContainer: {
    width: 88,
    height: 88,
    borderRadius: 24,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1e7a4b',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
    borderWidth: 1,
    borderColor: '#edf2ee',
  },
  mainLogo: {
    width: 58,
    height: 58,
    borderRadius: 14,
  },
  headingSection: {
    alignItems: 'center',
    textAlign: 'center',
    marginBottom: 26,
    paddingHorizontal: 10,
  },
  brandTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: '#123524',
    letterSpacing: -0.5,
    marginBottom: 8,
  },
  brandTagline: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1e7a4b',
    textAlign: 'center',
    marginBottom: 10,
    lineHeight: 22,
  },
  brandDescription: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 19,
  },
  featuresStack: {
    gap: 12,
    marginBottom: 28,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8faf9',
    borderRadius: 16,
    padding: 14,
    gap: 14,
    borderWidth: 1,
    borderColor: '#eef3f0',
  },
  featureIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureTextBox: {
    flex: 1,
    gap: 2,
  },
  featureTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#123524',
  },
  featureSubtitle: {
    fontSize: 11,
    color: '#64748b',
    lineHeight: 16,
  },
  actionSection: {
    gap: 12,
    marginBottom: 20,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#1e7a4b',
    height: 54,
    borderRadius: 27,
    shadowColor: '#1e7a4b',
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  secondaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
    height: 54,
    borderRadius: 27,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
  },
  secondaryBtnText: {
    color: '#334155',
    fontSize: 15,
    fontWeight: '700',
  },
  btnPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.985 }],
  },
  footerContainer: {
    alignItems: 'center',
    paddingTop: 8,
    gap: 2,
  },
  footerText: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '600',
  },
  footerSubText: {
    fontSize: 10,
    color: '#cbd5e1',
  },
});
