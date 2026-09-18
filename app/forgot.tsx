import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function ForgotPage() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.card}>
          <View style={styles.brandRow}>
            <Image source={require('@/assets/images/icon.png')} style={styles.logo} />
            <Text style={styles.brandName}>EnviroSureAudit</Text>
          </View>

          <Text style={styles.title}>Reset your password</Text>
          <Text style={styles.subtitle}>Enter your email and we’ll help you get back in.</Text>

          <TextInput placeholder="Email address" style={styles.input} autoCapitalize="none" />

          <Pressable style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Send reset link</Text>
          </Pressable>

          <View style={styles.footerRow}>
            <Link href="/login" asChild>
              <Pressable>
                <Text style={styles.linkText}>Back to login</Text>
              </Pressable>
            </Link>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f4f8f6',
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 24,
    shadowColor: '#c2d6c8',
    shadowOpacity: 0.2,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 20,
  },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 12,
  },
  brandName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#123524',
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0d2217',
    marginBottom: 6,
  },
  subtitle: {
    color: '#4b5f54',
    marginBottom: 18,
  },
  input: {
    borderWidth: 1,
    borderColor: '#d8e4dc',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
    color: '#123524',
  },
  linkText: {
    color: '#1e7a4b',
    fontWeight: '700',
  },
  primaryButton: {
    backgroundColor: '#1e7a4b',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginBottom: 14,
  },
  primaryButtonText: {
    color: '#fff',
    fontWeight: '700',
  },
  footerRow: {
    alignItems: 'center',
  },
});
