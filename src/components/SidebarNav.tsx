import {
  Home,
  User,
  Search,
  CheckCircle2,
  FileText,
  PenSquare,
  Languages,
  Calendar,
  MessageSquare,
  Mic,
  Bell,
  ClipboardCheck,
  Archive,
  GraduationCap,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { translateUi } from '../data/languages';
import campusDuskImg from '../assets/images/need_help_campus_1797330642482.jpg';
import type { LanguageCode, ViewId } from '../types/scholarship';

interface SidebarNavProps {
  activeView: ViewId;
  portalLang: LanguageCode;
  mobileOpen: boolean;
  onNavigate: (view: ViewId) => void;
  onCloseMobile: () => void;
  onResetDemo: () => void;
}

const NAV_ITEMS: Array<{ id: ViewId; icon: typeof Home }> = [
  { id: 'dashboard', icon: Home },
  { id: 'profile', icon: User },
  { id: 'discover', icon: Search },
  { id: 'eligibility', icon: CheckCircle2 },
  { id: 'documents', icon: FileText },
  { id: 'writer', icon: PenSquare },
  { id: 'translator', icon: Languages },
  { id: 'deadlines', icon: Calendar },
  { id: 'chat', icon: MessageSquare },
  { id: 'voice', icon: Mic },
  { id: 'alerts', icon: Bell },
  { id: 'review', icon: ClipboardCheck },
  { id: 'applications', icon: Archive },
  { id: 'security', icon: ShieldCheck },
];

export function SidebarNav({
  activeView,
  portalLang,
  mobileOpen,
  onNavigate,
  onCloseMobile,
  onResetDemo,
}: SidebarNavProps) {
  const handleSelect = (id: ViewId) => {
    onNavigate(id);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-ink/60 z-30 lg:hidden"
          aria-hidden="true"
        />
      )}

      {/* Deep Collegiate Navy Sidebar (#152238) */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-[264px] bg-[#152238] text-white flex flex-col transition-transform duration-200 shrink-0 border-r border-white/10 overflow-hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
        aria-label="Primary navigation"
      >
        {/* Subtle Architectural Campus Photo at Sidebar Base */}
        <img
          src={campusDuskImg}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 w-full h-48 object-cover opacity-[0.14] mix-blend-luminosity"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 w-full h-48 bg-gradient-to-t from-[#152238]/60 via-[#152238]/80 to-[#152238]"
        />

        {/* Heraldic Collegiate Crest + GrantDesk Title */}
        <div className="relative z-10 px-5 py-5 border-b border-white/10 flex items-center justify-between">
          <button
            type="button"
            onClick={() => handleSelect('dashboard')}
            className="flex items-center gap-3 text-left min-w-0 group"
          >
            <div className="w-11 h-11 rounded-xl bg-gradient-to-b from-[#8f1d2a] to-[#5e1019] border border-[#d9a84e]/60 text-white flex items-center justify-center shadow-md shrink-0">
              <svg viewBox="0 0 36 40" className="w-6 h-6" fill="none" aria-hidden="true">
                <path
                  d="M4 5h28v15c0 9.5-7 15.2-14 17.8C11 35.2 4 29.5 4 20V5z"
                  fill="#7d1924"
                  stroke="#f4ebd0"
                  strokeWidth="1.8"
                />
                <path d="M18 5.5v31.5M4.5 18h27" stroke="#f4ebd0" strokeOpacity="0.45" strokeWidth="1.2" />
                <path d="M11 12.5h5v4h-5zM20 12.5h5v4h-5zM14 23.5c1.5 1.8 6.5 1.8 8 0" stroke="#f6dfa8" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="font-display font-bold text-lg text-white tracking-tight leading-tight truncate group-hover:text-gold transition-colors">
                {translateUi(portalLang, 'brandName')}
              </div>
              <div className="text-[11px] text-slate-300 font-medium tracking-wide truncate mt-0.5">
                Learn · Apply · Achieve
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden text-white/70 hover:text-white p-1"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation List */}
        <nav className="relative z-10 flex-1 overflow-y-auto sidebar-scroll px-3.5 py-3.5 space-y-1">
          {NAV_ITEMS.map(({ id, icon: Icon }) => {
            const active = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelect(id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-medium transition-all text-left ${
                  active
                    ? 'bg-crimson text-white font-semibold shadow-md border border-white/10'
                    : 'text-slate-200 hover:bg-white/8 hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-300'}`} />
                <span className="truncate">{translateUi(portalLang, `nav_${id}`)}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom Crimson Collegiate Callout Card & Workspace Actions */}
        <div className="relative z-10 p-3.5 space-y-2.5 border-t border-white/10">
          <div className="rounded-2xl bg-gradient-to-br from-[#881b28] to-[#5e1019] border border-white/15 p-4 text-center shadow-lg space-y-2">
            <div className="flex justify-center">
              <GraduationCap className="w-6 h-6 text-[#f2cf88]" />
            </div>
            <div className="font-display font-bold text-sm text-white leading-snug">
              Dream. Apply. Achieve.
            </div>
            <p className="text-[11px] text-white/80 leading-relaxed">
              Your future, our support.
            </p>
            <button
              type="button"
              onClick={() => handleSelect('discover')}
              className="w-full py-1.5 px-3 rounded-xl bg-[#fbf6ec] hover:bg-white text-crimson text-xs font-bold transition shadow-xs"
            >
              Explore Grants →
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 px-1 pt-0.5 text-[11px] text-slate-300">
            <span className="truncate">{translateUi(portalLang, 'autoSaved')}</span>
            <button
              type="button"
              onClick={onResetDemo}
              className="inline-flex items-center gap-1 text-slate-200 hover:text-white font-medium transition shrink-0"
              title={translateUi(portalLang, 'resetDemo')}
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
