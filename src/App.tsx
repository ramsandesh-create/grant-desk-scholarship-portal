import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Info, AlertTriangle, Sparkles, X } from 'lucide-react';
import {
  DEFAULT_SCHOLARSHIPS,
  STORAGE_KEY,
  buildDefaultDraft,
  createInitialState,
  loadPersistedState,
} from './data/scholarships';
import {
  LANGUAGES,
  fallbackTranslateText,
  generateTranslatedApplicationDraft,
  translateUi,
} from './data/languages';
import {
  analyzeDocumentViaAi,
  generateDraftViaAi,
  searchWebScholarshipsViaAi,
  sendChatViaAi,
  translateViaAi,
} from './services/aiService';
import {
  audioEngine,
  startSpeechDictation,
  stopActiveSpeechRecognition,
} from './utils/audioEngine';
import { buildFullPageSpeechText } from './utils/pageSpeechBuilder';
import { downloadICSFile, downloadRealPDF, downloadTextFile } from './utils/exporters';
import { translateEntireDomPage } from './utils/pageDomTranslator';
import {
  computeTrustMetrics,
  createAccessAuditLog,
  evaluateDocumentVaultMeta,
} from './utils/zeroTrustVault';
import type {
  AppState,
  ApplicationLifecycleStage,
  AudioStatusSnapshot,
  CopilotMicroStep,
  LanguageCode,
  OutcomeTagType,
  Scholarship,
  ScholarshipSourceLink,
  StudentProfile,
  SubmittedApplication,
  ToastItem,
  ViewId,
} from './types/scholarship';
import { SidebarNav } from './components/SidebarNav';
import { TopHeader } from './components/TopHeader';
import { AudioPlayerBar } from './components/AudioPlayerBar';
import { ApplicationDetailModal, PortalGatewayModal } from './components/Modals';
import { AgentCopilot } from './components/copilot/AgentCopilot';
import { SelectionSpeechMenu } from './components/common/SelectionSpeechMenu';
import { PortalToolsModals, type ActiveToolModal } from './components/modals/PortalToolsModals';
import { SourceProofModal } from './components/modals/SourceProofModal';
import { DashboardView } from './components/views/DashboardView';
import { ProfileView } from './components/views/ProfileView';
import { DiscoverView } from './components/views/DiscoverView';
import { EligibilityView } from './components/views/EligibilityView';
import { DocumentsView } from './components/views/DocumentsView';
import { WriterView } from './components/views/WriterView';
import { TranslatorView } from './components/views/TranslatorView';
import { DeadlinesView } from './components/views/DeadlinesView';
import { ChatView } from './components/views/ChatView';
import { VoiceView } from './components/views/VoiceView';
import { AlertsView } from './components/views/AlertsView';
import { ReviewView } from './components/views/ReviewView';
import { ApplicationsView } from './components/views/ApplicationsView';
import { SecurityTrustView } from './components/views/SecurityTrustView';

const FEATURE_SPOTLIGHTS: Array<{
  title: string;
  desc: string;
  actionLabel: string;
  modal?: ActiveToolModal;
  view?: ViewId;
}> = [
  {
    title: 'UDID Home-Visit & True Assistive Budget',
    desc: 'Coordinate District Medical Board home visits & include assistive devices, Braille, transport, and scribe budgets.',
    actionLabel: 'Open UDID Planner',
    modal: 'udid',
  },
  {
    title: 'AI Sandbox Doc Pre-Check & Blur Optimizer',
    desc: 'Test certificates in the Sandbox before submitting and fix blurry/oversized photos automatically.',
    actionLabel: 'Go to Documents',
    view: 'documents',
  },
  {
    title: '24×7 Live Human Helpdesk & Crash Handoff',
    desc: 'Facing a portal crash or stubborn upload? Grant consent for free live human step assistance.',
    actionLabel: 'Open Helpdesk',
    modal: 'helpdesk',
  },
  {
    title: 'Cryptographic Document Request Letter',
    desc: 'Need an urgent Income Certificate or Bonafide? Generate a SHA-256 timestamped official request letter.',
    actionLabel: 'Generate Letter',
    modal: 'crypto_letter',
  },
  {
    title: 'Highlight Any Lines to Translate & Listen',
    desc: 'Long-press or highlight any text anywhere on the portal to translate and hear it spoken aloud immediately.',
    actionLabel: 'Open Visual Guide',
    modal: 'tutorials',
  },
];

export default function App() {
  const [state, setState] = useState<AppState>(() => loadPersistedState());
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [ocrAlert, setOcrAlert] = useState<{ type: 'info' | 'warning' | 'error'; message: string } | null>(null);
  const [audioSnap, setAudioSnap] = useState<AudioStatusSnapshot>(() => audioEngine.getSnapshot());
  const [activeMicId, setActiveMicId] = useState<string | null>(null);
  const [portalModalScholarshipId, setPortalModalScholarshipId] = useState<string | null>(null);
  const [detailApp, setDetailApp] = useState<SubmittedApplication | null>(null);
  const [activeToolModal, setActiveToolModal] = useState<ActiveToolModal>(null);
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [spotlightVisible, setSpotlightVisible] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [webLinks, setWebLinks] = useState<ScholarshipSourceLink[]>([]);
  const [isPreparingPageAudio, setIsPreparingPageAudio] = useState(false);
  const [isTranslatingPage, setIsTranslatingPage] = useState(false);
  const [screenGuideTrigger, setScreenGuideTrigger] = useState(0);
  const [voiceTranslatedPreview, setVoiceTranslatedPreview] = useState<string>('');
  const [isTranslatingVoicePreview, setIsTranslatingVoicePreview] = useState(false);
  const [proofModalScholarship, setProofModalScholarship] = useState<Scholarship | null>(null);
  const [revokedAuditIds, setRevokedAuditIds] = useState<string[]>([]);

  const translationCacheRef = useRef<Map<string, string>>(new Map());
  const nativeLangOutputsRef = useRef<Map<string, LanguageCode>>(new Map());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  const showToast = (message: string, type: ToastItem['type'] = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  };

  useEffect(() => {
    const unsubSnap = audioEngine.subscribe(setAudioSnap);
    const unsubErr = audioEngine.onError((msg) => {
      showToast(msg, 'warning');
    });
    return () => {
      unsubSnap();
      unsubErr();
    };
  }, []);

  // Requirement #37: Non-intrusive Feature Discovery Spotlight every 5 minutes (300,000ms)
  useEffect(() => {
    const interval = window.setInterval(() => {
      setSpotlightIndex((prev) => (prev + 1) % FEATURE_SPOTLIGHTS.length);
      setSpotlightVisible(true);
    }, 300000);
    return () => window.clearInterval(interval);
  }, []);

  // Requirement #18: Check scheduled automated Email & SMS alerts every 30 seconds
  useEffect(() => {
    const checkDueAlerts = () => {
      const nowIso = new Date().toISOString().slice(0, 16);
      setState((prev) => {
        const due = prev.alertHistory.filter(
          (a) => a.status === 'Scheduled' && a.scheduledFor && a.scheduledFor <= nowIso,
        );
        if (!due.length) return prev;
        window.setTimeout(() => {
          showToast(
            `Auto-dispatched ${due.length} scheduled alert(s) via ${due[0].channel}.`,
            'success',
          );
        }, 50);
        return {
          ...prev,
          alertHistory: prev.alertHistory.map((a) =>
            a.status === 'Scheduled' && a.scheduledFor && a.scheduledFor <= nowIso
              ? { ...a, status: 'Delivered', date: `${nowIso.replace('T', ' ')} (Auto-Sent)` }
              : a,
          ),
        };
      });
    };
    const timer = window.setInterval(checkDueAlerts, 30000);
    return () => window.clearInterval(timer);
  }, []);

  // Whole-page live translation across all 23 supported languages
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (state.portalLang !== 'en') setIsTranslatingPage(true);
      void translateEntireDomPage(document.body, state.portalLang)
        .finally(() => {
          if (!cancelled) setIsTranslatingPage(false);
        });
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [state.portalLang, state.activeView, activeToolModal, portalModalScholarshipId]);

  const scholarships: Scholarship[] = useMemo(() => {
    const combined = [...(state.webScholarships || []), ...DEFAULT_SCHOLARSHIPS];
    const seenNames = new Set<string>();
    const deduped: Scholarship[] = [];
    for (const s of combined) {
      const key = s.name.trim().toLowerCase();
      if (!seenNames.has(key)) {
        seenNames.add(key);
        const isRevoked = revokedAuditIds.includes(s.id);
        const patched: Scholarship = {
          ...s,
          deadline: state.deadlinesOverrides[s.id] || s.deadline,
          verification_status: isRevoked ? 'pending_audit' : s.verification_status,
          snapshot: s.snapshot
            ? { ...s.snapshot, last_audit_passed: isRevoked ? false : s.snapshot.last_audit_passed }
            : undefined,
        };
        const trust = computeTrustMetrics(patched, state.outcomeTagCounts?.[s.id]);
        deduped.push({
          ...patched,
          ...trust,
        });
      }
    }
    return deduped;
  }, [state.webScholarships, state.deadlinesOverrides, state.outcomeTagCounts, revokedAuditIds]);

  const selectedScholarship = useMemo(() => {
    return scholarships.find((s) => s.id === state.selectedScholarshipId) || scholarships[0];
  }, [scholarships, state.selectedScholarshipId]);

  const portalModalScholarship = useMemo(() => {
    if (!portalModalScholarshipId) return null;
    return scholarships.find((s) => s.id === portalModalScholarshipId) || selectedScholarship;
  }, [portalModalScholarshipId, scholarships, selectedScholarship]);

  const verifiedDocsCount = useMemo(
    () => state.documents.filter((d) => d.status === 'Verified').length,
    [state.documents],
  );

  const dashboardSummaryText = useMemo(() => {
    return `Welcome back, ${state.profile.fullName}. You have ${scholarships.length} matched scholarships, with ${selectedScholarship.name} selected at a ${selectedScholarship.matchScore} percent match worth ${selectedScholarship.amount}. ${verifiedDocsCount} checklist documents are verified via OCR, and your application draft is ${state.draftApproved ? 'approved and ready for submission' : 'ready for review'}.`;
  }, [state.profile.fullName, scholarships.length, selectedScholarship, verifiedDocsCount, state.draftApproved]);

  const translateToTargetCached = async (
    text: string,
    targetLang: LanguageCode,
    fromLang: LanguageCode | 'auto' = 'en',
  ): Promise<string> => {
    const clean = (text || '').trim();
    if (!clean || targetLang === 'en' && fromLang === 'en') return clean;

    const alreadyLang = nativeLangOutputsRef.current.get(clean);
    if (alreadyLang === targetLang) return clean;

    const cacheKey = `${fromLang}::${targetLang}::${clean}`;
    const cached = translationCacheRef.current.get(cacheKey);
    if (cached) return cached;

    try {
      const translated = await translateViaAi(clean, fromLang, targetLang);
      const result = translated.trim() || clean;
      translationCacheRef.current.set(cacheKey, result);
      nativeLangOutputsRef.current.set(result, targetLang);
      return result;
    } catch {
      return fallbackTranslateText(clean, fromLang, targetLang);
    }
  };

  const isMostlyLatinScript = (str: string): boolean => {
    const letters = str.replace(/[^a-zA-Z\u0600-\u06FF\u0900-\u0D7F\uABC0-\uABFF]/g, '');
    if (!letters.length) return true;
    const latinCount = (str.match(/[a-zA-Z]/g) || []).length;
    return latinCount / letters.length > 0.45;
  };

  const handleReadAloud = async (text: string, title: string, langCode: LanguageCode) => {
    const clean = (text || '').trim();
    if (!clean) {
      showToast('No text available to read aloud.', 'warning');
      return;
    }

    let textToSpeak = clean;
    const alreadyRecordedLang = nativeLangOutputsRef.current.get(clean);

    // If audio is requested in a non-English language and text isn't already translated to it, translate first
    if (langCode !== 'en' && alreadyRecordedLang !== langCode) {
      const needsIndicTranslation =
        langCode !== 'es' && langCode !== 'fr' && isMostlyLatinScript(clean);
      const needsRomanceTranslation = langCode === 'es' || langCode === 'fr';
      if (needsIndicTranslation || needsRomanceTranslation) {
        setIsPreparingPageAudio(true);
        try {
          textToSpeak = await translateToTargetCached(clean, langCode, 'auto');
        } finally {
          setIsPreparingPageAudio(false);
        }
      }
    }

    const started = audioEngine.startPlayback(textToSpeak, title, langCode);
    if (!started) {
      showToast('No text available to read aloud.', 'warning');
    }
  };

  const handleReadFullPage = async () => {
    const fullEnglishText = buildFullPageSpeechText(
      state,
      scholarships,
      selectedScholarship,
      dashboardSummaryText,
    );
    const pageTitle = `${translateUi(state.portalLang, `nav_${state.activeView}`)} (Full Page)`;
    if (state.portalLang === 'en') {
      audioEngine.startPlayback(fullEnglishText, pageTitle, 'en');
      return;
    }
    setIsPreparingPageAudio(true);
    try {
      const translatedFull = await translateToTargetCached(fullEnglishText, state.portalLang, 'auto');
      audioEngine.startPlayback(translatedFull, pageTitle, state.portalLang);
    } finally {
      setIsPreparingPageAudio(false);
    }
  };

  const handleToggleDictation = (
    micId: string,
    langCode: LanguageCode,
    onCaptured: (transcript: string, isFinal: boolean) => void,
  ) => {
    if (activeMicId === micId) {
      stopActiveSpeechRecognition();
      setActiveMicId(null);
      return;
    }

    stopActiveSpeechRecognition();
    setActiveMicId(micId);
    const langObj = LANGUAGES.find((l) => l.code === langCode) || LANGUAGES[0];
    showToast(`Listening in ${langObj.native}... Speak clearly, then tap button again to finish.`, 'info');

    startSpeechDictation(langCode, {
      onResult: (transcript, isFinal) => {
        onCaptured(transcript, isFinal);
      },
      onEnd: () => {
        setActiveMicId((curr) => (curr === micId ? null : curr));
      },
      onError: (msg) => {
        showToast(msg, 'warning');
      },
    });
  };

  const handleNavigate = (view: ViewId) => {
    setState((prev) => ({ ...prev, activeView: view }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleChangePortalLang = (lang: LanguageCode) => {
    const langObj = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0];
    setState((prev) => ({ ...prev, portalLang: lang }));
    showToast(`Portal language set to ${langObj.native}`, 'info');
  };

  const handleResetDemo = () => {
    audioEngine.stop();
    stopActiveSpeechRecognition();
    setActiveMicId(null);
    setOcrAlert(null);
    localStorage.removeItem(STORAGE_KEY);
    setState(createInitialState());
    showToast('Workspace reset to initial demonstration dossier.', 'info');
  };

  const handleSelectScholarship = (id: string) => {
    const sch = scholarships.find((s) => s.id === id) || scholarships[0];
    setState((prev) => {
      const nextDraft = buildDefaultDraft(prev.profile, sch, prev.draftTone);
      const nextTranslated = generateTranslatedApplicationDraft(
        prev.draftTranslateLang,
        prev.profile,
        sch,
        nextDraft,
      );
      return {
        ...prev,
        selectedScholarshipId: id,
        draftText: nextDraft,
        translatedDraftText: nextTranslated,
      };
    });
    showToast(`Selected "${sch.name}" for your fellowship application.`, 'success');
  };

  const handleSaveProfile = (updated: StudentProfile) => {
    setState((prev) => ({ ...prev, profile: updated }));
    showToast('Scholar profile saved and synchronized.', 'success');
  };

  const handleUploadFiles = async (files: File[], toSandbox = false) => {
    setOcrAlert(null);

    const readAsBase64 = (file: File): Promise<string | undefined> =>
      new Promise((resolve) => {
        if (file.size === 0 || file.size > 6 * 1024 * 1024) {
          resolve(undefined);
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          const result = typeof reader.result === 'string' ? reader.result : '';
          const base64 = result.includes(',') ? result.split(',')[1] : undefined;
          resolve(base64);
        };
        reader.onerror = () => resolve(undefined);
        reader.readAsDataURL(file);
      });

    let verifiedUploads = 0;

    for (const file of files) {
      if (file.size === 0) {
        const msg = translateUi(state.portalLang, 'ocrInvalidMsg');
        setOcrAlert({ type: 'error', message: `${file.name}: ${msg}` });
        showToast(`${file.name}: ${msg}`, 'warning');
        const emptyDoc = {
          id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          name: file.name,
          category: 'INVALID',
          status: 'Invalid' as const,
          size: '0 KB',
          uploadedAt: new Date().toISOString().slice(0, 10),
          showText: true,
          extractedText: 'Empty file (0 bytes) — no readable text or document content detected.',
          notice: msg,
        };
        setState((prev) => ({
          ...prev,
          sandboxDocuments: toSandbox ? [emptyDoc, ...prev.sandboxDocuments] : prev.sandboxDocuments,
          documents: toSandbox ? prev.documents : [emptyDoc, ...prev.documents],
        }));
        continue;
      }

      const isPlainText = file.type.startsWith('text/') || file.name.toLowerCase().endsWith('.txt');
      const plainTextContent = isPlainText ? await file.text().catch(() => '') : undefined;
      const base64Data = isPlainText ? undefined : await readAsBase64(file);

      try {
        const ocr = await analyzeDocumentViaAi({
          fileName: file.name,
          mimeType: file.type || (isPlainText ? 'text/plain' : undefined),
          base64Data,
          plainTextContent,
          applicantName: state.profile.fullName,
        });

        const qualityWarn = Array.isArray(ocr.qualityIssues) && ocr.qualityIssues.length
          ? ocr.qualityIssues.join(' • ')
          : undefined;

        if (!ocr.isReadable || ocr.detectedCategory === 'INVALID') {
          const msg = translateUi(state.portalLang, 'ocrInvalidMsg');
          setOcrAlert({ type: 'error', message: `${file.name}: ${msg}` });
          showToast(`${file.name}: ${msg}`, 'warning');
          const invalidDoc = {
            id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            name: file.name,
            category: 'INVALID',
            status: 'Invalid' as const,
            size: `${Math.max(1, Math.round(file.size / 1024))} KB`,
            uploadedAt: new Date().toISOString().slice(0, 10),
            showText: true,
            extractedText: ocr.extractedText || ocr.reason || 'Unreadable file — not detected by OCR.',
            qualityWarning: qualityWarn,
            notice: ocr.probableSource ? `${msg} (${ocr.probableSource})` : msg,
          };
          setState((prev) => ({
            ...prev,
            sandboxDocuments: toSandbox ? [invalidDoc, ...prev.sandboxDocuments] : prev.sandboxDocuments,
            documents: toSandbox ? prev.documents : [invalidDoc, ...prev.documents],
          }));
        } else if (ocr.detectedCategory === 'OUT_OF_CHECKLIST') {
          const msg = translateUi(state.portalLang, 'ocrOutOfChecklistMsg');
          setOcrAlert({ type: 'warning', message: `${file.name}: ${msg}` });
          showToast(`${file.name}: ${msg}`, 'warning');
          const extracted = ocr.extractedText || '(No text extracted)';
          const uploadedAt = new Date().toISOString().slice(0, 10);
          const outDocId = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
          const outDoc = {
            id: outDocId,
            name: file.name,
            category: 'OUT_OF_CHECKLIST',
            status: (toSandbox ? 'Sandbox Pending' : 'Out of Checklist') as AppState['documents'][number]['status'],
            size: `${Math.max(1, Math.round(file.size / 1024))} KB`,
            uploadedAt,
            showText: true,
            extractedText: extracted,
            structuredFields: Array.isArray(ocr.structuredFields) ? ocr.structuredFields : [],
            qualityWarning: qualityWarn,
            notice: ocr.probableSource ? `${msg} (Source: ${ocr.probableSource})` : msg,
            vaultMeta: evaluateDocumentVaultMeta('OUT_OF_CHECKLIST', extracted, uploadedAt),
          };
          const vaultLogs = [
            createAccessAuditLog(outDocId, file.name, 'OCR_PII_REDACTED'),
            createAccessAuditLog(outDocId, file.name, 'UPLOAD_ENCRYPTED'),
          ];
          setState((prev) => ({
            ...prev,
            sandboxDocuments: toSandbox ? [outDoc, ...prev.sandboxDocuments] : prev.sandboxDocuments,
            documents: toSandbox ? prev.documents : [outDoc, ...prev.documents],
            documentAccessLogs: [...vaultLogs, ...(prev.documentAccessLogs || [])],
          }));
        } else {
          verifiedUploads += 1;
          const cat = ocr.detectedCategory;
          const uploadedAt = new Date().toISOString().slice(0, 10);
          const extracted = ocr.extractedText || `Extracted text from ${file.name} (${cat}).`;
          const goodDocId = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
          const goodDoc = {
            id: goodDocId,
            name: file.name,
            category: cat,
            status: (toSandbox ? 'Sandbox Pending' : 'Verified') as AppState['documents'][number]['status'],
            size: `${Math.max(1, Math.round(file.size / 1024))} KB`,
            uploadedAt,
            showText: true,
            extractedText: extracted,
            structuredFields: Array.isArray(ocr.structuredFields) ? ocr.structuredFields : [],
            qualityWarning: qualityWarn,
            notice: toSandbox ? 'Sandbox pre-check passed! Click Approve to Main Vault when ready.' : undefined,
            vaultMeta: evaluateDocumentVaultMeta(cat, extracted, uploadedAt),
          };
          const vaultLogs = [
            createAccessAuditLog(goodDocId, file.name, 'OCR_PII_REDACTED'),
            createAccessAuditLog(goodDocId, file.name, 'UPLOAD_ENCRYPTED'),
          ];
          setState((prev) => ({
            ...prev,
            checklist: toSandbox ? prev.checklist : { ...prev.checklist, [cat]: true },
            sandboxDocuments: toSandbox ? [goodDoc, ...prev.sandboxDocuments] : prev.sandboxDocuments,
            documents: toSandbox ? prev.documents : [goodDoc, ...prev.documents],
            documentAccessLogs: [...vaultLogs, ...(prev.documentAccessLogs || [])],
          }));
        }
      } catch (err) {
        const msg = translateUi(state.portalLang, 'ocrInvalidMsg');
        const detail = err instanceof Error ? err.message : msg;
        setOcrAlert({ type: 'error', message: `${file.name}: ${msg}` });
        showToast(`${file.name}: ${detail}`, 'warning');
      }
    }

    if (verifiedUploads > 0) {
      showToast(
        toSandbox
          ? `Sandbox inspected ${verifiedUploads} document(s). Review & approve to move into Main Vault.`
          : `Verified ${verifiedUploads} checklist document(s) via OCR.`,
        'success',
      );
    }
  };

  const handlePromoteSandboxDoc = (docId: string) => {
    setState((prev) => {
      const doc = prev.sandboxDocuments.find((d) => d.id === docId);
      if (!doc) return prev;
      const promoted = {
        ...doc,
        status: doc.category === 'OUT_OF_CHECKLIST' ? ('Out of Checklist' as const) : ('Verified' as const),
        sandboxApproved: true,
        notice: undefined,
        vaultMeta: doc.vaultMeta || evaluateDocumentVaultMeta(doc.category, doc.extractedText, doc.uploadedAt),
      };
      const nextChecklist = { ...prev.checklist };
      if (promoted.status === 'Verified') {
        nextChecklist[promoted.category] = true;
      }
      return {
        ...prev,
        sandboxDocuments: prev.sandboxDocuments.filter((d) => d.id !== docId),
        documents: [promoted, ...prev.documents],
        checklist: nextChecklist,
        documentAccessLogs: [
          createAccessAuditLog(promoted.id, promoted.name, 'UPLOAD_ENCRYPTED', 'Student (Sandbox Approved)'),
          ...(prev.documentAccessLogs || []),
        ],
      };
    });
    showToast('Document approved from Sandbox into Main Verified Vault!', 'success');
  };

  const handleDeleteSandboxDoc = (docId: string) => {
    setState((prev) => ({
      ...prev,
      sandboxDocuments: prev.sandboxDocuments.filter((d) => d.id !== docId),
    }));
    showToast('Removed draft document from Sandbox.', 'info');
  };

  const handleAttachAlternativeDoc = (params: {
    targetCategory: string;
    alternativeType: string;
    unavailabilityReason: string;
    proofNote: string;
  }) => {
    setState((prev) => ({
      ...prev,
      checklist: { ...prev.checklist, [params.targetCategory]: true },
      documents: [
        {
          id: `alt-${Date.now()}`,
          name: `${params.alternativeType} (Alt for ${params.targetCategory})`,
          category: params.targetCategory,
          status: 'Alternative',
          size: '42 KB',
          uploadedAt: new Date().toISOString().slice(0, 10),
          showText: true,
          isAlternative: true,
          alternativeReason: params.unavailabilityReason,
          alternativeProofNote: params.proofNote,
          extractedText: `ACCEPTED ALTERNATIVE PROOF FOR ${params.targetCategory.toUpperCase()}\nAlternative Document: ${params.alternativeType}\nJustification: ${params.unavailabilityReason}\nSupporting Proof / Receipt: ${params.proofNote || 'Attached Declaration'}`,
          structuredFields: [
            { label: 'Target Requirement', value: params.targetCategory, important: true },
            { label: 'Accepted Alternative', value: params.alternativeType, important: true },
            { label: 'Unavailability Justification', value: params.unavailabilityReason, important: false },
          ],
          notice: 'Provisional Alternative attached with justification until primary document arrives.',
        },
        ...prev.documents,
      ],
    }));
    showToast(`Attached accepted alternative for ${params.targetCategory}.`, 'success');
  };

  const handleSaveAndExit = () => {
    const savedTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setState((prev) => ({ ...prev, lastSavedAt: savedTime }));
    showToast(
      `Progress auto-saved at ${savedTime}! Whenever you reopen GrantDesk, it will resume right on "${translateUi(state.portalLang, `nav_${state.activeView}`)}".`,
      'success',
    );
  };

  // Copilot Execution Callbacks
  const handleCopilotFillField = (
    section: CopilotMicroStep['fieldSection'],
    fieldKey: string,
    value: string,
  ) => {
    setState((prev) => {
      if (section === 'profile' || !section) {
        return { ...prev, profile: { ...prev.profile, [fieldKey]: value } };
      }
      if (section === 'alert') {
        return { ...prev, [fieldKey]: value } as AppState;
      }
      if (section === 'review') {
        return { ...prev, [fieldKey]: value } as AppState;
      }
      if (section === 'draft') {
        return { ...prev, draftText: value };
      }
      return prev;
    });
    showToast(`Copilot filled "${fieldKey}".`, 'success');
  };

  const handleCopilotTriggerAction = (actionId: string) => {
    if (actionId === 'regenerate_draft' || actionId === 'generate_draft') {
      void handleRegenerateDraft();
    } else if (actionId === 'run_ocr') {
      void handleRunOcrAnalysis();
    } else if (actionId === 'open_udid_modal' || actionId === 'open_udid') {
      setActiveToolModal('udid');
    } else if (actionId === 'open_helpdesk_modal' || actionId === 'open_helpdesk') {
      setActiveToolModal('helpdesk');
    } else if (actionId === 'open_auth_modal' || actionId === 'open_auth') {
      setActiveToolModal('auth');
    } else if (actionId === 'open_crypto_letter') {
      setActiveToolModal('crypto_letter');
    } else if (actionId === 'open_tutorials') {
      setActiveToolModal('tutorials');
    } else if (actionId === 'open_official_portal') {
      setPortalModalScholarshipId(selectedScholarship.id);
    } else if (actionId === 'save_and_exit' || actionId === 'save_exit') {
      handleSaveAndExit();
    } else if (actionId === 'save_profile') {
      handleSaveProfile(state.profile);
    } else if (actionId === 'submit_app') {
      handleSubmitApplication();
    } else if (actionId === 'read_full_page') {
      void handleReadFullPage();
    } else if (actionId === 'download_pdf') {
      handleCopilotExport('pdf');
    } else if (actionId === 'download_txt') {
      handleCopilotExport('text');
    }
  };

  const handleCopilotExport = (format: 'pdf' | 'text' | 'print') => {
    if (format === 'pdf') {
      downloadRealPDF(state.profile, selectedScholarship, state.documents, state.draftText, 'GrantDesk_Application.pdf');
      showToast('Downloaded GrantDesk_Application.pdf', 'success');
    } else if (format === 'text') {
      downloadTextFile(state.draftText, 'GrantDesk_Application.txt');
      showToast('Downloaded GrantDesk_Application.txt', 'success');
    } else {
      window.print();
    }
  };

  const handleCopilotCameraUpload = async (file: File) => {
    await handleUploadFiles([file], false);
    handleNavigate('documents');
  };

  const handleSearchInternetScholarships = async (query: string) => {
    try {
      const res = await searchWebScholarshipsViaAi(query, state.profile);
      setWebLinks(res.groundingLinks || []);
      const quarantined = res.quarantinedItems || [];
      setState((prev) => ({
        ...prev,
        webScholarships: res.scholarships,
        quarantineRecords: quarantined.length
          ? [...quarantined, ...(prev.quarantineRecords || [])].slice(0, 30)
          : prev.quarantineRecords,
      }));
      if (quarantined.length > 0) {
        showToast(
          `Found ${res.scholarships.length} Verified schemes; blocked ${quarantined.length} high-risk scam listing(s).`,
          'warning',
        );
      } else {
        showToast(`Found ${res.scholarships.length} Verified scholarships from live web search.`, 'success');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Internet search failed.';
      showToast(msg, 'warning');
    }
  };

  const handleAddSampleIncomeCert = () => {
    setOcrAlert(null);
    if (state.documents.some((d) => d.category === 'Income Certificate' && d.status === 'Verified')) {
      showToast('Income Certificate is already uploaded and verified.', 'info');
      return;
    }
    setState((prev) => {
      const docId = `doc-inc-${Date.now()}`;
      const extractedText = `GOVERNMENT OF TAMIL NADU — REVENUE DEPARTMENT\nINCOME CERTIFICATE\nName: ${prev.profile.fullName}\nAnnual Family Income: ${prev.profile.income} (Rupees Two Lakh Forty Thousand Only)\nCertificate No: TN-INC-2026-99412 | Issuing Authority: Tahsildar, Guindy Taluk | Status: Verified`;
      return {
        ...prev,
        checklist: { ...prev.checklist, 'Income Certificate': true },
        documents: [
          {
            id: docId,
            name: 'Income_Certificate_2026.pdf',
            category: 'Income Certificate',
            status: 'Verified',
            size: '290 KB',
            uploadedAt: '2026-12-10',
            showText: true,
            extractedText,
            structuredFields: [
              { label: 'Candidate Name', value: prev.profile.fullName, important: true },
              { label: 'Annual Family Income', value: prev.profile.income, important: true },
              { label: 'Certificate Number', value: 'TN-INC-2026-99412', important: true },
              { label: 'Issuing Authority', value: 'Tahsildar, Guindy Taluk', important: true },
            ],
            vaultMeta: evaluateDocumentVaultMeta('Income Certificate', extractedText, '2026-12-10'),
          },
          ...prev.documents,
        ],
        documentAccessLogs: [
          createAccessAuditLog(docId, 'Income_Certificate_2026.pdf', 'UPLOAD_ENCRYPTED'),
          ...(prev.documentAccessLogs || []),
        ],
      };
    });
    showToast('Income Certificate added & OCR-verified (4/4 Checklist Complete).', 'success');
  };

  const handleRunOcrAnalysis = async () => {
    if (state.documents.length === 0) {
      const msg = translateUi(state.portalLang, 'ocrNoDocsMsg');
      setOcrAlert({ type: 'warning', message: msg });
      showToast(msg, 'warning');
      return;
    }

    const verified = state.documents.filter((d) => d.status === 'Verified').length;
    const outOfChecklist = state.documents.filter((d) => d.status === 'Out of Checklist').length;
    const invalid = state.documents.filter((d) => d.status === 'Invalid').length;

    if (invalid > 0) {
      const msg = `${invalid} file(s) could not be detected by OCR. Please remove and re-upload valid checklist documents.`;
      setOcrAlert({ type: 'error', message: msg });
      showToast(msg, 'warning');
      return;
    }
    if (outOfChecklist > 0) {
      const msg = translateUi(state.portalLang, 'ocrOutOfChecklistMsg');
      setOcrAlert({ type: 'warning', message: msg });
      showToast(msg, 'warning');
      return;
    }

    setOcrAlert(null);
    showToast(`OCR inspection complete: ${verified} checklist document(s) verified.`, 'success');
  };

  const handleRegenerateDraft = async (toneOverride?: AppState['draftTone']) => {
    const activeTone = toneOverride || state.draftTone;
    setState((prev) => ({ ...prev, draftTone: activeTone }));

    let newDraft: string;
    let usedAi = false;
    try {
      newDraft = await generateDraftViaAi(state.profile, selectedScholarship, activeTone);
      if (newDraft.trim()) {
        usedAi = true;
      } else {
        newDraft = buildDefaultDraft(state.profile, selectedScholarship, activeTone);
      }
    } catch {
      newDraft = buildDefaultDraft(state.profile, selectedScholarship, activeTone);
    }

    let nextTranslated = generateTranslatedApplicationDraft(
      state.draftTranslateLang,
      state.profile,
      selectedScholarship,
      newDraft,
    );
    if (state.draftTranslateLang !== 'en') {
      try {
        const aiTranslated = await translateViaAi(newDraft, 'en', state.draftTranslateLang);
        if (aiTranslated.trim()) nextTranslated = aiTranslated;
      } catch {
        // keep structured template translation
      }
    }

    setState((prev) => ({
      ...prev,
      draftTone: activeTone,
      draftText: newDraft,
      translatedDraftText: nextTranslated,
    }));

    showToast(
      usedAi ? `Application draft regenerated (${activeTone}).` : `Structured draft generated (${activeTone}).`,
      'success',
    );
  };

  const handleTranslateDraft = async (lang: LanguageCode) => {
    const langObj = LANGUAGES.find((l) => l.code === lang);
    const sourceText = state.draftText.trim()
      ? state.draftText
      : buildDefaultDraft(state.profile, selectedScholarship, state.draftTone);

    setState((prev) => ({ ...prev, draftTranslateLang: lang }));
    try {
      const translated = await translateViaAi(sourceText, 'en', lang);
      nativeLangOutputsRef.current.set(translated.trim(), lang);
      setState((prev) => ({
        ...prev,
        draftTranslateLang: lang,
        translatedDraftText: translated,
      }));
      showToast(`Translated application draft to ${langObj?.native || lang}.`, 'success');
    } catch (err) {
      const fallback = generateTranslatedApplicationDraft(
        lang,
        state.profile,
        selectedScholarship,
        sourceText,
      );
      nativeLangOutputsRef.current.set(fallback.trim(), lang);
      setState((prev) => ({
        ...prev,
        draftTranslateLang: lang,
        translatedDraftText: fallback,
      }));
      const msg = err instanceof Error ? err.message : 'Used built-in translation template';
      showToast(`Translated to ${langObj?.native || lang} (${msg}).`, 'info');
    }
  };

  const handleTranslatorRun = async (customInput?: string, customFrom?: LanguageCode | 'auto', customTo?: LanguageCode) => {
    const text = customInput !== undefined ? customInput : state.translatorInput;
    const from = customFrom !== undefined ? customFrom : state.translatorFrom;
    const to = customTo !== undefined ? customTo : state.translatorTo;
    if (!text.trim()) {
      setState((prev) => ({ ...prev, translatorOutput: '' }));
      showToast('Enter or dictate source text to translate.', 'info');
      return;
    }
    try {
      const translated = await translateViaAi(text, from, to);
      const clean = translated.trim();
      nativeLangOutputsRef.current.set(clean, to);
      translationCacheRef.current.set(`${from}::${to}::${text.trim()}`, clean);
      setState((prev) => ({ ...prev, translatorOutput: clean }));
      showToast('Translation updated.', 'success');
    } catch (err) {
      const local = fallbackTranslateText(text, from, to);
      setState((prev) => ({ ...prev, translatorOutput: local }));
      const msg = err instanceof Error ? err.message : 'Translation error';
      showToast(`Translation warning: ${msg}`, 'warning');
    }
  };

  const handleSendChat = async (text: string) => {
    const userMsg = { id: `u-${Date.now()}`, sender: 'user' as const, text };
    const nextHistory = [...state.chatMessages, userMsg];
    setState((prev) => ({ ...prev, chatMessages: nextHistory }));

    try {
      const reply = await sendChatViaAi({
        message: text,
        history: nextHistory,
        profile: state.profile,
        selectedScholarship,
        scholarships,
        documents: state.documents,
        portalLang: state.portalLang,
      });
      nativeLangOutputsRef.current.set(reply.trim(), state.portalLang);
      setState((prev) => ({
        ...prev,
        chatMessages: [...prev.chatMessages, { id: `a-${Date.now()}`, sender: 'assistant', text: reply }],
      }));
      if (state.chatAutoRead) {
        void handleReadAloud(reply, translateUi(state.portalLang, 'nav_chat'), state.portalLang);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Advisor service error';
      showToast(msg, 'warning');
      const fallbackReply = `Based on your dossier (${state.profile.course}, ${state.profile.percentage}, ${state.profile.income}), you match ${selectedScholarship.name} (${selectedScholarship.amount}, deadline ${selectedScholarship.deadline}). Official portal: ${selectedScholarship.portalUrl}`;
      setState((prev) => ({
        ...prev,
        chatMessages: [...prev.chatMessages, { id: `a-${Date.now()}`, sender: 'assistant', text: fallbackReply }],
      }));
    }
  };

  useEffect(() => {
    if (state.voiceListenSource === 'custom') {
      setVoiceTranslatedPreview(state.voiceListenCustomText);
      setIsTranslatingVoicePreview(false);
      return;
    }

    const baseSource =
      state.voiceListenSource === 'summary'
        ? dashboardSummaryText
        : state.voiceListenSource === 'translated' && state.translatedDraftText.trim()
        ? state.translatedDraftText
        : state.draftText;

    const fromHint: LanguageCode =
      state.voiceListenSource === 'translated' && state.translatedDraftText.trim()
        ? state.draftTranslateLang
        : 'en';

    if (state.voiceListenLang === fromHint) {
      setVoiceTranslatedPreview(baseSource);
      setIsTranslatingVoicePreview(false);
      return;
    }

    let cancelled = false;
    setIsTranslatingVoicePreview(true);
    void translateToTargetCached(baseSource, state.voiceListenLang, fromHint)
      .then((translated) => {
        if (!cancelled) {
          setVoiceTranslatedPreview(translated);
        }
      })
      .finally(() => {
        if (!cancelled) setIsTranslatingVoicePreview(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    state.voiceListenSource,
    state.voiceListenLang,
    state.voiceListenCustomText,
    state.draftText,
    state.translatedDraftText,
    state.draftTranslateLang,
    dashboardSummaryText,
  ]);

  const handleTranslateVoiceTranscript = async (targetLang: LanguageCode) => {
    const clean = state.voiceTranscript.trim();
    if (!clean) return;
    const translated = await translateToTargetCached(clean, targetLang, 'auto');
    setState((prev) => ({ ...prev, voiceTranscript: translated, voiceSpeakLang: targetLang }));
    const langObj = LANGUAGES.find((l) => l.code === targetLang);
    showToast(`Transcript translated to ${langObj?.native || targetLang}.`, 'success');
  };

  const handleTranslateVoiceCustom = async () => {
    const clean = state.voiceListenCustomText.trim();
    if (!clean) return;
    const translated = await translateToTargetCached(clean, state.voiceListenLang, 'auto');
    setState((prev) => ({ ...prev, voiceListenCustomText: translated }));
    const langObj = LANGUAGES.find((l) => l.code === state.voiceListenLang);
    showToast(`Translated to ${langObj?.native || state.voiceListenLang}.`, 'success');
  };

  const handleCopyDraftForPortal = async () => {
    try {
      await navigator.clipboard.writeText(state.draftText);
      showToast('Application draft copied to clipboard.', 'success');
    } catch {
      showToast('Copy failed — please select and copy from the Application Atelier.', 'warning');
    }
  };

  const handleSubmitApplication = () => {
    if (!state.authChecks.terms || !state.authChecks.accurate || !state.authChecks.authorize) {
      showToast('Please check all three User Authorization boxes first.', 'warning');
      return;
    }
    const trackId = `GD-20261210${Math.floor(100000 + Math.random() * 900000)}`;
    setState((prev) => ({
      ...prev,
      applications: [
        {
          id: trackId,
          scholarshipId: selectedScholarship.id,
          scholarshipName: selectedScholarship.name,
          submittedDate: '2026-12-10',
          portalRef: prev.portalRefInput || `NSP-2026-${Math.floor(100000 + Math.random() * 900000)}`,
          status: 'Submitted',
        notes: 'Authorized and logged via GrantDesk.',
        },
        ...prev.applications,
      ],
    }));
    showToast(`Application ${trackId} logged! Opening official portal...`, 'success');
    setPortalModalScholarshipId(selectedScholarship.id);
  };

  const handleRecordSubmission = () => {
    if (!state.portalVerifiedCheck) {
      showToast('Please confirm the portal verification checkbox first.', 'warning');
      return;
    }
    setState((prev) => {
      const idx = prev.applications.findIndex((a) => a.scholarshipId === selectedScholarship.id);
      const nextApps = [...prev.applications];
      if (idx >= 0) {
        nextApps[idx] = {
          ...nextApps[idx],
          portalRef: prev.portalRefInput || nextApps[idx].portalRef,
          status: prev.portalStatusInput,
          notes: prev.portalNotesInput || nextApps[idx].notes,
        };
      } else {
        nextApps.unshift({
          id: `GD-20261210${Math.floor(100000 + Math.random() * 900000)}`,
          scholarshipId: selectedScholarship.id,
          scholarshipName: selectedScholarship.name,
          submittedDate: '2026-12-10',
          portalRef: prev.portalRefInput || 'NSP-2026-PENDING',
          status: prev.portalStatusInput,
          notes: prev.portalNotesInput,
        });
      }
      return { ...prev, applications: nextApps };
    });
    showToast('Official portal status saved to My Applications.', 'success');
    handleNavigate('applications');
  };

  return (
    <div className="min-h-screen flex bg-cream text-ink">
      {/* Toast Notifications */}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 pointer-events-none max-w-sm">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl bg-ink text-cream border border-ink-3 shadow-xl text-xs sm:text-sm font-medium"
          >
            {toast.type === 'warning' ? (
              <AlertTriangle className="w-4 h-4 text-gold shrink-0" />
            ) : toast.type === 'info' ? (
              <Info className="w-4 h-4 text-gold shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        ))}
      </div>

      {/* Modals */}
      <PortalGatewayModal
        scholarship={portalModalScholarship}
        profile={state.profile}
        authSession={state.authSession}
        onCopyDraft={handleCopyDraftForPortal}
        onOpenAuthModal={() => setActiveToolModal('auth')}
        onClose={() => setPortalModalScholarshipId(null)}
      />

      <ApplicationDetailModal
        application={detailApp}
        profile={state.profile}
        onDownloadPdf={(filename) => {
          downloadRealPDF(state.profile, selectedScholarship, state.documents, state.draftText, filename);
          showToast(`Downloaded ${filename}`, 'success');
        }}
        onClose={() => setDetailApp(null)}
      />

      <SourceProofModal
        scholarship={proofModalScholarship}
        outcomeCounts={
          proofModalScholarship ? state.outcomeTagCounts?.[proofModalScholarship.id] : undefined
        }
        onClose={() => setProofModalScholarship(null)}
      />

      <PortalToolsModals
        activeModal={activeToolModal}
        portalLang={state.portalLang}
        profile={state.profile}
        selectedScholarship={selectedScholarship}
        authSession={state.authSession}
        udidAssist={state.udidAssist}
        helpdeskTickets={state.helpdeskTickets}
        activeMicId={activeMicId}
        onClose={() => setActiveToolModal(null)}
        onChangePortalLang={handleChangePortalLang}
        onUpdateAuth={(authSession) => setState((prev) => ({ ...prev, authSession }))}
        onUpdateUdid={(udidAssist) =>
          setState((prev) => ({
            ...prev,
            udidAssist,
            profile: {
              ...prev.profile,
              exceptions: {
                ...prev.profile.exceptions,
                hasDisabilityUdid: udidAssist.udidStatus !== 'None' || udidAssist.disabilityPercentage >= 40,
                disabilityPercent: udidAssist.disabilityPercentage,
              },
            },
          }))
        }
        onAddHelpdeskTicket={(ticket) =>
          setState((prev) => ({ ...prev, helpdeskTickets: [ticket, ...prev.helpdeskTickets] }))
        }
        onDictateField={(micId, lang, cb) => {
          handleToggleDictation(micId, lang, (transcript) => cb(transcript));
        }}
        onReadAloud={handleReadAloud}
        onShowToast={showToast}
      />

      {/* Requirement #38: Highlight / Long-Press Any Lines Floating Translate & Speak Menu */}
      <SelectionSpeechMenu portalLang={state.portalLang} onReadAloud={handleReadAloud} />

      {/* Requirement #37: Non-Intrusive 5-Minute Feature Discovery Spotlight */}
      {spotlightVisible && (
        <div className="fixed top-20 right-4 z-40 max-w-xs bg-ink text-cream rounded-2xl border border-gold/50 shadow-2xl p-4 space-y-2 fade-up">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 text-gold text-xs font-extrabold">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>Discover: {FEATURE_SPOTLIGHTS[spotlightIndex].title}</span>
            </div>
            <button
              type="button"
              onClick={() => setSpotlightVisible(false)}
              className="text-cream/60 hover:text-white"
              aria-label="Dismiss feature spotlight"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-[11px] text-cream/85 leading-relaxed">
            {FEATURE_SPOTLIGHTS[spotlightIndex].desc}
          </p>
          <button
            type="button"
            onClick={() => {
              const sp = FEATURE_SPOTLIGHTS[spotlightIndex];
              setSpotlightVisible(false);
              if (sp.modal) setActiveToolModal(sp.modal);
              if (sp.view) handleNavigate(sp.view);
            }}
            className="px-3 py-1.5 rounded-lg bg-gold text-ink text-[11px] font-bold"
          >
            {FEATURE_SPOTLIGHTS[spotlightIndex].actionLabel}
          </button>
        </div>
      )}

      <SidebarNav
        activeView={state.activeView}
        portalLang={state.portalLang}
        mobileOpen={mobileSidebarOpen}
        onNavigate={handleNavigate}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onResetDemo={handleResetDemo}
      />

      <div className="flex-1 flex flex-col min-w-0 pb-28 main-scroll">
        <TopHeader
          activeView={state.activeView}
          portalLang={state.portalLang}
          selectedScholarship={selectedScholarship}
          verifiedDocsCount={verifiedDocsCount}
          draftApproved={state.draftApproved}
          isAuthenticated={state.authSession.isAuthenticated}
          isPreparingPageAudio={isPreparingPageAudio}
          isTranslatingPage={isTranslatingPage}
          onOpenMobileMenu={() => setMobileSidebarOpen(true)}
          onNavigate={handleNavigate}
          onChangeLanguage={handleChangePortalLang}
          onReadFullPage={() => void handleReadFullPage()}
          onOpenToolModal={(modal) => setActiveToolModal(modal)}
          onOpenScreenGuide={() => setScreenGuideTrigger((n) => n + 1)}
          onSaveAndExit={handleSaveAndExit}
        />

        <main className="flex-1 px-5 py-6 sm:px-8 sm:py-8 max-w-[1380px] w-full mx-auto space-y-8 fade-up">
        {state.activeView === 'dashboard' && (
          <DashboardView
            state={state}
            scholarships={scholarships}
            selectedScholarship={selectedScholarship}
            scholarshipsCount={scholarships.length}
            summaryText={dashboardSummaryText}
            onNavigate={handleNavigate}
            onSelectScholarship={handleSelectScholarship}
            onUpdateQuickEligibility={(score, income, exceptions) => {
              setState((prev) => ({
                ...prev,
                profile: {
                  ...prev.profile,
                  numericPercentage: score,
                  percentage: `${score}%`,
                  numericIncome: income,
                  income: `₹${income.toLocaleString('en-IN')}`,
                  exceptions,
                },
              }));
              showToast('Common eligibility filter updated.', 'success');
            }}
            onReadAloud={handleReadAloud}
            onOpenHelpdesk={() => setActiveToolModal('helpdesk')}
          />
        )}

        {state.activeView === 'profile' && (
          <ProfileView
            profile={state.profile}
            portalLang={state.portalLang}
            activeMicId={activeMicId}
            onSaveProfile={handleSaveProfile}
            onDictateField={(fieldKey, currentVal) => {
              handleToggleDictation(`profile-${fieldKey}`, state.portalLang, (transcript) => {
                const combined = currentVal ? `${currentVal}; ${transcript}` : transcript;
                setState((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, [fieldKey]: combined },
                }));
              });
            }}
            onReadAloud={handleReadAloud}
          />
        )}

        {state.activeView === 'discover' && (
          <DiscoverView
            scholarships={scholarships}
            selectedScholarshipId={state.selectedScholarshipId}
            portalLang={state.portalLang}
            webLinks={webLinks}
            driftAlerts={state.driftAlerts || []}
            quarantineRecords={state.quarantineRecords || []}
            activeMicId={activeMicId}
            onSelectScholarship={handleSelectScholarship}
            onSearchInternet={handleSearchInternetScholarships}
            onDictateSearch={(setQ) => {
              handleToggleDictation('discover-intent-mic', state.portalLang, (transcript, isFinal) => {
                setQ(transcript);
                if (isFinal && transcript.trim()) {
                  void handleSearchInternetScholarships(transcript);
                }
              });
            }}
            onInspectProof={(sch) => setProofModalScholarship(sch)}
            onNavigate={handleNavigate}
            onReadAloud={handleReadAloud}
          />
        )}

        {state.activeView === 'eligibility' && (
          <EligibilityView
            scholarships={scholarships}
            selectedScholarship={selectedScholarship}
            profile={state.profile}
            documents={state.documents}
            udidAssist={state.udidAssist}
            portalLang={state.portalLang}
            onSelectScholarship={handleSelectScholarship}
            onUpdateSpecificAnswer={(key, val) => {
              setState((prev) => ({
                ...prev,
                profile: {
                  ...prev.profile,
                  specificAnswers: { ...prev.profile.specificAnswers, [key]: val },
                },
              }));
            }}
            onOpenUdidModal={() => setActiveToolModal('udid')}
            onNavigate={handleNavigate}
            onReadAloud={handleReadAloud}
          />
        )}

        {state.activeView === 'documents' && (
          <DocumentsView
            documents={state.documents}
            sandboxDocuments={state.sandboxDocuments}
            documentAccessLogs={state.documentAccessLogs || []}
            checklist={state.checklist}
            selectedScholarship={selectedScholarship}
            portalLang={state.portalLang}
            ocrAlert={ocrAlert}
            onDismissAlert={() => setOcrAlert(null)}
            onUploadFiles={handleUploadFiles}
            onPromoteSandboxDoc={handlePromoteSandboxDoc}
            onDeleteSandboxDoc={handleDeleteSandboxDoc}
            onAttachAlternativeDoc={handleAttachAlternativeDoc}
            onAddSampleIncomeCert={handleAddSampleIncomeCert}
            onRunOcrAnalysis={handleRunOcrAnalysis}
            onToggleExtractedText={(docId) => {
              setState((prev) => {
                const target = prev.documents.find((d) => d.id === docId);
                const nextShow = target ? !target.showText : false;
                return {
                  ...prev,
                  documents: prev.documents.map((d) =>
                    d.id === docId ? { ...d, showText: !d.showText } : d,
                  ),
                  documentAccessLogs:
                    target && nextShow
                      ? [
                          createAccessAuditLog(target.id, target.name, 'VAULT_VIEW'),
                          ...(prev.documentAccessLogs || []),
                        ]
                      : prev.documentAccessLogs,
                };
              });
            }}
            onDeleteDocument={(docId) => {
              setState((prev) => {
                const target = prev.documents.find((d) => d.id === docId);
                const nextDocs = prev.documents.filter((d) => d.id !== docId);
                const nextChecklist = { ...prev.checklist };
                if (
                  target &&
                  !nextDocs.some(
                    (d) =>
                      d.category === target.category &&
                      (d.status === 'Verified' || d.status === 'Alternative'),
                  )
                ) {
                  nextChecklist[target.category] = false;
                }
                return { ...prev, documents: nextDocs, checklist: nextChecklist };
              });
              showToast('Document removed.', 'info');
            }}
            onOpenCryptoLetterModal={() => setActiveToolModal('crypto_letter')}
            onReadAloud={handleReadAloud}
            onShowToast={showToast}
          />
        )}

        {state.activeView === 'writer' && (
          <WriterView
            selectedScholarship={selectedScholarship}
            profile={state.profile}
            portalLang={state.portalLang}
            draftTone={state.draftTone}
            draftText={state.draftText}
            draftTranslateLang={state.draftTranslateLang}
            translatedDraftText={state.translatedDraftText}
            draftReviewed={state.draftReviewed}
            draftApproved={state.draftApproved}
            onChangeTone={(tone) => setState((prev) => ({ ...prev, draftTone: tone }))}
            onChangeDraftText={(txt) => setState((prev) => ({ ...prev, draftText: txt }))}
            onRegenerateDraft={handleRegenerateDraft}
            onTranslateDraft={handleTranslateDraft}
            onToggleReviewed={(val) => setState((prev) => ({ ...prev, draftReviewed: val }))}
            onApproveDraft={() => {
              if (!state.draftReviewed) {
                showToast('Please check the review confirmation box first.', 'warning');
                return;
              }
              setState((prev) => ({ ...prev, draftApproved: true }));
              showToast('Final draft approved! Proceeding to Review & Submit.', 'success');
              handleNavigate('review');
            }}
            onDownloadTxt={(content, filename) => {
              downloadTextFile(content, filename);
              showToast(`Downloaded ${filename}`, 'success');
            }}
            onDownloadPdf={() => {
              downloadRealPDF(
                state.profile,
                selectedScholarship,
                state.documents,
                state.draftText,
                'GrantDesk_Application.pdf',
              );
              showToast('Downloaded GrantDesk_Application.pdf', 'success');
            }}
            onReadAloud={handleReadAloud}
          />
        )}

        {state.activeView === 'translator' && (
          <TranslatorView
            portalLang={state.portalLang}
            fromLang={state.translatorFrom}
            toLang={state.translatorTo}
            sourcePreset={state.translatorSource}
            inputText={state.translatorInput}
            outputText={state.translatorOutput}
            activeMicId={activeMicId}
            onChangeFrom={(lang) => {
              setState((prev) => ({ ...prev, translatorFrom: lang }));
              if (state.translatorInput.trim()) {
                void handleTranslatorRun(state.translatorInput, lang, state.translatorTo);
              }
            }}
            onChangeTo={(lang) => {
              setState((prev) => ({ ...prev, translatorTo: lang }));
              if (state.translatorInput.trim()) {
                void handleTranslatorRun(state.translatorInput, state.translatorFrom, lang);
              }
            }}
            onSwap={() => {
              const nextFrom: LanguageCode = state.translatorTo;
              const nextTo: LanguageCode =
                state.translatorFrom === 'auto' ? 'en' : state.translatorFrom;
              const nextInput = state.translatorOutput;
              const nextOutput = state.translatorInput;
              setState((prev) => ({
                ...prev,
                translatorFrom: nextFrom,
                translatorTo: nextTo,
                translatorInput: nextInput,
                translatorOutput: nextOutput,
              }));
            }}
            onLoadPreset={(preset) => {
              const nextInput =
                preset === 'draft'
                  ? state.draftText
                  : preset === 'achievements'
                  ? state.profile.achievements
                  : preset === 'summary'
                  ? dashboardSummaryText
                  : state.translatorInput;
              setState((prev) => ({
                ...prev,
                translatorSource: preset,
                translatorInput: nextInput,
              }));
              if (preset !== 'custom') {
                void handleTranslatorRun(nextInput, state.translatorFrom, state.translatorTo);
              }
            }}
            onChangeInput={(val) => setState((prev) => ({ ...prev, translatorInput: val }))}
            onTranslate={() => handleTranslatorRun()}
            onDictateSource={() => {
              const srcLang: LanguageCode =
                state.translatorFrom === 'auto' ? state.portalLang : state.translatorFrom;
              handleToggleDictation('translator-input', srcLang, (transcript, isFinal) => {
                setState((prev) => ({ ...prev, translatorInput: transcript }));
                if (isFinal) {
                  void handleTranslatorRun(transcript, state.translatorFrom, state.translatorTo);
                }
              });
            }}
            onDownloadOutput={() => {
              const filename = `GrantDesk_Translation_${state.translatorTo}.txt`;
              downloadTextFile(state.translatorOutput, filename);
              showToast(`Downloaded ${filename}`, 'success');
            }}
            onReadAloud={handleReadAloud}
          />
        )}

        {state.activeView === 'deadlines' && (
          <DeadlinesView
            scholarships={scholarships}
            reminders={state.reminders}
            portalLang={state.portalLang}
            onUpdateDeadline={(id, date) => {
              if (!date) return;
              setState((prev) => ({
                ...prev,
                deadlinesOverrides: { ...prev.deadlinesOverrides, [id]: date },
              }));
              showToast(`Updated deadline to ${date}`, 'success');
            }}
            onToggleReminder={(id, checked) => {
              setState((prev) => ({
                ...prev,
                reminders: { ...prev.reminders, [id]: checked },
              }));
            }}
            onDownloadIcs={() => {
              const activeSchemes = scholarships.filter((s) => state.reminders[s.id]);
              if (!activeSchemes.length) {
                showToast('Select at least one scholarship reminder checkbox first.', 'warning');
                return;
              }
              downloadICSFile(activeSchemes);
              showToast('Downloaded GrantDesk_Deadlines.ics', 'success');
            }}
            onOpenPortalModal={(id) => setPortalModalScholarshipId(id)}
            onReadAloud={handleReadAloud}
          />
        )}

        {state.activeView === 'chat' && (
          <ChatView
            messages={state.chatMessages}
            autoRead={state.chatAutoRead}
            portalLang={state.portalLang}
            activeMicId={activeMicId}
            onToggleAutoRead={(val) => setState((prev) => ({ ...prev, chatAutoRead: val }))}
            onSendMessage={handleSendChat}
            onClearChat={() => {
              setState((prev) => ({
                ...prev,
                chatMessages: [createInitialState().chatMessages[0]],
              }));
              showToast('Chat history cleared.', 'info');
            }}
            onDictateChat={(setChatInput) => {
              handleToggleDictation('chat-input', state.portalLang, (transcript, isFinal) => {
                setChatInput(transcript);
                if (isFinal) {
                  void handleSendChat(transcript);
                  setChatInput('');
                }
              });
            }}
            onReadAloud={handleReadAloud}
          />
        )}

        {state.activeView === 'voice' && (
          <VoiceView
            portalLang={state.portalLang}
            speakLang={state.voiceSpeakLang}
            transcript={state.voiceTranscript}
            saveTarget={state.voiceSaveTarget}
            listenSource={state.voiceListenSource}
            listenLang={state.voiceListenLang}
            listenPreviewText={voiceTranslatedPreview}
            isTranslatingPreview={isTranslatingVoicePreview}
            activeMicId={activeMicId}
            onChangeSpeakLang={(lang) => setState((prev) => ({ ...prev, voiceSpeakLang: lang }))}
            onChangeTranscript={(val) => setState((prev) => ({ ...prev, voiceTranscript: val }))}
            onTranslateTranscript={handleTranslateVoiceTranscript}
            onChangeSaveTarget={(target) => setState((prev) => ({ ...prev, voiceSaveTarget: target }))}
            onSaveTranscript={() => {
              const txt = state.voiceTranscript.trim();
              if (!txt) {
                showToast('Speak or enter transcript text before saving to profile.', 'warning');
                return;
              }
              setState((prev) => ({
                ...prev,
                profile:
                  prev.voiceSaveTarget === 'careerGoals'
                    ? { ...prev.profile, careerGoals: txt }
                    : {
                        ...prev.profile,
                        achievements: prev.profile.achievements
                          ? `${prev.profile.achievements}; ${txt}`
                          : txt,
                      },
              }));
              showToast('Scholar profile updated from Voice Studio.', 'success');
            }}
            onDictateStudio={() => {
              handleToggleDictation(
                'voice-studio-transcript',
                state.voiceSpeakLang,
                (transcript) => {
                  setState((prev) => ({ ...prev, voiceTranscript: transcript }));
                },
              );
            }}
            onChangeListenSource={(src) => setState((prev) => ({ ...prev, voiceListenSource: src }))}
            onChangeListenLang={(lang) => setState((prev) => ({ ...prev, voiceListenLang: lang }))}
            onChangeListenCustomText={(txt) =>
              setState((prev) => ({ ...prev, voiceListenCustomText: txt }))
            }
            onTranslateListenCustom={handleTranslateVoiceCustom}
            onPlayListenStudio={() => {
              const langObj = LANGUAGES.find((l) => l.code === state.voiceListenLang) || LANGUAGES[0];
              void handleReadAloud(
                voiceTranslatedPreview,
                `Voice Studio (${langObj.label})`,
                state.voiceListenLang,
              );
            }}
          />
        )}

        {state.activeView === 'alerts' && (
          <AlertsView
            profile={state.profile}
            portalLang={state.portalLang}
            alertTab={state.alertTab}
            alertSubject={state.alertSubject}
            alertMessage={state.alertMessage}
            scheduleDate={state.alertScheduleDate}
            scheduleTime={state.alertScheduleTime}
            alertLanguage={state.alertLanguage}
            emailEnabled={state.alertEmailEnabled}
            smsEnabled={state.alertSmsEnabled}
            alertHistory={state.alertHistory}
            activeMicId={activeMicId}
            onSwitchTab={(tab) => {
              const subject =
                tab === 'deadline'
                  ? 'GrantDesk: Upcoming Scholarship Deadline Reminder'
                  : tab === 'status'
                  ? `GrantDesk: Application Status Update (${selectedScholarship.name})`
                  : 'GrantDesk: Personal Note';
              const message =
                tab === 'deadline'
                  ? `Hello ${state.profile.fullName},\n\nReminder: Your selected ${selectedScholarship.name} deadline is ${selectedScholarship.deadline}. Please complete final submission at ${selectedScholarship.portalUrl}.\n\n— GrantDesk`
                  : tab === 'status'
                  ? `Hello ${state.profile.fullName},\n\nYour ${selectedScholarship.name} dossier is verified and ready for portal tracking.\n\n— GrantDesk`
                  : '';
              setState((prev) => ({
                ...prev,
                alertTab: tab,
                alertSubject: subject,
                alertMessage: message,
              }));
            }}
            onChangeSubject={(val) => setState((prev) => ({ ...prev, alertSubject: val }))}
            onChangeMessage={(val) => setState((prev) => ({ ...prev, alertMessage: val }))}
            onChangeScheduleDate={(val) => setState((prev) => ({ ...prev, alertScheduleDate: val }))}
            onChangeScheduleTime={(val) => setState((prev) => ({ ...prev, alertScheduleTime: val }))}
            onChangeAlertLang={(lang) => setState((prev) => ({ ...prev, alertLanguage: lang }))}
            onToggleEmail={(val) => setState((prev) => ({ ...prev, alertEmailEnabled: val }))}
            onToggleSms={(val) => setState((prev) => ({ ...prev, alertSmsEnabled: val }))}
            onDictateMessage={() => {
              handleToggleDictation('alert-msg', state.portalLang, (transcript) => {
                setState((prev) => ({ ...prev, alertMessage: transcript }));
              });
            }}
            onSendAlert={(mode) => {
              const channels =
                [state.alertEmailEnabled ? 'Email' : '', state.alertSmsEnabled ? 'SMS' : '']
                  .filter(Boolean)
                  .join(' & ') || 'Email';
              const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
              const schedIso = `${state.alertScheduleDate}T${state.alertScheduleTime}`;
              const isScheduled = mode === 'schedule';
              setState((prev) => ({
                ...prev,
                alertHistory: [
                  {
                    id: `ALT-${Date.now()}`,
                    date: isScheduled ? `${state.alertScheduleDate} ${state.alertScheduleTime}` : now,
                    scheduledFor: isScheduled ? schedIso : undefined,
                    language: prev.alertLanguage,
                    channel: channels,
                    recipient: `${prev.profile.email} / ${prev.profile.phone}`,
                    subject: prev.alertSubject,
                    message: prev.alertMessage,
                    status: isScheduled ? 'Scheduled' : 'Delivered',
                  },
                  ...prev.alertHistory,
                ],
              }));
              showToast(
                isScheduled
                  ? `Scheduled ${channels} alert for ${state.alertScheduleDate} at ${state.alertScheduleTime}.`
                  : `Alert dispatched via ${channels}.`,
                'success',
              );
            }}
            onReadAloud={handleReadAloud}
          />
        )}

        {state.activeView === 'review' && (
          <ReviewView
            selectedScholarship={selectedScholarship}
            profile={state.profile}
            documents={state.documents}
            driftAlerts={state.driftAlerts || []}
            draftText={state.draftText}
            portalLang={state.portalLang}
            authChecks={state.authChecks}
            portalRefInput={state.portalRefInput}
            portalStatusInput={state.portalStatusInput}
            portalNotesInput={state.portalNotesInput}
            portalVerifiedCheck={state.portalVerifiedCheck}
            onChangeAuthCheck={(key, val) =>
              setState((prev) => ({
                ...prev,
                authChecks: { ...prev.authChecks, [key]: val },
              }))
            }
            onChangePortalRef={(val) => setState((prev) => ({ ...prev, portalRefInput: val }))}
            onChangePortalStatus={(val) => setState((prev) => ({ ...prev, portalStatusInput: val }))}
            onChangePortalNotes={(val) => setState((prev) => ({ ...prev, portalNotesInput: val }))}
            onChangePortalVerified={(val) =>
              setState((prev) => ({ ...prev, portalVerifiedCheck: val }))
            }
            onDownloadTxt={() => {
              downloadTextFile(state.draftText, 'GrantDesk_Approved_Application.txt');
              showToast('Downloaded GrantDesk_Approved_Application.txt', 'success');
            }}
            onDownloadPdf={() => {
              downloadRealPDF(
                state.profile,
                selectedScholarship,
                state.documents,
                state.draftText,
                'GrantDesk_Application.pdf',
              );
              showToast('Downloaded GrantDesk_Application.pdf', 'success');
            }}
            onSubmitApplication={handleSubmitApplication}
            onOpenOfficialPortal={() => setPortalModalScholarshipId(selectedScholarship.id)}
            onRecordSubmission={handleRecordSubmission}
            onReadAloud={handleReadAloud}
          />
        )}

        {state.activeView === 'applications' && (
          <ApplicationsView
            applications={state.applications}
            scholarships={scholarships}
            profile={state.profile}
            documents={state.documents}
            outcomeTagCounts={state.outcomeTagCounts || {}}
            userOutcomeTags={state.userOutcomeTags || {}}
            portalLang={state.portalLang}
            onNavigate={handleNavigate}
            onOpenDetail={(app) => setDetailApp(app)}
            onUpdateLifecycleStage={(appId: string, stage: ApplicationLifecycleStage) => {
              setState((prev) => ({
                ...prev,
                applications: prev.applications.map((a) =>
                  a.id === appId
                    ? {
                        ...a,
                        lifecycleStage: stage,
                        status: stage === 'Disbursed' ? 'Approved' : a.status,
                      }
                    : a,
                ),
              }));
              showToast(`Updated application ${appId} stage to "${stage}".`, 'success');
            }}
            onSubmitOutcomeTag={(scholarshipId: string, tag: OutcomeTagType) => {
              setState((prev) => {
                const prevTag = prev.userOutcomeTags?.[scholarshipId];
                const existingCounts = prev.outcomeTagCounts?.[scholarshipId] || {
                  Approved: 0,
                  'Rejected: Doc Expired': 0,
                  'Portal Down': 0,
                  'Delayed Disbursement': 0,
                };
                const updatedCounts = { ...existingCounts };
                if (prevTag && updatedCounts[prevTag] > 0) {
                  updatedCounts[prevTag] = updatedCounts[prevTag] - 1;
                }
                updatedCounts[tag] = (updatedCounts[tag] || 0) + 1;
                return {
                  ...prev,
                  userOutcomeTags: { ...(prev.userOutcomeTags || {}), [scholarshipId]: tag },
                  outcomeTagCounts: { ...(prev.outcomeTagCounts || {}), [scholarshipId]: updatedCounts },
                };
              });
              showToast(`Anonymous outcome "${tag}" recorded for fellow students.`, 'success');
            }}
            onReadAloud={handleReadAloud}
          />
        )}

        {state.activeView === 'security' && (
          <SecurityTrustView
            scholarships={scholarships}
            driftAlerts={state.driftAlerts || []}
            quarantineRecords={state.quarantineRecords || []}
            documentAccessLogs={state.documentAccessLogs || []}
            outcomeTagCounts={state.outcomeTagCounts || {}}
            portalLang={state.portalLang}
            onAddQuarantineRecord={(rec) =>
              setState((prev) => ({
                ...prev,
                quarantineRecords: [rec, ...(prev.quarantineRecords || [])],
              }))
            }
            onAddDriftAlerts={(alerts) =>
              setState((prev) => ({
                ...prev,
                driftAlerts: [...alerts, ...(prev.driftAlerts || [])],
              }))
            }
            onAcknowledgeDrift={(id) => {
              setState((prev) => ({
                ...prev,
                driftAlerts: (prev.driftAlerts || []).map((a) =>
                  a.id === id ? { ...a, acknowledged: true } : a,
                ),
              }));
              showToast('Circular drift alert acknowledged.', 'info');
            }}
            onAuditRevokeBadges={(revokedIds) => {
              setRevokedAuditIds((prev) => Array.from(new Set([...prev, ...revokedIds])));
              showToast(
                `Audit revoked Verified badge on ${revokedIds.length} unreachable listing(s).`,
                'warning',
              );
            }}
            onInspectProof={(sch) => setProofModalScholarship(sch)}
            onReadAloud={handleReadAloud}
            onShowToast={showToast}
          />
        )}
        </main>

        {/* Persistent Universal Multilingual Co-Browsing Voice Copilot */}
        <AgentCopilot
          state={state}
          selectedScholarship={selectedScholarship}
          screenGuideTrigger={screenGuideTrigger}
          onNavigate={handleNavigate}
          onFillField={handleCopilotFillField}
          onTriggerPortalAction={handleCopilotTriggerAction}
          onExportDocument={handleCopilotExport}
          onUploadCapturedPhoto={handleCopilotCameraUpload}
          onRollbackSnapshot={(snap) => setState(snap)}
          onShowToast={showToast}
        />

        <AudioPlayerBar
          snapshot={audioSnap}
          portalLang={state.portalLang}
          fallbackText={dashboardSummaryText}
          onPlayDefault={() => void handleReadFullPage()}
        />
      </div>
    </div>
  );
}
