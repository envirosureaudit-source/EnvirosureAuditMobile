import { Link } from 'expo-router';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const principles = [
  {
    title: 'Mission',
    body:
      'Accelerate the transition to a net-zero, nature-positive economy through credible advisory.',
  },
  {
    title: 'Vision',
    body: 'A world where every enterprise embeds sustainability at the core of strategy and operations.',
  },
  {
    title: 'Values',
    body: 'Integrity, scientific rigor, partnership, and measurable impact in everything we deliver.',
  },
];

const metrics = [
  { value: '250+', label: 'Projects Delivered' },
  { value: '15M+', label: 'tCO2e Managed' },
  { value: '40+', label: 'Enterprise Clients' },
  { value: '18', label: 'States Covered' },
];

export default function AboutPage() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.heroCard}>
          <Text style={styles.eyebrow}>About Us</Text>
          <Text style={styles.title}>Partners in your sustainability journey</Text>
          <Text style={styles.text}>
            Envirosure Audits is an environmental consulting and auditing firm helping
            enterprises comply, decarbonize, and disclose with confidence. Founded by
            environmental auditors, climate scientists, and former regulators, we bridge the
            gap between sustainability ambition and operational reality.
          </Text>
        </View>

        <View style={styles.sectionCard}>
          {principles.map((item) => (
            <View key={item.title} style={styles.principleBlock}>
              <Text style={styles.sectionHeading}>{item.title}</Text>
              <Text style={styles.text}>{item.body}</Text>
            </View>
          ))}
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>By the Numbers</Text>
          <View style={styles.metricsGrid}>
            {metrics.map((item) => (
              <View key={item.label} style={styles.metricCard}>
                <Text style={styles.metricValue}>{item.value}</Text>
                <Text style={styles.metricLabel}>{item.label}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Let's build something meaningful</Text>
          <Text style={styles.text}>
            Audit-grade environmental compliance, GHG, and ESG consulting helping enterprises
            meet regulations with confidence.
          </Text>

          <View style={styles.buttonRow}>
            <Link href="/contact" asChild>
              <Pressable style={styles.primaryButton}>
                <Text style={styles.primaryButtonText}>Get in Touch</Text>
              </Pressable>
            </Link>
            <Link href="/services" asChild>
              <Pressable style={styles.secondaryButton}>
                <Text style={styles.secondaryButtonText}>View Services</Text>
              </Pressable>
            </Link>
            <Pressable
              style={styles.policyButton}
              onPress={() => Linking.openURL('https://envirosureaudit.com/privacy-policy')}
            >
              <Text style={styles.policyButtonText}>Privacy Policy</Text>
            </Pressable>
          </View>

          <Text style={styles.metaText}>Environmental Audits · Compliance · ESG</Text>
          <Text style={styles.metaText}>info@envirosureaudit.com · +91 9873 067735</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f4f8f6' },
  container: { flexGrow: 1, padding: 24, gap: 16 },
  heroCard: { backgroundColor: '#fff', borderRadius: 24, padding: 24, gap: 12 },
  sectionCard: { backgroundColor: '#fff', borderRadius: 24, padding: 24, gap: 14 },
  eyebrow: {
    color: '#2f7b4f',
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
    fontSize: 12,
  },
  title: { fontSize: 28, fontWeight: '800', color: '#123524', lineHeight: 36 },
  sectionTitle: { fontSize: 22, fontWeight: '800', color: '#123524' },
  sectionHeading: { fontSize: 18, fontWeight: '700', color: '#17412d' },
  principleBlock: { gap: 6 },
  text: { fontSize: 16, color: '#4b5f54', lineHeight: 24 },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  metricCard: {
    backgroundColor: '#f4fbf7',
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 12,
    minWidth: 140,
    flexGrow: 1,
  },
  metricValue: { fontSize: 24, fontWeight: '800', color: '#123524' },
  metricLabel: { fontSize: 13, color: '#4b5f54', marginTop: 4, fontWeight: '600' },
  buttonRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  primaryButton: {
    backgroundColor: '#1e7a4b',
    borderRadius: 999,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  secondaryButton: {
    borderRadius: 999,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#cfded7',
    backgroundColor: '#fff',
  },
  primaryButtonText: { color: '#fff', fontWeight: '700' },
  secondaryButtonText: { color: '#17412d', fontWeight: '700' },
  policyButton: {
    borderRadius: 999,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#7ab8cc',
    backgroundColor: '#f0f9ff',
  },
  policyButtonText: { color: '#0369a1', fontWeight: '700' },
  metaText: { color: '#5d7468', lineHeight: 22, fontSize: 14 },
});
