import { useState } from 'react';
import { LANGUAGES, translateUi } from '../../data/languages';
import type { AppState, LanguageCode } from '../../types/scholarship';
import { DictateButton, ReadAloudButton } from '../common/AudioActionButtons';

interface TranslatorViewProps {
  portalLang: LanguageCode;
  fromLang: LanguageCode | 'auto';
  toLang: LanguageCode;
  sourcePreset: AppState['translatorSource'];
  inputText: string;
  outputText: string;
  activeMicId: string | null;
  onChangeFrom: (lang: LanguageCode | 'auto') => void;
  onChangeTo: (lang: LanguageCode) => void;
  onSwap: () => void;
  onLoadPreset: (preset: AppState['translatorSource']) => void;
  onChangeInput: (val: string) => void;
  onTranslate: () => Promise<void>;
  onDictateSource: () => void;
  onDownloadOutput: () => void;
  onReadAloud: (text: string, title: string, lang: LanguageCode) => void;
}

export function TranslatorView({
  portalLang,
  fromLang,
  toLang,
  sourcePreset,
  inputText,
  outputText,
  activeMicId,
  onChangeFrom,
  onChangeTo,
  onSwap,
  onLoadPreset,
  onChangeInput,
  onTranslate,
  onDictateSource,
  onDownloadOutput,
  onReadAloud,
}: TranslatorViewProps) {
  const [translating, setTranslating] = useState(false);
  const toLangObj = LANGUAGES.find((l) => l.code === toLang) || LANGUAGES[3];

  const handleTranslateClick = async () => {
    setTranslating(true);
    try {
      await onTranslate();
    } finally {
      setTranslating(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5 fade-up">
      <div>
        <h2 className="text-lg font-bold text-slate-900">{translateUi(portalLang, 'nav_translator')}</h2>
        <p className="text-xs text-slate-500">{translateUi(portalLang, 'sub_translator')}</p>
      </div>

      {/* Language & Preset Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end bg-slate-50 p-4 rounded-2xl border border-slate-200">
        <div className="sm:col-span-4">
          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
            {translateUi(portalLang, 'fromLabel')}
          </label>
          <select
            value={fromLang}
            onChange={(e) => onChangeFrom(e.target.value as LanguageCode | 'auto')}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-800"
          >
            <option value="auto">{translateUi(portalLang, 'autoDetect')}</option>
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.native}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-1 flex justify-center">
          <button
            type="button"
            onClick={onSwap}
            title="Swap languages"
            className="p-2.5 rounded-xl border border-slate-300 bg-white hover:bg-indigo-50 hover:text-indigo-600 text-slate-700 transition"
          >
            ⇄
          </button>
        </div>

        <div className="sm:col-span-4">
          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
            {translateUi(portalLang, 'toLabel')}
          </label>
          <select
            value={toLang}
            onChange={(e) => onChangeTo(e.target.value as LanguageCode)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-800"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.native}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-3">
          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
            {translateUi(portalLang, 'textSourceLabel')}
          </label>
          <select
            value={sourcePreset}
            onChange={(e) => onLoadPreset(e.target.value as AppState['translatorSource'])}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700"
          >
            <option value="custom">{translateUi(portalLang, 'srcCustom')}</option>
            <option value="draft">{translateUi(portalLang, 'srcDraft')}</option>
            <option value="achievements">{translateUi(portalLang, 'srcAchievements')}</option>
            <option value="summary">{translateUi(portalLang, 'srcSummary')}</option>
          </select>
        </div>
      </div>

      {/* Dual Text Areas */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-600">
              {translateUi(portalLang, 'sourceTextLabel')}
            </span>
            <div className="flex items-center gap-2">
              <DictateButton
                isRecording={activeMicId === 'translator-input'}
                portalLang={portalLang}
                onClick={onDictateSource}
              />
              <ReadAloudButton
                text={inputText}
                title={translateUi(portalLang, 'sourceTextLabel')}
                langCode={fromLang === 'auto' ? 'en' : fromLang}
                portalLang={portalLang}
                onPlay={onReadAloud}
              />
            </div>
          </div>

          <textarea
            rows={7}
            value={inputText}
            onChange={(e) => onChangeInput(e.target.value)}
            placeholder={translateUi(portalLang, 'translatorPlaceholder')}
            className="w-full p-4 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-indigo-700">
              {translateUi(portalLang, 'translationLabel')} ({toLangObj.native})
            </span>
            <ReadAloudButton
              text={outputText}
              title={`${translateUi(portalLang, 'translationLabel')} (${toLangObj.label})`}
              langCode={toLang}
              portalLang={portalLang}
              onPlay={onReadAloud}
            />
          </div>

          <textarea
            rows={7}
            readOnly
            value={outputText}
            className="w-full p-4 rounded-xl border border-indigo-200 bg-indigo-50/30 text-sm text-slate-900 font-medium"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <button
          type="button"
          disabled={translating}
          onClick={() => void handleTranslateClick()}
          className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold transition"
        >
          {translating ? 'Translating...' : translateUi(portalLang, 'translateBtn')}
        </button>
        <button
          type="button"
          onClick={onDownloadOutput}
          className="px-4 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700"
        >
          {translateUi(portalLang, 'downloadTranslation')}
        </button>
      </div>
    </div>
  );
}
