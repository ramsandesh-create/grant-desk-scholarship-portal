import { useEffect, useRef, useState } from 'react';
import {
  Accessibility,
  BookmarkCheck,
  Check,
  ChevronDown,
  Eye,
  Globe,
  Headphones,
  KeyRound,
  Loader2,
  Menu,
  PlayCircle,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { LANGUAGES, translateUi } from '../data/languages';
import type { ActiveToolModal } from './modals/PortalToolsModals';
import type { LanguageCode, Scholarship, ViewId } from '../types/scholarship';

interface TopHeaderProps {
  activeView: ViewId;
  portalLang: LanguageCode;
  selectedScholarship: Scholarship;
  verifiedDocsCount: number;
  draftApproved: boolean;
  isAuthenticated: boolean;
  isPreparingPageAudio: boolean;
  isTranslatingPage?: boolean;
  onOpenMobileMenu: () => void;
  onNavigate: (view: ViewId) => void;
  onChangeLanguage: (lang: LanguageCode) => void;
  onReadFullPage: () => void;
  onOpenToolModal: (modal: ActiveToolModal) => void;
  onOpenScreenGuide: () => void;
  onSaveAndExit: () => void;
}

export function TopHeader({
  activeView,
  portalLang,
  selectedScholarship,
  verifiedDocsCount,
  draftApproved,
  isAuthenticated,
  isPreparingPageAudio,
  isTranslatingPage = false,
  onOpenMobileMenu,
  onNavigate,
  onChangeLanguage,
  onReadFullPage,
  onOpenToolModal,
  onOpenScreenGuide,
  onSaveAndExit,
}: TopHeaderProps) {
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const langDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (langDropdownRef.current && !langDropdownRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const currentLang = LANGUAGES.find((l) => l.code === portalLang) || LANGUAGES[0];

  return (
    <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-cream-3 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 rounded-xl border border-cream-3 bg-white text-ink hover:bg-cream"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-display text-lg sm:text-xl font-bold text-ink truncate">
              {translateUi(portalLang, `nav_${activeView}`)}
            </h1>
            <span className="hidden md:inline text-xs font-medium text-slate-500">
              · Profile 100% · {verifiedDocsCount} Docs Verified · {draftApproved ? 'Draft Approved' : 'Draft Ready'}
            </span>
          </div>
          <p className="text-xs text-slate-500 truncate mt-0.5">
            {translateUi(portalLang, `sub_${activeView}`)}
          </p>
        </div>
      </div>

      {/* Right Controls: Selected Scheme, AI Screen Guide, Support Tools, Save & Exit, Full Page Audio + 23-Language Globe Menu */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-wrap">
        <button
          type="button"
          onClick={() => onNavigate('discover')}
          className="hidden 2xl:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-cream border border-cream-3 text-xs font-medium text-ink hover:border-crimson transition"
        >
          <span className="text-slate-500">{translateUi(portalLang, 'selectedLabel')}</span>
          <span className="font-bold text-ink max-w-[200px] truncate">{selectedScholarship.name}</span>
        </button>

        {/* Dedicated AI Screen Guide & Fill-on-Behalf Trigger */}
        <button
          type="button"
          data-copilot-id="header-screen-guide-btn"
          onClick={onOpenScreenGuide}
          title="Let AI See My Screen, Guide Me & Fill With Approval"
          className="px-3 py-2 rounded-xl bg-crimson hover:bg-crimson-2 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition whitespace-nowrap"
        >
          <Eye className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">AI Screen Guide</span>
          <Sparkles className="w-3 h-3 hidden md:inline text-gold" />
        </button>

        <button
          type="button"
          data-copilot-id="header-guide-btn"
          onClick={() => onOpenToolModal('tutorials')}
          title="Visual & Audio Step-by-Step Guide"
          className="p-2 rounded-xl bg-white border border-cream-3 hover:border-crimson text-ink shadow-2xs transition"
        >
          <PlayCircle className="w-4 h-4 text-ink" />
        </button>

        <button
          type="button"
          data-copilot-id="header-udid-btn"
          onClick={() => onOpenToolModal('udid')}
          title="UDID Home-Visit & Assistive Living Budget"
          className="p-2 rounded-xl bg-white border border-cream-3 hover:border-crimson text-ink shadow-2xs transition"
        >
          <Accessibility className="w-4 h-4 text-emerald-700" />
        </button>

        <button
          type="button"
          data-copilot-id="header-helpdesk-btn"
          onClick={() => onOpenToolModal('helpdesk')}
          title="24×7 Live Human Helpdesk & Emergency Step Handoff"
          className="p-2 rounded-xl bg-white border border-cream-3 hover:border-crimson text-ink shadow-2xs transition"
        >
          <Headphones className="w-4 h-4 text-crimson" />
        </button>

        <button
          type="button"
          data-copilot-id="header-auth-btn"
          onClick={() => onOpenToolModal('auth')}
          title="Multilingual Sign-In & Portal Auto-Fill Vault"
          className={`px-2.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs transition ${
            isAuthenticated
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-white border-cream-3 hover:border-crimson text-ink'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5 text-crimson" />
          <span className="hidden sm:inline">{isAuthenticated ? 'Vault Active' : 'Sign In'}</span>
        </button>

        <button
          type="button"
          data-copilot-id="header-save-exit-btn"
          onClick={onSaveAndExit}
          title="Save & Exit (Auto-Resumes Exactly Here)"
          className="px-2.5 py-2 rounded-xl bg-white border border-cream-3 hover:border-crimson text-xs font-semibold text-ink inline-flex items-center gap-1 shadow-2xs transition"
        >
          <BookmarkCheck className="w-3.5 h-3.5 text-emerald-700" />
          <span className="hidden md:inline">Save &amp; Exit</span>
        </button>

        <button
          type="button"
          disabled={isPreparingPageAudio}
          onClick={onReadFullPage}
          title={translateUi(portalLang, 'listenFullPage')}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cream hover:bg-cream-2 disabled:opacity-60 border border-cream-3 text-xs font-semibold text-ink transition whitespace-nowrap"
        >
          {isPreparingPageAudio ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-crimson" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 text-crimson" />
          )}
          <span className="hidden sm:inline">
            {isPreparingPageAudio
              ? translateUi(portalLang, 'translatingAudio')
              : translateUi(portalLang, 'listenFullPage')}
          </span>
        </button>

        {/* Custom Highlighted 23-Language Globe Menu (Kannada visually highlighted!) */}
        <div ref={langDropdownRef} className="relative" data-no-translate="true">
          <button
            type="button"
            onClick={() => setLangMenuOpen((v) => !v)}
            aria-label="Select Portal Language"
            aria-expanded={langMenuOpen}
            className="flex items-center gap-1.5 bg-white border border-cream-3 hover:border-crimson rounded-xl px-2.5 py-2 shadow-2xs text-xs sm:text-sm font-semibold text-ink transition"
          >
            {isTranslatingPage ? (
              <Loader2 className="w-4 h-4 text-crimson animate-spin shrink-0" />
            ) : (
              <Globe className="w-4 h-4 text-crimson shrink-0" />
            )}
            <span className="max-w-[140px] truncate">{currentLang.native}</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          </button>

          {langMenuOpen && (
            <div className="absolute right-0 mt-2 w-72 max-h-96 overflow-y-auto bg-white rounded-2xl border border-cream-3 shadow-2xl p-1.5 z-50 space-y-1 fade-up">
              <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 border-b border-cream-2">
                Full-Page Translation (21 Indian + Global)
              </div>
              {LANGUAGES.map((l) => {
                const isSelected = l.code === portalLang;
                const isKannada = Boolean(l.highlighted);
                return (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => {
                      onChangeLanguage(l.code);
                      setLangMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between gap-2 transition ${
                      isKannada
                        ? 'bg-gold-soft border-2 border-gold text-ink font-extrabold shadow-2xs'
                        : isSelected
                        ? 'bg-ink text-white font-bold'
                        : 'hover:bg-cream text-ink font-medium'
                    }`}
                  >
                    <span className="truncate">{l.native}</span>
                    <span className="flex items-center gap-1 shrink-0">
                      {isKannada && (
                        <span className="px-1.5 py-0.5 rounded bg-gold text-ink text-[9px] font-extrabold uppercase">
                          Featured
                        </span>
                      )}
                      {isSelected && <Check className="w-3.5 h-3.5 text-emerald-500" />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
