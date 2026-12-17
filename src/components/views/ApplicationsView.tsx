import { useState } from 'react';
import { CheckCircle2, Download, Loader2, ShieldCheck, Stethoscope } from 'lucide-react';
import { translateUi } from '../../data/languages';
import { diagnoseIssueViaAi } from '../../services/aiService';
import { downloadTextFile } from '../../utils/exporters';
import type {
  ApplicationLifecycleStage,
  LanguageCode,
  OutcomeTagType,
  Scholarship,
  StudentProfile,
  SubmittedApplication,
  VerificationDocument,
  ViewId,
} from '../../types/scholarship';
import { ReadAloudButton } from '../common/AudioActionButtons';

const LIFECYCLE_STAGES: ApplicationLifecycleStage[] = [
  'Not Started',
  'Docs Verified',
  'Submitted',
  'Institute Verified',
  'Disbursed',
  'Renewal Due',
];

const OUTCOME_TAGS: OutcomeTagType[] = [
  'Approved',
  'Rejected: Doc Expired',
  'Portal Down',
  'Delayed Disbursement',
];

interface ApplicationsViewProps {
  applications: SubmittedApplication[];
  scholarships: Scholarship[];
  profile: StudentProfile;
  documents: VerificationDocument[];
  outcomeTagCounts: Record<string, Record<OutcomeTagType, number>>;
  userOutcomeTags: Record<string, OutcomeTagType>;
  portalLang: LanguageCode;
  onNavigate: (view: ViewId) => void;
  onOpenDetail: (app: SubmittedApplication) => void;
  onUpdateLifecycleStage: (appId: string, stage: ApplicationLifecycleStage) => void;
  onSubmitOutcomeTag: (scholarshipId: string, tag: OutcomeTagType) => void;
  onReadAloud: (text: string, title: string, lang: LanguageCode) => void;
}

export function ApplicationsView({
  applications,
  scholarships,
  profile,
  documents,
  outcomeTagCounts,
  userOutcomeTags,
  portalLang,
  onNavigate,
  onOpenDetail,
  onUpdateLifecycleStage,
  onSubmitOutcomeTag,
  onReadAloud,
}: ApplicationsViewProps) {
  const [diagnosingId, setDiagnosingId] = useState<string | null>(null);
  const [recoveryGuide, setRecoveryGuide] = useState<{ appId: string; title: string; guide: string } | null>(null);

  const handleRunRecovery = async (app: SubmittedApplication) => {
    setDiagnosingId(app.id);
    try {
      const guide = await diagnoseIssueViaAi({
        application: app,
        profile,
        documents,
        authChecks: { terms: true, accurate: true, authorize: true },
        portalRefInput: app.portalRef,
        portalVerifiedCheck: true,
        portalLang,
      });
      setRecoveryGuide({ appId: app.id, title: app.scholarshipName, guide });
    } catch (err) {
      setRecoveryGuide({
        appId: app.id,
        title: app.scholarshipName,
        guide: err instanceof Error ? err.message : 'Unable to generate post-submission guidance.',
      });
    } finally {
      setDiagnosingId(null);
    }
  };

  const handleDownloadStatusReport = () => {
    const lines = applications.map(
      (a) =>
        `${a.id} | ${a.scholarshipName} | Ref: ${a.portalRef} | Date: ${a.submittedDate} | Status: ${a.status} | Stage: ${a.lifecycleStage || 'Submitted'}\nNotes: ${a.notes}`,
    );
    downloadTextFile(
      `GRANTDESK LIVE APPLICATION STATUS REPORT\nApplicant: ${profile.fullName}\nGenerated: ${new Date().toISOString()}\n\n${lines.join('\n\n')}`,
      'GrantDesk_Application_Status_Report.txt',
    );
  };

  return (
    <div className="space-y-5 fade-up">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{translateUi(portalLang, 'nav_applications')}</h2>
            <p className="text-xs text-slate-500">
              Live tracking, 6-stage disbursement &amp; renewal lifecycle, anonymous community outcome tags &amp; AI recovery
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadStatusReport}
              className="px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Application Status</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('discover')}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition"
            >
              {translateUi(portalLang, 'newAppBtn')}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-2xl">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">{translateUi(portalLang, 'colTrackId')}</th>
                <th className="px-4 py-3">{translateUi(portalLang, 'colScholarship')}</th>
                <th className="px-4 py-3">{translateUi(portalLang, 'colDate')}</th>
                <th className="px-4 py-3">{translateUi(portalLang, 'colPortalRef')}</th>
                <th className="px-4 py-3">{translateUi(portalLang, 'colStatus')}</th>
                <th className="px-4 py-3 text-right">{translateUi(portalLang, 'colActions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {applications.map((app) => {
                const badgeClass =
                  app.status === 'Approved'
                    ? 'bg-emerald-50 text-emerald-700'
                    : app.status === 'Submitted'
                    ? 'bg-indigo-50 text-indigo-700'
                    : app.status === 'Rejected' || app.status === 'Not Submitted'
                    ? 'bg-rose-50 text-rose-700'
                    : 'bg-amber-50 text-amber-700';

                const statusSpeech = `Application ${app.id} for ${app.scholarshipName}, submitted on ${app.submittedDate}. Portal reference ${app.portalRef}. Current status: ${app.status}. Lifecycle stage: ${app.lifecycleStage || 'Submitted'}.`;
                return (
                  <tr key={app.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-mono font-bold text-slate-900 text-xs">{app.id}</td>
                    <td className="px-4 py-3.5 font-semibold text-slate-800">{app.scholarshipName}</td>
                    <td className="px-4 py-3.5 text-slate-500 text-xs">{app.submittedDate}</td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-700">{app.portalRef}</td>
                    <td className="px-4 py-3.5">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${badgeClass}`}>
                        {app.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right space-x-1.5 whitespace-nowrap">
                      <ReadAloudButton
                        text={statusSpeech}
                        title={`Status: ${app.id}`}
                        langCode={portalLang}
                        portalLang={portalLang}
                        onPlay={onReadAloud}
                      />
                      <button
                        type="button"
                        disabled={diagnosingId === app.id}
                        onClick={() => void handleRunRecovery(app)}
                        className="px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-200 hover:bg-amber-100 text-amber-900 text-xs font-semibold inline-flex items-center gap-1"
                      >
                        {diagnosingId === app.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Stethoscope className="w-3 h-3" />
                        )}
                        <span>Next Steps / Fix</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenDetail(app)}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700"
                      >
                        {translateUi(portalLang, 'detailsBtn')}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* FR-7: 6-Stage Disbursement / Renewal Lifecycle & One-Click Anonymous Outcome Tags */}
        <div className="space-y-4">
          {applications.map((app) => {
            const currentStage: ApplicationLifecycleStage = app.lifecycleStage || 'Submitted';
            const currentStageIdx = Math.max(0, LIFECYCLE_STAGES.indexOf(currentStage));
            const counts = outcomeTagCounts[app.scholarshipId] || {
              Approved: 0,
              'Rejected: Doc Expired': 0,
              'Portal Down': 0,
              'Delayed Disbursement': 0,
            };
            const selectedUserTag = userOutcomeTags[app.scholarshipId];
            const schMatch = scholarships.find((s) => s.id === app.scholarshipId);

            return (
              <div
                key={`lifecycle-${app.id}`}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      <span>Disbursement &amp; Renewal Lifecycle — {app.scholarshipName}</span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Track ID: {app.id} {schMatch ? `• Scheme Safety Score: ${schMatch.trust_score ?? 92}/100` : ''}
                      {app.renewalDate ? ` • Next Renewal Due: ${app.renewalDate}` : ''}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-[#152238] text-white text-[11px] font-bold">
                    Stage {currentStageIdx + 1}/6: {currentStage}
                  </span>
                </div>

                {/* 6 Interactive Lifecycle Stages */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  {LIFECYCLE_STAGES.map((stage, idx) => {
                    const completed = idx <= currentStageIdx;
                    const active = idx === currentStageIdx;
                    return (
                      <button
                        key={stage}
                        type="button"
                        onClick={() => onUpdateLifecycleStage(app.id, stage)}
                        className={`px-2.5 py-2 rounded-xl border text-left transition text-[11px] font-semibold flex items-center gap-1.5 ${
                          active
                            ? 'bg-[#7A1C24] text-white border-[#7A1C24] shadow-xs'
                            : completed
                            ? 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <CheckCircle2
                          className={`w-3.5 h-3.5 shrink-0 ${
                            active ? 'text-white' : completed ? 'text-emerald-600' : 'text-slate-300'
                          }`}
                        />
                        <span className="truncate">{stage}</span>
                      </button>
                    );
                  })}
                </div>

                {/* One-Click Anonymous Crowd Outcome Tagging */}
                <div className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-600">
                    One-Click Anonymous Outcome Tag (helps fellow students spot delays/issues):
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {OUTCOME_TAGS.map((tag) => {
                      const isChosen = selectedUserTag === tag;
                      const count = counts[tag] || 0;
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => onSubmitOutcomeTag(app.scholarshipId, tag)}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition inline-flex items-center gap-1.5 ${
                            isChosen
                              ? 'bg-[#152238] text-white border-[#152238]'
                              : tag === 'Approved'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                              : tag === 'Rejected: Doc Expired'
                              ? 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
                              : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                          }`}
                        >
                          <span>{tag}</span>
                          <span className="px-1.5 py-0.2 rounded bg-black/10 text-[10px] font-mono">
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Post-Submission & Rejection Recovery AI Coach (Point 33) */}
        {recoveryGuide && (
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 space-y-2 text-xs text-indigo-950">
            <div className="flex items-center justify-between gap-2">
              <div className="font-bold text-sm">
                Post-Submission AI Support &amp; Recovery Plan — {recoveryGuide.title}
              </div>
              <ReadAloudButton
                text={recoveryGuide.guide}
                title={`Recovery Plan: ${recoveryGuide.title}`}
                langCode={portalLang}
                portalLang={portalLang}
                onPlay={onReadAloud}
              />
            </div>
            <div className="whitespace-pre-wrap leading-relaxed">{recoveryGuide.guide}</div>
          </div>
        )}
      </div>
    </div>
  );
}
