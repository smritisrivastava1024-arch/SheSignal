import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  ConditionMatch,
  TriggerCorrelation,
  getConditionRadar,
  getPatterns,
  getTriggerCorrelations,
} from '@/services/shesignal-api';

export default function PatternsScreen() {
  const [conditions, setConditions] = useState<ConditionMatch[]>([]);
  const [correlations, setCorrelations] = useState<TriggerCorrelation[]>([]);
  const [stats, setStats] = useState({ total: 0, averageSeverity: 0, highSeverity: 0 });
  const [status, setStatus] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const loadPatterns = useCallback(async () => {
    setIsLoading(true);
    setStatus('');

    const [patternsResult, triggerResult, radarResult] = await Promise.allSettled([
        getPatterns(),
        getTriggerCorrelations(),
        getConditionRadar(),
      ]);

    if (patternsResult.status === 'fulfilled') {
      const patterns = patternsResult.value;
      setStats({
        total: patterns.total_logged ?? 0,
        averageSeverity: patterns.average_severity ?? 0,
        highSeverity: patterns.high_severity_count ?? 0,
      });
    }

    if (triggerResult.status === 'fulfilled') {
      setCorrelations(triggerResult.value.trigger_correlations ?? []);
    } else {
      setCorrelations([]);
    }

    if (radarResult.status === 'fulfilled') {
      setConditions(radarResult.value.top_conditions ?? []);
    } else {
      setConditions([]);
    }

    const failedParts = [
      patternsResult.status === 'rejected' ? 'summary metrics' : '',
      triggerResult.status === 'rejected' ? 'trigger correlations' : '',
      radarResult.status === 'rejected' ? 'condition radar' : '',
    ].filter(Boolean);

    if (failedParts.length) {
      setStatus(`Loaded partial patterns. Could not load: ${failedParts.join(', ')}.`);
    } else if (
      patternsResult.status === 'fulfilled' ||
      triggerResult.status === 'fulfilled' ||
      radarResult.status === 'fulfilled'
    ) {
      setStatus('');
    } else {
      setStatus('Could not load backend patterns. Make sure FastAPI is running on port 8000.');
    }

    setIsLoading(false);
  }, []);

  useEffect(() => {
    loadPatterns();
  }, [loadPatterns]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Pattern Detection</Text>
          <Text style={styles.subtitle}>Real signals from your logged symptom entries.</Text>
        </View>
        <Pressable style={styles.refreshButton} onPress={loadPatterns}>
          <Text style={styles.refreshText}>Refresh</Text>
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.loadingCard}>
          <ActivityIndicator color="#7C2D45" />
          <Text style={styles.loadingText}>Loading backend patterns...</Text>
        </View>
      ) : null}

      {status ? (
        <View style={styles.statusCard}>
          <Text style={styles.statusText}>{status}</Text>
        </View>
      ) : null}

      <View style={styles.metricsGrid}>
        <View style={styles.metricCard}>
          <Text style={styles.metricValue}>{stats.total}</Text>
          <Text style={styles.metricLabel}>Logs</Text>
        </View>
        <View style={styles.metricCard}>
          <Text style={styles.metricValue}>{stats.averageSeverity || '-'}</Text>
          <Text style={styles.metricLabel}>Avg severity</Text>
        </View>
        <View style={styles.metricCard}>
          <Text style={styles.metricValue}>{stats.highSeverity}</Text>
          <Text style={styles.metricLabel}>High severity</Text>
        </View>
      </View>

      <View style={styles.radarCard}>
        <Text style={styles.cardEyebrow}>Condition Probability Radar</Text>
        <Text style={styles.cardTitle}>Literature-informed matches</Text>
        {conditions.length ? (
          <View style={styles.radarRow}>
            {conditions.slice(0, 2).map((condition, index) => (
              <View
                key={condition.condition}
                style={[styles.radarBubble, index === 0 ? styles.largeBubble : styles.mediumBubble]}>
                <Text style={styles.radarPercent}>{condition.match_score}%</Text>
                <Text style={styles.radarLabel}>{condition.condition}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.emptyText}>Log at least 3 symptoms to unlock condition radar.</Text>
        )}
        <Text style={styles.disclaimer}>Not a diagnosis. A signal summary to support better clinical conversations.</Text>
      </View>

      <Text style={styles.sectionTitle}>Trigger correlations</Text>
      {correlations.length ? (
        correlations.map((item) => {
          const strength = Math.min(Math.round(item.avg_severity * 10), 100);
          return (
            <View key={item.trigger} style={styles.correlationCard}>
              <View style={styles.correlationHeader}>
                <Text style={styles.correlationLabel}>{item.trigger}</Text>
                <Text style={styles.correlationStrength}>{item.occurrences} times</Text>
              </View>
              <View style={styles.track}>
                <View style={[styles.bar, { width: `${strength}%` }]} />
              </View>
              <Text style={styles.correlationMeta}>Average severity {item.avg_severity}/10</Text>
            </View>
          );
        })
      ) : (
        <Text style={styles.emptyText}>No trigger correlations yet. Add context tags in Journal.</Text>
      )}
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
  refreshButton: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#7C2D45',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  refreshText: { color: '#7C2D45', fontSize: 13, fontWeight: '900' },
  loadingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  loadingText: { color: '#66565B', fontSize: 14, fontWeight: '700' },
  statusCard: { backgroundColor: '#F0D7DE', borderRadius: 8, padding: 14, marginBottom: 14 },
  statusText: { color: '#572234', fontSize: 14, fontWeight: '700', lineHeight: 20 },
  metricsGrid: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  metricCard: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 8, padding: 14, borderWidth: 1, borderColor: '#ECD9DD' },
  metricValue: { color: '#23191C', fontSize: 24, fontWeight: '900' },
  metricLabel: { color: '#66565B', fontSize: 12, fontWeight: '800', marginTop: 4 },
  radarCard: { backgroundColor: '#FFFFFF', borderRadius: 8, padding: 18, borderWidth: 1, borderColor: '#ECD9DD', marginBottom: 22 },
  cardEyebrow: { color: '#B85C74', fontSize: 12, fontWeight: '800', textTransform: 'uppercase', marginBottom: 8 },
  cardTitle: { color: '#23191C', fontSize: 20, fontWeight: '800', marginBottom: 18 },
  radarRow: { minHeight: 154, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14 },
  radarBubble: { borderRadius: 999, backgroundColor: '#F0D7DE', alignItems: 'center', justifyContent: 'center', padding: 12 },
  largeBubble: { width: 142, height: 142 },
  mediumBubble: { width: 112, height: 112, backgroundColor: '#F4E3D1' },
  radarPercent: { color: '#23191C', fontSize: 24, fontWeight: '900' },
  radarLabel: { color: '#66565B', fontSize: 12, fontWeight: '700', marginTop: 4, textAlign: 'center' },
  disclaimer: { color: '#7A6870', fontSize: 12, lineHeight: 18, marginTop: 12 },
  sectionTitle: { color: '#23191C', fontSize: 18, fontWeight: '800', marginBottom: 12 },
  correlationCard: { backgroundColor: '#FFFFFF', borderRadius: 8, padding: 16, borderWidth: 1, borderColor: '#ECD9DD', marginBottom: 12 },
  correlationHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginBottom: 10 },
  correlationLabel: { color: '#23191C', fontSize: 15, fontWeight: '700', flex: 1 },
  correlationStrength: { color: '#7C2D45', fontSize: 15, fontWeight: '900' },
  correlationMeta: { color: '#7A6870', fontSize: 12, fontWeight: '700', marginTop: 8 },
  track: { height: 9, borderRadius: 8, backgroundColor: '#EFE4E1', overflow: 'hidden' },
  bar: { height: '100%', borderRadius: 8, backgroundColor: '#7C2D45' },
  emptyText: { color: '#66565B', fontSize: 14, lineHeight: 20 },
});
