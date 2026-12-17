import { ExternalLink } from 'lucide-react';
import { translateUi } from '../../data/languages';
import type { LanguageCode, Scholarship } from '../../types/scholarship';
import { ReadAloudButton } from '../common/AudioActionButtons';

interface DeadlinesViewProps {
  scholarships: Scholarship[];
  reminders: Record<string, boolean>;
  portalLang: LanguageCode;
  onUpdateDeadline: (id: string, date: string) => void;
  onToggleReminder: (id: string, checked: boolean) => void;
  onDownloadIcs: () => void;
  onOpenPortalModal: (id: string) => void;
  onReadAloud: (text: string, title: string, lang: LanguageCode) => void;
}

export function DeadlinesView({
  scholarships,
  reminders,
  portalLang,
  onUpdateDeadline,
  onToggleReminder,
  onDownloadIcs,
  onOpenPortalModal,
  onReadAloud,
}: DeadlinesViewProps) {
  const reminderLines = scholarships.map((s) => {
    const days = Math.max(
      1,
      Math.round((new Date(s.deadline).getTime() - new Date('2026-12-10').getTime()) / 86400000),
    );
    return `${s.name}: ${days} days left, deadline ${s.deadline}`;
  });
  const fullReminderSpeech = `Upcoming scholarship deadlines: ${reminderLines.join('. ')}`;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5 fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{translateUi(portalLang, 'nav_deadlines')}</h2>
          <p className="text-xs text-slate-500">{translateUi(portalLang, 'sub_deadlines')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onDownloadIcs}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition"
          >
            📅 {translateUi(portalLang, 'downloadIcs')}
          </button>
          <ReadAloudButton
            text={fullReminderSpeech}
            title={translateUi(portalLang, 'nav_deadlines')}
            langCode={portalLang}
            portalLang={portalLang}
            onPlay={onReadAloud}
          />
        </div>
      </div>

      <div className="space-y-3">
        {scholarships.map((s) => {
          const days = Math.max(
            1,
            Math.round((new Date(s.deadline).getTime() - new Date('2026-12-10').getTime()) / 86400000),
          );
          const urgent = days <= 18;
          return (
            <div
              key={s.id}
              className="p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-[220px] flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`w-2.5 h-2.5 rounded-full ${urgent ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                  <h3 className="font-bold text-sm text-slate-900">{s.name}</h3>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      urgent ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {urgent ? translateUi(portalLang, 'closingSoon') : translateUi(portalLang, 'openStatus')}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  {s.provider} • Grant: {s.amount}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <div className="text-center px-3 py-1 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-lg font-extrabold text-slate-900 leading-none">{days}</div>
                  <div className="text-[10px] font-semibold text-slate-500 uppercase mt-0.5">
                    {translateUi(portalLang, 'daysLeft')}
                  </div>
                </div>

                <input
                  type="date"
                  value={s.deadline}
                  onChange={(e) => onUpdateDeadline(s.id, e.target.value)}
                  aria-label={`Deadline for ${s.name}`}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800"
                />

                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(reminders[s.id])}
                    onChange={(e) => onToggleReminder(s.id, e.target.checked)}
                    className="w-4 h-4 rounded text-indigo-600"
                  />
                  <span>{translateUi(portalLang, 'remindMe')}</span>
                </label>

                <button
                  type="button"
                  onClick={() => onOpenPortalModal(s.id)}
                  title={`Open Verified Official Portal (${s.portalLabel})`}
                  className="p-2 rounded-xl border border-slate-200 hover:bg-indigo-50 hover:text-indigo-600 text-slate-600 transition"
                >
                  <ExternalLink className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
