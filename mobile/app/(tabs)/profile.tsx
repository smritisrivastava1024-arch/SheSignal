import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';

import {
  API_BASE_URL,
  AiAnalysisResponse,
  ResearchPaper,
  SummaryResponse,
  getAiAnalysis,
  getResearchPapers,
  getSummary,
} from '@/services/shesignal-api';

export default function ProfileScreen() {
  const [summary, setSummary] = useState<SummaryResponse | null>(null);
  const [analysis, setAnalysis] = useState<AiAnalysisResponse | null>(null);
  const [papers, setPapers] = useState<ResearchPaper[]>([]);
  const [researchDisclaimer, setResearchDisclaimer] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [researchSharing, setResearchSharing] = useState(false);
  const [status, setStatus] = useState('');

  const loadProfileData = useCallback(async () => {
    setIsLoading(true);
    setStatus('');

    try {
      const [summaryData, analysisData, researchData] = await Promise.all([
        getSummary(),
        getAiAnalysis(),
        getResearchPapers(),
      ]);
      setSummary(summaryData);
      setAnalysis(analysisData);
      setPapers(researchData.papers ?? []);
      setResearchDisclaimer(researchData.disclaimer ?? '');
      setStatus(summaryData.message ?? analysisData.message ?? analysisData.error ?? researchData.message ?? '');
    } catch {
      setStatus('Could not reach the backend. Make sure FastAPI is running on port 8000.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfileData();
  }, [loadProfileData]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Research & Trust</Text>
          <Text style={styles.subtitle}>Consent, backend status, and de-identified data contribution controls.</Text>
        </View>
        <Pressable style={styles.refreshButton} onPress={loadProfileData}>
          <Text style={styles.refreshText}>Refresh</Text>
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.loadingCard}>
          <ActivityIndicator color="#7C2D45" />
          <Text style={styles.loadingText}>Checking backend...</Text>
        </View>
      ) : null}

      {status ? (
        <View style={styles.statusCard}>
          <Text style={styles.statusText}>{status}</Text>
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.cardEyebrow}>Backend</Text>
        <Text style={styles.cardTitle}>Connected to SheSignal API</Text>
        <Text style={styles.cardText}>{API_BASE_URL}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardEyebrow}>Anonymous Contribution</Text>
        <Text style={styles.cardTitle}>Research sharing is {researchSharing ? 'on' : 'off'}</Text>
        <Text style={styles.cardText}>
          Users can opt in to contribute de-identified symptom patterns to research partners.
        </Text>
        <Pressable style={styles.secondaryButton} onPress={() => setResearchSharing((current) => !current)}>
          <Text style={styles.secondaryButtonText}>{researchSharing ? 'Turn off sharing' : 'Turn on sharing'}</Text>
        </Pressable>
      </View>

      <View style={styles.metricsGrid}>
        <View style={styles.metricCard}>
          <Text style={styles.metricValue}>{summary?.total ?? 0}</Text>
          <Text style={styles.metricLabel}>Entries</Text>
        </View>
        <View style={styles.metricCard}>
          <Text style={styles.metricValue}>{analysis?.recurring_symptoms?.length ?? 0}</Text>
          <Text style={styles.metricLabel}>Signals</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardEyebrow}>Related Research</Text>
        <Text style={styles.cardTitle}>Matched to symptom overlap</Text>
        <Text style={styles.cardText}>
          {researchDisclaimer || 'Research references appear after symptoms are logged.'}
        </Text>
      </View>

      {papers.map((paper) => (
        <View key={paper.id} style={styles.paperCard}>
          <View style={styles.paperHeader}>
            <Text style={styles.paperCondition}>{paper.condition}</Text>
            <Text style={styles.overlapText}>{paper.symptom_overlap ?? 0}% overlap</Text>
          </View>
          <Text style={styles.paperTitle}>{paper.title}</Text>
          <Text style={styles.paperSummary}>{paper.summary}</Text>
          {paper.matched_terms?.length ? (
            <Text style={styles.matchedTerms}>Matched: {paper.matched_terms.join(', ')}</Text>
          ) : null}
          <Pressable
            style={styles.secondaryButton}
            onPress={async () => {
              try {
                await WebBrowser.openBrowserAsync(paper.source_url);
              } catch {
                setStatus('Could not open this research link.');
              }
            }}>
            <Text style={styles.secondaryButtonText}>Read on {paper.source}</Text>
          </Pressable>
        </View>
      ))}

      <View style={styles.card}>
        <Text style={styles.cardEyebrow}>Care Positioning</Text>
        <Text style={styles.quote}>We don&apos;t replace doctors. We help patients be heard.</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8F3F1' },
  content: { padding: 20, paddingTop: 58, paddingBottom: 36 },
  headerRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', marginBottom: 20 },
  headerText: { flex: 1 },
  title: { color: '#23191C', fontSize: 31, fontWeight: '900', lineHeight: 37 },
  subtitle: { color: '#66565B', fontSize: 15, lineHeight: 22, marginTop: 10 },
  refreshButton: { borderRadius: 8, borderWidth: 1, borderColor: '#7C2D45', paddingHorizontal: 12, paddingVertical: 10 },
  refreshText: { color: '#7C2D45', fontSize: 13, fontWeight: '900' },
  loadingCard: { backgroundColor: '#FFFFFF', borderRadius: 8, padding: 16, alignItems: 'center', gap: 10, marginBottom: 14 },
  loadingText: { color: '#66565B', fontSize: 14, fontWeight: '700' },
  statusCard: { backgroundColor: '#F0D7DE', borderRadius: 8, padding: 14, marginBottom: 14 },
  statusText: { color: '#572234', fontSize: 14, fontWeight: '700', lineHeight: 20 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 8, padding: 18, borderWidth: 1, borderColor: '#ECD9DD', marginBottom: 14 },
  cardEyebrow: { color: '#B85C74', fontSize: 12, fontWeight: '800', textTransform: 'uppercase', marginBottom: 8 },
  cardTitle: { color: '#23191C', fontSize: 20, fontWeight: '800', marginBottom: 8 },
  cardText: { color: '#66565B', fontSize: 15, lineHeight: 22, marginBottom: 14 },
  secondaryButton: { height: 46, borderRadius: 8, borderWidth: 1, borderColor: '#7C2D45', alignItems: 'center', justifyContent: 'center' },
  secondaryButtonText: { color: '#7C2D45', fontSize: 15, fontWeight: '800' },
  metricsGrid: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  metricCard: { flex: 1, backgroundColor: '#F0D7DE', borderRadius: 8, padding: 18 },
  metricValue: { color: '#23191C', fontSize: 30, fontWeight: '900' },
  metricLabel: { color: '#66565B', fontSize: 14, fontWeight: '700', marginTop: 4 },
  paperCard: { backgroundColor: '#FFFFFF', borderRadius: 8, padding: 18, borderWidth: 1, borderColor: '#ECD9DD', marginBottom: 14 },
  paperHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginBottom: 8 },
  paperCondition: { color: '#B85C74', fontSize: 12, fontWeight: '900', textTransform: 'uppercase', flex: 1 },
  overlapText: { color: '#7C2D45', fontSize: 13, fontWeight: '900' },
  paperTitle: { color: '#23191C', fontSize: 18, fontWeight: '900', lineHeight: 24, marginBottom: 8 },
  paperSummary: { color: '#66565B', fontSize: 14, lineHeight: 21, marginBottom: 10 },
  matchedTerms: { color: '#51454A', fontSize: 12, fontWeight: '800', lineHeight: 18, marginBottom: 12 },
  quote: { color: '#23191C', fontSize: 22, fontWeight: '900', lineHeight: 30 },
});
