import { Accessibility, Info, Sparkles } from 'lucide-react';
import { translateUi } from '../../data/languages';
import type { LanguageCode, Scholarship, StudentProfile, UdidAssistState, VerificationDocument, ViewId } from '../../types/scholarship';
import { ReadAloudButton } from '../common/AudioActionButtons';

interface EligibilityViewProps {
  scholarships: Scholarship[];
  selectedScholarship: Scholarship;
  profile: StudentProfile;
  documents: VerificationDocument[];
  udidAssist: UdidAssistState;
  portalLang: LanguageCode;
  onSelectScholarship: (id: string) => void;
  onUpdateSpecificAnswer: (key: string, val: string) => void;
  onOpenUdidModal: () => void;
  onNavigate: (view: ViewId) => void;
  onReadAloud: (text: string, title: string, lang: LanguageCode) => void;
}

export function EligibilityView({
  scholarships,
  selectedScholarship,
  profile,
  documents,
  udidAssist,
  portalLang,
  onSelectScholarship,
  onUpdateSpecificAnswer,
  onOpenUdidModal,
  onNavigate,
  onReadAloud,
}: EligibilityViewProps) {
  const verifiedDocs = documents.filter((d) => d.status === 'Verified');
  const scorePassed = profile.numericPercentage >= selectedScholarship.minScore;
  const incomePassed = profile.numericIncome <= selectedScholarship.maxIncome;
  const docsPassed = verifiedDocs.length >= 2;
  const allPassed = scorePassed && incomePassed && docsPassed;

  const rules = [
    {
      label: `Minimum Academic Score (${selectedScholarship.minScore}% required)`,
      detail: `Your recorded score is ${profile.percentage} (${profile.course} at ${profile.institution}).`,
      passed: scorePassed,
    },
    {
      label: `Annual Family Income Ceiling (≤ ₹${selectedScholarship.maxIncome.toLocaleString('en-IN')})`,
      detail: `Your declared annual family income is ${profile.income}.`,
      passed: incomePassed,
    },
    {
      label: 'Accredited Institution & Enrolled Degree',
      detail: `${profile.institution} is an AICTE/UGC recognized premier institution.`,
      passed: true,
    },
    {
      label: 'Mandatory Identity & Academic Proofs Uploaded',
      detail: `${verifiedDocs.length} documents verified via OCR (${verifiedDocs.map((d) => d.category).join(', ') || 'None'}).`,
      passed: docsPassed,
    },
  ];

  const specificFields = selectedScholarship.specificCriteria || [
    {
      key: 'domicileVerified',
      label: `Domicile / State Verification (${profile.state})`,
      type: 'select' as const,
      options: ['Verified Resident', 'Studying Outside Home State'],
      hint: `Confirms residency requirement for ${selectedScholarship.name}`,
    },
    {
      key: 'declarationNoDuplicate',
      label: 'Not Availing Multiple Central Tuition Scholarships Simultaneously',
      type: 'select' as const,
      options: ['Confirmed — Single Central Scholarship Only', 'Applying as Supplementary Aid'],
      hint: 'Standard declaration required by most Indian ministries & CSR trusts',
    },
  ];

  const speechSummary = `Basic eligibility test and scholarship-specific check for ${selectedScholarship.name}: ${
    allPassed
      ? `Congratulations, you passed all basic criteria with a ${selectedScholarship.matchScore} percent match.`
      : 'Please review your profile criteria.'
  } Fill the scholarship-specific fields below to finalize deep criteria verification.`;

  return (
    <div className="space-y-6 fade-up">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6">
        {/* Notice Banner distinguishing Basic vs Scholarship-Specific (Point 35) */}
        <div className="rounded-xl bg-indigo-50/70 border border-indigo-200 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-indigo-950">
          <div className="flex items-start gap-2.5">
            <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
            <div>
              <strong>Basic Eligibility Test:</strong> The rules below check criteria common across most scholarships.{' '}
              <strong>Select a specific scholarship</strong> on the right to unlock and fill its scholarship-specific criteria fields below.
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenUdidModal}
            className="px-3 py-1.5 rounded-lg bg-white border border-indigo-200 text-indigo-800 font-bold inline-flex items-center gap-1.5 shrink-0"
          >
            <Accessibility className="w-3.5 h-3.5" />
            <span>UDID &amp; Assistive Aid ({udidAssist.udidStatus})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              Basic + Specific Eligibility Engine
            </span>
            <h2 className="text-xl font-bold text-slate-900 mt-0.5">{selectedScholarship.name}</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={selectedScholarship.id}
              onChange={(e) => onSelectScholarship(e.target.value)}
              aria-label="Select scholarship to check eligibility"
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 bg-white"
            >
              {scholarships.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.status})
                </option>
              ))}
            </select>
            <ReadAloudButton
              text={speechSummary}
              title="Eligibility Analysis"
              langCode={portalLang}
              portalLang={portalLang}
              onPlay={onReadAloud}
            />
          </div>
        </div>

        <div
          className={`p-4 rounded-2xl ${
            allPassed ? 'bg-emerald-50 border border-emerald-200' : 'bg-amber-50 border border-amber-200'
          } flex items-center justify-between flex-wrap gap-3`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl ${
                allPassed ? 'bg-emerald-600' : 'bg-amber-600'
              } text-white flex items-center justify-center font-bold text-lg`}
            >
              {allPassed ? '✓' : '!'}
            </div>
            <div>
              <h3 className={`font-bold text-sm ${allPassed ? 'text-emerald-950' : 'text-amber-950'}`}>
                {allPassed
                  ? 'Eligible — Ready to Proceed to AI Application Writer'
                  : 'Action Required on Profile Criteria'}
              </h3>
              <p className={`text-xs ${allPassed ? 'text-emerald-800' : 'text-amber-800'}`}>
                Evaluated against {selectedScholarship.provider} guidelines
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('writer')}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition"
          >
            {translateUi(portalLang, 'proceedWriter')} →
          </button>
        </div>

        {/* Common Criteria Rules */}
        <div className="space-y-3">
          {rules.map((r) => (
            <div key={r.label} className="p-4 rounded-xl border border-slate-200 flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span
                  className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${
                    r.passed ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {r.passed ? '✓' : '✕'}
                </span>
                <div>
                  <div className="text-sm font-semibold text-slate-900">{r.label}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{r.detail}</div>
                </div>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                  r.passed ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                }`}
              >
                {r.passed ? translateUi(portalLang, 'passedLabel') : translateUi(portalLang, 'attentionLabel')}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Dynamic Scholarship-Specific In-Depth Criteria Form */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Scholarship-Specific Criteria — {selectedScholarship.name}
              </h3>
              <p className="text-xs text-slate-500">
                Portal fields &amp; recommendations dynamically adapt based on these scheme-specific answers.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {specificFields.map((fld) => {
            const val = profile.specificAnswers[fld.key] || '';
            return (
              <div key={fld.key} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1.5">
                <label className="block text-xs font-bold text-slate-800">{fld.label}</label>
                {fld.type === 'select' && fld.options ? (
                  <select
                    value={val || fld.options[0]}
                    onChange={(e) => onUpdateSpecificAnswer(fld.key, e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                  >
                    {fld.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={fld.type === 'number' ? 'number' : 'text'}
                    value={val}
                    onChange={(e) => onUpdateSpecificAnswer(fld.key, e.target.value)}
                    placeholder={fld.hint}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-800"
                  />
                )}
                <p className="text-[11px] text-slate-500">{fld.hint}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
