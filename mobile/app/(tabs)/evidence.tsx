import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AiAnalysisResponse, SummaryResponse, getAiAnalysis, getReportUrl, getSummary } from '@/services/shesignal-api';

export default function EvidenceScreen() {
  const [summary, setSummary] = useState<SummaryResponse | null>(null);
  const [analysis, setAnalysis] = useState<AiAnalysisResponse | null>(null);
  const [status, setStatus] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const loadEvidence = useCallback(async () => {
    setIsLoading(true);
    setStatus('');

    try {
      const [summaryData, analysisData] = await Promise.all([getSummary(), getAiAnalysis()]);
      setSummary(summaryData);
      setAnalysis(analysisData);
      setStatus(summaryData.message ?? analysisData.message ?? analysisData.error ?? '');
    } catch {
      setStatus('Could not load evidence data. Make sure FastAPI is running on port 8000.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvidence();
  }, [loadEvidence]);

  async function openReport(language: 'en' | 'hi' = 'en') {
    try {
      await WebBrowser.openBrowserAsync(getReportUrl(language));
    } catch {
      setStatus('Could not open the PDF report. Make sure the backend is running.');
    }
  }

  const timeline = [
    `${summary?.total ?? 0} symptom entries summarized`,
    analysis?.top_triggers?.length
      ? `${analysis.top_triggers.length} top triggers identified`
      : 'Trigger analysis pending',
    analysis?.recommended_specialist
      ? `${analysis.recommended_specialist} suggested for discussion`
      : 'Specialist recommendation pending',
  ];

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Doctor Evidence Pack</Text>
          <Text style={styles.subtitle}>Backend-generated summary and report tools for consultations.</Text>
        </View>
        <Pressable style={styles.refreshButton} onPress={loadEvidence}>
          <Text style={styles.refreshText}>Refresh</Text>
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.loadingCard}>
          <ActivityIndicator color="#7C2D45" />
          <Text style={styles.loadingText}>Loading evidence...</Text>
        </View>
      ) : null}

      {status ? (
        <View style={styles.statusCard}>
          <Text style={styles.statusText}>{status}</Text>
        </View>
      ) : null}

      <View style={styles.documentCard}>
        <View style={styles.documentHeader}>
          <Text style={styles.docLabel}>PDF Preview</Text>
          <Text style={styles.docStatus}>{summary?.total ? 'Ready' : 'Needs data'}</Text>
        </View>
        <Text style={styles.docTitle}>Symptom evidence timeline</Text>
        {timeline.map((item) => (
          <View key={item} style={styles.timelineItem}>
            <View style={styles.dot} />
            <Text style={styles.timelineText}>{item}</Text>
          </View>
        ))}
      </View>

      <View style={styles.summaryCard}>
        <Text style={styles.sectionTitle}>Clinical summary</Text>
        <Text style={styles.summaryText}>
          {analysis?.pattern_summary ??
            analysis?.raw_analysis ??
            'AI summary will appear here after symptoms are logged and GROQ_API_KEY is configured.'}
        </Text>
      </View>

      <View style={styles.documentCard}>
        <Text style={styles.sectionTitle}>Key insight</Text>
        <Text style={styles.summaryText}>{analysis?.key_insight ?? 'No key insight yet.'}</Text>
        <View style={styles.insightGrid}>
          <View style={styles.insightItem}>
            <Text style={styles.insightLabel}>Trend</Text>
            <Text style={styles.insightValue}>{analysis?.severity_trend ?? '-'}</Text>
          </View>
          <View style={styles.insightItem}>
            <Text style={styles.insightLabel}>Urgency</Text>
            <Text style={styles.insightValue}>{analysis?.urgency_level ?? '-'}</Text>
          </View>
        </View>
      </View>

      <View style={styles.reportButtonRow}>
        <Pressable style={[styles.reportButton, styles.primaryButton]} onPress={() => openReport('en')}>
          <Text style={styles.primaryButtonText}>Open English PDF</Text>
        </Pressable>
        <Pressable style={[styles.reportButton, styles.secondaryButton]} onPress={() => openReport('hi')}>
          <Text style={styles.secondaryButtonText}>Open Hindi PDF</Text>
        </Pressable>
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
  documentCard: { backgroundColor: '#FFFFFF', borderRadius: 8, padding: 18, borderWidth: 1, borderColor: '#ECD9DD', marginBottom: 14 },
  documentHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  docLabel: { color: '#B85C74', fontSize: 12, fontWeight: '800', textTransform: 'uppercase' },
  docStatus: { color: '#1F7A4D', fontSize: 13, fontWeight: '800' },
  docTitle: { color: '#23191C', fontSize: 22, fontWeight: '900', marginBottom: 16 },
  timelineItem: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#7C2D45' },
  timelineText: { color: '#51454A', fontSize: 15, flex: 1 },
  summaryCard: { backgroundColor: '#F0D7DE', borderRadius: 8, padding: 18, marginBottom: 16 },
  sectionTitle: { color: '#23191C', fontSize: 18, fontWeight: '800', marginBottom: 8 },
  summaryText: { color: '#51454A', fontSize: 15, lineHeight: 22 },
  insightGrid: { flexDirection: 'row', gap: 12, marginTop: 14 },
  insightItem: { flex: 1, backgroundColor: '#F8F3F1', borderRadius: 8, padding: 12 },
  insightLabel: { color: '#7A6870', fontSize: 12, fontWeight: '800', marginBottom: 4 },
  insightValue: { color: '#23191C', fontSize: 15, fontWeight: '900', textTransform: 'capitalize' },
  reportButtonRow: { flexDirection: 'row', gap: 12 },
  reportButton: { flex: 1, height: 52, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  primaryButton: { backgroundColor: '#23191C' },
  secondaryButton: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#7C2D45' },
  primaryButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  secondaryButtonText: { color: '#7C2D45', fontSize: 15, fontWeight: '800' },
});
