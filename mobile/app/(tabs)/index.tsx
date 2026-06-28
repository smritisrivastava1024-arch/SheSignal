import { useMemo, useState } from 'react';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import {
  API_BASE_URL,
  ExtractedSymptom,
  submitJournalText,
  transcribeVoiceEntry,
} from '@/services/shesignal-api';

const triggerOptions = ['Food', 'Sleep', 'Cycle', 'Stress', 'Medication', 'Other'];
const severityOptions = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

function inferTriggersFromText(text: string) {
  const lowerText = text.toLowerCase();
  const inferred = new Set<string>();

  if (/(food|eat|ate|lunch|dinner|breakfast|spicy|dairy|gluten|caffeine|coffee|chai)/.test(lowerText)) {
    inferred.add('Food');
  }
  if (/(sleep|slept|insomnia|night|tired|exhausted)/.test(lowerText)) {
    inferred.add('Sleep');
  }
  if (/(period|cycle|cramp|ovulation|pms|bleeding)/.test(lowerText)) {
    inferred.add('Cycle');
  }
  if (/(stress|anxious|anxiety|workload|pressure|panic)/.test(lowerText)) {
    inferred.add('Stress');
  }
  if (/(medicine|medication|tablet|pill|dose|antibiotic)/.test(lowerText)) {
    inferred.add('Medication');
  }

  return Array.from(inferred);
}

export default function HomeScreen() {
  const [note, setNote] = useState('');
  const [severity, setSeverity] = useState(5);
  const [selectedTriggers, setSelectedTriggers] = useState<string[]>([]);
  const [otherTrigger, setOtherTrigger] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isTranscribingVoice, setIsTranscribingVoice] = useState(false);
  const [status, setStatus] = useState('');
  const [extracted, setExtracted] = useState<ExtractedSymptom | null>(null);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);

  const canSubmit = useMemo(() => note.trim().length > 3 && !isSubmitting, [isSubmitting, note]);
  const recordingSeconds = Math.floor(recorderState.durationMillis / 1000);
  const showOtherTrigger = selectedTriggers.includes('Other');
  const finalTriggers = selectedTriggers
    .filter((trigger) => trigger !== 'Other')
    .concat(otherTrigger.trim() ? [otherTrigger.trim()] : []);

  async function handleSubmitText() {
    if (!canSubmit) {
      setStatus('Write or record what you are feeling first.');
      return;
    }

    setIsSubmitting(true);
    setStatus('Sending edited journal entry to SheSignal AI...');
    setExtracted(null);

    try {
      const result = await submitJournalText(
        [
          note.trim(),
          `User selected severity: ${severity}/10`,
          finalTriggers.length ? `Trigger box: ${finalTriggers.join(', ')}` : 'Trigger box: empty',
          'The user may write in English, Hindi, Devanagari, or Hinglish. Interpret the symptom description accurately and return extracted symptom fields in English.',
        ].join('\n'),
      );

      if (result.error) {
        setStatus(result.error);
        return;
      }

      setExtracted(result.extracted ?? null);
      setStatus(result.message ?? 'Journal entry saved.');
      setNote('');
      setSeverity(5);
      setSelectedTriggers([]);
      setOtherTrigger('');
    } catch {
      setStatus('Could not reach the backend. Make sure FastAPI is running on port 8000.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function startRecording() {
    setStatus('Requesting microphone permission...');
    const permission = await requestRecordingPermissionsAsync();

    if (!permission.granted) {
      setStatus('Microphone permission is needed to record voice entries.');
      return;
    }

    await setAudioModeAsync({
      allowsRecording: true,
      playsInSilentMode: true,
    });

    await recorder.prepareToRecordAsync();
    recorder.record();
    setExtracted(null);
    setStatus('Recording voice journal...');
  }

  async function stopRecordingAndTranscribe() {
    setIsTranscribingVoice(true);
    setStatus('Transcribing voice into editable journal text...');

    try {
      await recorder.stop();
      const uri = recorder.getStatus().url;

      if (!uri) {
        setStatus('Recording stopped, but no audio file was created.');
        return;
      }

      const result = await transcribeVoiceEntry(uri);

      if (result.error) {
        setStatus(result.error);
        return;
      }

      const transcript = result.transcribed_text ?? result.text ?? '';

      if (!transcript.trim()) {
        setStatus('No speech was detected. Try recording again.');
        return;
      }

      const detectedTriggers = result.detected_triggers?.length
        ? result.detected_triggers
        : inferTriggersFromText(transcript);

      setNote(transcript);
      setSelectedTriggers((currentTriggers) =>
        Array.from(new Set([...currentTriggers, ...detectedTriggers])).filter((trigger) =>
          triggerOptions.includes(trigger),
        ),
      );
      setStatus('Voice added to the journal. Review the text and trigger, then save.');
    } catch {
      setStatus('Could not transcribe voice. Make sure the backend /transcribe-voice route is running on port 8000.');
    } finally {
      setIsTranscribingVoice(false);
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });
    }
  }

  async function handleVoicePress() {
    if (isTranscribingVoice) {
      return;
    }

    if (recorderState.isRecording) {
      await stopRecordingAndTranscribe();
      return;
    }

    await startRecording();
  }

  function toggleTrigger(trigger: string) {
    setSelectedTriggers((currentTriggers) =>
      currentTriggers.includes(trigger)
        ? currentTriggers.filter((currentTrigger) => currentTrigger !== trigger)
        : [...currentTriggers, trigger],
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.brand}>SheSignal</Text>
        <Text style={styles.title}>Journal what you feel, when you feel it.</Text>
        <Text style={styles.subtitle}>
          Voice works like search dictation: record, review the text and trigger, then save.
        </Text>
      </View>

      <View style={styles.modeRow}>
        <Pressable style={[styles.modeCard, styles.activeModeCard]}>
          <Text style={styles.modeLabel}>Text</Text>
          <Text style={styles.modeTitle}>Type or edit note</Text>
        </Pressable>
        <Pressable
          disabled={isTranscribingVoice}
          style={[styles.modeCard, recorderState.isRecording && styles.recordingModeCard]}
          onPress={handleVoicePress}>
          <Text style={styles.modeLabel}>Voice</Text>
          <Text style={styles.modeTitle}>
            {isTranscribingVoice
              ? 'Transcribing...'
              : recorderState.isRecording
                ? `Stop ${recordingSeconds}s`
                : 'Dictate journal'}
          </Text>
        </Pressable>
      </View>

      <View style={styles.inputCard}>
        <View style={styles.cardHeader}>
          <Text style={styles.sectionTitle}>Journal entry</Text>
          <Text style={styles.apiText}>API: {API_BASE_URL}</Text>
        </View>

        <TextInput
          multiline
          onChangeText={setNote}
          placeholder="Example: I felt exhausted after lunch. You can edit voice text here before saving."
          placeholderTextColor="#8D7A80"
          style={styles.noteInput}
          value={note}
        />

        <Text style={styles.tagLabel}>Severity</Text>
        <Text style={styles.tagHint}>How intense is it right now?</Text>
        <View style={styles.severityRow}>
          {severityOptions.map((value) => {
            const isSelected = severity === value;

            return (
              <Pressable
                key={value}
                onPress={() => setSeverity(value)}
                style={[styles.severityChip, isSelected && styles.selectedSeverityChip]}>
                <Text style={[styles.severityText, isSelected && styles.selectedSeverityText]}>{value}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.tagLabel}>Trigger</Text>
        <Text style={styles.tagHint}>Choose likely triggers or type your own. Voice can auto-fill this.</Text>
        <View style={styles.chipRow}>
          {triggerOptions.map((trigger) => {
            const isSelected = selectedTriggers.includes(trigger);
            return (
              <Pressable
                key={trigger}
                onPress={() => toggleTrigger(trigger)}
                style={[styles.chip, isSelected && styles.selectedChip]}>
                <Text style={[styles.chipText, isSelected && styles.selectedChipText]}>{trigger}</Text>
              </Pressable>
            );
          })}
        </View>

        {showOtherTrigger ? (
          <TextInput
            onChangeText={setOtherTrigger}
            placeholder="Type other trigger"
            placeholderTextColor="#8D7A80"
            style={styles.triggerInput}
            value={otherTrigger}
          />
        ) : null}

        <Pressable
          disabled={!canSubmit}
          onPress={handleSubmitText}
          style={[styles.primaryButton, !canSubmit && styles.disabledButton]}>
          {isSubmitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryButtonText}>Extract and save symptoms</Text>
          )}
        </Pressable>
      </View>

      {status ? (
        <View style={styles.statusCard}>
          <Text style={styles.statusText}>{status}</Text>
        </View>
      ) : null}

      {extracted ? (
        <View style={styles.resultCard}>
          <Text style={styles.cardEyebrow}>AI extracted</Text>
          <Text style={styles.resultTitle}>{extracted.symptom}</Text>
          <View style={styles.resultGrid}>
            <View style={styles.resultItem}>
              <Text style={styles.resultLabel}>Severity</Text>
              <Text style={styles.resultValue}>{extracted.severity}/10</Text>
            </View>
            <View style={styles.resultItem}>
              <Text style={styles.resultLabel}>Trigger</Text>
              <Text style={styles.resultValue}>{extracted.trigger || 'None'}</Text>
            </View>
          </View>
          <Text style={styles.notes}>{extracted.notes || 'No extra notes returned.'}</Text>
        </View>
      ) : (
        <View style={styles.timelineCard}>
          <Text style={styles.cardEyebrow}>Flow</Text>
          <Text style={styles.cardTitle}>Review before AI analysis</Text>
          <Text style={styles.cardText}>
            Voice fills the journal text and trigger first. You can edit both before sending to AI symptom analysis.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8F3F1' },
  content: { padding: 20, paddingTop: 58, paddingBottom: 36 },
  header: { marginBottom: 18 },
  brand: { color: '#7C2D45', fontSize: 16, fontWeight: '800', letterSpacing: 0, marginBottom: 8 },
  title: { color: '#23191C', fontSize: 31, fontWeight: '900', lineHeight: 37 },
  subtitle: { color: '#66565B', fontSize: 15, lineHeight: 22, marginTop: 10 },
  modeRow: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  modeCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 14,
    borderWidth: 1,
    borderColor: '#ECD9DD',
    minHeight: 82,
  },
  activeModeCard: { backgroundColor: '#7C2D45', borderColor: '#7C2D45' },
  recordingModeCard: { backgroundColor: '#F0D7DE', borderColor: '#B85C74' },
  modeLabel: { color: '#B85C74', fontSize: 12, fontWeight: '900', textTransform: 'uppercase', marginBottom: 6 },
  modeTitle: { color: '#23191C', fontSize: 15, fontWeight: '800' },
  inputCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 16,
    borderWidth: 1,
    borderColor: '#ECD9DD',
    marginBottom: 14,
  },
  cardHeader: { gap: 4, marginBottom: 12 },
  sectionTitle: { color: '#23191C', fontSize: 18, fontWeight: '800' },
  apiText: { color: '#7A6870', fontSize: 11, lineHeight: 16 },
  noteInput: {
    minHeight: 130,
    borderRadius: 8,
    backgroundColor: '#F8F3F1',
    color: '#23191C',
    padding: 14,
    fontSize: 15,
    lineHeight: 22,
    textAlignVertical: 'top',
  },
  tagLabel: { color: '#51454A', fontSize: 13, fontWeight: '800', marginTop: 14, marginBottom: 4 },
  tagHint: { color: '#7A6870', fontSize: 12, lineHeight: 18, marginBottom: 12 },
  severityRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  severityChip: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: '#F8F3F1',
    borderWidth: 1,
    borderColor: '#ECD9DD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedSeverityChip: { backgroundColor: '#7C2D45', borderColor: '#7C2D45' },
  severityText: { color: '#51454A', fontSize: 14, fontWeight: '800' },
  selectedSeverityText: { color: '#FFFFFF' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: { backgroundColor: '#F0D7DE', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 9 },
  selectedChip: { backgroundColor: '#23191C' },
  chipText: { color: '#572234', fontSize: 14, fontWeight: '700' },
  selectedChipText: { color: '#FFFFFF' },
  triggerInput: {
    height: 48,
    borderRadius: 8,
    backgroundColor: '#F8F3F1',
    color: '#23191C',
    paddingHorizontal: 14,
    fontSize: 15,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#ECD9DD',
  },
  primaryButton: {
    height: 50,
    borderRadius: 8,
    backgroundColor: '#23191C',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  disabledButton: { opacity: 0.45 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  statusCard: { backgroundColor: '#F0D7DE', borderRadius: 8, padding: 14, marginBottom: 14 },
  statusText: { color: '#572234', fontSize: 14, fontWeight: '700', lineHeight: 20 },
  resultCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 18,
    borderWidth: 1,
    borderColor: '#ECD9DD',
  },
  cardEyebrow: { color: '#B85C74', fontSize: 12, fontWeight: '800', textTransform: 'uppercase', marginBottom: 8 },
  resultTitle: { color: '#23191C', fontSize: 22, fontWeight: '900', marginBottom: 14 },
  resultGrid: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  resultItem: { flex: 1, backgroundColor: '#F8F3F1', borderRadius: 8, padding: 12 },
  resultLabel: { color: '#7A6870', fontSize: 12, fontWeight: '800', marginBottom: 4 },
  resultValue: { color: '#23191C', fontSize: 16, fontWeight: '900' },
  notes: { color: '#66565B', fontSize: 14, lineHeight: 20 },
  timelineCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 18,
    borderWidth: 1,
    borderColor: '#ECD9DD',
  },
  cardTitle: { color: '#23191C', fontSize: 20, fontWeight: '800', marginBottom: 8 },
  cardText: { color: '#66565B', fontSize: 14, lineHeight: 20 },
});
