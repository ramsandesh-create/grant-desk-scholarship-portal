import { CalendarClock, Globe } from 'lucide-react';
import { LANGUAGES, translateUi } from '../../data/languages';
import type { AlertLog, AppState, LanguageCode, StudentProfile } from '../../types/scholarship';
import { DictateButton, ReadAloudButton } from '../common/AudioActionButtons';

interface AlertsViewProps {
  profile: StudentProfile;
  portalLang: LanguageCode;
  alertTab: AppState['alertTab'];
  alertSubject: string;
  alertMessage: string;
  scheduleDate: string;
  scheduleTime: string;
  alertLanguage: LanguageCode;
  emailEnabled: boolean;
  smsEnabled: boolean;
  alertHistory: AlertLog[];
  activeMicId: string | null;
  onSwitchTab: (tab: AppState['alertTab']) => void;
  onChangeSubject: (val: string) => void;
  onChangeMessage: (val: string) => void;
  onChangeScheduleDate: (val: string) => void;
  onChangeScheduleTime: (val: string) => void;
  onChangeAlertLang: (lang: LanguageCode) => void;
  onToggleEmail: (val: boolean) => void;
  onToggleSms: (val: boolean) => void;
  onDictateMessage: () => void;
  onSendAlert: (mode: 'now' | 'schedule') => void;
  onReadAloud: (text: string, title: string, lang: LanguageCode) => void;
}

export function AlertsView({
  profile,
  portalLang,
  alertTab,
  alertSubject,
  alertMessage,
  scheduleDate,
  scheduleTime,
  alertLanguage,
  emailEnabled,
  smsEnabled,
  alertHistory,
  activeMicId,
  onSwitchTab,
  onChangeSubject,
  onChangeMessage,
  onChangeScheduleDate,
  onChangeScheduleTime,
  onChangeAlertLang,
  onToggleEmail,
  onToggleSms,
  onDictateMessage,
  onSendAlert,
  onReadAloud,
}: AlertsViewProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6 fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{translateUi(portalLang, 'nav_alerts')}</h2>
          <p className="text-xs text-slate-500">
            Automated Email &amp; SMS alerts to {profile.email} &amp; {profile.phone} at your exact scheduled date, time &amp; language
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'deadline', label: translateUi(portalLang, 'tabDeadline') },
            { id: 'status', label: translateUi(portalLang, 'tabStatus') },
            { id: 'custom', label: translateUi(portalLang, 'tabCustom') },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSwitchTab(tab.id as AppState['alertTab'])}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold ${
                alertTab === tab.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Exact Date, Time & Automated Language Scheduler (Point 18) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
        <div>
          <label className="font-semibold text-slate-700 flex items-center gap-1.5 mb-1">
            <CalendarClock className="w-3.5 h-3.5 text-indigo-600" />
            <span>Schedule Date</span>
          </label>
          <input
            type="date"
            value={scheduleDate}
            onChange={(e) => onChangeScheduleDate(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
          />
        </div>

        <div>
          <label className="font-semibold text-slate-700 block mb-1">Schedule Time</label>
          <input
            type="time"
            value={scheduleTime}
            onChange={(e) => onChangeScheduleTime(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
          />
        </div>

        <div>
          <label className="font-semibold text-slate-700 flex items-center gap-1.5 mb-1">
            <Globe className="w-3.5 h-3.5 text-indigo-600" />
            <span>Dispatch Language</span>
          </label>
          <select
            value={alertLanguage}
            onChange={(e) => onChangeAlertLang(e.target.value as LanguageCode)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.native}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            {translateUi(portalLang, 'subjectLabel')}
          </label>
          <input
            type="text"
            value={alertSubject}
            onChange={(e) => onChangeSubject(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-semibold text-slate-700">{translateUi(portalLang, 'messageLabel')}</label>
            <div className="flex items-center gap-2">
              <DictateButton
                isRecording={activeMicId === 'alert-msg'}
                portalLang={portalLang}
                onClick={onDictateMessage}
              />
              <ReadAloudButton
                text={alertMessage}
                title="Alert Message"
                langCode={alertLanguage}
                portalLang={portalLang}
                onPlay={onReadAloud}
              />
            </div>
          </div>
          <textarea
            rows={5}
            data-copilot-id="alert-message"
            value={alertMessage}
            onChange={(e) => onChangeMessage(e.target.value)}
            className="w-full p-3.5 rounded-xl border border-slate-300 text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={`mailto:${encodeURIComponent(profile.email)}?subject=${encodeURIComponent(alertSubject)}&body=${encodeURIComponent(alertMessage)}`}
              className="px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              {translateUi(portalLang, 'openEmailApp')}
            </a>
            <a
              href={`sms:${encodeURIComponent(profile.phone)}?body=${encodeURIComponent(alertMessage)}`}
              className="px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              {translateUi(portalLang, 'openSmsApp')}
            </a>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={emailEnabled}
                onChange={(e) => onToggleEmail(e.target.checked)}
                className="w-4 h-4 rounded text-indigo-600"
              />
              <span>Email</span>
            </label>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={smsEnabled}
                onChange={(e) => onToggleSms(e.target.checked)}
                className="w-4 h-4 rounded text-indigo-600"
              />
              <span>SMS</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onSendAlert('schedule')}
              className="px-4 py-2.5 rounded-xl bg-ink hover:bg-ink-2 text-gold text-xs sm:text-sm font-bold shadow-xs transition"
            >
              Schedule Auto-Dispatch
            </button>
            <button
              type="button"
              onClick={() => onSendAlert('now')}
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs sm:text-sm font-bold shadow-xs transition"
            >
              {translateUi(portalLang, 'sendAlert')}
            </button>
          </div>
        </div>
      </div>

      {/* Alert History */}
      <div className="pt-4 border-t border-slate-200 space-y-3">
        <h3 className="text-sm font-bold text-slate-900">{translateUi(portalLang, 'alertHistoryTitle')}</h3>
        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">{translateUi(portalLang, 'colDate')}</th>
                <th className="px-4 py-2.5">{translateUi(portalLang, 'colChannel')}</th>
                <th className="px-4 py-2.5">{translateUi(portalLang, 'colRecipient')}</th>
                <th className="px-4 py-2.5">{translateUi(portalLang, 'colSubject')}</th>
                <th className="px-4 py-2.5">{translateUi(portalLang, 'colStatus')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {alertHistory.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-2.5 text-slate-500">{a.scheduledFor || a.date}</td>
                  <td className="px-4 py-2.5 font-semibold text-slate-800">{a.channel}</td>
                  <td className="px-4 py-2.5 text-slate-600">{a.recipient}</td>
                  <td className="px-4 py-2.5 text-slate-800">{a.subject}</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`px-2 py-0.5 rounded-full font-semibold ${
                        a.status === 'Scheduled'
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {a.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
