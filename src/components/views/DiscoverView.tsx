import { useMemo, useState } from 'react';
import { AlertTriangle, ExternalLink, FileCheck2, Globe, Loader2, Mic, MicOff, Search, ShieldAlert, ShieldCheck } from 'lucide-react';
import { translateUi } from '../../data/languages';
import type {
  CircularDriftAlert,
  LanguageCode,
  QuarantineRecord,
  Scholarship,
  ScholarshipSourceLink,
  ScholarshipStatus,
  ViewId,
} from '../../types/scholarship';
import { ReadAloudButton } from '../common/AudioActionButtons';

interface DiscoverViewProps {
  scholarships: Scholarship[];
  selectedScholarshipId: string;
  portalLang: LanguageCode;
  webLinks: ScholarshipSourceLink[];
  driftAlerts: CircularDriftAlert[];
  quarantineRecords: QuarantineRecord[];
  activeMicId: string | null;
  onSelectScholarship: (id: string) => void;
  onSearchInternet: (query: string) => Promise<void>;
  onDictateSearch: (setQuery: (q: string) => void) => void;
  onInspectProof: (scholarship: Scholarship) => void;
  onNavigate: (view: ViewId) => void;
  onReadAloud: (text: string, title: string, lang: LanguageCode) => void;
}

const QUICK_TOPICS = [
  'All India UG/PG 2026',
  'Women in STEM & Engineering',
  'Divyang / UDID Assistive Grants',
  'Study Abroad Fully Funded',
  'CSR Corporate Foundations',
  'Deadlines Closing This Month',
];

export function DiscoverView({
  scholarships,
  selectedScholarshipId,
  portalLang,
  webLinks,
  driftAlerts,
  quarantineRecords,
  activeMicId,
  onSelectScholarship,
  onSearchInternet,
  onDictateSearch,
  onInspectProof,
  onNavigate,
  onReadAloud,
}: DiscoverViewProps) {
  const [query, setQuery] = useState('');
  const [webQuery, setWebQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ScholarshipStatus>('ALL');
  const [searchingWeb, setSearchingWeb] = useState(false);

  // FR-4: Check if query / webQuery matches any quarantined scam URL or red flag pattern
  const matchedQuarantine = useMemo(() => {
    const checkStr = `${query} ${webQuery}`.trim().toLowerCase();
    if (!checkStr) return null;
    return (
      quarantineRecords.find(
        (q) =>
          checkStr.includes(q.submitted_url.toLowerCase()) ||
          q.submitted_url.toLowerCase().includes(checkStr) ||
          (checkStr.length > 5 && q.scheme_name.toLowerCase().includes(checkStr)),
      ) || null
    );
  }, [query, webQuery, quarantineRecords]);

  // FR-1 & FR-2: Hide unverified / quarantined listings from active search results unless verified & proof attached
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scholarships.filter((s) => {
      if (s.verification_status !== 'verified') return false;
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.provider.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.deadline.toLowerCase().includes(q) ||
        (s.exceptionTags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [scholarships, query, statusFilter]);

  const handleWebSearch = async (overrideQuery?: string) => {
    const q = (overrideQuery !== undefined ? overrideQuery : webQuery).trim() || 'scholarships fellowships grants 2026';
    if (overrideQuery !== undefined) setWebQuery(overrideQuery);
    setSearchingWeb(true);
    try {
      await onSearchInternet(q);
    } finally {
      setSearchingWeb(false);
    }
  };

  const statusBadgeClass = (st: ScholarshipStatus) =>
    st === 'Live'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : st === 'Upcoming'
      ? 'bg-sky-50 text-sky-700 border-sky-200'
      : 'bg-amber-50 text-amber-800 border-amber-200';

  return (
    <div className="space-y-5 fade-up">
      {/* Intent-Based Multilingual Internet-Wide Search Panel */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3.5">
        <div className="text-xs text-slate-600 font-medium">
          Express your intent in <strong>any Indian or global language</strong> (e.g., income, course, deadline month, or disability support—no exact scholarship name needed).
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1 flex items-center gap-2">
            <div className="relative flex-1">
              <Globe className="w-4 h-4 text-indigo-600 absolute left-3.5 top-3" />
              <input
                type="text"
                data-copilot-id="discover-web-input"
                value={webQuery}
                onChange={(e) => setWebQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleWebSearch();
                  }
                }}
                placeholder={translateUi(portalLang, 'searchWebPlaceholder')}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>
            <button
              type="button"
              onClick={() => onDictateSearch(setWebQuery)}
              title="Speak scholarship intent in any language"
              className={`p-2.5 rounded-xl border transition shrink-0 ${
                activeMicId === 'discover-intent-mic'
                  ? 'bg-rose-600 text-white border-rose-600 mic-recording'
                  : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
              }`}
            >
              {activeMicId === 'discover-intent-mic' ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          </div>
          <button
            type="button"
            disabled={searchingWeb}
            onClick={() => void handleWebSearch()}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shrink-0 transition"
          >
            {searchingWeb ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Globe className="w-4 h-4 text-amber-400" />
            )}
            <span>
              {searchingWeb ? translateUi(portalLang, 'searchingWeb') : translateUi(portalLang, 'searchWebBtn')}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {QUICK_TOPICS.map((topic) => (
            <button
              key={topic}
              type="button"
              disabled={searchingWeb}
              onClick={() => void handleWebSearch(topic)}
              className="px-3 py-1 rounded-full bg-slate-50 hover:bg-indigo-50 hover:text-indigo-700 border border-slate-200 text-xs font-medium text-slate-700 transition"
            >
              {topic}
            </button>
          ))}
        </div>

        {webLinks.length > 0 && (
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="font-semibold text-slate-500">Live Web Sources:</span>
            {webLinks.map((lnk, idx) => (
              <a
                key={`${lnk.uri}-${idx}`}
                href={lnk.uri}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 hover:underline font-medium max-w-[220px] truncate"
              >
                <span className="truncate">{lnk.title}</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Status Filter Tabs (Live / Upcoming / Updating) + Local Directory Filter */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={translateUi(portalLang, 'searchPlaceholder')}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', 'Live', 'Upcoming', 'Updating'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                statusFilter === st
                  ? 'bg-ink text-gold border-ink'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {st === 'ALL' ? `All (${scholarships.length})` : st}
            </button>
          ))}
        </div>

        <div className="text-xs font-semibold text-slate-500 px-1 shrink-0">
          {filtered.length} shown
        </div>
      </div>

      {/* FR-4: Quarantined Scam URL Alert Warning */}
      {matchedQuarantine && (
        <div
          role="alert"
          className="rounded-2xl border-2 border-rose-300 bg-rose-50 p-4 flex items-start justify-between gap-3 text-xs text-rose-950"
        >
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-extrabold">
                WARNING: Quarantined Scam Offer Detected (Risk Score: {matchedQuarantine.risk_score}/100)
              </div>
              <p>
                <strong>{matchedQuarantine.scheme_name}</strong> ({matchedQuarantine.submitted_url}) was blocked by our Zero-Trust Anomaly Engine:{' '}
                {matchedQuarantine.triggered_flags.join(' • ')}.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('security')}
            className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold shrink-0"
          >
            Inspect Quarantine
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filtered.map((s) => {
          const isSelected = selectedScholarshipId === s.id;
          const activeDrift = driftAlerts.find((d) => d.scholarship_id === s.id && !d.acknowledged);
          const hasSnapshotProof = Boolean(s.snapshot?.sha256_hash);
          return (
            <div
              key={s.id}
              className={`bg-white rounded-2xl border ${
                isSelected ? 'border-indigo-500 ring-2 ring-indigo-100' : 'border-slate-200'
              } p-6 shadow-xs flex flex-col justify-between gap-4`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                        {s.category}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${statusBadgeClass(s.status)}`}>
                        {s.status}
                      </span>
                      {s.verification_status === 'verified' && hasSnapshotProof ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold inline-flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3 text-emerald-600" />
                          <span>Verified Official Source</span>
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                          Unverified — Proof Missing
                        </span>
                      )}
                      {typeof s.trust_score === 'number' && (
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-800 border border-slate-200 text-[10px] font-bold">
                          Trust {s.trust_score}/100
                        </span>
                      )}
                      {s.isWebResult && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold uppercase">
                          Web Search Result
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-1">{s.name}</h3>
                    <p className="text-xs text-slate-500">{s.provider}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 shrink-0">
                    {s.matchScore}% Match
                  </span>
                </div>

                {activeDrift && (
                  <div className="rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 flex items-start gap-2 text-[11px] text-amber-950">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Circular Drift Alert:</strong> {activeDrift.summary}
                    </span>
                  </div>
                )}

                <p className="text-xs text-slate-600 leading-relaxed">{s.description}</p>

                <div className="flex flex-wrap gap-2 pt-1">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 text-xs font-semibold">
                    {translateUi(portalLang, 'grantLabel')} {s.amount}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 text-xs font-semibold">
                    {translateUi(portalLang, 'deadlineLabel')} {s.deadline}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs">
                    {translateUi(portalLang, 'minScoreLabel')} {s.minScore}%
                  </span>
                </div>

                <div className="pt-1 flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500">{translateUi(portalLang, 'officialWebsite')}</span>
                  <a
                    href={s.portalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-800 underline truncate"
                  >
                    <span className="truncate">{s.portalLabel}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <ReadAloudButton
                    text={`${s.name} by ${s.provider}. Status ${s.status}. Grant amount ${s.amount}. Deadline ${s.deadline}. ${s.description}`}
                    title={s.name}
                    langCode={portalLang}
                    portalLang={portalLang}
                    onPlay={onReadAloud}
                  />
                  <button
                    type="button"
                    onClick={() => onInspectProof(s)}
                    className="px-2.5 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-900 text-[11px] font-bold inline-flex items-center gap-1 transition"
                  >
                    <FileCheck2 className="w-3.5 h-3.5 text-emerald-700" />
                    <span>View Source Proof</span>
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectScholarship(s.id);
                      onNavigate('eligibility');
                    }}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition"
                  >
                    {translateUi(portalLang, 'checkEligibility')}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectScholarship(s.id)}
                    className={`px-3.5 py-1.5 rounded-xl ${
                      isSelected ? 'bg-emerald-600 text-white' : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                    } text-xs font-semibold transition`}
                  >
                    {isSelected
                      ? translateUi(portalLang, 'selectedScheme')
                      : translateUi(portalLang, 'selectScheme')}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
