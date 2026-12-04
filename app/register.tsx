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

import { AuthRequestError, registerUser } from '@/services/auth';
import { fetchPublicProjects, ProjectItem } from '@/services/project';
import { getAuthToken, saveAuthToken, saveAuthUser } from '@/services/storage';

export default function RegisterPage() {
  const router = useRouter();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(true);

  // Project Selection for Enterprise Registration
  const [projectList, setProjectList] = useState<ProjectItem[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [projectDropdownOpen, setProjectDropdownOpen] = useState(false);
  const [loadingProjects, setLoadingProjects] = useState(false);

  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const scrollViewRef = useRef<ScrollView>(null);
  const emailInputRef = useRef<TextInput>(null);
  const passwordInputRef = useRef<TextInput>(null);
  const confirmPasswordInputRef = useRef<TextInput>(null);

  // Load available public projects on mount
  useEffect(() => {
    async function loadProjects() {
      setLoadingProjects(true);
      try {
        const list = await fetchPublicProjects();
        setProjectList(list);
        if (list.length > 0) {
          setSelectedProjectId(list[0].id);
        }
      } catch (err) {
        console.warn('[Register UI] Failed to load projects:', err);
      } finally {
        setLoadingProjects(false);
      }
    }
    loadProjects();
  }, []);

  // Auto-redirect if already authenticated
  useEffect(() => {
    async function checkExistingAuth() {
      try {
        const token = await getAuthToken();
        if (token) {
          router.replace('/(tabs)');
        }
      } catch (err) {
        console.warn('[Register UI] Token check error:', err);
      }
    }
    checkExistingAuth();
  }, [router]);

  // Track keyboard state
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

  const handleFocus = (field: 'name' | 'email' | 'password' | 'confirmPassword', event?: any) => {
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

    // On native: scroll up appropriately for lower fields
    setTimeout(() => {
      let scrollY = 0;
      if (field === 'confirmPassword') {
        scrollY = 220;
      } else if (field === 'password') {
        scrollY = 160;
      } else if (field === 'email') {
        scrollY = 80;
      }
      if (scrollY > 0) {
        scrollViewRef.current?.scrollTo({ y: scrollY, animated: true });
      }
    }, 300);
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
          window.scrollTo?.({ top: 0, left: 0, behavior: 'smooth' });
          scrollViewRef.current?.scrollTo?.({ y: 0, animated: true });
        }
      }, 150);
    }
  };

  async function onRegisterPress() {
    if (isSubmitting) {
      return;
    }

    Keyboard.dismiss?.();

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setErrorMessage('Please enter your full name.');
      return;
    }

    if (!trimmedEmail) {
      setErrorMessage('Please enter your email address.');
      return;
    }

    if (!password) {
      setErrorMessage('Please enter a password.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    if (!selectedProjectId) {
      setErrorMessage('Please select a project to proceed.');
      return;
    }

    if (!agreedToTerms) {
      setErrorMessage('Please agree to the Terms & Privacy Policy to continue.');
      return;
    }

    console.log(`[Register UI] Submitting registration for: "${trimmedEmail}" with project: ${selectedProjectId}`);
    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const result = await registerUser({
        fullName: trimmedName,
        email: trimmedEmail,
        password,
        projectId: selectedProjectId,
      });

      if (result.token) {
        await saveAuthToken(result.token);

        if (result.user) {
          await saveAuthUser(result.user);
        }

        if (Platform.OS === 'android') {
          ToastAndroid.show(result.message || 'Registration successful!', ToastAndroid.SHORT);
        }

        console.log('[Register UI] Registration succeeded. Redirecting to /(tabs)...');
        router.replace('/(tabs)');
      } else {
        const failMsg = result.message || 'Registration failed. Please try again.';
        setErrorMessage(failMsg);
      }
    } catch (error: any) {
      console.error('[Register UI] Error caught during register:', error);
      if (
        (typeof AuthRequestError === 'function' && error instanceof AuthRequestError) ||
        error?.name === 'AuthRequestError'
      ) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage(error?.message || 'Unable to register right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  const handleSocialLogin = (provider: 'Google' | 'Apple') => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(`${provider} sign-up coming soon!`, ToastAndroid.SHORT);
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
          scrollEnabled={true}
          showsVerticalScrollIndicator={false}
          bounces={true}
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

            {/* Title & Subtitle matching reference */}
            <View style={styles.titleSection}>
              <Text style={styles.title}>Create an Account</Text>
              <Text style={styles.subtitle}>
                To create an account provide details, verify email and set a password.
              </Text>
            </View>

            {/* Error Banner */}
            {errorMessage ? (
              <View style={styles.errorBanner}>
                <MaterialIcons name="error-outline" size={18} color="#b42318" />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            {/* Full Name Pill Input */}
            <View style={styles.pillInputWrapper}>
              <MaterialIcons
                name="person-outline"
                size={20}
                color="#64748b"
                style={styles.leadingIcon}
              />
              <TextInput
                placeholder="Full name"
                placeholderTextColor="#94a3b8"
                style={styles.textInput}
                autoCorrect={false}
                value={fullName}
                onChangeText={setFullName}
                onFocus={(e) => handleFocus('name', e)}
                onBlur={handleBlur}
                returnKeyType="next"
                onSubmitEditing={() => emailInputRef.current?.focus?.()}
                blurOnSubmit={false}
              />
            </View>

            {/* Email Address Pill Input */}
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

            {/* Select Project Dropdown / Pill */}
            <View style={{ marginBottom: 2 }}>
              <Pressable
                style={[
                  styles.pillInputWrapper,
                  projectDropdownOpen && { borderColor: '#1e7a4b', backgroundColor: '#f0fdf4' },
                ]}
                onPress={() => setProjectDropdownOpen(!projectDropdownOpen)}>
                <MaterialIcons
                  name="domain"
                  size={20}
                  color={selectedProjectId ? '#1e7a4b' : '#64748b'}
                  style={styles.leadingIcon}
                />
                <Text
                  style={[
                    styles.textInput,
                    {
                      textAlignVertical: 'center',
                      lineHeight: Platform.OS === 'android' ? 48 : 20,
                      paddingTop: Platform.OS === 'ios' ? 14 : 0,
                    },
                    !selectedProjectId && { color: '#94a3b8' },
                  ]}
                  numberOfLines={1}>
                  {loadingProjects
                    ? 'Loading available projects...'
                    : projectList.find((p) => p.id === selectedProjectId)?.name || 'Select Project *'}
                </Text>
                <MaterialIcons
                  name={projectDropdownOpen ? 'expand-less' : 'expand-more'}
                  size={22}
                  color="#64748b"
                  style={{ marginRight: 4 }}
                />
              </Pressable>

              {projectDropdownOpen && (
                <View style={styles.projectDropdownMenu}>
                  {projectList.length === 0 ? (
                    <Text style={styles.projectDropdownEmpty}>
                      {loadingProjects ? 'Fetching projects...' : 'No active projects found.'}
                    </Text>
                  ) : (
                    projectList.map((p) => {
                      const isSel = p.id === selectedProjectId;
                      return (
                        <Pressable
                          key={String(p.id)}
                          onPress={() => {
                            setSelectedProjectId(p.id);
                            setProjectDropdownOpen(false);
                          }}
                          style={[
                            styles.projectDropdownItem,
                            isSel && styles.projectDropdownItemActive,
                          ]}>
                          <MaterialIcons
                            name="folder-shared"
                            size={16}
                            color={isSel ? '#1e7a4b' : '#64748b'}
                          />
                          <Text
                            style={[
                              styles.projectDropdownItemText,
                              isSel && styles.projectDropdownItemTextActive,
                            ]}
                            numberOfLines={1}>
                            {p.name}
                          </Text>
                          {isSel && <MaterialIcons name="check" size={16} color="#1e7a4b" />}
                        </Pressable>
                      );
                    })
                  )}
                </View>
              )}
            </View>

            {/* Password Pill Input with Eye Toggle */}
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
                textContentType="newPassword"
                value={password}
                onChangeText={setPassword}
                onFocus={(e) => handleFocus('password', e)}
                onBlur={handleBlur}
                returnKeyType="next"
                onSubmitEditing={() => confirmPasswordInputRef.current?.focus?.()}
                blurOnSubmit={false}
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

            {/* Confirm Password Pill Input with Eye Toggle */}
            <View style={styles.pillInputWrapper}>
              <MaterialIcons
                name="lock-outline"
                size={20}
                color="#64748b"
                style={styles.leadingIcon}
              />
              <TextInput
                ref={confirmPasswordInputRef}
                placeholder="Confirm Password"
                placeholderTextColor="#94a3b8"
                style={styles.textInput}
                secureTextEntry={!showConfirmPassword}
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="newPassword"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                onFocus={(e) => handleFocus('confirmPassword', e)}
                onBlur={handleBlur}
                returnKeyType="done"
                onSubmitEditing={onRegisterPress}
              />
              <Pressable
                onPress={() => setShowConfirmPassword((prev) => !prev)}
                hitSlop={12}
                style={styles.eyeButton}
                accessibilityLabel={showConfirmPassword ? 'Hide password' : 'Show password'}
              >
                <MaterialIcons
                  name={showConfirmPassword ? 'visibility' : 'visibility-off'}
                  size={22}
                  color={showConfirmPassword ? '#1e7a4b' : '#64748b'}
                />
              </Pressable>
            </View>

            {/* Terms & Privacy Policy Checkbox matching reference */}
            <Pressable
              style={styles.checkboxRow}
              onPress={() => setAgreedToTerms((prev) => !prev)}
              hitSlop={6}
            >
              <MaterialIcons
                name={agreedToTerms ? 'check-box' : 'check-box-outline-blank'}
                size={22}
                color={agreedToTerms ? '#1e7a4b' : '#94a3b8'}
              />
              <Text style={styles.checkboxLabel}>
                I agree to the <Text style={styles.policyHighlight}>Terms & Privacy Policy</Text>
              </Text>
            </Pressable>

            {/* Pill-shaped Primary Continue Button */}
            <Pressable
              style={({ pressed }) => [
                styles.primaryButton,
                isSubmitting && styles.primaryButtonDisabled,
                pressed && !isSubmitting && styles.primaryButtonPressed,
              ]}
              onPress={onRegisterPress}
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

            {/* Social Pill Buttons (Google & Apple) */}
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
              <Link href="/login" asChild>
                <Pressable hitSlop={8}>
                  <Text style={styles.loginLinkText}>Log In</Text>
                </Pressable>
              </Link>
            </View>
          </View>

          {/* Additional bottom spacer when keyboard is open to allow deep scrolling */}
          {isKeyboardOpen ? <View style={styles.bottomSpacer} /> : <View style={{ height: 24 }} />}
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
    paddingTop: 36,
    paddingBottom: 64,
    backgroundColor: '#ffffff',
  },
  container: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: 14,
  },
  logoBadge: {
    width: 54,
    height: 54,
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
    width: 34,
    height: 34,
    borderRadius: 8,
  },
  brandName: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0d2217',
    letterSpacing: -0.4,
  },
  titleSection: {
    alignItems: 'center',
    marginBottom: 18,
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
    fontSize: 13.5,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 19,
    paddingHorizontal: 12,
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
    marginBottom: 14,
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
    height: 52,
    borderRadius: 26,
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  leadingIcon: {
    marginRight: 10,
  },
  textInput: {
    flex: 1,
    fontSize: 14.5,
    color: '#0f172a',
    height: '100%',
  },
  eyeButton: {
    padding: 6,
    marginLeft: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  projectDropdownMenu: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#bbf7d0',
    marginTop: -4,
    marginBottom: 10,
    padding: 6,
    gap: 4,
    shadowColor: '#0f172a',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  projectDropdownEmpty: {
    fontSize: 12,
    color: '#94a3b8',
    padding: 10,
    textAlign: 'center',
  },
  projectDropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
  },
  projectDropdownItemActive: {
    backgroundColor: '#f0fdf4',
  },
  projectDropdownItemText: {
    fontSize: 13,
    color: '#334155',
    fontWeight: '600',
    flex: 1,
  },
  projectDropdownItemTextActive: {
    color: '#1e7a4b',
    fontWeight: '700',
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 10,
    paddingHorizontal: 4,
  },
  checkboxLabel: {
    fontSize: 13,
    color: '#475569',
  },
  policyHighlight: {
    color: '#1e7a4b',
    fontWeight: '700',
  },
  primaryButton: {
    backgroundColor: '#1e7a4b',
    borderRadius: 26,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#1e7a4b',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
    marginTop: 6,
    marginBottom: 16,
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
    marginBottom: 16,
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
    marginBottom: 18,
  },
  socialButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 24,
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
    fontSize: 14.5,
    fontWeight: '700',
    color: '#0f172a',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: 8,
  },
  footerText: {
    color: '#64748b',
    fontSize: 14,
  },
  loginLinkText: {
    color: '#1e7a4b',
    fontSize: 14,
    fontWeight: '800',
  },
  bottomSpacer: {
    height: 260,
  },
});
