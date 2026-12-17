import { useState } from 'react';
import { ShieldCheck, ExternalLink, X, KeyRound, Copy, Check } from 'lucide-react';
import type { AuthSession, Scholarship, StudentProfile, SubmittedApplication } from '../types/scholarship';

interface PortalGatewayModalProps {
  scholarship: Scholarship | null;
  profile: StudentProfile;
  authSession: AuthSession;
  onCopyDraft: () => void;
  onOpenAuthModal: () => void;
  onClose: () => void;
}

export function PortalGatewayModal({
  scholarship,
  profile,
  authSession,
  onCopyDraft,
  onOpenAuthModal,
  onClose,
}: PortalGatewayModalProps) {
  const [autofillApplied, setAutofillApplied] = useState(false);

  if (!scholarship) return null;

  const matchedCred =
    authSession.savedCredentials.find((c) =>
      scholarship.portalUrl.toLowerCase().includes(c.domain.toLowerCase()),
    ) || authSession.savedCredentials[0];

  const handleCopyCredentials = () => {
    const user = matchedCred?.username || authSession.userEmail || profile.email;
    const pass = matchedCred?.password || 'GrantDesk@Verified';
    void navigator.clipboard.writeText(`Username/ID: ${user}\nPassword: ${pass}\nEmail: ${profile.email}\nPhone: ${profile.phone}`);
    setAutofillApplied(true);
    window.setTimeout(() => setAutofillApplied(false), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl border border-cream-3 shadow-2xl max-w-2xl w-full overflow-hidden fade-up">
        <div className="px-6 py-4 bg-ink text-cream flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0" />
            <span className="font-semibold text-sm truncate">
              Official Scholarship Portal Gateway — {scholarship.portalLabel}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-cream/70 hover:text-white p-1 rounded-lg"
            aria-label="Close portal modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="bg-gold-soft border border-gold/40 rounded-xl p-4 flex items-start gap-3">
            <ShieldCheck className="w-6 h-6 text-gold-2 shrink-0 mt-0.5" />
            <div>
              <h4 className="font-semibold text-ink text-sm">Verified Official Scholarship Portal Link</h4>
              <p className="text-xs text-ink-2 mt-1">
                Verified official portal gateway ({scholarship.portalUrl}). Open the official website in a new tab or use one-click Credential Auto-Fill below.
              </p>
            </div>
          </div>

          {/* Cross-Portal Credential Auto-Fill Box (Requirement #7) */}
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="font-bold text-indigo-950 flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-indigo-600" />
                <span>External Portal Login Auto-Fill Assistant</span>
              </div>
              {authSession.isAuthenticated ? (
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                  Signed In • Auto-Fill Ready
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuthModal();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-ink text-gold text-[11px] font-bold"
                >
                  Sign In to Activate
                </button>
              )}
            </div>

            {authSession.isAuthenticated && matchedCred ? (
              <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-indigo-200 rounded-lg p-3">
                <div className="space-y-0.5">
                  <div className="font-bold text-slate-900">{matchedCred.portalName}</div>
                  <div className="text-[11px] text-slate-600">
                    Matched Login Field ID: <span className="font-mono font-semibold">{matchedCred.username}</span> • Password:{' '}
                    <span className="font-mono">••••••••</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCredentials}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold inline-flex items-center gap-1"
                >
                  {autofillApplied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{autofillApplied ? 'Auto-Fill Copied!' : 'Auto-Fill / Copy Login'}</span>
                </button>
              </div>
            ) : (
              <p className="text-[11px] text-indigo-900">
                Sign in with your GrantDesk account to automatically match and auto-fill login inputs when opening{' '}
                <strong>{scholarship.portalLabel}</strong>.
              </p>
            )}
          </div>

          <div className="border border-cream-3 rounded-xl p-4 bg-cream/60 space-y-2 text-xs">
            <div className="flex justify-between gap-4">
              <span className="text-ink-3">Applicant Name:</span>
              <span className="font-semibold text-ink">{profile.fullName}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-ink-3">Selected Scheme:</span>
              <span className="font-semibold text-ink text-right">{scholarship.name}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-ink-3">Institution:</span>
              <span className="font-semibold text-ink">{profile.institution}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-ink-3">Application Status:</span>
              <span className="font-semibold text-emerald-700">Ready for Official Portal Submission</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onCopyDraft}
              className="px-4 py-2.5 rounded-xl border border-cream-3 text-ink hover:bg-cream text-sm font-medium transition"
            >
              Copy Application Draft
            </button>
            <a
              href={scholarship.portalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 rounded-xl bg-ink hover:bg-ink-2 text-cream text-sm font-semibold shadow-sm transition inline-flex items-center gap-2"
            >
              <span>Launch {scholarship.portalLabel}</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ApplicationDetailModalProps {
  application: SubmittedApplication | null;
  profile: StudentProfile;
  onDownloadPdf: (filename: string) => void;
  onClose: () => void;
}

export function ApplicationDetailModal({
  application,
  profile,
  onDownloadPdf,
  onClose,
}: ApplicationDetailModalProps) {
  if (!application) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl border border-cream-3 shadow-2xl max-w-xl w-full overflow-hidden fade-up">
        <div className="px-6 py-4 border-b border-cream-3 flex items-center justify-between">
          <h3 className="font-bold text-ink truncate">
            {application.scholarshipName} ({application.id})
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-ink-3 hover:text-ink p-1 rounded-lg"
            aria-label="Close application detail modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
            <div>
              <span className="text-slate-500 block">Applicant</span>
              <strong className="text-slate-900">{profile.fullName}</strong>
            </div>
            <div>
              <span className="text-slate-500 block">Status</span>
              <strong className="text-indigo-700">{application.status}</strong>
            </div>
            <div>
              <span className="text-slate-500 block">Portal Reference</span>
              <strong className="font-mono text-slate-900">{application.portalRef}</strong>
            </div>
            <div>
              <span className="text-slate-500 block">Submitted Date</span>
              <strong className="text-slate-900">{application.submittedDate}</strong>
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-slate-600 mb-1">Confirmation Notes</div>
            <p className="text-xs text-slate-700 bg-white border border-slate-200 rounded-xl p-3">
              {application.notes || 'Verified and logged.'}
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => onDownloadPdf(`${application.id}.pdf`)}
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
            >
              Download PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
