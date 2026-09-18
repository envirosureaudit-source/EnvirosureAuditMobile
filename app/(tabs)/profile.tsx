import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { AppHeader } from '@/components/app-header';
import { api } from '@/services/api';
import {
  AuthUser,
  getMyProfile,
  resolveMediaUrl,
  updateProfile,
  uploadAvatar,
} from '@/services/auth';
import { getAuthUser, saveAuthUser } from '@/services/storage';

export default function ProfileScreen() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  // Photo modal and uploading state
  const [photoModalVisible, setPhotoModalVisible] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Edit profile state
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editMobile, setEditMobile] = useState('');
  const [editGender, setEditGender] = useState('Male');
  const [editBirthdate, setEditBirthdate] = useState('');
  const [editPincode, setEditPincode] = useState('');

  // Password modal state
  const [passwordModalVisible, setPasswordModalVisible] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function loadUserData() {
      try {
        const storedUser = await getAuthUser();
        if (storedUser && isMounted) {
          syncUserState(storedUser as AuthUser);
        }

        // Fetch fresh profile from backend
        const profileRes = await getMyProfile();
        if (profileRes?.user && isMounted) {
          syncUserState(profileRes.user as AuthUser);
          await saveAuthUser(profileRes.user);
        }
      } catch (err: any) {
        console.warn('[ProfileScreen] Failed to fetch live profile:', err?.message || err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }
    loadUserData();
    return () => {
      isMounted = false;
    };
  }, []);

  function syncUserState(userData: AuthUser) {
    setUser(userData);
    setEditFirstName(userData.name || '');
    setEditLastName(userData.lname || '');
    setEditMobile(userData.mobilno ? String(userData.mobilno) : '');
    setEditGender(typeof userData.gender === 'string' ? userData.gender : 'Male');
    setEditBirthdate(userData.birthdate ? String(userData.birthdate) : '');
    setEditPincode(userData.pincode ? String(userData.pincode) : '');
  }

  function showFeedback(msg: string) {
    if (Platform.OS === 'android') {
      ToastAndroid.show(msg, ToastAndroid.SHORT);
    } else {
      Alert.alert('Notice', msg);
    }
  }

  // =========================================================================
  // CAMERA & PHOTO UPLOAD LOGIC
  // =========================================================================

  async function handleLaunchCamera() {
    setPhotoModalVisible(false);
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Camera Permission Needed',
          'Please allow access to your camera in settings to capture a profile photo.'
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        await processPhotoUpload(result.assets[0].uri);
      }
    } catch (err: any) {
      console.error('[Camera Error]:', err);
      Alert.alert('Camera Error', err?.message || 'Could not open camera.');
    }
  }

  async function handleLaunchGallery() {
    setPhotoModalVisible(false);
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Gallery Permission Needed',
          'Please grant media library access to select a photo.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        await processPhotoUpload(result.assets[0].uri);
      }
    } catch (err: any) {
      console.error('[Gallery Error]:', err);
      Alert.alert('Gallery Error', err?.message || 'Could not access gallery.');
    }
  }

  async function processPhotoUpload(uri: string) {
    setUploadingPhoto(true);
    try {
      console.log('[ProfileScreen] Uploading new avatar photo:', uri);
      const res = await uploadAvatar(uri);

      if (res && res.status) {
        const updatedUser = res.user || {
          ...user,
          profileImage: res.profileImage,
        };

        setUser(updatedUser as AuthUser);
        await saveAuthUser(updatedUser as Record<string, unknown>);
        showFeedback('Profile picture updated successfully!');
      } else {
        Alert.alert('Upload Failed', res?.message || 'Server could not save avatar photo.');
      }
    } catch (err: any) {
      console.error('[Profile Upload Error]:', err);
      Alert.alert('Upload Error', err?.message || 'Failed to upload profile photo.');
    } finally {
      setUploadingPhoto(false);
    }
  }

  // =========================================================================
  // EDIT PROFILE DETAILS LOGIC
  // =========================================================================

  async function handleSaveProfile() {
    if (!editFirstName.trim()) {
      Alert.alert('Validation Error', 'First name cannot be empty.');
      return;
    }

    setIsSaving(true);
    try {
      const payload: Partial<AuthUser> = {
        name: editFirstName.trim(),
        lname: editLastName.trim(),
        mobilno: editMobile.trim(),
        gender: editGender,
        birthdate: editBirthdate.trim(),
        pincode: editPincode.trim(),
      };

      const res = await updateProfile(payload);
      if (res && res.status) {
        const updated = res.user || { ...user, ...payload };
        setUser(updated as AuthUser);
        await saveAuthUser(updated as Record<string, unknown>);
        setIsEditing(false);
        showFeedback('Profile updated successfully!');
      } else {
        Alert.alert('Update Failed', res?.message || 'Could not update profile.');
      }
    } catch (err: any) {
      console.error('[Profile Update Error]:', err);
      Alert.alert('Error', err?.message || 'Failed to save changes.');
    } finally {
      setIsSaving(false);
    }
  }

  // =========================================================================
  // CHANGE PASSWORD LOGIC
  // =========================================================================

  async function handleChangePassword() {
    if (!currentPassword || !newPassword) {
      Alert.alert('Error', 'Please enter your current and new password.');
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert('Error', 'New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Error', 'New password and confirm password do not match.');
      return;
    }

    setIsChangingPassword(true);
    try {
      const res = await api.post<{ status: boolean; message?: string }>(
        '/profile/me/change-password',
        {
          currentPassword,
          newPassword,
        }
      );

      if (res && res.status) {
        setPasswordModalVisible(false);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        showFeedback('Password changed successfully!');
      } else {
        Alert.alert('Change Failed', res?.message || 'Could not change password.');
      }
    } catch (err: any) {
      Alert.alert('Password Error', err?.message || 'Failed to change password.');
    } finally {
      setIsChangingPassword(false);
    }
  }

  const displayName =
    [user?.name, user?.lname].filter(Boolean).join(' ').trim() || 'Auditor User';
  const roleName = ((user?.role as string) || 'AUDITOR').toUpperCase();
  const initial = (user?.name || user?.email || 'A').charAt(0).toUpperCase();
  const avatarUrl = resolveMediaUrl(user?.profileImage);

  return (
    <View style={styles.safeArea}>
      {/* Global Fixed Header */}
      <AppHeader activeScreen="profile" user={user} />

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {loading ? (
          <View style={styles.centerLoading}>
            <ActivityIndicator color="#1e7a4b" size="large" />
            <Text style={styles.loadingText}>Loading profile data...</Text>
          </View>
        ) : (
          <>
            {/* =================================================================== */}
            {/* 1. HERO AVATAR CARD WITH LIVE CAMERA OVERLAY BUTTON                */}
            {/* =================================================================== */}
            <View style={styles.profileHeaderCard}>
              <View style={styles.avatarWrapper}>
                {avatarUrl ? (
                  <Image
                    source={{ uri: avatarUrl }}
                    style={styles.avatarImage}
                    contentFit="cover"
                    transition={250}
                  />
                ) : (
                  <View style={styles.avatarPlaceholder}>
                    <Text style={styles.avatarTextLarge}>{initial}</Text>
                  </View>
                )}

                {/* Uploading Spinner Overlay */}
                {uploadingPhoto && (
                  <View style={styles.avatarLoadingOverlay}>
                    <ActivityIndicator color="#ffffff" size="small" />
                  </View>
                )}

                {/* Camera Icon Overlay Badge */}
                <Pressable
                  style={({ pressed }) => [
                    styles.cameraBadgeBtn,
                    pressed && styles.cameraBadgeBtnPressed,
                  ]}
                  onPress={() => setPhotoModalVisible(true)}
                  disabled={uploadingPhoto}
                  accessibilityLabel="Change profile picture with camera">
                  <MaterialIcons name="photo-camera" size={17} color="#ffffff" />
                </Pressable>
              </View>

              <Text style={styles.profileNameLarge}>{displayName}</Text>
              <Text style={styles.profileEmailLarge}>
                {user?.email || 'auditor@envirosureaudit.com'}
              </Text>

              <View style={styles.roleBadge}>
                <MaterialIcons name="verified" size={14} color="#1e7a4b" />
                <Text style={styles.roleBadgeText}>{roleName} ACCOUNT</Text>
              </View>
            </View>

            {/* =================================================================== */}
            {/* 2. STATS OVERVIEW ROW                                              */}
            {/* =================================================================== */}
            <View style={styles.statsRow}>
              <View style={styles.statCard}>
                <MaterialIcons name="park" size={18} color="#1e7a4b" />
                <Text style={styles.statNumber}>142</Text>
                <Text style={styles.statLabel}>Trees Audited</Text>
              </View>
              <View style={styles.statCard}>
                <MaterialIcons name="verified" size={18} color="#2563eb" />
                <Text style={styles.statNumber}>98.5%</Text>
                <Text style={styles.statLabel}>Compliance</Text>
              </View>
              <View style={styles.statCard}>
                <MaterialIcons name="place" size={18} color="#db2777" />
                <Text style={styles.statNumber}>28</Text>
                <Text style={styles.statLabel}>GPS Sites</Text>
              </View>
            </View>

            {/* =================================================================== */}
            {/* 3. PERSONAL DETAILS & EDITABLE FORM CARD                           */}
            {/* =================================================================== */}
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.cardHeaderTitleGroup}>
                  <MaterialIcons name="badge" size={22} color="#1e7a4b" />
                  <Text style={styles.cardTitle}>Account Details</Text>
                </View>

                {!isEditing ? (
                  <Pressable
                    style={styles.editPillBtn}
                    onPress={() => setIsEditing(true)}>
                    <MaterialIcons name="edit" size={14} color="#1e7a4b" />
                    <Text style={styles.editPillBtnText}>Edit Info</Text>
                  </Pressable>
                ) : (
                  <Pressable
                    style={styles.cancelPillBtn}
                    onPress={() => {
                      if (user) syncUserState(user);
                      setIsEditing(false);
                    }}>
                    <Text style={styles.cancelPillBtnText}>Cancel</Text>
                  </Pressable>
                )}
              </View>

              {!isEditing ? (
                // View Mode
                <View style={styles.infoList}>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>User ID</Text>
                    <Text style={styles.infoValue}>#{String(user?.id ?? '1')}</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>First Name</Text>
                    <Text style={styles.infoValue}>{user?.name || '-'}</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Last Name</Text>
                    <Text style={styles.infoValue}>{user?.lname || '-'}</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Email</Text>
                    <Text style={styles.infoValue}>{user?.email || '-'}</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Mobile No</Text>
                    <Text style={styles.infoValue}>
                      {user?.mobilno ? String(user.mobilno) : 'Not Provided'}
                    </Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Gender</Text>
                    <Text style={styles.infoValue}>{user?.gender ? String(user.gender) : 'Male'}</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Pincode</Text>
                    <Text style={styles.infoValue}>{user?.pincode ? String(user.pincode) : '110001'}</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Account Status</Text>
                    <View style={styles.statusBadgeActive}>
                      <View style={styles.statusDot} />
                      <Text style={styles.statusBadgeActiveText}>Active</Text>
                    </View>
                  </View>
                </View>
              ) : (
                // Edit Mode Form
                <View style={styles.editForm}>
                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>First Name *</Text>
                    <TextInput
                      style={styles.textInput}
                      value={editFirstName}
                      onChangeText={setEditFirstName}
                      placeholder="Enter first name"
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Last Name</Text>
                    <TextInput
                      style={styles.textInput}
                      value={editLastName}
                      onChangeText={setEditLastName}
                      placeholder="Enter last name"
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Mobile Phone</Text>
                    <TextInput
                      style={styles.textInput}
                      value={editMobile}
                      onChangeText={setEditMobile}
                      placeholder="e.g. 9876543210"
                      keyboardType="phone-pad"
                    />
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Gender</Text>
                    <View style={styles.genderChipsRow}>
                      {['Male', 'Female', 'Other'].map((g) => (
                        <Pressable
                          key={g}
                          style={[
                            styles.genderChip,
                            editGender === g && styles.genderChipActive,
                          ]}
                          onPress={() => setEditGender(g)}>
                          <Text
                            style={[
                              styles.genderChipText,
                              editGender === g && styles.genderChipTextActive,
                            ]}>
                            {g}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>

                  <View style={styles.inputRowTwo}>
                    <View style={[styles.inputGroup, { flex: 1 }]}>
                      <Text style={styles.inputLabel}>Birthdate</Text>
                      <TextInput
                        style={styles.textInput}
                        value={editBirthdate}
                        onChangeText={setEditBirthdate}
                        placeholder="YYYY-MM-DD"
                      />
                    </View>
                    <View style={[styles.inputGroup, { flex: 1 }]}>
                      <Text style={styles.inputLabel}>Pincode</Text>
                      <TextInput
                        style={styles.textInput}
                        value={editPincode}
                        onChangeText={setEditPincode}
                        placeholder="6 digits"
                        keyboardType="number-pad"
                      />
                    </View>
                  </View>

                  <Pressable
                    style={({ pressed }) => [
                      styles.saveBtn,
                      pressed && styles.btnPressed,
                      isSaving && { opacity: 0.7 },
                    ]}
                    onPress={handleSaveProfile}
                    disabled={isSaving}>
                    {isSaving ? (
                      <ActivityIndicator color="#ffffff" size="small" />
                    ) : (
                      <>
                        <MaterialIcons name="check" size={18} color="#ffffff" />
                        <Text style={styles.saveBtnText}>Save Changes</Text>
                      </>
                    )}
                  </Pressable>
                </View>
              )}
            </View>

            {/* =================================================================== */}
            {/* 4. SECURITY & PASSWORD ACTIONS CARD                                */}
            {/* =================================================================== */}
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.cardHeaderTitleGroup}>
                  <MaterialIcons name="security" size={22} color="#1e7a4b" />
                  <Text style={styles.cardTitle}>Account Security</Text>
                </View>
              </View>

              <Pressable
                style={styles.actionBtnSecondary}
                onPress={() => setPasswordModalVisible(true)}>
                <MaterialIcons name="lock-reset" size={20} color="#1e7a4b" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.actionBtnSecondaryText}>Change Password</Text>
                  <Text style={styles.actionBtnSubtext}>Update your sign-in credentials</Text>
                </View>
                <MaterialIcons name="chevron-right" size={20} color="#94a39b" />
              </Pressable>
            </View>

            {/* =================================================================== */}
            {/* 5. AUDIT QUICK SHORTCUTS                                           */}
            {/* =================================================================== */}
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.cardHeaderTitleGroup}>
                  <MaterialIcons name="bolt" size={22} color="#1e7a4b" />
                  <Text style={styles.cardTitle}>Quick Shortcuts</Text>
                </View>
              </View>

              <View style={styles.actionButtonsCol}>
                <Pressable
                  style={styles.actionBtnSecondary}
                  onPress={() => router.push('/(tabs)/tree-upload')}>
                  <MaterialIcons name="cloud-upload" size={20} color="#1e7a4b" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.actionBtnSecondaryText}>New Tree Upload</Text>
                    <Text style={styles.actionBtnSubtext}>Record species, girth & height</Text>
                  </View>
                  <MaterialIcons name="chevron-right" size={20} color="#94a39b" />
                </Pressable>

                <Pressable
                  style={styles.actionBtnSecondary}
                  onPress={() => router.push('/(tabs)/location')}>
                  <MaterialIcons name="place" size={20} color="#2563eb" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.actionBtnSecondaryText}>GPS Audit Sites</Text>
                    <Text style={styles.actionBtnSubtext}>View active project boundaries</Text>
                  </View>
                  <MaterialIcons name="chevron-right" size={20} color="#94a39b" />
                </Pressable>
              </View>
            </View>
          </>
        )}
      </ScrollView>

      {/* ========================================================================= */}
      {/* PHOTO SELECTION MODAL (CAMERA / GALLERY)                                  */}
      {/* ========================================================================= */}
      <Modal
        visible={photoModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPhotoModalVisible(false)}>
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setPhotoModalVisible(false)}>
          <View style={styles.photoSheetCard}>
            <View style={styles.sheetHandle} />

            <Text style={styles.sheetTitle}>Update Profile Photo</Text>
            <Text style={styles.sheetSubtitle}>
              Take a live photo using your phone camera or select an existing picture.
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
                  <Text style={styles.sheetOptionLabel}>Take Live Photo</Text>
                  <Text style={styles.sheetOptionSub}>Open camera to take a photo right now</Text>
                </View>
                <MaterialIcons name="chevron-right" size={20} color="#94a39b" />
              </Pressable>

              {/* Option 2: Gallery / Library */}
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
                  <Text style={styles.sheetOptionSub}>Select an existing image from your device</Text>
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

      {/* ========================================================================= */}
      {/* CHANGE PASSWORD MODAL                                                    */}
      {/* ========================================================================= */}
      <Modal
        visible={passwordModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setPasswordModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.passwordModalCard}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardHeaderTitleGroup}>
                <MaterialIcons name="lock-reset" size={22} color="#1e7a4b" />
                <Text style={styles.cardTitle}>Change Password</Text>
              </View>
              <Pressable
                onPress={() => setPasswordModalVisible(false)}
                hitSlop={8}>
                <MaterialIcons name="close" size={22} color="#64748b" />
              </Pressable>
            </View>

            <View style={{ gap: 12, marginTop: 14 }}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Current Password *</Text>
                <TextInput
                  style={styles.textInput}
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  placeholder="Enter current password"
                  secureTextEntry
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>New Password *</Text>
                <TextInput
                  style={styles.textInput}
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="Minimum 6 characters"
                  secureTextEntry
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Confirm New Password *</Text>
                <TextInput
                  style={styles.textInput}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Re-enter new password"
                  secureTextEntry
                />
              </View>

              <Pressable
                style={({ pressed }) => [
                  styles.saveBtn,
                  pressed && styles.btnPressed,
                  isChangingPassword && { opacity: 0.7 },
                ]}
                onPress={handleChangePassword}
                disabled={isChangingPassword}>
                {isChangingPassword ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <>
                    <MaterialIcons name="check" size={18} color="#ffffff" />
                    <Text style={styles.saveBtnText}>Update Password</Text>
                  </>
                )}
              </Pressable>
            </View>
          </View>
        </View>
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
  centerLoading: {
    paddingTop: 60,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '600',
  },
  profileHeaderCard: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    paddingVertical: 24,
    paddingHorizontal: 18,
    alignItems: 'center',
    gap: 6,
    shadowColor: '#0a1d12',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
    borderWidth: 1,
    borderColor: '#eef4f0',
  },
  avatarWrapper: {
    position: 'relative',
    width: 92,
    height: 92,
    marginBottom: 8,
  },
  avatarImage: {
    width: 92,
    height: 92,
    borderRadius: 46,
    borderWidth: 3,
    borderColor: '#1e7a4b',
  },
  avatarPlaceholder: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: '#1e7a4b',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#ffffff',
    shadowColor: '#1e7a4b',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  avatarTextLarge: {
    color: '#ffffff',
    fontSize: 38,
    fontWeight: '800',
  },
  avatarLoadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 46,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraBadgeBtn: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1e7a4b',
    borderWidth: 2.5,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.22,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  cameraBadgeBtnPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.94 }],
  },
  profileNameLarge: {
    fontSize: 21,
    fontWeight: '900',
    color: '#123524',
    letterSpacing: -0.3,
  },
  profileEmailLarge: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '500',
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#eaf6ee',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#cde8d5',
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1e7a4b',
    letterSpacing: 0.6,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 4,
    shadowColor: '#0a1d12',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
    borderWidth: 1,
    borderColor: '#edf3f0',
  },
  statNumber: {
    fontSize: 18,
    fontWeight: '800',
    color: '#123524',
  },
  statLabel: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
    gap: 12,
    shadowColor: '#0a1d12',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
    borderWidth: 1,
    borderColor: '#edf3f0',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f3',
    paddingBottom: 12,
  },
  cardHeaderTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#123524',
  },
  editPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#eaf6ee',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  editPillBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1e7a4b',
  },
  cancelPillBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  cancelPillBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ef4444',
  },
  infoList: {
    gap: 10,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#f8faf9',
  },
  infoLabel: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600',
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#123524',
  },
  statusBadgeActive: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#16a34a',
  },
  statusBadgeActiveText: {
    color: '#15803d',
    fontSize: 11,
    fontWeight: '700',
  },
  editForm: {
    gap: 12,
    paddingTop: 4,
  },
  inputGroup: {
    gap: 5,
  },
  inputRowTwo: {
    flexDirection: 'row',
    gap: 10,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  textInput: {
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: '#0f172a',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  genderChipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  genderChip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  genderChipActive: {
    backgroundColor: '#1e7a4b',
    borderColor: '#1e7a4b',
  },
  genderChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
  },
  genderChipTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#1e7a4b',
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 4,
  },
  saveBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  btnPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.985 }],
  },
  actionButtonsCol: {
    gap: 8,
  },
  actionBtnSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#f8faf9',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#edf3f0',
  },
  actionBtnSecondaryText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#123524',
  },
  actionBtnSubtext: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  modalBackdrop: {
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
    gap: 14,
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
    marginTop: 2,
  },
  sheetCancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
  passwordModalCard: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: Platform.OS === 'ios' ? 34 : 24,
  },
});
