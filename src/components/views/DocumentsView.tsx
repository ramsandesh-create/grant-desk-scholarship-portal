import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  FilePlus2,
  FlaskConical,
  Lock,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  Wand2,
  X,
  XCircle,
} from 'lucide-react';
import { translateUi } from '../../data/languages';
import { optimizeDocumentImageFile } from '../../utils/copilotRegistry';
import { redactPiiText } from '../../utils/zeroTrustVault';
import type { DocumentAccessLog, LanguageCode, Scholarship, VerificationDocument } from '../../types/scholarship';
import { ReadAloudButton } from '../common/AudioActionButtons';

interface DocumentsViewProps {
  documents: VerificationDocument[];
  sandboxDocuments: VerificationDocument[];
  documentAccessLogs: DocumentAccessLog[];
  checklist: Record<string, boolean>;
  selectedScholarship: Scholarship;
  portalLang: LanguageCode;
  ocrAlert: { type: 'info' | 'warning' | 'error'; message: string } | null;
  onDismissAlert: () => void;
  onUploadFiles: (files: File[], toSandbox?: boolean) => Promise<void>;
  onPromoteSandboxDoc: (docId: string) => void;
  onDeleteSandboxDoc: (docId: string) => void;
  onAttachAlternativeDoc: (params: {
    targetCategory: string;
    alternativeType: string;
    unavailabilityReason: string;
    proofNote: string;
  }) => void;
  onAddSampleIncomeCert: () => void;
  onRunOcrAnalysis: () => Promise<void>;
  onToggleExtractedText: (id: string) => void;
  onDeleteDocument: (id: string) => void;
  onOpenCryptoLetterModal: () => void;
  onReadAloud: (text: string, title: string, lang: LanguageCode) => void;
  onShowToast: (msg: string, type?: 'success' | 'info' | 'warning') => void;
}

const CHECKLIST_ITEMS = ['Aadhaar', 'Income Certificate', 'Graduation Marksheets', 'Admission Proof'] as const;

const SPECIMEN_INFO: Record<
  (typeof CHECKLIST_ITEMS)[number],
  { sizeRule: string; specimenTitle: string; specimenLines: string[]; defaultSource: string }
> = {
  Aadhaar: {
    sizeRule: 'PDF / JPG / PNG • 50 KB – 2 MB • 12-digit masked or clear QR visible',
    specimenTitle: 'UIDAI e-Aadhaar Specimen (Official)',
    specimenLines: [
      'Header: Government of India | Unique Identification Authority of India (UIDAI)',
      'Front: Full Photo, Name matching Bank/College records, DOB, Gender, 12-digit Aadhaar No.',
      'QR Code: Clear uncropped secure QR block & digital signature checkmark',
    ],
    defaultSource: 'UIDAI myAadhaar Portal (myaadhaar.uidai.gov.in) or nearest Campus/CSC Aadhaar Seva Kendra',
  },
  'Income Certificate': {
    sizeRule: 'PDF / JPG • 100 KB – 2 MB • Valid for current FY with Tehsildar seal',
    specimenTitle: 'State Revenue Income Certificate Specimen',
    specimenLines: [
      'Issuing Authority: Tahsildar / Revenue Divisional Officer / State e-District Barcode',
      'Fields Required: Parent/Guardian Name, Annual Family Income (₹), Certificate Number, Date of Issue',
      'Validity: Usually valid 1–3 financial years depending on state guidelines',
    ],
    defaultSource: 'State e-District Portal / Nadakacheri / Taluk Tahsildar Revenue Office (Mandal Office)',
  },
  'Graduation Marksheets': {
    sizeRule: 'PDF / JPG • 100 KB – 2 MB • Uncropped all-semester / provisional sheet',
    specimenTitle: 'Official Academic Marksheet / Transcript Specimen',
    specimenLines: [
      'Header: University / Board Name, Student Roll Number & Enrolment ID',
      'Marks Table: Subject-wise marks, CGPA / Percentage, Pass Status & Controller of Exams Seal',
    ],
    defaultSource: 'Your College Exam Cell / Academic Section Counter or DigiLocker University Transcript',
  },
  'Admission Proof': {
    sizeRule: 'PDF / JPG • 50 KB – 2 MB • Current semester Bonafide / Fee Receipt / DBT Passbook',
    specimenTitle: 'Institute Bonafide & DBT Passbook Specimen',
    specimenLines: [
      'Bonafide Letter: College Letterhead stating Current Year/Course, signed by Dean/Registrar',
      'DBT Proof: Bank Passbook front page showing Account Number, IFSC, and Aadhaar Seeding status',
    ],
    defaultSource: 'Institute Academic Registrar / Student Affairs Office + Your Home Bank Branch (DBT Desk)',
  },
};

export function DocumentsView({
  documents,
  sandboxDocuments,
  documentAccessLogs,
  checklist,
  selectedScholarship,
  portalLang,
  ocrAlert,
  onDismissAlert,
  onUploadFiles,
  onPromoteSandboxDoc,
  onDeleteSandboxDoc,
  onAttachAlternativeDoc,
  onAddSampleIncomeCert,
  onRunOcrAnalysis,
  onToggleExtractedText,
  onDeleteDocument,
  onOpenCryptoLetterModal,
  onReadAloud,
  onShowToast,
}: DocumentsViewProps) {
  const mainInputRef = useRef<HTMLInputElement | null>(null);
  const sandboxInputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [demoModalItem, setDemoModalItem] = useState<(typeof CHECKLIST_ITEMS)[number] | null>(null);
  const [showSandbox, setShowSandbox] = useState(false);
  const [showAccessLogs, setShowAccessLogs] = useState(false);
  const [redactedViewIds, setRedactedViewIds] = useState<Record<string, boolean>>({});
  const [altModalItem, setAltModalItem] = useState<string | null>(null);
  const [altType, setAltType] = useState('Provisional Acknowledgement / Income Affidavit');
  const [altReason, setAltReason] = useState('');
  const [altProof, setAltProof] = useState('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>, toSandbox: boolean) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setBusy(true);
    try {
      await onUploadFiles(files, toSandbox);
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleAutoOptimizeQuick = async (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const { optimizedFile, summary } = await optimizeDocumentImageFile(file);
      onShowToast(summary, 'success');
      await onUploadFiles([optimizedFile], false);
    } finally {
      setBusy(false);
    }
  };

  const handleAnalyze = async () => {
    setBusy(true);
    try {
      await onRunOcrAnalysis();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 fade-up">
      {/* Demo Specimen Preview Modal (Point 11) */}
      {demoModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-cream-3 shadow-2xl max-w-lg w-full overflow-hidden p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-sm text-slate-900">{SPECIMEN_INFO[demoModalItem].specimenTitle}</h3>
              <button type="button" onClick={() => setDemoModalItem(null)} className="text-slate-400 hover:text-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-950 font-semibold">
              Required Format &amp; Size: {SPECIMEN_INFO[demoModalItem].sizeRule}
            </div>
            <div className="rounded-xl border-2 border-dashed border-indigo-200 bg-slate-50 p-4 space-y-2 text-xs text-slate-700 font-mono">
              {SPECIMEN_INFO[demoModalItem].specimenLines.map((line, i) => (
                <div key={i} className="leading-relaxed">• {line}</div>
              ))}
            </div>
            <div className="flex justify-end">
              <button type="button" onClick={() => setDemoModalItem(null)} className="px-4 py-2 rounded-xl bg-ink text-white text-xs font-bold">
                Close Specimen Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Alternative Document + Unavailability Proof Modal (Point 13) */}
      {altModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-cream-3 shadow-2xl max-w-lg w-full overflow-hidden p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-sm text-slate-900">
                Attach Accepted Alternative for {altModalItem}
              </h3>
              <button type="button" onClick={() => setAltModalItem(null)} className="text-slate-400 hover:text-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedScholarship.acceptedAlternatives && selectedScholarship.acceptedAlternatives.length > 0 && (
              <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-950 space-y-1">
                <div className="font-bold">Accepted Alternatives for {selectedScholarship.name}:</div>
                {selectedScholarship.acceptedAlternatives.map((a, idx) => (
                  <div key={idx}>• {a}</div>
                ))}
              </div>
            )}

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Alternative Document Being Submitted</label>
              <input
                type="text"
                value={altType}
                onChange={(e) => setAltType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Why Original Is Currently Unavailable &amp; Unlikely Before Deadline ({selectedScholarship.deadline})
              </label>
              <textarea
                rows={3}
                value={altReason}
                onChange={(e) => setAltReason(e.target.value)}
                placeholder="e.g., Applied for renewal at Taluk Tehsildar office on 10 Dec; official processing takes 21 working days past the scholarship cutoff."
                className="w-full p-3 rounded-xl border border-slate-300"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Acknowledgement Receipt / Reference Proof Number
              </label>
              <input
                type="text"
                value={altProof}
                onChange={(e) => setAltProof(e.target.value)}
                placeholder="e.g., e-District Application Token #ED-2026-44192"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAltModalItem(null)} className="px-3 py-2 rounded-xl border border-slate-300 font-semibold">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!altReason.trim()) {
                    onShowToast('Please explain why the original document is unavailable before deadline.', 'warning');
                    return;
                  }
                  onAttachAlternativeDoc({
                    targetCategory: altModalItem,
                    alternativeType: altType,
                    unavailabilityReason: altReason.trim(),
                    proofNote: altProof.trim() || 'Pending official portal issuance receipt attached',
                  });
                  setAltModalItem(null);
                  setAltReason('');
                  setAltProof('');
                }}
                className="px-4 py-2 rounded-xl bg-amber-500 text-white font-bold"
              >
                Attach Alternative &amp; Justification
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Upload, Sandbox Simulator & Uploaded Files */}
        <div className="lg:col-span-2 space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{translateUi(portalLang, 'nav_documents')}</h2>
                <p className="text-xs text-slate-500">
                  Max 2 MB (PDF/JPG/PNG) • AES-256 Encrypted Vault • Auto PII Redaction before AI Prompts &amp; Expiry Check
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowSandbox((v) => !v)}
                  className={`px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition ${
                    showSandbox
                      ? 'bg-ink text-gold border-ink'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <FlaskConical className="w-3.5 h-3.5" />
                  <span>AI Portal Sandbox ({sandboxDocuments.length})</span>
                </button>
                <button
                  type="button"
                  data-copilot-id="docs-crypto-letter-btn"
                  onClick={onOpenCryptoLetterModal}
                  className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Lock className="w-3.5 h-3.5 text-amber-600" />
                  <span>Official Request Letter</span>
                </button>
                <button
                  type="button"
                  data-copilot-id="docs-analyze-btn"
                  disabled={busy}
                  onClick={handleAnalyze}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold shadow-sm transition"
                >
                  {busy ? translateUi(portalLang, 'ocrScanning') : translateUi(portalLang, 'analyzeDocs')}
                </button>
              </div>
            </div>

            {ocrAlert && (
              <div
                role="alert"
                className={`rounded-xl border p-3.5 flex items-start justify-between gap-3 text-xs ${
                  ocrAlert.type === 'error'
                    ? 'bg-rose-50 border-rose-200 text-rose-900'
                    : ocrAlert.type === 'warning'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-indigo-50 border-indigo-200 text-indigo-900'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {ocrAlert.type === 'error' ? (
                    <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  )}
                  <span className="font-medium leading-relaxed">{ocrAlert.message}</span>
                </div>
                <button type="button" onClick={onDismissAlert} className="text-xs font-semibold underline shrink-0">
                  Dismiss
                </button>
              </div>
            )}

            {/* Sandbox Document Verification Simulator (Point 12) */}
            {showSandbox && (
              <div className="rounded-2xl border-2 border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-indigo-950 flex items-center gap-1.5">
                      <FlaskConical className="w-4 h-4 text-indigo-600" />
                      <span>Mock Portal Sandbox Verifier (Pre-Check Before Main Upload)</span>
                    </h3>
                    <p className="text-[11px] text-indigo-900">
                      Mimics the official {selectedScholarship.name} portal check—verifies &amp; explains correctness before you promote to your main vault.
                    </p>
                  </div>
                  <input
                    ref={sandboxInputRef}
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
                    multiple
                    onChange={(e) => void handleFileChange(e, true)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => sandboxInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold"
                  >
                    + Test File in Sandbox
                  </button>
                </div>

                {sandboxDocuments.length > 0 && (
                  <div className="space-y-2">
                    {sandboxDocuments.map((sdoc) => {
                      const canPromote = sdoc.category !== 'INVALID' && sdoc.category !== 'OUT_OF_CHECKLIST';
                      return (
                        <div key={sdoc.id} className="p-3 rounded-xl bg-white border border-indigo-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 truncate">{sdoc.name}</div>
                            <div className="text-[11px] text-slate-600">
                              Sandbox Verdict: <strong>{sdoc.category}</strong> • {sdoc.notice || 'Verified clean & portal-ready'}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {canPromote && (
                              <button
                                type="button"
                                onClick={() => onPromoteSandboxDoc(sdoc.id)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Approve to Main Section</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onDeleteSandboxDoc(sdoc.id)}
                              className="p-1 text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Main Dropzone & AI Image Auto-Optimizer */}
            <div className="border-2 border-dashed border-slate-300 hover:border-indigo-400 rounded-2xl p-6 text-center bg-slate-50/60 transition">
              <input
                ref={mainInputRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
                multiple
                onChange={(e) => void handleFileChange(e, false)}
                className="hidden"
              />
              <UploadCloud className="w-9 h-9 text-indigo-500 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-800">
                {translateUi(portalLang, 'dropCertificates')}{' '}
                <button
                  type="button"
                  onClick={() => mainInputRef.current?.click()}
                  className="text-indigo-600 underline"
                >
                  {translateUi(portalLang, 'browseFiles')}
                </button>
              </p>
              <p className="text-xs text-slate-500 mt-1">{translateUi(portalLang, 'supportedFiles')}</p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={onAddSampleIncomeCert}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-indigo-300 text-xs font-medium text-slate-700 shadow-2xs"
                >
                  {translateUi(portalLang, 'quickAddIncome')}
                </button>
                <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 hover:border-amber-400 text-xs font-semibold text-amber-900 inline-flex items-center gap-1.5 shadow-2xs">
                  <Wand2 className="w-3.5 h-3.5 text-amber-600" />
                  <span>AI Auto-Fix Size &amp; Blur (Select Photo)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleAutoOptimizeQuick(e.target.files)}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* Uploaded Document Cards */}
            {documents.length === 0 ? (
              <div className="rounded-xl border border-slate-200 p-6 text-center space-y-1 bg-slate-50/40">
                <p className="text-sm font-semibold text-slate-800">{translateUi(portalLang, 'noDocsYet')}</p>
                <p className="text-xs text-slate-500">{translateUi(portalLang, 'noDocsHint')}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {documents.map((doc) => {
                  const statusText =
                    doc.status === 'Verified'
                      ? translateUi(portalLang, 'statusVerified')
                      : doc.status === 'Alternative'
                      ? 'Alternative Accepted (With Proof)'
                      : doc.status === 'Out of Checklist'
                      ? translateUi(portalLang, 'statusOutOfChecklist')
                      : translateUi(portalLang, 'statusInvalid');

                  const statusBadgeClass =
                    doc.status === 'Verified'
                      ? 'bg-emerald-50 text-emerald-700'
                      : doc.status === 'Alternative'
                      ? 'bg-indigo-50 text-indigo-700'
                      : doc.status === 'Out of Checklist'
                      ? 'bg-amber-50 text-amber-800'
                      : 'bg-rose-50 text-rose-700';

                  const categoryLabel =
                    doc.category === 'OUT_OF_CHECKLIST'
                      ? translateUi(portalLang, 'statusOutOfChecklist')
                      : doc.category === 'INVALID'
                      ? translateUi(portalLang, 'statusInvalid')
                      : translateUi(portalLang, `doc_${doc.category}`);

                  return (
                    <div key={doc.id} className="rounded-xl border border-slate-200 p-4 bg-white space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-xs shrink-0">
                            OCR
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-slate-900 truncate">{doc.name}</div>
                            <div className="text-xs text-slate-500">
                              {categoryLabel} • {doc.size} • Uploaded {doc.uploadedAt}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${statusBadgeClass}`}>
                            {doc.status === 'Verified' ? '✓ ' : ''}
                            {statusText}
                          </span>
                          <button
                            type="button"
                            onClick={() => onToggleExtractedText(doc.id)}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700"
                          >
                            {doc.showText
                              ? translateUi(portalLang, 'hideOcrText')
                              : translateUi(portalLang, 'viewExtractedText')}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteDocument(doc.id)}
                            title="Remove document"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[10px]">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                          <Lock className="w-3 h-3" />
                          <span>{doc.vaultMeta?.encryptionStandard || 'AES-256-GCM / TLS 1.3'}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 font-semibold">
                          <ShieldCheck className="w-3 h-3" />
                          <span>PII Auto-Redacted Before AI</span>
                        </span>
                        {doc.vaultMeta?.expiryStatus && (
                          <span
                            className={`px-2 py-0.5 rounded border font-semibold ${
                              doc.vaultMeta.expiryStatus === 'Valid FY'
                                ? 'bg-slate-50 text-slate-700 border-slate-200'
                                : doc.vaultMeta.expiryStatus === 'Expiring Soon'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-rose-50 text-rose-800 border-rose-200'
                            }`}
                          >
                            {doc.vaultMeta.expiryStatus}
                            {doc.vaultMeta.validUntil ? ` • ${doc.vaultMeta.validUntil}` : ''}
                          </span>
                        )}
                      </div>

                      {doc.qualityWarning && (
                        <div className="text-xs bg-indigo-50 border border-indigo-200 rounded-lg px-3.5 py-2 flex items-center justify-between gap-2 text-indigo-950">
                          <span className="flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                            <span><strong>AI Scan Advisor:</strong> {doc.qualityWarning}</span>
                          </span>
                        </div>
                      )}

                      {doc.notice && (
                        <div className="text-xs text-amber-950 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5 flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          <span className="font-medium leading-relaxed">{doc.notice}</span>
                        </div>
                      )}

                      {doc.showText && (
                        <div className="rounded-xl border border-slate-800 bg-slate-900 text-slate-100 p-4 space-y-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700 pb-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-emerald-400 text-xs font-bold">
                                {translateUi(portalLang, 'ocrExtractedLabel')}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setRedactedViewIds((prev) => ({
                                    ...prev,
                                    [doc.id]: !prev[doc.id],
                                  }))
                                }
                                className={`px-2 py-0.5 rounded text-[10px] font-bold border transition ${
                                  redactedViewIds[doc.id]
                                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                                    : 'bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700'
                                }`}
                              >
                                {redactedViewIds[doc.id] ? 'Showing AI-Safe PII Redacted' : 'Preview AI-Safe PII Redaction'}
                              </button>
                              {doc.status === 'Out of Checklist' && (
                                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40 text-[10px] font-bold">
                                  {translateUi(portalLang, 'statusOutOfChecklist')}
                                </span>
                              )}
                            </div>
                            <ReadAloudButton
                              text={doc.extractedText}
                              title={`OCR Text: ${doc.name}`}
                              langCode={portalLang}
                              portalLang={portalLang}
                              onPlay={onReadAloud}
                            />
                          </div>

                          {doc.structuredFields && doc.structuredFields.length > 0 && (
                            <div className="space-y-2">
                              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                                {translateUi(portalLang, 'importantFieldsLabel')}
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {doc.structuredFields.map((field, idx) => (
                                  <div
                                    key={`${doc.id}-fld-${idx}`}
                                    className={`rounded-lg px-3 py-2 border text-xs ${
                                      field.important
                                        ? 'bg-amber-400/15 border-amber-400/50 text-amber-50'
                                        : 'bg-slate-800/70 border-slate-700 text-slate-300'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300/90">
                                        {field.label}
                                      </span>
                                      {field.important && (
                                        <span className="px-1.5 py-0.2 rounded bg-amber-400 text-slate-950 text-[9px] font-extrabold uppercase">
                                          Required
                                        </span>
                                      )}
                                    </div>
                                    <div className="font-semibold text-white mt-0.5 break-words">
                                      {redactedViewIds[doc.id] ? redactPiiText(field.value) : field.value}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          <div className="space-y-1.5">
                            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                              {redactedViewIds[doc.id]
                                ? 'AI-Safe Redacted Transcript (Sent to AI / Logs)'
                                : 'Formatted Document Transcript'}
                            </div>
                            <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3 text-xs font-mono leading-relaxed space-y-1.5">
                              {(redactedViewIds[doc.id]
                                ? doc.vaultMeta?.redactedPreview || redactPiiText(doc.extractedText)
                                : doc.extractedText
                              )
                                .split('\n')
                                .map((line) => line.trim())
                                .filter(Boolean)
                                .map((line, i) => {
                                  const colonIdx = line.indexOf(':');
                                  if (colonIdx > 0 && colonIdx < 36) {
                                    const key = line.slice(0, colonIdx);
                                    const val = line.slice(colonIdx + 1);
                                    return (
                                      <div key={i} className="flex flex-wrap gap-1.5">
                                        <span className="text-emerald-300 font-bold">{key}:</span>
                                        <span className="text-slate-100">{val}</span>
                                      </div>
                                    );
                                  }
                                  return (
                                    <div key={i} className="text-slate-200 font-semibold">
                                      {line}
                                    </div>
                                  );
                                })}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* FR-6: Collapsible Immutable Document Access Audit Log */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowAccessLogs((v) => !v)}
                className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-bold text-slate-800 hover:bg-slate-100 transition"
              >
                <span className="flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 text-[#152238]" />
                  <span>Immutable Document Access Audit Log ({documentAccessLogs.length} events)</span>
                </span>
                {showAccessLogs ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {showAccessLogs && (
                <div className="border-t border-slate-200 bg-white divide-y divide-slate-100 max-h-56 overflow-y-auto text-[11px]">
                  {documentAccessLogs.length === 0 ? (
                    <div className="p-3 text-slate-500">No document vault events logged yet.</div>
                  ) : (
                    documentAccessLogs.slice(0, 15).map((log) => (
                      <div key={log.id} className="px-4 py-2 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono font-bold text-indigo-700 mr-2">{log.action}</span>
                          <span className="font-semibold text-slate-800">{log.document_name}</span>
                          <span className="text-slate-500 ml-2">by {log.actor}</span>
                        </div>
                        <div className="text-[10px] font-mono text-slate-500">
                          {new Date(log.timestamp).toLocaleString()} • #{log.integrityHash}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Col: Document Checklist with Demo Specimen, Alternatives & AI Probable Source */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs h-fit space-y-4">
          <h3 className="text-base font-bold text-slate-900">{translateUi(portalLang, 'checklistTitle')}</h3>
          <p className="text-xs text-slate-500">
            {translateUi(portalLang, 'checklistSubtitle')} {selectedScholarship.name}
          </p>
          <div className="space-y-3">
            {CHECKLIST_ITEMS.map((item) => {
              const done =
                Boolean(checklist[item]) ||
                documents.some((d) => d.category === item && (d.status === 'Verified' || d.status === 'Alternative'));
              const info = SPECIMEN_INFO[item];
              const sourceText = selectedScholarship.probableSources?.[item] || info.defaultSource;

              return (
                <div
                  key={item}
                  className={`p-3.5 rounded-xl border space-y-2 ${
                    done ? 'border-emerald-200 bg-emerald-50/40' : 'border-amber-200 bg-amber-50/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800">
                      {translateUi(portalLang, `doc_${item}`)}
                    </span>
                    <span className={`text-xs font-bold shrink-0 ${done ? 'text-emerald-700' : 'text-amber-700'}`}>
                      {done ? `✓ ${translateUi(portalLang, 'statusVerified')}` : translateUi(portalLang, 'statusPending')}
                    </span>
                  </div>

                  <div className="text-[10px] text-slate-500 font-medium">{info.sizeRule}</div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDemoModalItem(item)}
                      className="px-2 py-1 rounded-lg bg-white border border-slate-200 hover:border-indigo-300 text-[10px] font-semibold text-indigo-700 inline-flex items-center gap-1"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Demo Specimen</span>
                    </button>

                    {!done && (
                      <button
                        type="button"
                        onClick={() => setAltModalItem(item)}
                        className="px-2 py-1 rounded-lg bg-white border border-amber-300 hover:bg-amber-50 text-[10px] font-semibold text-amber-900 inline-flex items-center gap-1"
                      >
                        <FilePlus2 className="w-3 h-3" />
                        <span>Use Alternative</span>
                      </button>
                    )}
                  </div>

                  {/* AI Probable Document Source Locator (Point 34) */}
                  {!done && (
                    <div className="text-[10px] bg-white/90 border border-amber-200/70 rounded-lg p-2 space-y-1 text-slate-700">
                      <div>
                        [<strong>Probable Source if missing:</strong> {sourceText}]
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[9px] text-slate-500 italic">
                        <span>AI-generated probable answer (ignore if held; cross-check locally).</span>
                        <ReadAloudButton
                          text={`Where to get ${item}: ${sourceText}. Note: This is an AI-generated probable source; ignore if you already have it.`}
                          title={`Source: ${item}`}
                          langCode={portalLang}
                          portalLang={portalLang}
                          onPlay={onReadAloud}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
