import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { Link, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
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

import { AuthRequestError, getMyProfile, loginUser } from '@/services/auth';
import { deleteAuthToken, deleteAuthUser, getAuthToken, saveAuthToken, saveAuthUser } from '@/services/storage';

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const scrollViewRef = useRef<ScrollView>(null);
  const emailInputRef = useRef<TextInput>(null);
  const passwordInputRef = useRef<TextInput>(null);

  // Auto-redirect only if active session is truly valid
  useEffect(() => {
    let isMounted = true;
    async function checkExistingAuth() {
      try {
        const token = await getAuthToken();
        if (!token) return;

        // Verify token against backend
        const profileData = await getMyProfile();
        if (profileData && (profileData.status || profileData.user)) {
          if (isMounted) {
            console.log('[Login UI] User already logged in with valid session, redirecting to /(tabs)...');
            router.replace('/(tabs)');
          }
        } else {
          await deleteAuthToken();
          await deleteAuthUser();
        }
      } catch (err) {
        // Token is invalid/expired - clear it so user can log in cleanly
        await deleteAuthToken();
        await deleteAuthUser();
      }
    }
    checkExistingAuth();
    return () => {
      isMounted = false;
    };
  }, [router]);

  // Track keyboard open/close state
  useEffect(() => {
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSubscription = Keyboard.addListener(showEvent, () => {
      setIsKeyboardOpen(true);
    });

    const hideSubscription = Keyboard.addListener(hideEvent, () => {
      setIsKeyboardOpen(false);
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    });

    return () => {
      showSubscription?.remove?.();
      hideSubscription?.remove?.();
    };
  }, []);

  const handleFocus = (field: 'email' | 'password', event?: any) => {
    setIsKeyboardOpen(true);

    if (Platform.OS === 'web') {
      const target = event?.target;
      if (target && typeof target.scrollIntoView === 'function') {
        setTimeout(() => {
          target.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
            inline: 'nearest',
          });
        }, 150);
      }
      return;
    }

    // On native: smoothly scroll for password field so it stays visible above keyboard
    if (field === 'password') {
      setTimeout(() => {
        scrollViewRef.current?.scrollTo({
          y: 130,
          animated: true,
        });
      }, 300);
    }
  };

  const handleBlur = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      setTimeout(() => {
        const activeEl =
          typeof document !== 'undefined' ? document.activeElement : null;

        const isInputStillFocused =
          activeEl &&
          (activeEl.tagName === 'INPUT' ||
            activeEl.tagName === 'TEXTAREA' ||
            activeEl.getAttribute?.('contenteditable') === 'true');

        if (!isInputStillFocused) {
          setIsKeyboardOpen(false);
          window.scrollTo?.({
            top: 0,
            left: 0,
            behavior: 'smooth',
          });

          scrollViewRef.current?.scrollTo?.({
            y: 0,
            animated: true,
          });
        }
      }, 150);
    }
  };

  async function onLoginPress() {
    if (isSubmitting) {
      return;
    }

    Keyboard.dismiss?.();

    const trimmedEmail = email.trim();

    if (!trimmedEmail || !password) {
      console.warn('[Login UI] Missing email or password');
      setErrorMessage('Please enter both email and password.');
      return;
    }

    console.log(`[Login UI] Initiating login for: "${trimmedEmail}"`);
    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const result = await loginUser({
        email: trimmedEmail,
        password,
      });

      if (result.token) {
        console.log('[Login UI] Token received, storing auth session...');
        await saveAuthToken(result.token);

        if (result.user) {
          await saveAuthUser(result.user);
        }

        if (Platform.OS === 'android') {
          ToastAndroid.show(
            result.message || 'Login successful!',
            ToastAndroid.SHORT
          );
        }

        console.log('[Login UI] Redirecting to /(tabs)...');
        router.replace('/(tabs)');
      } else {
        const failMsg =
          result.message || 'Login failed. No token received from server.';
        console.error('[Login UI] No token received:', failMsg);
        setErrorMessage(failMsg);
      }
    } catch (error: any) {
      console.error('[Login UI] Error caught during login:', error);
      if (
        (typeof AuthRequestError === 'function' && error instanceof AuthRequestError) ||
        error?.name === 'AuthRequestError'
      ) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage(
          error?.message || 'Unable to login right now. Please try again.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  const handleSocialLogin = (provider: 'Google' | 'Apple') => {
    console.log(`[Social Auth] ${provider} login initiated`);
    if (Platform.OS === 'android') {
      ToastAndroid.show(`${provider} sign-in coming soon!`, ToastAndroid.SHORT);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoidingView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scrollViewRef}
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="none"
          scrollEnabled={isKeyboardOpen}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <View style={styles.container}>
            {/* Centered Brand Header */}
            <View style={styles.brandHeader}>
              <View style={styles.logoBadge}>
                <Image
                  source={require('@/assets/images/icon.png')}
                  style={styles.logo}
                />
              </View>
              <Text style={styles.brandName}>EnviroSureAudit</Text>
            </View>

            {/* Title & Subtitle */}
            <View style={styles.titleSection}>
              <Text style={styles.title}>Welcome Back</Text>
              <Text style={styles.subtitle}>
                Sign in to manage compliance audits and inspections
              </Text>
            </View>

            {/* Error Message Banner */}
            {errorMessage ? (
              <View style={styles.errorBanner}>
                <MaterialIcons name="error-outline" size={18} color="#b42318" />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            {/* Email Input (Pill Shaped) */}
            <View style={styles.pillInputWrapper}>
              <MaterialIcons
                name="mail-outline"
                size={20}
                color="#64748b"
                style={styles.leadingIcon}
              />
              <TextInput
                ref={emailInputRef}
                placeholder="Email address"
                placeholderTextColor="#94a3b8"
                style={styles.textInput}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                textContentType="emailAddress"
                value={email}
                onChangeText={setEmail}
                onFocus={(e) => handleFocus('email', e)}
                onBlur={handleBlur}
                returnKeyType="next"
                onSubmitEditing={() => passwordInputRef.current?.focus?.()}
                blurOnSubmit={false}
              />
            </View>

            {/* Password Input with Eye Icon (Pill Shaped) */}
            <View style={styles.pillInputWrapper}>
              <MaterialIcons
                name="lock-outline"
                size={20}
                color="#64748b"
                style={styles.leadingIcon}
              />
              <TextInput
                ref={passwordInputRef}
                placeholder="Password"
                placeholderTextColor="#94a3b8"
                style={styles.textInput}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="password"
                value={password}
                onChangeText={setPassword}
                onFocus={(e) => handleFocus('password', e)}
                onBlur={handleBlur}
                returnKeyType="done"
                onSubmitEditing={onLoginPress}
              />
              <Pressable
                onPress={() => setShowPassword((prev) => !prev)}
                hitSlop={12}
                style={styles.eyeButton}
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
              >
                <MaterialIcons
                  name={showPassword ? 'visibility' : 'visibility-off'}
                  size={22}
                  color={showPassword ? '#1e7a4b' : '#64748b'}
                />
              </Pressable>
            </View>

            {/* Forgot Password Link */}
            <View style={styles.actionsRow}>
              <Link href="/forgot" asChild>
                <Pressable hitSlop={8}>
                  <Text style={styles.forgotText}>Forgot password?</Text>
                </Pressable>
              </Link>
            </View>

            {/* Pill-shaped Primary Button */}
            <Pressable
              style={({ pressed }) => [
                styles.primaryButton,
                isSubmitting && styles.primaryButtonDisabled,
                pressed && !isSubmitting && styles.primaryButtonPressed,
              ]}
              onPress={onLoginPress}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryButtonText}>Continue</Text>
              )}
            </Pressable>

            {/* "Or" Divider */}
            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>Or</Text>
              <View style={styles.dividerLine} />
            </View>

            {/* Social Login Buttons (Google & Apple) */}
            <View style={styles.socialRow}>
              <Pressable
                style={({ pressed }) => [
                  styles.socialButton,
                  pressed && styles.socialButtonPressed,
                ]}
                onPress={() => handleSocialLogin('Google')}
              >
                <Ionicons name="logo-google" size={19} color="#EA4335" />
                <Text style={styles.socialButtonText}>Google</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.socialButton,
                  pressed && styles.socialButtonPressed,
                ]}
                onPress={() => handleSocialLogin('Apple')}
              >
                <Ionicons name="logo-apple" size={20} color="#0f172a" />
                <Text style={styles.socialButtonText}>Apple</Text>
              </Pressable>
            </View>

            {/* Footer Row */}
            <View style={styles.footerRow}>
              <Text style={styles.footerText}>Already have an account? </Text>
              <Link href="/register" asChild>
                <Pressable hitSlop={8}>
                  <Text style={styles.signupLinkText}>Register</Text>
                </Pressable>
              </Link>
            </View>
          </View>

          {/* Bottom spacer is ONLY active when the keyboard is open */}
          {isKeyboardOpen ? <View style={styles.bottomSpacer} /> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 24,
    backgroundColor: '#ffffff',
  },
  container: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: 16,
  },
  logoBadge: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#eaf6ee',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#cde8d5',
    marginBottom: 8,
    shadowColor: '#1e7a4b',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  logo: {
    width: 36,
    height: 36,
    borderRadius: 8,
  },
  brandName: {
    fontSize: 21,
    fontWeight: '800',
    color: '#0d2217',
    letterSpacing: -0.4,
  },
  titleSection: {
    alignItems: 'center',
    marginBottom: 22,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'center',
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 16,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fef3f2',
    borderWidth: 1,
    borderColor: '#fecdca',
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 16,
  },
  errorText: {
    flex: 1,
    color: '#b42318',
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  pillInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 54,
    borderRadius: 27,
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    paddingHorizontal: 18,
    marginBottom: 12,
  },
  leadingIcon: {
    marginRight: 10,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    color: '#0f172a',
    height: '100%',
  },
  eyeButton: {
    padding: 6,
    marginLeft: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionsRow: {
    alignItems: 'flex-end',
    marginBottom: 18,
    marginTop: 2,
    paddingRight: 6,
  },
  forgotText: {
    color: '#1e7a4b',
    fontSize: 13,
    fontWeight: '700',
  },
  primaryButton: {
    backgroundColor: '#1e7a4b',
    borderRadius: 27,
    height: 54,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#1e7a4b',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
    marginBottom: 18,
  },
  primaryButtonPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.99 }],
  },
  primaryButtonDisabled: {
    opacity: 0.7,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#e2e8f0',
  },
  dividerText: {
    marginHorizontal: 14,
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: '600',
  },
  socialRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  socialButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  socialButtonPressed: {
    backgroundColor: '#f8fafc',
    borderColor: '#cbd5e1',
  },
  socialButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerText: {
    color: '#64748b',
    fontSize: 14,
  },
  signupLinkText: {
    color: '#1e7a4b',
    fontSize: 14,
    fontWeight: '800',
  },
  bottomSpacer: {
    height: 180,
  },
});
