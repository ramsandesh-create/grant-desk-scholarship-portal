export type ViewId =
  | 'dashboard'
  | 'profile'
  | 'discover'
  | 'eligibility'
  | 'documents'
  | 'writer'
  | 'translator'
  | 'deadlines'
  | 'chat'
  | 'voice'
  | 'alerts'
  | 'review'
  | 'applications'
  | 'security';

export type LanguageCode =
  | 'en'
  | 'hi'
  | 'bn'
  | 'te'
  | 'mr'
  | 'ta'
  | 'ur'
  | 'gu'
  | 'kn'
  | 'ml'
  | 'or'
  | 'pa'
  | 'as'
  | 'mai'
  | 'bho'
  | 'ne'
  | 'sa'
  | 'sd'
  | 'kok'
  | 'doi'
  | 'mni'
  | 'es'
  | 'fr';

export interface LanguageOption {
  code: LanguageCode;
  bcp47: string;
  label: string;
  native: string;
  highlighted?: boolean;
}

export type ScholarshipStatus = 'Live' | 'Upcoming' | 'Updating';

export interface ScholarshipSourceLink {
  title: string;
  uri: string;
}

export type VerificationStatus = 'verified' | 'pending_audit' | 'quarantined';
export type TtlTier = '6h' | '24h' | '7d';

export interface TrustScoreBreakdown {
  domain_authenticity: number; // max 40
  snapshot_freshness: number; // max 30
  clean_audit_history: number; // max 20
  disbursement_reliability: number; // max 10
}

export interface SourceSnapshot {
  snapshot_id: string;
  scholarship_id: string;
  source_url: string;
  captured_at: string;
  sha256_hash: string;
  raw_text_excerpt: string;
  ttl_tier: TtlTier;
  next_refresh_at: string;
  last_audit_passed: boolean;
  deadline_at?: string;
  income_ceiling?: number;
  min_marks?: number;
  benefit_amount?: string;
  required_documents?: string[];
}

export interface CircularDriftAlert {
  id: string;
  scholarship_id: string;
  scholarship_name: string;
  field_changed: 'deadline_at' | 'income_ceiling' | 'min_marks' | 'benefit_amount' | 'required_documents';
  old_value: string;
  new_value: string;
  severity: 'high' | 'medium';
  summary: string;
  detected_at: string;
  acknowledged: boolean;
}

export interface QuarantineRecord {
  id: string;
  scheme_name: string;
  submitted_url: string;
  risk_score: number;
  triggered_flags: string[];
  quarantined_at: string;
  reason: string;
}

export interface DocumentVaultMeta {
  encryptionStandard: 'AES-256-GCM / TLS 1.3';
  piiRedacted: boolean;
  redactedPreview: string;
  expiryStatus: 'Valid FY' | 'Expiring Soon' | 'Expired / Needs Renewal';
  validUntil?: string;
  documentSha256: string;
}

export interface DocumentAccessLog {
  id: string;
  document_id: string;
  document_name: string;
  action: 'UPLOAD_ENCRYPTED' | 'OCR_PII_REDACTED' | 'VAULT_VIEW' | 'AI_PROMPT_REDACTED' | 'DOWNLOAD';
  actor: string;
  timestamp: string;
  integrityHash: string;
}

export type ApplicationLifecycleStage =
  | 'Not Started'
  | 'Docs Verified'
  | 'Submitted'
  | 'Institute Verified'
  | 'Disbursed'
  | 'Renewal Due';

export type OutcomeTagType =
  | 'Approved'
  | 'Rejected: Doc Expired'
  | 'Portal Down'
  | 'Delayed Disbursement';

export interface Scholarship {
  id: string;
  name: string;
  provider: string;
  amount: string;
  numericAmount: number;
  deadline: string;
  status: ScholarshipStatus;
  category: string;
  minScore: number;
  maxIncome: number;
  matchScore: number;
  portalUrl: string;
  portalLabel: string;
  description: string;
  verification_status: VerificationStatus;
  verified_source_partner?: string;
  trust_score?: number;
  trust_breakdown?: TrustScoreBreakdown;
  snapshot?: SourceSnapshot;
  exceptionTags?: string[];
  acceptedAlternatives?: string[];
  probableSources?: Record<string, string>;
  specificCriteria?: Array<{
    key: string;
    label: string;
    type: 'text' | 'select' | 'checkbox' | 'number';
    options?: string[];
    hint: string;
  }>;
  isWebResult?: boolean;
  sourceLinks?: ScholarshipSourceLink[];
}

export interface ExceptionCriteria {
  hasDisabilityUdid: boolean;
  disabilityPercent: number;
  hasBplOrRationCard: boolean;
  isSingleGirlChild: boolean;
  isFirstGenScholar: boolean;
  isMinorityCategory: boolean;
}

export interface StudentProfile {
  fullName: string;
  email: string;
  phone: string;
  course: string;
  institution: string;
  percentage: string;
  numericPercentage: number;
  income: string;
  numericIncome: number;
  category: string;
  state: string;
  achievements: string;
  careerGoals: string;
  exceptions: ExceptionCriteria;
  specificAnswers: Record<string, string>;
}

export type DocumentStatus = 'Verified' | 'Out of Checklist' | 'Invalid' | 'Sandbox Pending' | 'Alternative';

export interface StructuredOcrField {
  label: string;
  value: string;
  important: boolean;
}

export interface VerificationDocument {
  id: string;
  name: string;
  category: string;
  status: DocumentStatus;
  size: string;
  uploadedAt: string;
  showText: boolean;
  extractedText: string;
  structuredFields?: StructuredOcrField[];
  notice?: string;
  isAlternative?: boolean;
  alternativeReason?: string;
  alternativeProofNote?: string;
  qualityWarning?: string;
  previewDataUrl?: string;
  sandboxApproved?: boolean;
  vaultMeta?: DocumentVaultMeta;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
}

export interface AlertLog {
  id: string;
  date: string;
  scheduledFor?: string;
  language?: LanguageCode;
  channel: string;
  recipient: string;
  subject: string;
  message?: string;
  status: 'Delivered' | 'Scheduled';
}

export interface SubmittedApplication {
  id: string;
  scholarshipId: string;
  scholarshipName: string;
  submittedDate: string;
  portalRef: string;
  status: 'Submitted' | 'Under Review' | 'Approved' | 'Not Submitted' | 'Rejected';
  lifecycleStage?: ApplicationLifecycleStage;
  disbursedAmount?: string;
  renewalDate?: string;
  notes: string;
  rejectionReason?: string;
}

export interface PortalCredential {
  id: string;
  domain: string;
  portalName: string;
  username: string;
  password: string;
}

export interface AuthSession {
  isAuthenticated: boolean;
  userEmail: string;
  userName: string;
  authLang: LanguageCode;
  savedCredentials: PortalCredential[];
}

export interface UdidAssistState {
  udidStatus: 'None' | 'Applied' | 'Verified';
  udidNumber: string;
  disabilityType: string;
  disabilityPercentage: number;
  homeVisitRequested: boolean;
  districtHospital: string;
  preferredVisitDate: string;
  assistiveDevicesCost: number;
  screenReaderSoftwareCost: number;
  accessibleTransportCost: number;
  scribeAndAttendantCost: number;
}

export interface HelpdeskTicket {
  id: string;
  type: 'Live Query' | 'Site-Crash Step Handoff' | 'Stubborn Doc Upload';
  message: string;
  consentGranted: boolean;
  attachedDocName?: string;
  createdAt: string;
  status: 'Connected with Advisor' | 'Assigned to Specialist';
}

export interface AppState {
  activeView: ViewId;
  portalLang: LanguageCode;
  selectedScholarshipId: string;
  webScholarships: Scholarship[];
  profile: StudentProfile;
  documents: VerificationDocument[];
  sandboxDocuments: VerificationDocument[];
  checklist: Record<string, boolean>;
  draftTone: 'Formal Academic' | 'Impact-Focused' | 'Concise';
  draftText: string;
  draftTranslateLang: LanguageCode;
  translatedDraftText: string;
  draftReviewed: boolean;
  draftApproved: boolean;
  translatorFrom: LanguageCode | 'auto';
  translatorTo: LanguageCode;
  translatorSource: 'custom' | 'draft' | 'achievements' | 'summary';
  translatorInput: string;
  translatorOutput: string;
  reminders: Record<string, boolean>;
  chatAutoRead: boolean;
  chatMessages: ChatMessage[];
  voiceSpeakLang: LanguageCode;
  voiceTranscript: string;
  voiceSaveTarget: 'achievements' | 'careerGoals';
  voiceListenSource: 'draft' | 'translated' | 'summary' | 'custom';
  voiceListenLang: LanguageCode;
  voiceListenCustomText: string;
  alertTab: 'deadline' | 'status' | 'custom';
  alertSubject: string;
  alertMessage: string;
  alertScheduleDate: string;
  alertScheduleTime: string;
  alertLanguage: LanguageCode;
  alertEmailEnabled: boolean;
  alertSmsEnabled: boolean;
  alertHistory: AlertLog[];
  authChecks: {
    terms: boolean;
    accurate: boolean;
    authorize: boolean;
  };
  portalRefInput: string;
  portalStatusInput: SubmittedApplication['status'];
  portalNotesInput: string;
  portalVerifiedCheck: boolean;
  applications: SubmittedApplication[];
  deadlinesOverrides: Record<string, string>;
  authSession: AuthSession;
  udidAssist: UdidAssistState;
  helpdeskTickets: HelpdeskTicket[];
  driftAlerts: CircularDriftAlert[];
  quarantineRecords: QuarantineRecord[];
  documentAccessLogs: DocumentAccessLog[];
  outcomeTagCounts: Record<string, Record<OutcomeTagType, number>>;
  userOutcomeTags: Record<string, OutcomeTagType>;
  lastSavedAt: string;
}

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'info' | 'warning';
}

export type GeminiVoiceName =
  | 'Fenrir'
  | 'Charon'
  | 'Orus'
  | 'Puck'
  | 'Alnilam'
  | 'Enceladus'
  | 'Iapetus'
  | 'Rasalgethi'
  | 'Umbriel'
  | 'Kore'
  | 'Zephyr'
  | 'Aoede'
  | 'Leda'
  | 'Sulafat'
  | 'Autonoe'
  | 'Callirrhoe'
  | 'Despina'
  | 'Gacrux';

export type ReadingStyleId =
  | 'standard'
  | 'interactive_host'
  | 'campus_slang'
  | 'indian_mentor'
  | 'storyteller'
  | 'motivational';

export interface AudioStatusSnapshot {
  chunks: string[];
  currentIndex: number;
  isPlaying: boolean;
  isPaused: boolean;
  isLoading: boolean;
  rate: number;
  volume: number;
  muted: boolean;
  selectedVoiceURI: string;
  readingStyle: ReadingStyleId;
  interactiveNarration: boolean;
  currentLiveCaption: string;
  langBcp47: string;
  title: string;
  elapsedSec: number;
  totalEstSec: number;
  voices: Array<{ voiceURI: string; name: string; gender: 'Male' | 'Female'; lang: string }>;
}

export interface OcrInspectionResult {
  isReadable: boolean;
  detectedCategory:
    | 'Aadhaar'
    | 'Income Certificate'
    | 'Graduation Marksheets'
    | 'Admission Proof'
    | 'OUT_OF_CHECKLIST'
    | 'INVALID';
  extractedText: string;
  structuredFields: StructuredOcrField[];
  reason: string;
  qualityIssues?: string[];
  probableSource?: string;
}

export interface WebScholarshipSearchResult {
  scholarships: Scholarship[];
  quarantinedItems?: QuarantineRecord[];
  groundingLinks: ScholarshipSourceLink[];
}

export type CopilotFsmState =
  | 'IDLE'
  | 'LISTENING'
  | 'PROCESSING_INTENT'
  | 'EXPLAINING_STEP'
  | 'AWAITING_PRE_APPROVAL'
  | 'EXECUTING_VISUAL_ACTION'
  | 'AWAITING_POST_APPROVAL'
  | 'PAUSED'
  | 'STOPPED_MANUAL_HANDOFF'
  | 'TERMINATED_ROLLED_BACK';

export type CopilotToolAction =
  | 'navigate_to_route'
  | 'highlight_and_focus_element'
  | 'fill_form_field'
  | 'click_portal_button'
  | 'capture_camera_photo'
  | 'export_or_print_document'
  | 'speak_explanation_only';

export interface CopilotMicroStep {
  action: CopilotToolAction;
  targetView?: ViewId;
  targetSelector?: string;
  fieldSection?: 'profile' | 'review' | 'alert' | 'search' | 'draft';
  fieldKey?: string;
  fieldValue?: string;
  buttonActionId?: string;
  exportFormat?: 'pdf' | 'text' | 'print';
  cameraDocCategory?: string;
  explanation: string;
  preApprovalQuestion: string;
  postApprovalQuestion: string;
}

export interface CopilotPlanResponse {
  detectedLang: LanguageCode;
  intentType: 'direct_navigation' | 'intent_navigation' | 'task_execution' | 'conversation' | 'clarify';
  conversationalReply: string;
  planTitle: string;
  steps: CopilotMicroStep[];
}

export interface CopilotChatTurn {
  id: string;
  sender: 'user' | 'copilot';
  text: string;
  lang: LanguageCode;
}
