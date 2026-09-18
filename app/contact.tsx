import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function ContactPage() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.card}>
          <Text style={styles.title}>Contact Us</Text>
          <Text style={styles.text}>Email: support@envirosureaudit.com</Text>
          <Text style={styles.text}>Phone: +1 (800) 555-0199</Text>
          <Link href="/(tabs)" asChild>
            <Pressable style={styles.button}>
              <Text style={styles.buttonText}>Return Home</Text>
            </Pressable>
          </Link>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f4f8f6' },
  container: { flexGrow: 1, padding: 24, justifyContent: 'center' },
  card: { backgroundColor: '#fff', borderRadius: 24, padding: 24, gap: 12 },
  title: { fontSize: 24, fontWeight: '800', color: '#123524' },
  text: { fontSize: 16, color: '#4b5f54', lineHeight: 24 },
  button: { backgroundColor: '#1e7a4b', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '700' },
});
