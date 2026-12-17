import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Filter,
  GraduationCap,
  Search,
  Sparkles,
  Trophy,
  User,
  Volume2,
} from 'lucide-react';
import heroUniversityImg from '../../assets/images/hero_university_sunset_1797330641186.jpg';
import parliamentImg from '../../assets/images/card_parliament_india_1797330641948.jpg';
import graduatesImg from '../../assets/images/card_graduating_scholars_1797330642132.jpg';
import needHelpCampusImg from '../../assets/images/need_help_campus_1797330642482.jpg';
import { LANGUAGES, translateUi } from '../../data/languages';
import type { AppState, LanguageCode, Scholarship, ViewId } from '../../types/scholarship';

interface DashboardViewProps {
  state: AppState;
  scholarships: Scholarship[];
  selectedScholarship: Scholarship;
  scholarshipsCount: number;
  summaryText: string;
  onNavigate: (view: ViewId) => void;
  onSelectScholarship: (id: string) => void;
  onUpdateQuickEligibility: (
    score: number,
    income: number,
    exceptions: AppState['profile']['exceptions'],
  ) => void;
  onReadAloud: (text: string, title: string, lang: LanguageCode) => void;
  onOpenHelpdesk?: () => void;
}

function formatMonthDay(isoDate: string): { month: string; day: string; daysLeftLabel: string } {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return { month: 'TBD', day: '--', daysLeftLabel: 'Open' };
  }
  const month = parsed.toLocaleDateString('en-US', { month: 'short' }).toUpperCase();
  const day = String(parsed.getDate()).padStart(2, '0');
  const diffDays = Math.ceil((parsed.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  const daysLeftLabel =
    diffDays > 0 ? `${diffDays} days left` : diffDays === 0 ? 'Closes today' : 'Rolling cycle';
  return { month, day, daysLeftLabel };
}

function FeaturedCardMedia({ index, title }: { index: number; title: string }) {
  if (index === 0) {
    return (
      <img
        src={parliamentImg}
        alt={`${title} — Government of India Portal`}
        className="w-full h-36 object-cover object-center group-hover:scale-[1.03] transition-transform duration-500"
      />
    );
  }
  if (index === 1) {
    return (
      <img
        src={graduatesImg}
        alt={`${title} — University Graduates`}
        className="w-full h-36 object-cover object-top group-hover:scale-[1.03] transition-transform duration-500"
      />
    );
  }
  // Card 3: Official myScheme Brand Identity Graphic on clean crisp parchment surface
  return (
    <div className="w-full h-36 bg-[#f7f7f5] flex items-center justify-center px-6 border-b border-cream-2">
      <svg viewBox="0 0 280 96" className="w-48 h-20" role="img" aria-label="myScheme Official Portal">
        <path
          d="M36 42 C 74 10, 148 8, 240 24 C 154 20, 88 26, 46 50 Z"
          fill="#f28c28"
        />
        <path
          d="M52 50 C 96 26, 162 24, 232 34 C 166 32, 108 38, 66 56 Z"
          fill="#2d8a4e"
        />
        <text
          x="140"
          y="74"
          textAnchor="middle"
          fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
          fontWeight="800"
          fontSize="30"
          fill="#232933"
          letterSpacing="-0.5"
        >
          myScheme
        </text>
      </svg>
    </div>
  );
}

export function DashboardView({
  state,
  scholarships,
  selectedScholarship,
  scholarshipsCount,
  summaryText,
  onNavigate,
  onSelectScholarship,
  onUpdateQuickEligibility,
  onReadAloud,
  onOpenHelpdesk,
}: DashboardViewProps) {
  const draftLangLabel = LANGUAGES.find((l) => l.code === state.draftTranslateLang)?.label || 'Bengali';
  const verifiedCount = state.documents.filter((d) => d.status === 'Verified').length;
  const activeRemindersCount = Object.values(state.reminders).filter(Boolean).length;

  const [showOptionalExceptions, setShowOptionalExceptions] = useState(false);
  const [filterScore, setFilterScore] = useState<number>(state.profile.numericPercentage);
  const [filterIncome, setFilterIncome] = useState<number>(state.profile.numericIncome);

  const exceptions = state.profile.exceptions;

  const eligibleScholarships = useMemo(() => {
    return scholarships.filter((s) => {
      if (s.verification_status !== 'verified' || !s.snapshot?.sha256_hash) return false;
      const scoreOk = filterScore >= s.minScore;
      const incomeOk = filterIncome <= s.maxIncome;
      if (!scoreOk || !incomeOk) return false;
      if (s.category.includes('Divyang') && !exceptions.hasDisabilityUdid) return false;
      return true;
    });
  }, [scholarships, filterScore, filterIncome, exceptions.hasDisabilityUdid]);

  const featuredScholarships = useMemo(() => {
    const verifiedWithProof = scholarships.filter(
      (s) => s.verification_status === 'verified' && Boolean(s.snapshot?.sha256_hash),
    );
    return (eligibleScholarships.length >= 3 ? eligibleScholarships : verifiedWithProof).slice(0, 3);
  }, [eligibleScholarships, scholarships]);

  const upcomingDeadlineItems = useMemo(() => scholarships.slice(0, 2), [scholarships]);

  const progressMilestones = useMemo(() => {
    const profileDone = Boolean(state.profile.fullName && state.profile.course);
    const docsDone = verifiedCount > 0;
    const chosenDone = Boolean(selectedScholarship?.id);
    const submitDone = state.applications.length > 0 || state.draftApproved;
    const trackDone = state.applications.length > 0;
    return [
      { id: 'profile' as ViewId, label: 'Profile Setup', done: profileDone },
      { id: 'documents' as ViewId, label: 'Documents Uploaded', done: docsDone },
      { id: 'discover' as ViewId, label: 'Choose Scholarships', done: chosenDone },
      { id: 'review' as ViewId, label: 'Submit Application', done: submitDone },
      { id: 'applications' as ViewId, label: 'Track Status', done: trackDone },
    ];
  }, [
    state.profile.fullName,
    state.profile.course,
    verifiedCount,
    selectedScholarship?.id,
    state.applications.length,
    state.draftApproved,
  ]);

  const completedSteps = progressMilestones.filter((m) => m.done).length;
  const progressPercent = Math.round((completedSteps / progressMilestones.length) * 100);
  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (progressPercent / 100) * ringCircumference;

  const agents: Array<{
    id: ViewId;
    title: string;
    desc: string;
    statusText: string;
  }> = [
    {
      id: 'profile',
      title: translateUi(state.portalLang, 'nav_profile'),
      desc: `${state.profile.fullName} · ${state.profile.course}, ${state.profile.institution}`,
      statusText: translateUi(state.portalLang, 'completeBadge'),
    },
    {
      id: 'discover',
      title: translateUi(state.portalLang, 'nav_discover'),
      desc: `${scholarshipsCount} scholarships indexed · Top: ${selectedScholarship.name}`,
      statusText: `${selectedScholarship.matchScore}% Match`,
    },
    {
      id: 'eligibility',
      title: translateUi(state.portalLang, 'nav_eligibility'),
      desc: `Academic (${state.profile.percentage}) & income (${state.profile.income}) rules`,
      statusText: 'Eligible',
    },
    {
      id: 'documents',
      title: translateUi(state.portalLang, 'nav_documents'),
      desc: `${verifiedCount} OCR verified files (Aadhaar, Marksheets, Bank)`,
      statusText: `${verifiedCount}/4 ${translateUi(state.portalLang, 'statusVerified')}`,
    },
    {
      id: 'writer',
      title: translateUi(state.portalLang, 'nav_writer'),
      desc: `Personalized SOP generated & translated in ${draftLangLabel}`,
      statusText: state.draftApproved ? 'Approved' : 'Draft Ready',
    },
    {
      id: 'translator',
      title: translateUi(state.portalLang, 'nav_translator'),
      desc: '23-language translation with full native audio playback',
      statusText: '23 Languages',
    },
    {
      id: 'deadlines',
      title: translateUi(state.portalLang, 'nav_deadlines'),
      desc: `Next closing: ${selectedScholarship.name} (${selectedScholarship.deadline})`,
      statusText: `${activeRemindersCount} Active`,
    },
    {
      id: 'chat',
      title: translateUi(state.portalLang, 'nav_chat'),
      desc: 'Context-aware AI advisor with multilingual voice & text',
      statusText: 'Interactive',
    },
    {
      id: 'voice',
      title: translateUi(state.portalLang, 'nav_voice'),
      desc: 'Multi-language speech-to-text dictation & audio studio',
      statusText: 'Voice Studio',
    },
  ];

  return (
    <div className="space-y-8 fade-up">
      {/* Photorealistic Classical University Sunset Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-[#152238] text-white shadow-[0_12px_36px_-10px_rgba(21,34,56,0.35)] min-h-[300px] sm:min-h-[330px] flex items-center">
        <img
          src={heroUniversityImg}
          alt="Classical domed university campus building at golden hour sunset"
          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
        />

        {/* Warm Editorial Navy-to-Sunset Gradient Scrim */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#152238]/92 via-[#152238]/65 to-[#3d281e]/35 pointer-events-none"
        />

        <div className="relative z-10 w-full px-7 sm:px-11 py-9 sm:py-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="space-y-4 max-w-2xl">
            <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-200/90">
              <span>GrantDesk Scholarship Portal</span>
              <span className="h-px w-12 bg-white/35" aria-hidden="true" />
            </div>

            <h2 className="font-display text-3xl sm:text-4xl lg:text-[46px] font-bold tracking-tight text-white leading-[1.1] text-balance drop-shadow-xs">
              Unlock Your Academic Potential
            </h2>

            <p className="text-slate-100/95 text-sm sm:text-base leading-relaxed max-w-xl font-normal">
              Discover and apply for scholarships that help you achieve your dreams. Matched for{' '}
              <span className="font-semibold text-[#f5d896]">{state.profile.fullName}</span> with{' '}
              <span className="font-semibold text-white">{selectedScholarship.name}</span>.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('discover')}
                className="px-6 py-3 rounded-xl bg-crimson hover:bg-crimson-2 text-white text-sm font-semibold shadow-md transition inline-flex items-center gap-2"
              >
                <span>Explore Scholarships</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('applications')}
                className="px-6 py-3 rounded-xl bg-[#101a2c]/70 hover:bg-[#101a2c]/90 text-white text-sm font-semibold border border-white/25 backdrop-blur-xs transition"
              >
                Track Your Applications
              </button>

              <button
                type="button"
                onClick={() => onReadAloud(summaryText, 'Dashboard Summary', state.portalLang)}
                className="px-4 py-3 rounded-xl bg-white/12 hover:bg-white/22 text-white text-xs sm:text-sm font-medium border border-white/20 backdrop-blur-xs transition inline-flex items-center gap-1.5"
              >
                <Volume2 className="w-4 h-4 text-[#f5d896]" />
                <span>{translateUi(state.portalLang, 'readAloud')}</span>
              </button>
            </div>
          </div>

          {/* Right Frosted Editorial Quote Card */}
          <div className="lg:w-[276px] shrink-0 rounded-2xl bg-[#121e33]/78 backdrop-blur-md border border-white/18 p-6 text-center shadow-2xl space-y-3.5">
            <div className="flex justify-center">
              <div className="w-11 h-11 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center">
                <GraduationCap className="w-5 h-5 text-white" />
              </div>
            </div>
            <div className="font-display font-bold text-[17px] text-white leading-snug">
              Your Journey Towards a Brighter Future
            </div>
            <div className="h-px w-14 mx-auto bg-white/20" />
            <p className="font-display italic text-xs text-slate-200 leading-relaxed">
              &ldquo;Education is the key to opportunity.&rdquo;
            </p>
          </div>
        </div>
      </section>

      {/* Balanced 2-Column Editorial Bottom Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Left Column: Featured Scholarships + Upcoming Deadlines */}
        <div className="lg:col-span-8 space-y-7">
          {/* Featured Scholarships */}
          <section className="bg-white rounded-2xl border border-cream-3/80 p-6 sm:p-7 shadow-[0_4px_20px_-4px_rgba(21,34,56,0.06)] space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-1 h-5 rounded-full bg-crimson shrink-0" aria-hidden="true" />
                <h3 className="font-display text-xl sm:text-2xl font-bold text-ink">
                  Featured Scholarships
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('discover')}
                className="text-xs sm:text-sm font-semibold text-crimson hover:text-crimson-2 inline-flex items-center gap-1 transition"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {featuredScholarships.map((s, idx) => {
                const isSelected = s.id === selectedScholarship.id;
                const schemeTag =
                  idx === 0 ? 'Government Scheme' : idx === 1 ? 'Fellowship Scheme' : s.category;
                return (
                  <article
                    key={s.id}
                    className={`group rounded-2xl border transition overflow-hidden flex flex-col justify-between bg-white shadow-[0_2px_12px_-3px_rgba(21,34,56,0.06)] ${
                      isSelected
                        ? 'border-crimson ring-1 ring-crimson/20'
                        : 'border-cream-3 hover:border-crimson/50 hover:shadow-md'
                    }`}
                  >
                    <div>
                      <div className="relative overflow-hidden">
                        <FeaturedCardMedia index={idx} title={s.name} />
                        <div className="mt-3 mx-5 flex items-center justify-between gap-1.5 flex-wrap">
                          <span className="px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-900 text-[11px] font-semibold border border-emerald-200/70">
                            {schemeTag}
                          </span>
                          {s.verification_status === 'verified' && (
                            <span className="text-[10px] font-bold text-emerald-700">
                              ✓ Verified Official Source
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="px-5 pt-2.5 pb-4 space-y-2">
                        <h4 className="font-display font-bold text-base text-ink leading-snug line-clamp-2 min-h-[44px]">
                          {s.name}
                        </h4>
                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                          {s.description}
                        </p>
                      </div>
                    </div>

                    <div className="px-5 py-3.5 border-t border-cream-2 flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 text-slate-600 font-medium truncate">
                        <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate tabular-nums">Deadline: {s.deadline}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <a
                          href={s.portalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`Open ${s.portalUrl}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-ink transition"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectScholarship(s.id);
                            onNavigate('discover');
                          }}
                          aria-label={`Select ${s.name}`}
                          className="w-7 h-7 rounded-full bg-crimson-soft text-crimson hover:bg-crimson hover:text-white flex items-center justify-center transition"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* Upcoming Deadlines */}
          <section className="bg-white rounded-2xl border border-cream-3/80 p-6 sm:p-7 shadow-[0_4px_20px_-4px_rgba(21,34,56,0.06)] space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-1 h-5 rounded-full bg-crimson shrink-0" aria-hidden="true" />
                <h3 className="font-display text-xl sm:text-2xl font-bold text-ink">
                  Upcoming Deadlines
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('deadlines')}
                className="text-xs sm:text-sm font-semibold text-crimson hover:text-crimson-2 inline-flex items-center gap-1 transition"
              >
                <span>View Calendar</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-3.5">
              {upcomingDeadlineItems.map((s) => {
                const { month, day, daysLeftLabel } = formatMonthDay(s.deadline);
                return (
                  <div
                    key={s.id}
                    className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 p-4 rounded-xl border border-cream-3 bg-[#faf9f7] hover:bg-white hover:border-crimson/40 transition"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-14 h-14 rounded-xl bg-crimson text-white flex flex-col items-center justify-center shrink-0 shadow-xs">
                        <span className="text-[10px] font-bold tracking-wider opacity-90">{month}</span>
                        <span className="font-display text-xl font-bold leading-none mt-0.5 tabular-nums">{day}</span>
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <button
                          type="button"
                          onClick={() => onSelectScholarship(s.id)}
                          className="font-display font-bold text-[15px] sm:text-base text-ink hover:text-crimson text-left truncate block max-w-full transition"
                        >
                          {s.name}
                        </button>
                        <div className="text-xs text-slate-600 truncate">
                          {s.provider} · {s.amount}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="px-3 py-1 rounded-full bg-crimson-soft text-crimson text-xs font-semibold tabular-nums">
                        {daysLeftLabel}
                      </span>
                      <a
                        href={s.portalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg border border-cream-3 bg-white hover:border-crimson text-ink transition"
                        title={`Visit ${s.portalUrl}`}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Column: Progress Ring, Need Help Crimson Banner, Quick Links */}
        <aside className="lg:col-span-4 space-y-6">
          {/* Your Application Progress */}
          <section className="bg-white rounded-2xl border border-cream-3/80 p-6 shadow-[0_4px_20px_-4px_rgba(21,34,56,0.06)] space-y-5">
            <h3 className="font-display text-xl font-bold text-ink">
              Your Application Progress
            </h3>

            <div className="flex items-center gap-5">
              {/* Circular Maroon Progress Ring */}
              <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
                <svg className="w-28 h-28 -rotate-90" viewBox="0 0 112 112" aria-hidden="true">
                  <circle
                    cx="56"
                    cy="56"
                    r={ringRadius}
                    fill="none"
                    stroke="#ebe9e3"
                    strokeWidth="9"
                  />
                  <circle
                    cx="56"
                    cy="56"
                    r={ringRadius}
                    fill="none"
                    stroke="#7A1C24"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="transition-all duration-500"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-2xl font-extrabold text-ink tabular-nums leading-none">
                    {progressPercent}%
                  </span>
                  <span className="text-[11px] text-slate-500 font-medium mt-1">Complete</span>
                </div>
              </div>

              {/* Interactive Checklist */}
              <div className="flex-1 space-y-2.5 min-w-0">
                {progressMilestones.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    className="w-full flex items-center gap-2.5 text-left text-xs group"
                  >
                    <span
                      className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 border transition ${
                        item.done
                          ? 'bg-crimson border-crimson text-white'
                          : 'border-slate-300 text-transparent group-hover:border-crimson'
                      }`}
                    >
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </span>
                    <span
                      className={`truncate transition ${
                        item.done
                          ? 'text-ink font-semibold group-hover:text-crimson'
                          : 'text-slate-500 group-hover:text-ink'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Need Help? Maroon Card with Photorealistic Dusk University Backdrop */}
          <section className="relative overflow-hidden rounded-2xl bg-[#7A1C24] text-white p-6 shadow-[0_8px_24px_-6px_rgba(122,28,36,0.45)]">
            <img
              src={needHelpCampusImg}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-25 mix-blend-luminosity"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#7A1C24] via-[#7A1C24]/92 to-[#581118]/75"
            />

            <div className="relative z-10 flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-white/12 border border-white/18 flex items-center justify-center shrink-0">
                <Trophy className="w-5 h-5 text-[#f5d896]" />
              </div>
              <div className="space-y-3 min-w-0">
                <div>
                  <h3 className="font-display text-xl font-bold leading-snug">Need Help?</h3>
                  <p className="text-xs text-white/85 mt-1 leading-relaxed">
                    Our support team &amp; AI guide are here for you 24/7.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => (onOpenHelpdesk ? onOpenHelpdesk() : onNavigate('chat'))}
                  className="px-4 py-2 rounded-xl bg-[#fbf6ec] hover:bg-white text-crimson text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition"
                >
                  <span>Contact Support</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </section>

          {/* Quick Links */}
          <section className="bg-white rounded-2xl border border-cream-3/80 p-6 shadow-[0_4px_20px_-4px_rgba(21,34,56,0.06)] space-y-4">
            <h3 className="font-display text-xl font-bold text-ink">Quick Links</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3">
              {[
                { label: 'Browse Scholarships', view: 'discover' as ViewId, icon: Search },
                { label: 'Manage Applications', view: 'applications' as ViewId, icon: FileText },
                { label: 'Update Profile', view: 'profile' as ViewId, icon: User },
                { label: 'View Resources', view: 'writer' as ViewId, icon: BookOpen },
              ].map(({ label, view, icon: Icon }) => (
                <button
                  key={view}
                  type="button"
                  onClick={() => onNavigate(view)}
                  className="p-3.5 rounded-xl border border-cream-3 bg-[#faf9f7] hover:bg-white hover:border-crimson/50 text-center flex flex-col items-center justify-center gap-2 transition group"
                >
                  <Icon className="w-4 h-4 text-ink group-hover:text-crimson transition" />
                  <span className="text-[11px] font-semibold text-ink leading-tight">{label}</span>
                </button>
              ))}
            </div>
          </section>
        </aside>
      </div>

      {/* Common Eligibility Quick-Filter (Across All Portals) */}
      <section className="bg-white rounded-2xl border border-cream-3/80 p-6 sm:p-7 shadow-[0_4px_20px_-4px_rgba(21,34,56,0.06)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Filter className="w-4 h-4 text-crimson" />
            <div>
              <h3 className="font-display text-lg font-bold text-ink">
                Common Scholarship Eligibility Quick-Filter
              </h3>
              <p className="text-xs text-slate-500">
                Adjust core marks &amp; family income criteria to see instantly which schemes you qualify for.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowOptionalExceptions((v) => !v)}
            className="px-3.5 py-2 rounded-xl border border-cream-3 hover:border-crimson text-xs font-semibold text-ink inline-flex items-center gap-1.5 transition"
          >
            <Sparkles className="w-3.5 h-3.5 text-crimson" />
            <span>Optional Exception Criteria</span>
            {showOptionalExceptions ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 items-end">
          <div>
            <label className="text-xs font-semibold text-ink block mb-1.5">
              Academic Score ({filterScore}%)
            </label>
            <input
              type="range"
              min={35}
              max={100}
              value={filterScore}
              onChange={(e) => {
                const next = Number(e.target.value);
                setFilterScore(next);
                onUpdateQuickEligibility(next, filterIncome, exceptions);
              }}
              className="w-full"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-ink block mb-1.5">
              Annual Family Income Ceiling
            </label>
            <select
              value={filterIncome}
              onChange={(e) => {
                const next = Number(e.target.value);
                setFilterIncome(next);
                onUpdateQuickEligibility(filterScore, next, exceptions);
              }}
              className="w-full px-3 py-2.5 rounded-xl border border-cream-3 text-xs bg-white font-semibold text-ink"
            >
              <option value={240000}>Up to ₹2,40,000</option>
              <option value={450000}>Up to ₹4,50,000</option>
              <option value={600000}>Up to ₹6,00,000</option>
              <option value={800000}>Up to ₹8,00,000</option>
              <option value={1500000}>Up to ₹15,00,000</option>
              <option value={9999999}>No Income Limit</option>
            </select>
          </div>

          <div className="flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-crimson-soft border border-crimson/25 text-xs">
            <span className="font-bold text-ink tabular-nums">
              {eligibleScholarships.length} Eligible Schemes Ready
            </span>
            <button
              type="button"
              onClick={() => onNavigate('discover')}
              className="font-bold text-crimson hover:underline"
            >
              Explore →
            </button>
          </div>
        </div>

        {showOptionalExceptions && (
          <div className="p-4 rounded-xl bg-cream border border-cream-3 space-y-2.5 text-xs">
            <div className="font-bold text-ink">
              Optional criteria (applicable for select specialized schemes):
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <label className="flex items-center gap-2 cursor-pointer text-ink">
                <input
                  type="checkbox"
                  checked={exceptions.hasDisabilityUdid}
                  onChange={(e) =>
                    onUpdateQuickEligibility(filterScore, filterIncome, {
                      ...exceptions,
                      hasDisabilityUdid: e.target.checked,
                    })
                  }
                  className="w-4 h-4 rounded accent-crimson"
                />
                <span>PwD / UDID Card</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-ink">
                <input
                  type="checkbox"
                  checked={exceptions.hasBplOrRationCard}
                  onChange={(e) =>
                    onUpdateQuickEligibility(filterScore, filterIncome, {
                      ...exceptions,
                      hasBplOrRationCard: e.target.checked,
                    })
                  }
                  className="w-4 h-4 rounded accent-crimson"
                />
                <span>BPL / Ration Card</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-ink">
                <input
                  type="checkbox"
                  checked={exceptions.isSingleGirlChild}
                  onChange={(e) =>
                    onUpdateQuickEligibility(filterScore, filterIncome, {
                      ...exceptions,
                      isSingleGirlChild: e.target.checked,
                    })
                  }
                  className="w-4 h-4 rounded accent-crimson"
                />
                <span>Single Girl Child</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-ink">
                <input
                  type="checkbox"
                  checked={exceptions.isMinorityCategory}
                  onChange={(e) =>
                    onUpdateQuickEligibility(filterScore, filterIncome, {
                      ...exceptions,
                      isMinorityCategory: e.target.checked,
                    })
                  }
                  className="w-4 h-4 rounded accent-crimson"
                />
                <span>Minority Scholarship Quota</span>
              </label>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          {eligibleScholarships.slice(0, 6).map((s) => (
            <div
              key={s.id}
              className={`px-3 py-1.5 rounded-xl border text-xs flex items-center gap-2 transition ${
                s.id === selectedScholarship.id
                  ? 'border-crimson bg-crimson-soft/60'
                  : 'border-cream-3 bg-[#faf9f7] hover:bg-white'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectScholarship(s.id)}
                className="font-semibold text-ink hover:text-crimson"
              >
                {s.name}
              </button>
              <span className="text-[11px] font-medium text-slate-500">· {s.status}</span>
              <a
                href={s.portalUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={`Official URL: ${s.portalUrl}`}
                className="text-crimson hover:text-crimson-2"
              >
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* Portal Agent Workspace Modules */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="w-1 h-5 rounded-full bg-crimson shrink-0" aria-hidden="true" />
            <h3 className="font-display text-xl font-bold text-ink">
              {translateUi(state.portalLang, 'pipelineTitle')}
            </h3>
          </div>
          <span className="text-xs text-slate-500">{translateUi(state.portalLang, 'pipelineHint')}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {agents.map((ag) => (
            <button
              key={ag.id}
              type="button"
              onClick={() => onNavigate(ag.id)}
              className="group cursor-pointer text-left bg-white rounded-2xl border border-cream-3/80 hover:border-crimson/60 shadow-[0_4px_20px_-4px_rgba(21,34,56,0.05)] hover:shadow-md p-6 transition flex flex-col justify-between gap-4"
            >
              <div className="space-y-2 w-full">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-display font-bold text-ink group-hover:text-crimson transition text-base">
                    {ag.title}
                  </h4>
                  <span className="text-[11px] font-semibold text-crimson shrink-0">
                    {ag.statusText}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{ag.desc}</p>
              </div>
              <div className="text-xs font-semibold text-ink group-hover:text-crimson transition inline-flex items-center gap-1">
                <span>{translateUi(state.portalLang, 'openModule')}</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
