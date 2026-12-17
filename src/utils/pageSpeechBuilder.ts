import { LANGUAGES, translateUi } from '../data/languages';
import type { AppState, Scholarship } from '../types/scholarship';

export function buildFullPageSpeechText(
  state: AppState,
  scholarships: Scholarship[],
  selectedScholarship: Scholarship,
  dashboardSummaryText: string,
): string {
  const verifiedDocs = state.documents.filter((d) => d.status === 'Verified');
  const activeRemindersCount = Object.values(state.reminders).filter(Boolean).length;
  const view = state.activeView;
  const pageTitle = translateUi(state.portalLang, `nav_${view}`);
  const pageSubtitle = translateUi(state.portalLang, `sub_${view}`);

  switch (view) {
    case 'dashboard': {
      return [
        `${pageTitle}. ${pageSubtitle}.`,
        dashboardSummaryText,
        `Key metrics: Matched scholarships ${scholarships.length} (top match ${selectedScholarship.matchScore}% for ${selectedScholarship.name}, ${selectedScholarship.amount}). Verified documents: ${verifiedDocs.length} of 4. Application draft status: ${state.draftApproved ? 'Approved and PDF ready' : 'In progress'}. Active deadline reminders: ${activeRemindersCount}, next closing date ${selectedScholarship.deadline}.`,
        `Workspace chapters available: Student Profile for ${state.profile.fullName} (${state.profile.course} at ${state.profile.institution}), Discover Scholarships (${scholarships.length} programs), Eligibility Checker (academic score ${state.profile.percentage}, income ${state.profile.income}), Document Verification (${verifiedDocs.length} of 4 verified), AI Application Writer (${state.draftTone} draft), 12-Language Translator, Deadline Reminders, Multilingual Chat Assistant, and Voice Studio.`,
      ].join(' ');
    }

    case 'profile': {
      const p = state.profile;
      return [
        `${pageTitle}. ${pageSubtitle}.`,
        `Full Name: ${p.fullName}. Email: ${p.email}. Phone: ${p.phone}.`,
        `Course or Degree: ${p.course}. Institution: ${p.institution}. Current Percentage or CGPA: ${p.percentage}.`,
        `Annual Family Income: ${p.income}. Category: ${p.category}. Domicile State: ${p.state}.`,
        `Genuine Achievements: ${p.achievements}. Career Goals: ${p.careerGoals}.`,
      ].join(' ');
    }

    case 'discover': {
      const topList = scholarships
        .slice(0, 15)
        .map(
          (s, idx) =>
            `${idx + 1}. ${s.name} by ${s.provider}. Category: ${s.category}. Grant: ${s.amount}. Deadline: ${s.deadline}. Minimum score: ${s.minScore} percent. Match: ${s.matchScore} percent. ${s.description}`,
        )
        .join(' ');
      return `${pageTitle}. ${pageSubtitle}. Showing ${scholarships.length} total scholarships from curated national, CSR, and international directories plus internet search. ${topList}`;
    }

    case 'eligibility': {
      const scorePassed = state.profile.numericPercentage >= selectedScholarship.minScore;
      const incomePassed = state.profile.numericIncome <= selectedScholarship.maxIncome;
      const docsPassed = verifiedDocs.length >= 2;
      const allPassed = scorePassed && incomePassed && docsPassed;
      return [
        `${pageTitle}. ${pageSubtitle}. Selected scholarship: ${selectedScholarship.name} by ${selectedScholarship.provider}.`,
        `Overall result: ${allPassed ? 'Eligible and ready to proceed to AI Application Writer' : 'Action required on one or more criteria'}.`,
        `Rule 1: Minimum academic score ${selectedScholarship.minScore} percent required; your score is ${state.profile.percentage} — ${scorePassed ? 'Passed' : 'Attention needed'}.`,
        `Rule 2: Annual family income ceiling up to ${selectedScholarship.maxIncome.toLocaleString('en-IN')} rupees; your income is ${state.profile.income} — ${incomePassed ? 'Passed' : 'Attention needed'}.`,
        `Rule 3: Accredited institution and enrolled degree at ${state.profile.institution} — Passed.`,
        `Rule 4: Mandatory identity and academic proofs uploaded (${verifiedDocs.length} verified documents) — ${docsPassed ? 'Passed' : 'Attention needed'}.`,
      ].join(' ');
    }

    case 'documents': {
      const checklistSummary = ['Aadhaar', 'Income Certificate', 'Graduation Marksheets', 'Admission Proof']
        .map((item) => {
          const done = Boolean(state.checklist[item]) || state.documents.some((d) => d.category === item && d.status === 'Verified');
          return `${item}: ${done ? 'Verified' : 'Pending'}`;
        })
        .join(', ');
      const docLines = state.documents.length
        ? state.documents
            .map((d) => {
              const fieldsText = (d.structuredFields || [])
                .filter((f) => f.important)
                .map((f) => `${f.label}: ${f.value}`)
                .join(', ');
              const statusDesc =
                d.status === 'Out of Checklist'
                  ? 'Extracted by OCR, does not match checklist'
                  : d.status;
              return `Document ${d.name}, status ${statusDesc}. ${fieldsText ? `Key fields: ${fieldsText}. ` : ''}${d.notice ? `${d.notice}. ` : ''}Extracted text: ${d.extractedText}`;
            })
            .join(' ')
        : 'No documents uploaded yet. Please select or upload documents from the required checklist.';
      return `${pageTitle}. ${pageSubtitle}. Checklist status: ${checklistSummary}. Uploaded files: ${docLines}`;
    }

    case 'writer': {
      return [
        `${pageTitle}. Tailored to ${selectedScholarship.name}. Current tone: ${state.draftTone}.`,
        `Application draft: ${state.draftText}`,
        state.translatedDraftText.trim()
          ? `Translated copy: ${state.translatedDraftText}`
          : '',
        `Review status: ${state.draftReviewed ? 'Reviewed by applicant' : 'Pending review'}. Approval status: ${state.draftApproved ? 'Approved' : 'Not yet approved'}.`,
      ]
        .filter(Boolean)
        .join(' ');
    }

    case 'translator': {
      const fromName =
        state.translatorFrom === 'auto'
          ? 'Auto-detect'
          : LANGUAGES.find((l) => l.code === state.translatorFrom)?.label || state.translatorFrom;
      const toName = LANGUAGES.find((l) => l.code === state.translatorTo)?.label || state.translatorTo;
      return `${pageTitle}. ${pageSubtitle}. From ${fromName} to ${toName}. Source text: ${state.translatorInput || 'Empty'}. Translated output: ${state.translatorOutput || 'Not translated yet'}.`;
    }

    case 'deadlines': {
      const lines = scholarships
        .map((s) => {
          const days = Math.max(
            1,
            Math.round((new Date(s.deadline).getTime() - new Date('2026-12-10').getTime()) / 86400000),
          );
          const urgent = days <= 18 ? 'Urgent closing soon' : 'Open';
          return `${s.name} by ${s.provider}, grant ${s.amount}, ${days} days left, deadline ${s.deadline}, status ${urgent}, reminder ${state.reminders[s.id] ? 'enabled' : 'off'}.`;
        })
        .join(' ');
      return `${pageTitle}. ${pageSubtitle}. ${lines}`;
    }

    case 'chat': {
      const chatTranscript = state.chatMessages
        .map((m) => `${m.sender === 'user' ? 'Student asked' : 'Assistant replied'}: ${m.text}`)
        .join(' ');
      return `${pageTitle}. ${pageSubtitle}. Conversation history: ${chatTranscript}`;
    }

    case 'voice': {
      const speakName = LANGUAGES.find((l) => l.code === state.voiceSpeakLang)?.label || state.voiceSpeakLang;
      const listenName = LANGUAGES.find((l) => l.code === state.voiceListenLang)?.label || state.voiceListenLang;
      const preview =
        state.voiceListenSource === 'custom'
          ? state.voiceListenCustomText
          : state.voiceListenSource === 'summary'
          ? dashboardSummaryText
          : state.voiceListenSource === 'translated'
          ? state.translatedDraftText || state.draftText
          : state.draftText;
      return `${pageTitle}. ${pageSubtitle}. Dictation language: ${speakName}. Current dictated transcript: ${state.voiceTranscript || 'Empty'}. Audio reader language: ${listenName}. Active text: ${preview}`;
    }

    case 'alerts': {
      const historySummary = state.alertHistory
        .map((a) => `${a.date}, ${a.channel} to ${a.recipient}, subject ${a.subject}, status ${a.status}.`)
        .join(' ');
      return `${pageTitle}. Configured for ${state.profile.email} and ${state.profile.phone}. Subject: ${state.alertSubject}. Message: ${state.alertMessage}. Alert history: ${historySummary}`;
    }

    case 'review': {
      return [
        `${pageTitle}. Selected scholarship: ${selectedScholarship.name} for applicant ${state.profile.fullName}, grant ${selectedScholarship.amount}.`,
        `Authorization checklist: Terms accepted ${state.authChecks.terms ? 'Yes' : 'No'}, Details accurate ${state.authChecks.accurate ? 'Yes' : 'No'}, Portal preparation authorized ${state.authChecks.authorize ? 'Yes' : 'No'}.`,
        `Application draft preview: ${state.draftText}`,
        `Portal submission tracker: Reference ${state.portalRefInput || 'not entered yet'}, current status ${state.portalStatusInput}.`,
      ].join(' ');
    }

    case 'applications': {
      const rows = state.applications
        .map(
          (a) =>
            `Tracking ID ${a.id} for ${a.scholarshipName}, submitted on ${a.submittedDate}, portal reference ${a.portalRef}, status ${a.status}. Notes: ${a.notes}`,
        )
        .join(' ');
      return `${pageTitle}. ${pageSubtitle}. ${state.applications.length} tracked applications. ${rows}`;
    }

    default:
      return `${pageTitle}. ${pageSubtitle}. ${dashboardSummaryText}`;
  }
}
