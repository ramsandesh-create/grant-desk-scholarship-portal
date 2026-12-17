import { useState } from 'react';
import { CheckCircle2, Sparkles } from 'lucide-react';
import { LANGUAGES, translateUi } from '../../data/languages';
import type { AppState, LanguageCode, Scholarship, StudentProfile } from '../../types/scholarship';
import { ReadAloudButton } from '../common/AudioActionButtons';

interface WriterViewProps {
  selectedScholarship: Scholarship;
  profile: StudentProfile;
  portalLang: LanguageCode;
  draftTone: AppState['draftTone'];
  draftText: string;
  draftTranslateLang: LanguageCode;
  translatedDraftText: string;
  draftReviewed: boolean;
  draftApproved: boolean;
  onChangeTone: (tone: AppState['draftTone']) => void;
  onChangeDraftText: (text: string) => void;
  onRegenerateDraft: (toneOverride?: AppState['draftTone']) => Promise<void>;
  onTranslateDraft: (lang: LanguageCode) => Promise<void>;
  onToggleReviewed: (val: boolean) => void;
  onApproveDraft: () => void;
  onDownloadTxt: (content: string, filename: string) => void;
  onDownloadPdf: () => void;
  onReadAloud: (text: string, title: string, lang: LanguageCode) => void;
}

export function WriterView({
  selectedScholarship,
  profile,
  portalLang,
  draftTone,
  draftText,
  draftTranslateLang,
  translatedDraftText,
  draftReviewed,
  draftApproved,
  onChangeTone,
  onChangeDraftText,
  onRegenerateDraft,
  onTranslateDraft,
  onToggleReviewed,
  onApproveDraft,
  onDownloadTxt,
  onDownloadPdf,
  onReadAloud,
}: WriterViewProps) {
  const [generating, setGenerating] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [showSectionWizard, setShowSectionWizard] = useState(false);
  const [wizardConsent, setWizardConsent] = useState(false);
  const [wizardInstruction, setWizardInstruction] = useState('');
  const [filledSections, setFilledSections] = useState<{
    personal: boolean;
    academic: boolean;
    statement: boolean;
    declaration: boolean;
  }>({ personal: false, academic: false, statement: false, declaration: false });

  const targetLangObj = LANGUAGES.find((l) => l.code === draftTranslateLang) || LANGUAGES[5];

  const handleRegenerate = async (toneOverride?: AppState['draftTone']) => {
    setGenerating(true);
    try {
      await onRegenerateDraft(toneOverride);
    } finally {
      setGenerating(false);
    }
  };

  const handleTranslate = async (lang: LanguageCode) => {
    setTranslating(true);
    try {
      await onTranslateDraft(lang);
    } finally {
      setTranslating(false);
    }
  };

  const handleAiFillSection = (sec: keyof typeof filledSections) => {
    if (!wizardConsent) return;
    setFilledSections((prev) => ({ ...prev, [sec]: true }));
    if (sec === 'statement' && wizardInstruction.trim()) {
      onChangeDraftText(`${draftText}\n\n[AI Guided Personal Note (${selectedScholarship.name})]: ${wizardInstruction.trim()}`);
    }
  };

  return (
    <div className="space-y-6 fade-up">
      {/* Main Writer Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{translateUi(portalLang, 'nav_writer')}</h2>
            <p className="text-xs text-slate-500">
              Tailored to <strong>{selectedScholarship.name}</strong> using your profile &amp; verified documents
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSectionWizard((v) => !v)}
              className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Assisted Section Auto-Fill</span>
            </button>

            <select
              value={draftTone}
              disabled={generating}
              onChange={(e) => {
                const nextTone = e.target.value as AppState['draftTone'];
                onChangeTone(nextTone);
                void handleRegenerate(nextTone);
              }}
              aria-label="Draft Tone"
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 bg-white"
            >
              <option value="Formal Academic">{translateUi(portalLang, 'toneFormal')}</option>
              <option value="Impact-Focused">{translateUi(portalLang, 'toneImpact')}</option>
              <option value="Concise">{translateUi(portalLang, 'toneConcise')}</option>
            </select>

            <button
              type="button"
              data-copilot-id="writer-regenerate-btn"
              disabled={generating}
              onClick={() => void handleRegenerate(draftTone)}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-white text-xs font-bold shadow-xs transition"
            >
              ✨ {generating ? 'Drafting...' : translateUi(portalLang, 'regenerateDraft')}
            </button>
          </div>
        </div>

        {/* Section-by-Section Consent Auto-Fill Studio (Point 9) */}
        {showSectionWizard && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-amber-950 text-sm">
                Guided AI Section Auto-Fill (With Your Explicit Approval — Final Submission Done by You)
              </div>
              <label className="flex items-center gap-2 font-semibold text-amber-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={wizardConsent}
                  onChange={(e) => setWizardConsent(e.target.checked)}
                  className="w-4 h-4 rounded text-indigo-600"
                />
                <span>I consent for AI to pre-fill approved sections</span>
              </label>
            </div>

            <input
              type="text"
              value={wizardInstruction}
              onChange={(e) => setWizardInstruction(e.target.value)}
              placeholder="Give optional instructions to AI (e.g. emphasize financial need or assistive device expenses)..."
              className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {[
                { key: 'personal' as const, label: '1. Identity & Contact', val: `${profile.fullName} • ${profile.phone}` },
                { key: 'academic' as const, label: '2. Academic & Income', val: `${profile.course} (${profile.percentage}) • ${profile.income}` },
                { key: 'statement' as const, label: '3. Statement of Purpose', val: 'Tailored SOP + Instructions' },
                { key: 'declaration' as const, label: '4. Doc & DBT Declaration', val: 'Verified Proofs Attached' },
              ].map((sec) => (
                <button
                  key={sec.key}
                  type="button"
                  disabled={!wizardConsent}
                  onClick={() => handleAiFillSection(sec.key)}
                  className={`p-3 rounded-xl border text-left transition disabled:opacity-50 ${
                    filledSections[sec.key]
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                      : 'bg-white border-amber-200 hover:border-amber-400'
                  }`}
                >
                  <div className="font-bold flex items-center justify-between gap-1">
                    <span>{sec.label}</span>
                    {filledSections[sec.key] && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                  </div>
                  <div className="text-[11px] text-slate-600 mt-1 truncate">{sec.val}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* English Application Draft */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
              {translateUi(portalLang, 'officialDraftEn')}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <ReadAloudButton
                text={draftText}
                title="Application Draft (English)"
                langCode="en"
                portalLang={portalLang}
                onPlay={onReadAloud}
              />
              <button
                type="button"
                onClick={() => onDownloadTxt(draftText, 'GrantDesk_Final_Draft.txt')}
                className="px-3 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                {translateUi(portalLang, 'downloadTxt')}
              </button>
              <button
                type="button"
                onClick={onDownloadPdf}
                className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
              >
                {translateUi(portalLang, 'downloadPdf')}
              </button>
            </div>
          </div>

          <textarea
            rows={12}
            value={draftText}
            onChange={(e) => onChangeDraftText(e.target.value)}
            placeholder="Type your application or click Regenerate Draft to generate a fresh draft..."
            className="w-full p-4 rounded-xl border border-slate-300 font-mono text-xs sm:text-sm leading-relaxed text-slate-800 focus:outline-none focus:border-indigo-500"
          />
        </div>

        {/* Inline Multi-Language Translation Section */}
        <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {translateUi(portalLang, 'translateDraftPrompt')}
              </h3>
              <p className="text-xs text-slate-500">{translateUi(portalLang, 'translateDraftHint')}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={draftTranslateLang}
                onChange={(e) => void handleTranslate(e.target.value as LanguageCode)}
                aria-label="Draft translation language"
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800"
              >
                {LANGUAGES.filter((l) => l.code !== 'en').map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.native}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={translating}
                onClick={() => void handleTranslate(draftTranslateLang)}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold transition"
              >
                {translating ? 'Translating...' : translateUi(portalLang, 'translateDraft')}
              </button>
            </div>
          </div>

          <textarea
            rows={8}
            readOnly
            value={translatedDraftText}
            className="w-full p-4 rounded-xl border border-indigo-200 bg-white text-xs sm:text-sm leading-relaxed text-slate-800"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <ReadAloudButton
              text={translatedDraftText}
              title={`Translated Draft (${targetLangObj.label})`}
              langCode={draftTranslateLang}
              portalLang={portalLang}
              onPlay={onReadAloud}
            />
            <button
              type="button"
              onClick={() => onDownloadTxt(translatedDraftText, `GrantDesk_Draft_${draftTranslateLang}.txt`)}
              className="px-3.5 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              {translateUi(portalLang, 'downloadTranslatedTxt')}
            </button>
          </div>
        </div>

        {/* Approval Footer */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-200">
          <label className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={draftReviewed}
              onChange={(e) => onToggleReviewed(e.target.checked)}
              className="w-4 h-4 rounded text-indigo-600"
            />
            <span>{translateUi(portalLang, 'reviewCheckboxLabel')}</span>
          </label>

          <button
            type="button"
            onClick={onApproveDraft}
            className={`px-5 py-2.5 rounded-xl ${
              draftApproved ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-indigo-600 hover:bg-indigo-700'
            } text-white text-xs sm:text-sm font-bold shadow-sm transition`}
          >
            {draftApproved ? translateUi(portalLang, 'approvedGoReview') : translateUi(portalLang, 'approveDraft')}
          </button>
        </div>
      </div>
    </div>
  );
}
