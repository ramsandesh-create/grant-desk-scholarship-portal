import { LANGUAGES } from '../data/languages';
import type {
  AppState,
  ChatMessage,
  CircularDriftAlert,
  CopilotPlanResponse,
  GeminiVoiceName,
  LanguageCode,
  OcrInspectionResult,
  QuarantineRecord,
  Scholarship,
  SourceSnapshot,
  StudentProfile,
  SubmittedApplication,
  TrustScoreBreakdown,
  TtlTier,
  VerificationDocument,
  VerificationStatus,
  ViewId,
  WebScholarshipSearchResult,
} from '../types/scholarship';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function translateViaAi(
  text: string,
  fromLang: LanguageCode | 'auto',
  toLang: LanguageCode,
): Promise<string> {
  const targetObj = LANGUAGES.find((l) => l.code === toLang);
  const data = await postJson<{ translatedText: string }>('/api/ai/translate', {
    text,
    fromLang,
    toLang,
    targetLanguageName: targetObj?.label || targetObj?.native || toLang,
  });
  return data.translatedText;
}

export async function searchWebScholarshipsViaAi(
  query: string,
  profile: StudentProfile,
): Promise<WebScholarshipSearchResult> {
  return postJson<WebScholarshipSearchResult>('/api/ai/scholarships', {
    query,
    profile,
  });
}

export async function generateDraftViaAi(
  profile: StudentProfile,
  scholarship: Scholarship,
  tone: AppState['draftTone'],
): Promise<string> {
  const data = await postJson<{ draftText: string }>('/api/ai/draft', {
    profile,
    scholarship,
    tone,
  });
  return data.draftText;
}

export async function sendChatViaAi(params: {
  message: string;
  history: ChatMessage[];
  profile: StudentProfile;
  selectedScholarship: Scholarship;
  scholarships: Scholarship[];
  documents: VerificationDocument[];
  portalLang: LanguageCode;
}): Promise<string> {
  const langObj = LANGUAGES.find((l) => l.code === params.portalLang);
  const data = await postJson<{ reply: string }>('/api/ai/chat', {
    ...params,
    portalLanguageName: langObj?.label || 'English',
  });
  return data.reply;
}

export async function analyzeDocumentViaAi(params: {
  fileName: string;
  mimeType?: string;
  base64Data?: string;
  plainTextContent?: string;
  applicantName: string;
}): Promise<OcrInspectionResult> {
  return postJson<OcrInspectionResult>('/api/ai/ocr', params);
}

export async function synthesizeSpeechViaAi(params: {
  text: string;
  langCode: LanguageCode;
  voiceName?: GeminiVoiceName;
  readingStyle?: string;
}): Promise<{ audioBase64: string; mimeType: string; voiceSource?: 'gemini' | 'fallback' }> {
  const langObj = LANGUAGES.find((l) => l.code === params.langCode);
  return postJson<{ audioBase64: string; mimeType: string; voiceSource?: 'gemini' | 'fallback' }>('/api/ai/tts', {
    text: params.text,
    langCode: params.langCode,
    languageName: langObj?.label || 'English',
    voiceName: params.voiceName || 'Kore',
    readingStyle: params.readingStyle || 'standard',
  });
}

export async function enrichNarrationViaAi(params: {
  text: string;
  langCode: LanguageCode;
  voiceName: GeminiVoiceName;
  readingStyle: string;
  interactiveNarration: boolean;
}): Promise<{ narratedText: string }> {
  const langObj = LANGUAGES.find((l) => l.code === params.langCode);
  return postJson<{ narratedText: string }>('/api/ai/narrate-script', {
    ...params,
    languageName: langObj?.label || 'English',
  });
}

export async function transcribeAudioViaAi(params: {
  audioBase64: string;
  mimeType: string;
  langCode: LanguageCode;
}): Promise<string> {
  const langObj = LANGUAGES.find((l) => l.code === params.langCode);
  const data = await postJson<{ transcript: string }>('/api/ai/stt', {
    audioBase64: params.audioBase64,
    mimeType: params.mimeType,
    languageName: langObj?.label || 'English',
  });
  return data.transcript;
}

export async function translateBatchViaAi(
  texts: string[],
  toLang: LanguageCode,
  targetLanguageName?: string,
): Promise<string[]> {
  const targetObj = LANGUAGES.find((l) => l.code === toLang);
  const data = await postJson<{ translations: string[] }>('/api/ai/translate-batch', {
    texts,
    toLang,
    targetLanguageName: targetLanguageName || targetObj?.label || toLang,
  });
  return Array.isArray(data.translations) ? data.translations : texts;
}

export async function sendCopilotCommandViaAi(params: {
  command: string;
  spokenHintLang: LanguageCode;
  activeView: ViewId;
  portalLang: LanguageCode;
  selectedScholarship: Scholarship;
  profile: StudentProfile;
  documentsSummary: string;
  screenContext?: unknown;
  routeRegistry: unknown[];
  fieldRegistry: unknown[];
  history: Array<{ sender: 'user' | 'copilot'; text: string }>;
}): Promise<CopilotPlanResponse> {
  return postJson<CopilotPlanResponse>('/api/ai/copilot', params);
}

export async function diagnoseIssueViaAi(params: {
  application?: SubmittedApplication;
  profile: StudentProfile;
  documents: VerificationDocument[];
  authChecks: AppState['authChecks'];
  portalRefInput: string;
  portalVerifiedCheck: boolean;
  portalLang: LanguageCode;
}): Promise<string> {
  const langObj = LANGUAGES.find((l) => l.code === params.portalLang);
  const data = await postJson<{ diagnosis: string }>('/api/ai/diagnose', {
    ...params,
    languageName: langObj?.label || 'English',
  });
  return data.diagnosis;
}

export async function scanOfferSafetyViaApi(params: {
  schemeName?: string;
  portalUrl?: string;
  description?: string;
  amountText?: string;
}): Promise<{
  isQuarantined: boolean;
  risk_score: number;
  triggered_flags: string[];
  reason: string;
  verification_status: VerificationStatus;
  verified_source_partner: string;
  trust_score: number;
  trust_breakdown: TrustScoreBreakdown;
  quarantineRecord: QuarantineRecord | null;
}> {
  return postJson('/api/security/scan-offer', params);
}

export async function detectCircularDriftViaApi(params: {
  old_snapshot: SourceSnapshot;
  new_snapshot: SourceSnapshot;
  scholarshipName: string;
}): Promise<{ driftDetected: boolean; alerts: CircularDriftAlert[] }> {
  return postJson('/api/security/detect-drift', params);
}

export async function runTtlAuditViaApi(
  listings: Array<{ id: string; name: string; portalUrl: string; deadline: string }>,
): Promise<{
  auditedCount: number;
  results: Array<{
    scholarship_id: string;
    name: string;
    portalUrl: string;
    reachable: boolean;
    httpStatus?: number;
    ttl_tier: TtlTier;
    actionTaken: 'Verified Confirmed' | 'Badge Revoked (Dead/Unreachable URL)';
  }>;
}> {
  return postJson('/api/security/run-ttl-audit', { listings });
}

export async function redactPiiViaServer(text: string): Promise<{
  redactedText: string;
  sha256_hash: string;
  encryptionStandard: string;
}> {
  return postJson('/api/security/redact-pii', { text });
}


