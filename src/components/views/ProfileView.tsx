import { useState, useEffect } from 'react';
import { LANGUAGES, translateUi } from '../../data/languages';
import type { LanguageCode, StudentProfile } from '../../types/scholarship';
import { DictateButton, ReadAloudButton } from '../common/AudioActionButtons';

interface ProfileViewProps {
  profile: StudentProfile;
  portalLang: LanguageCode;
  activeMicId: string | null;
  onSaveProfile: (updated: StudentProfile) => void;
  onDictateField: (fieldId: 'achievements' | 'careerGoals', currentVal: string) => void;
  onReadAloud: (text: string, title: string, lang: LanguageCode) => void;
}

export function ProfileView({
  profile,
  portalLang,
  activeMicId,
  onSaveProfile,
  onDictateField,
  onReadAloud,
}: ProfileViewProps) {
  const [form, setForm] = useState<StudentProfile>(profile);
  const currentLangLabel = LANGUAGES.find((l) => l.code === portalLang)?.label || 'English';

  useEffect(() => {
    setForm(profile);
  }, [profile]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericPercentage = parseFloat(form.percentage.replace(/[^0-9.]/g, '')) || 85;
    const numericIncome = parseFloat(form.income.replace(/[^0-9.]/g, '')) || 240000;
    onSaveProfile({
      ...form,
      numericPercentage,
      numericIncome,
    });
  };

  const summarySpeech = `${form.fullName}, ${form.course} at ${form.institution}, score ${form.percentage}, family income ${form.income}. Achievements: ${form.achievements}. Career goal: ${form.careerGoals}.`;

  const fields: Array<{ key: keyof StudentProfile; labelKey: string; type: string; required: boolean }> = [
    { key: 'fullName', labelKey: 'lblFullName', type: 'text', required: true },
    { key: 'email', labelKey: 'lblEmail', type: 'email', required: true },
    { key: 'phone', labelKey: 'lblPhone', type: 'text', required: true },
    { key: 'course', labelKey: 'lblCourse', type: 'text', required: true },
    { key: 'institution', labelKey: 'lblInstitution', type: 'text', required: true },
    { key: 'percentage', labelKey: 'lblPercentage', type: 'text', required: true },
    { key: 'income', labelKey: 'lblIncome', type: 'text', required: true },
    { key: 'category', labelKey: 'lblCategory', type: 'text', required: false },
    { key: 'state', labelKey: 'lblState', type: 'text', required: false },
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6 fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{translateUi(portalLang, 'nav_profile')}</h2>
          <p className="text-xs text-slate-500">{translateUi(portalLang, 'profileSubHint')}</p>
        </div>
        <div className="flex items-center gap-2">
          <ReadAloudButton
            text={summarySpeech}
            title={translateUi(portalLang, 'nav_profile')}
            langCode={portalLang}
            portalLang={portalLang}
            onPlay={onReadAloud}
          />
          <span className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold">
            {translateUi(portalLang, 'completeBadge')}
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {fields.map((field) => (
            <div key={field.key}>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {translateUi(portalLang, field.labelKey)}
              </label>
              <input
                type={field.type}
                required={field.required}
                data-copilot-id={`profile-${field.key}`}
                value={String(form[field.key])}
                onChange={(e) => setForm((prev) => ({ ...prev, [field.key]: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>
          ))}
        </div>

        {/* Achievements with Multi-Language Voice-to-Text */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <label className="text-xs font-semibold text-slate-700">
              {translateUi(portalLang, 'lblAchievements')}
            </label>
            <DictateButton
              isRecording={activeMicId === 'profile-achievements'}
              portalLang={portalLang}
              languageLabel={currentLangLabel}
              onClick={() => onDictateField('achievements', form.achievements)}
            />
          </div>
          <textarea
            rows={3}
            data-copilot-id="profile-achievements"
            value={form.achievements}
            onChange={(e) => setForm((prev) => ({ ...prev, achievements: e.target.value }))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
          />
        </div>

        {/* Career Goals with Multi-Language Voice-to-Text */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <label className="text-xs font-semibold text-slate-700">
              {translateUi(portalLang, 'lblCareerGoals')}
            </label>
            <DictateButton
              isRecording={activeMicId === 'profile-careerGoals'}
              portalLang={portalLang}
              languageLabel={currentLangLabel}
              onClick={() => onDictateField('careerGoals', form.careerGoals)}
            />
          </div>
          <input
            type="text"
            data-copilot-id="profile-careerGoals"
            value={form.careerGoals}
            onChange={(e) => setForm((prev) => ({ ...prev, careerGoals: e.target.value }))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm transition"
          >
            {translateUi(portalLang, 'saveProfile')}
          </button>
        </div>
      </form>
    </div>
  );
}
