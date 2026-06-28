import axios from 'axios';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

const configuredUrl = process.env.EXPO_PUBLIC_API_URL;
const laptopBackendUrl = 'http://192.168.29.69:8000';

function getHostFromExpoUri(uri?: string) {
  if (!uri) {
    return undefined;
  }

  return uri.replace(/^https?:\/\//, '').replace(/^exp:\/\//, '').split(':')[0];
}

function isLanHost(host?: string) {
  return Boolean(host?.match(/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[0-1])\.)/));
}

function getDevServerUrl() {
  const host = getHostFromExpoUri(Constants.expoConfig?.hostUri);

  if (Platform.OS === 'web') {
    return 'http://127.0.0.1:8000';
  }

  if (isLanHost(host)) {
    return `http://${host}:8000`;
  }

  if (Platform.OS === 'android') {
    return laptopBackendUrl;
  }

  return laptopBackendUrl;
}

export const API_BASE_URL = configuredUrl ?? getDevServerUrl();

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

export type ExtractedSymptom = {
  symptom: string;
  severity: number;
  trigger: string;
  notes: string;
};

export type VoiceTextResponse = {
  message?: string;
  extracted?: ExtractedSymptom;
  error?: string;
  raw?: string;
};

export type VoiceTranscriptionResponse = {
  message?: string;
  transcribed_text?: string;
  text?: string;
  detected_triggers?: string[];
  error?: string;
};

export type PatternsResponse = {
  message?: string;
  total_logged?: number;
  most_common_symptoms?: [string, number][];
  most_common_triggers?: [string, number][];
  average_severity?: number;
  high_severity_count?: number;
};

export type TriggerCorrelation = {
  trigger: string;
  occurrences: number;
  avg_severity: number;
};

export type TriggerCorrelationResponse = {
  message?: string;
  trigger_correlations?: TriggerCorrelation[];
};

export type ConditionMatch = {
  condition: string;
  match_score: number;
  matched_symptoms: string[];
  total_logs_considered: number;
};

export type ConditionRadarResponse = {
  message?: string;
  disclaimer?: string;
  top_conditions?: ConditionMatch[];
  all_conditions?: ConditionMatch[];
};

export type SummaryResponse = {
  message?: string;
  total?: number;
  latest?: {
    symptom?: string;
    severity?: number;
    trigger?: string;
    notes?: string;
    timestamp?: string;
  };
  oldest?: {
    symptom?: string;
    severity?: number;
    trigger?: string;
    notes?: string;
    timestamp?: string;
  };
};

export type AiAnalysisResponse = {
  message?: string;
  error?: string;
  raw_analysis?: string;
  pattern_summary?: string;
  recurring_symptoms?: string[];
  top_triggers?: string[];
  severity_trend?: string;
  urgency_level?: string;
  urgency_reason?: string;
  recommended_specialist?: string;
  key_insight?: string;
};

export type ResearchPaper = {
  id: string;
  condition: string;
  title: string;
  summary: string;
  keywords: string[];
  source: string;
  source_url: string;
  matched_terms?: string[];
  symptom_overlap?: number;
};

export type ResearchPapersResponse = {
  message?: string;
  disclaimer?: string;
  papers: ResearchPaper[];
  total_logs_considered?: number;
};

export async function submitJournalText(text: string) {
  const response = await api.post<VoiceTextResponse>('/voice-to-symptom', {
    text,
    language: 'en',
  });

  return response.data;
}

export async function uploadVoiceEntry(uri: string, fileName = 'voice-entry.m4a') {
  const formData = new FormData();
  formData.append('file', {
    uri,
    name: fileName,
    type: 'audio/m4a',
  } as unknown as Blob);

  const response = await api.post('/voice-upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });

  return response.data;
}

export async function transcribeVoiceEntry(uri: string, fileName = 'voice-entry.m4a') {
  const formData = new FormData();
  formData.append('file', {
    uri,
    name: fileName,
    type: 'audio/m4a',
  } as unknown as Blob);

  const response = await api.post<VoiceTranscriptionResponse>('/transcribe-voice', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });

  return response.data;
}

export async function getPatterns() {
  const response = await api.get<PatternsResponse>('/get-patterns');
  return response.data;
}

export async function getTriggerCorrelations() {
  const response = await api.get<TriggerCorrelationResponse>('/trigger-correlation');
  return response.data;
}

export async function getConditionRadar() {
  const response = await api.get<ConditionRadarResponse>('/condition-radar');
  return response.data;
}

export async function getSummary() {
  const response = await api.get<SummaryResponse>('/summary');
  return response.data;
}

export async function getAiAnalysis() {
  const response = await api.get<AiAnalysisResponse>('/analyze-symptoms');
  return response.data;
}

export async function getResearchPapers() {
  const response = await api.get<ResearchPapersResponse>('/research-papers');
  return response.data;
}

export function getReportUrl(language: 'en' | 'hi' = 'en') {
  return `${API_BASE_URL}/generate-report?language=${language}`;
}
