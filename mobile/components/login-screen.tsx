import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

type LoginScreenProps = {
  onContinue: () => void;
};

export function LoginScreen({ onContinue }: LoginScreenProps) {
  return (
    <View style={styles.screen}>
      <View style={styles.brandBlock}>
        <Text style={styles.brand}>SheSignal</Text>
        <Text style={styles.title}>Arrive prepared. Be heard faster.</Text>
        <Text style={styles.subtitle}>
          Track symptoms, reveal patterns, and generate doctor-ready evidence packs.
        </Text>
      </View>

      <View style={styles.formCard}>
        <Text style={styles.formTitle}>Welcome back</Text>
        <Text style={styles.formText}>Sign in to continue your symptom journal.</Text>

        <Text style={styles.label}>Email</Text>
        <TextInput
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="you@example.com"
          placeholderTextColor="#8D7A80"
          style={styles.input}
        />

        <Text style={styles.label}>Password</Text>
        <TextInput
          placeholder="Enter password"
          placeholderTextColor="#8D7A80"
          secureTextEntry
          style={styles.input}
        />

        <Pressable style={styles.primaryButton} onPress={onContinue}>
          <Text style={styles.primaryButtonText}>Sign in</Text>
        </Pressable>

        <Pressable style={styles.secondaryButton} onPress={onContinue}>
          <Text style={styles.secondaryButtonText}>Continue demo</Text>
        </Pressable>
      </View>

      <Text style={styles.footerText}>
        We do not diagnose. We help organize your health story for better care conversations.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F8F3F1',
    padding: 22,
    paddingTop: 72,
    justifyContent: 'space-between',
  },
  brandBlock: {
    marginBottom: 24,
  },
  brand: {
    color: '#7C2D45',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0,
    marginBottom: 10,
  },
  title: {
    color: '#23191C',
    fontSize: 34,
    fontWeight: '900',
    lineHeight: 40,
  },
  subtitle: {
    color: '#66565B',
    fontSize: 16,
    lineHeight: 23,
    marginTop: 12,
  },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 18,
    borderWidth: 1,
    borderColor: '#ECD9DD',
  },
  formTitle: {
    color: '#23191C',
    fontSize: 22,
    fontWeight: '900',
  },
  formText: {
    color: '#66565B',
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
    marginBottom: 18,
  },
  label: {
    color: '#51454A',
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 7,
  },
  input: {
    height: 50,
    borderRadius: 8,
    backgroundColor: '#F8F3F1',
    color: '#23191C',
    paddingHorizontal: 14,
    fontSize: 15,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#EFE0DD',
  },
  primaryButton: {
    height: 52,
    borderRadius: 8,
    backgroundColor: '#23191C',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
  secondaryButton: {
    height: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  secondaryButtonText: {
    color: '#7C2D45',
    fontSize: 15,
    fontWeight: '900',
  },
  footerText: {
    color: '#7A6870',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
});
