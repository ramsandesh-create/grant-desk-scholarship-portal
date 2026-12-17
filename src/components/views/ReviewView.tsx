import { useState } from 'react';
import { AlertCircle, ExternalLink, Loader2, Stethoscope } from 'lucide-react';
import { translateUi } from '../../data/languages';
import { diagnoseIssueViaAi } from '../../services/aiService';
import type {
  AppState,
  CircularDriftAlert,
  LanguageCode,
  Scholarship,
  StudentProfile,
  SubmittedApplication,
  VerificationDocument,
} from '../../types/scholarship';
import { ReadAloudButton } from '../common/AudioActionButtons';

interface ReviewViewProps {
  selectedScholarship: Scholarship;
  profile: StudentProfile;
  documents: VerificationDocument[];
  driftAlerts: CircularDriftAlert[];
  draftText: string;
  portalLang: LanguageCode;
  authChecks: AppState['authChecks'];
  portalRefInput: string;
  portalStatusInput: SubmittedApplication['status'];
  portalNotesInput: string;
  portalVerifiedCheck: boolean;
  onChangeAuthCheck: (key: keyof AppState['authChecks'], val: boolean) => void;
  onChangePortalRef: (val: string) => void;
  onChangePortalStatus: (val: SubmittedApplication['status']) => void;
  onChangePortalNotes: (val: string) => void;
  onChangePortalVerified: (val: boolean) => void;
  onDownloadTxt: () => void;
  onDownloadPdf: () => void;
  onSubmitApplication: () => void;
  onOpenOfficialPortal: () => void;
  onRecordSubmission: () => void;
  onReadAloud: (text: string, title: string, lang: LanguageCode) => void;
}

export function ReviewView({
  selectedScholarship,
  profile,
  documents,
  driftAlerts,
  draftText,
  portalLang,
  authChecks,
  portalRefInput,
  portalStatusInput,
  portalNotesInput,
  portalVerifiedCheck,
  onChangeAuthCheck,
  onChangePortalRef,
  onChangePortalStatus,
  onChangePortalNotes,
  onChangePortalVerified,
  onDownloadTxt,
  onDownloadPdf,
  onSubmitApplication,
  onOpenOfficialPortal,
  onRecordSubmission,
  onReadAloud,
}: ReviewViewProps) {
  const [diagnosing, setDiagnosing] = useState(false);
  const [diagnosisText, setDiagnosisText] = useState('');
  const activeDrift = driftAlerts.find(
    (d) => d.scholarship_id === selectedScholarship.id && !d.acknowledged,
  );

  const handleDiagnoseFailure = async () => {
    setDiagnosing(true);
    try {
      const res = await diagnoseIssueViaAi({
        profile,
        documents,
        authChecks,
        portalRefInput,
        portalVerifiedCheck,
        portalLang,
      });
      setDiagnosisText(res);
    } catch (err) {
      setDiagnosisText(err instanceof Error ? err.message : 'Unable to run diagnostic right now.');
    } finally {
      setDiagnosing(false);
    }
  };

  return (
    <div className="space-y-6 fade-up">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <span className="text-xs font-bold uppercase text-indigo-600">
              Final Verification &amp; Submission
            </span>
            <h2 className="text-xl font-bold text-slate-900 mt-0.5">{selectedScholarship.name}</h2>
            <p className="text-xs text-slate-500">
              Applicant: <strong>{profile.fullName}</strong> • Grant: <strong>{selectedScholarship.amount}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ReadAloudButton
              text={draftText}
              title="Approved Application"
              langCode="en"
              portalLang={portalLang}
              onPlay={onReadAloud}
            />
            <button
              type="button"
              onClick={onDownloadTxt}
              className="px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              Download Approved Application
            </button>
            <button
              type="button"
              onClick={onDownloadPdf}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
            >
              {translateUi(portalLang, 'downloadPdf')}
            </button>
          </div>
        </div>

        {/* FR-3: Circular Drift Warning Banner on Student Action Plan */}
        {activeDrift && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 flex items-start gap-2.5 text-xs text-amber-950">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong>Mid-Cycle Circular Drift Alert ({activeDrift.field_changed}):</strong> {activeDrift.summary}{' '}
              <span className="font-semibold">
                ({activeDrift.old_value} → {activeDrift.new_value})
              </span>
            </div>
          </div>
        )}

        {/* User Authorization Checkboxes */}
        <div className="space-y-2.5 bg-slate-50 p-4 rounded-2xl border border-slate-200">
          <h3 className="text-xs font-bold uppercase text-slate-600">{translateUi(portalLang, 'userAuthTitle')}</h3>
          <label className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={authChecks.terms}
              onChange={(e) => onChangeAuthCheck('terms', e.target.checked)}
              className="w-4 h-4 rounded text-indigo-600"
            />
            <span>{translateUi(portalLang, 'authTerms')}</span>
          </label>
          <label className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={authChecks.accurate}
              onChange={(e) => onChangeAuthCheck('accurate', e.target.checked)}
              className="w-4 h-4 rounded text-indigo-600"
            />
            <span>{translateUi(portalLang, 'authAccurate')}</span>
          </label>
          <label className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={authChecks.authorize}
              onChange={(e) => onChangeAuthCheck('authorize', e.target.checked)}
              className="w-4 h-4 rounded text-indigo-600"
            />
            <span>{translateUi(portalLang, 'authAuthorize')}</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-copilot-id="review-submit-btn"
            onClick={() => {
              onSubmitApplication();
              if (!authChecks.terms || !authChecks.accurate || !authChecks.authorize) {
                void handleDiagnoseFailure();
              }
            }}
            className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs sm:text-sm font-extrabold shadow-sm transition"
          >
            {translateUi(portalLang, 'sendApplication')}
          </button>

          <button
            type="button"
            onClick={onOpenOfficialPortal}
            className="px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold transition inline-flex items-center gap-2"
          >
            <span>{translateUi(portalLang, 'openOfficialPortal')}</span>
            <ExternalLink className="w-4 h-4" />
          </button>

          <button
            type="button"
            disabled={diagnosing}
            onClick={() => void handleDiagnoseFailure()}
            className="px-4 py-3 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-900 text-xs font-bold inline-flex items-center gap-1.5 transition"
          >
            {diagnosing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Stethoscope className="w-4 h-4" />}
            <span>Explain Submission Mistake / Failure</span>
          </button>
        </div>

        {/* Submission Mistake & Failure Root-Cause Diagnostic Card (Point 10) */}
        {diagnosisText && (
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 space-y-2 text-xs text-rose-950">
            <div className="flex items-center justify-between gap-2">
              <div className="font-bold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-rose-600" />
                <span>AI Submission Diagnostic — Exact Root Cause &amp; Fix</span>
              </div>
              <ReadAloudButton
                text={diagnosisText}
                title="Submission Diagnostic"
                langCode={portalLang}
                portalLang={portalLang}
                onPlay={onReadAloud}
              />
            </div>
            <div className="whitespace-pre-wrap leading-relaxed">{diagnosisText}</div>
          </div>
        )}
      </div>

      {/* Record Official Submission Result */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
        <h3 className="text-base font-bold text-slate-900">{translateUi(portalLang, 'recordResultTitle')}</h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {translateUi(portalLang, 'portalRefLabel')}
            </label>
            <input
              type="text"
              data-copilot-id="review-portal-ref"
              value={portalRefInput}
              onChange={(e) => onChangePortalRef(e.target.value)}
              placeholder="e.g. NSP-2026-994012"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {translateUi(portalLang, 'portalStatusLabel')}
            </label>
            <select
              value={portalStatusInput}
              onChange={(e) => onChangePortalStatus(e.target.value as SubmittedApplication['status'])}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="Submitted">Submitted</option>
              <option value="Under Review">Under Review</option>
              <option value="Approved">Approved</option>
              <option value="Not Submitted">Not Submitted</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            {translateUi(portalLang, 'portalNotesLabel')}
          </label>
          <textarea
            rows={2}
            value={portalNotesInput}
            onChange={(e) => onChangePortalNotes(e.target.value)}
            placeholder="Paste confirmation receipt notes or rejection reason..."
            className="w-full p-3 rounded-xl border border-slate-300 text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={portalVerifiedCheck}
              onChange={(e) => onChangePortalVerified(e.target.checked)}
              className="w-4 h-4 rounded text-indigo-600"
            />
            <span>{translateUi(portalLang, 'portalVerifyCheck')}</span>
          </label>

          <button
            type="button"
            onClick={onRecordSubmission}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition"
          >
            {translateUi(portalLang, 'saveAppStatus')}
          </button>
        </div>
      </div>
    </div>
  );
}
