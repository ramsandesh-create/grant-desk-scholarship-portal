import { useEffect, useRef, useState } from 'react';
import { Languages, Loader2, Volume2, X } from 'lucide-react';
import { LANGUAGES } from '../../data/languages';
import { translateViaAi } from '../../services/aiService';
import type { LanguageCode } from '../../types/scholarship';

interface SelectionSpeechMenuProps {
  portalLang: LanguageCode;
  onReadAloud: (text: string, title: string, lang: LanguageCode) => void;
}

export function SelectionSpeechMenu({ portalLang, onReadAloud }: SelectionSpeechMenuProps) {
  const [selectedText, setSelectedText] = useState('');
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const [targetLang, setTargetLang] = useState<LanguageCode>(portalLang);
  const [translatedOutput, setTranslatedOutput] = useState('');
  const [translating, setTranslating] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setTargetLang(portalLang);
  }, [portalLang]);

  useEffect(() => {
    const captureSelection = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) return;
      const text = sel.toString().trim();
      if (text.length < 3) return;
      if (menuRef.current && sel.anchorNode && menuRef.current.contains(sel.anchorNode)) {
        return;
      }
      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;

      setSelectedText(text.slice(0, 1500));
      setTranslatedOutput('');
      setCoords({
        top: Math.max(12, rect.top - 52),
        left: Math.min(Math.max(16, rect.left), window.innerWidth - 340),
      });
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (menuRef.current && menuRef.current.contains(e.target as Node)) return;
      setCoords(null);
    };

    document.addEventListener('mouseup', captureSelection);
    document.addEventListener('touchend', captureSelection);
    document.addEventListener('mousedown', handleMouseDown);
    return () => {
      document.removeEventListener('mouseup', captureSelection);
      document.removeEventListener('touchend', captureSelection);
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, []);

  if (!coords || !selectedText) return null;

  const handleTranslate = async () => {
    setTranslating(true);
    try {
      const res = await translateViaAi(selectedText, 'auto', targetLang);
      setTranslatedOutput(res || selectedText);
    } catch {
      setTranslatedOutput(selectedText);
    } finally {
      setTranslating(false);
    }
  };

  const handleSpeak = () => {
    const spoken = translatedOutput.trim() || selectedText;
    onReadAloud(spoken, 'Selected Lines Audio', targetLang);
  };

  return (
    <div
      ref={menuRef}
      style={{ top: coords.top, left: coords.left }}
      className="fixed z-50 max-w-[330px] bg-ink text-cream rounded-2xl border border-gold/50 shadow-2xl p-2.5 space-y-2 fade-up"
    >
      <div className="flex items-center gap-1.5">
        <select
          value={targetLang}
          onChange={(e) => {
            setTargetLang(e.target.value as LanguageCode);
            setTranslatedOutput('');
          }}
          aria-label="Selection target language"
          className="px-2 py-1 rounded-lg bg-ink-2 border border-ink-3 text-[11px] font-semibold text-white"
        >
          {LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.native}
            </option>
          ))}
        </select>

        <button
          type="button"
          disabled={translating}
          onClick={() => void handleTranslate()}
          className="px-2.5 py-1 rounded-lg bg-gold text-ink text-[11px] font-bold inline-flex items-center gap-1"
        >
          {translating ? <Loader2 className="w-3 h-3 animate-spin" /> : <Languages className="w-3 h-3" />}
          <span>Translate</span>
        </button>

        <button
          type="button"
          onClick={handleSpeak}
          className="px-2.5 py-1 rounded-lg bg-emerald-500 text-white text-[11px] font-bold inline-flex items-center gap-1"
        >
          <Volume2 className="w-3 h-3" />
          <span>Speak</span>
        </button>

        <button
          type="button"
          onClick={() => setCoords(null)}
          aria-label="Close selection tools"
          className="p-1 text-cream/60 hover:text-white ml-auto"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {translatedOutput && (
        <div className="bg-ink-2 rounded-xl p-2 text-[11px] text-cream/95 leading-relaxed border border-ink-3 max-h-32 overflow-y-auto">
          {translatedOutput}
        </div>
      )}
    </div>
  );
}
