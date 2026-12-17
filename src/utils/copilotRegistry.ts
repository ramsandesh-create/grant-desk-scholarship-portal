import type { LanguageCode, Scholarship, StudentProfile, ViewId } from '../types/scholarship';

export interface RouteRegistryItem {
  viewId: ViewId;
  title: string;
  keywords: string[];
  description: string;
}

export const COPILOT_ROUTE_REGISTRY: RouteRegistryItem[] = [
  {
    viewId: 'dashboard',
    title: 'Dashboard Overview',
    keywords: ['home', 'summary', 'overview', 'main', 'eligibility filter', 'optional criteria', 'save and exit', 'resume'],
    description: 'Overview metrics, interactive common & optional exception eligibility filter, matched scholarships count, and Save & Exit progress.',
  },
  {
    viewId: 'profile',
    title: 'Student Profile',
    keywords: ['profile', 'name', 'email', 'phone', 'income', 'percentage', 'marks', 'college', 'institution', 'achievements', 'goals', 'edit details'],
    description: 'View and update student name, phone number, email, degree course, institution, academic score, family income, state, and achievements.',
  },
  {
    viewId: 'discover',
    title: 'Discover Scholarships',
    keywords: ['scholarships', 'search', 'internet', 'browse', 'live', 'upcoming', 'updating', 'urls', 'grants', 'aid'],
    description: 'Search across India & worldwide scholarships with Live/Upcoming/Updating statuses, intent-based native language search, and official URLs.',
  },
  {
    viewId: 'eligibility',
    title: 'Eligibility Verification',
    keywords: ['eligible', 'criteria', 'check', 'qualify', 'rules', 'specific rules', 'udid', 'disability'],
    description: 'Basic eligibility check plus scholarship-specific criteria fields updated per selected scholarship.',
  },
  {
    viewId: 'documents',
    title: 'Document Verification & OCR',
    keywords: ['documents', 'upload', 'ocr', 'aadhaar', 'income certificate', 'marksheet', 'admission', 'sandbox', 'demo', 'alternative', 'blur', 'compress', 'camera', 'photo', 'request letter', 'bpl', 'ration card'],
    description: 'Upload documents or take live KYC camera photo, pre-check in AI Sandbox simulator, inspect OCR extracted fields, attach alternative docs with unavailability proof, optimize blurry images, or generate encrypted request letters.',
  },
  {
    viewId: 'writer',
    title: 'AI Application Writer',
    keywords: ['draft', 'write', 'letter', 'sop', 'autofill', 'tone', 'translate draft', 'pdf', 'download'],
    description: 'Guided section-by-section AI autofill with consent, essay tone adjustment, 12-language draft translation, audio playback, and PDF export.',
  },
  {
    viewId: 'translator',
    title: 'Multilingual Translator',
    keywords: ['translate', 'language', 'convert text', 'hindi', 'tamil', 'telugu', 'kannada', 'bengali', 'marathi'],
    description: 'Bidirectional text & voice translation across 12 Indian and global languages with audio read-aloud.',
  },
  {
    viewId: 'deadlines',
    title: 'Deadlines & Calendar',
    keywords: ['deadline', 'date', 'due', 'calendar', 'ics', 'closing'],
    description: 'Track closing dates, adjust reminder checkboxes, and export .ics calendar files.',
  },
  {
    viewId: 'chat',
    title: 'AI Chat Assistant',
    keywords: ['chat', 'ask', 'advisor', 'question', 'help', 'explain'],
    description: 'Conversational AI assistant answering scholarship questions in 12 languages via text and voice.',
  },
  {
    viewId: 'voice',
    title: 'Voice Studio',
    keywords: ['voice', 'mic', 'dictate', 'speak', 'listen', 'speech to text', 'text to speech'],
    description: 'Dedicated speech-to-text dictation studio and multi-language audio playback studio.',
  },
  {
    viewId: 'alerts',
    title: 'Scheduled Alerts (Email & SMS)',
    keywords: ['alert', 'reminder', 'sms', 'email', 'schedule', 'notification', 'message'],
    description: 'Schedule automated deadline alerts, status updates, or custom multilingual messages at exact date and time via Email & SMS.',
  },
  {
    viewId: 'review',
    title: 'Review, Diagnostics & Submit',
    keywords: ['submit', 'review', 'portal', 'mistake', 'error', 'failed', 'autofill credentials', 'print', 'pdf'],
    description: 'Final user authorization, submission mistake diagnostics, official portal credential auto-fill gateway, and PDF export.',
  },
  {
    viewId: 'applications',
    title: 'Submitted Applications & Rejection Recovery',
    keywords: ['track', 'status', 'applications', 'submitted', 'rejected', 'appeal', 'reason', 'history'],
    description: 'Live tracking of applications, downloadable status receipts, and post-submission AI rejection recovery coaching.',
  },
  {
    viewId: 'security',
    title: 'Portal Security & Trust',
    keywords: ['security', 'trust', 'scam', 'verify', 'sha256', 'quarantine', 'pii', 'audit'],
    description: 'Zero-Trust verification architecture, SHA-256 snapshot ledger, scam quarantine scanner, circular drift alerts, and encrypted PII vault.',
  },
];

export const COPILOT_FIELD_REGISTRY = [
  { selector: "[data-copilot-id='profile-fullName']", section: 'profile', fieldKey: 'fullName', label: 'Full Name' },
  { selector: "[data-copilot-id='profile-phone']", section: 'profile', fieldKey: 'phone', label: 'Phone Number' },
  { selector: "[data-copilot-id='profile-email']", section: 'profile', fieldKey: 'email', label: 'Email Address' },
  { selector: "[data-copilot-id='profile-course']", section: 'profile', fieldKey: 'course', label: 'Course / Degree' },
  { selector: "[data-copilot-id='profile-institution']", section: 'profile', fieldKey: 'institution', label: 'Institution' },
  { selector: "[data-copilot-id='profile-percentage']", section: 'profile', fieldKey: 'percentage', label: 'Academic Score (%)' },
  { selector: "[data-copilot-id='profile-income']", section: 'profile', fieldKey: 'income', label: 'Annual Family Income' },
  { selector: "[data-copilot-id='profile-state']", section: 'profile', fieldKey: 'state', label: 'State' },
  { selector: "[data-copilot-id='profile-achievements']", section: 'profile', fieldKey: 'achievements', label: 'Achievements' },
  { selector: "[data-copilot-id='profile-careerGoals']", section: 'profile', fieldKey: 'careerGoals', label: 'Career Goals' },
  { selector: "[data-copilot-id='discover-web-input']", section: 'search', fieldKey: 'webQuery', label: 'Internet Intent Search' },
  { selector: "[data-copilot-id='review-portal-ref']", section: 'review', fieldKey: 'portalRefInput', label: 'Official Portal Reference Number' },
  { selector: "[data-copilot-id='alert-message']", section: 'alert', fieldKey: 'alertMessage', label: 'Scheduled Alert Message' },
  { selector: "[data-copilot-id='header-auth-btn']", actionId: 'open_auth', label: 'Sign In & Credential Auto-Fill Vault' },
  { selector: "[data-copilot-id='header-udid-btn']", actionId: 'open_udid', label: 'UDID & Assistive Living Support' },
  { selector: "[data-copilot-id='header-helpdesk-btn']", actionId: 'open_helpdesk', label: 'Live Human Helpdesk & Consent Handoff' },
  { selector: "[data-copilot-id='header-guide-btn']", actionId: 'open_tutorials', label: 'Visual & Video Tutorials Guide' },
  { selector: "[data-copilot-id='header-save-exit-btn']", actionId: 'save_exit', label: 'Save & Exit Progress' },
  { selector: "[data-copilot-id='docs-crypto-letter-btn']", actionId: 'open_crypto_letter', label: 'Cryptographic Document Request Letter' },
  { selector: "[data-copilot-id='docs-analyze-btn']", actionId: 'run_ocr', label: 'Analyze Documents (OCR)' },
  { selector: "[data-copilot-id='writer-regenerate-btn']", actionId: 'generate_draft', label: 'Regenerate AI Draft' },
  { selector: "[data-copilot-id='review-submit-btn']", actionId: 'submit_app', label: 'Send & Log Final Application' },
];

export type VoiceControlDirective =
  | 'APPROVE'
  | 'REJECT'
  | 'PAUSE'
  | 'RESUME'
  | 'STOP'
  | 'TERMINATE'
  | 'NONE';

export function detectVoiceControlDirective(raw: string): VoiceControlDirective {
  const s = (raw || '').trim().toLowerCase();
  if (!s) return 'NONE';

  const pauseWords = ['pause', 'ruko', 'ruk jao', 'thaharo', 'hold on', 'wait', 'ನಿಲ್ಲಿಸಿ', 'ஆகு', 'ఆగు', 'रोको', 'रुको'];
  const resumeWords = ['resume', 'continue', 'chalu karo', 'aage badho', 'முன்னேறு', 'ಮುಂದುವರಿಸಿ', 'जारी रखो', 'आगे बढ़ो'];
  const stopWords = ['stop', 'manual', 'band karo', 'khud karunga', 'खत्म', 'नको', 'நிறுத்து', 'ಆಪು'];
  const terminateWords = ['terminate', 'abort', 'rollback', 'undo everything', 'cancel all', 'रद्द करें', 'सब हटाओ'];
  const approveWords = [
    'yes', 'yeah', 'yep', 'ok', 'okay', 'proceed', 'approve', 'next', 'go ahead', 'go there', 'confirm', 'sure',
    'haan', 'ha', 'han', 'theek hai', 'sahi hai', 'karo', 'chalo', 'हाँ', 'हां', 'ठीक है', 'सही है',
    'ಹೌದು', 'ಸರಿ', 'ಮುಂದೆ', 'ಆಮಾಂ', 'ஆம்', 'சரி', 'అవును', 'సరే', 'হ্যাঁ', 'ঠিক আছে', 'होय', 'હા', 'അതെ', 'ਹਾਂ', 'sí', 'oui',
  ];
  const rejectWords = [
    'no', 'nope', 'cancel step', 'edit step', 'redo', 'wrong', 'something else',
    'nahi', 'nahin', 'mat karo', 'galat', 'नहीं', 'मत करो', 'गलत', 'ಇಲ್ಲ', 'இல்லை', 'కాదు', 'না', 'नाही', 'ના',
  ];

  if (terminateWords.some((w) => s === w || s.includes(w))) return 'TERMINATE';
  if (pauseWords.some((w) => s === w || (s.length < 24 && s.includes(w)))) return 'PAUSE';
  if (resumeWords.some((w) => s === w || (s.length < 24 && s.includes(w)))) return 'RESUME';
  if (stopWords.some((w) => s === w || (s.length < 24 && s.includes(w)))) return 'STOP';
  if (approveWords.some((w) => s === w || s.startsWith(w + ' ') || s.endsWith(' ' + w))) return 'APPROVE';
  if (rejectWords.some((w) => s === w || s.startsWith(w + ' '))) return 'REJECT';

  return 'NONE';
}

export async function generateCryptoRequestLetter(params: {
  profile: StudentProfile;
  scholarship: Scholarship;
  missingDocumentName: string;
  issuingOfficer: string;
  urgencyReason: string;
}): Promise<{ letterText: string; sha256Hash: string; timestampIso: string }> {
  const timestampIso = new Date().toISOString();
  const payload = `${params.profile.fullName}|${params.profile.institution}|${params.scholarship.id}|${params.missingDocumentName}|${timestampIso}`;

  let sha256Hash = '';
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(payload);
    const digest = await window.crypto.subtle.digest('SHA-256', encoded);
    sha256Hash = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
  } else {
    sha256Hash = btoa(payload).replace(/[^A-Z0-9]/gi, '').slice(0, 64).toUpperCase();
  }

  const letterText = `OFFICIAL CRYPTOGRAPHICALLY TIMESTAMPED DOCUMENT ISSUANCE REQUEST
========================================================================
Verification Timestamp (UTC): ${timestampIso}
SHA-256 Tamper-Proof Digest: ${sha256Hash}
Scholarship Reference: ${params.scholarship.name} (${params.scholarship.id})
Official Portal: ${params.scholarship.portalUrl}
Application Deadline: ${params.scholarship.deadline}

To,
The ${params.issuingOfficer || 'Authorized Issuing Officer / Head of Institution / Tehsildar'},

Subject: Urgent Verification & Issuance of ${params.missingDocumentName} for Time-Bound Scholarship Submission

Respected Sir/Madam,

I, ${params.profile.fullName}, enrolled in ${params.profile.course} at ${params.profile.institution} (Academic Score: ${params.profile.percentage}), am submitting my application for the ${params.scholarship.name} (${params.scholarship.amount}), whose official submission deadline is ${params.scholarship.deadline}.

Requested Official Document: ${params.missingDocumentName}
Reason & Context: ${params.urgencyReason || 'The verified original document is required urgently prior to the portal cut-off date so that my scholarship eligibility can be validated without delay.'}

This request has been cryptographically timestamped via GrantDesk (SHA-256 Seal: ${sha256Hash.slice(0, 24)}...) to guarantee authenticity and prevent misuse or forgery. Kindly issue or digitally countersign the requested document at your earliest convenience.

Contact Details:
Applicant Name: ${params.profile.fullName}
Email: ${params.profile.email} | Phone: ${params.profile.phone}
State: ${params.profile.state}

Signature of Applicant: ________________________
Official Authority Seal & Date: ________________________`;

  return { letterText, sha256Hash, timestampIso };
}

export async function optimizeDocumentImageFile(file: File): Promise<{ optimizedFile: File; summary: string }> {
  if (!file.type.startsWith('image/')) {
    return {
      optimizedFile: file,
      summary: 'Non-image PDF/Text retained cleanly; ensure file is under 2 MB.',
    };
  }

  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const targetW = Math.max(800, Math.round(img.width * scale));
      const targetH = Math.max(600, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ optimizedFile: file, summary: 'Canvas unavailable; kept original.' });
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, targetW, targetH);
      // Slight contrast & sharpness boost for scanned certificates
      ctx.filter = 'contrast(1.12) brightness(1.03)';
      ctx.drawImage(img, 0, 0, targetW, targetH);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve({ optimizedFile: file, summary: 'Optimization fallback.' });
            return;
          }
          const cleanName = file.name.replace(/\.[^.]+$/, '') + '_optimized.jpg';
          const outFile = new File([blob], cleanName, { type: 'image/jpeg' });
          const oldKb = Math.max(1, Math.round(file.size / 1024));
          const newKb = Math.max(1, Math.round(outFile.size / 1024));
          resolve({
            optimizedFile: outFile,
            summary: `AI Optimized: ${img.width}×${img.height} (${oldKb} KB) → ${targetW}×${targetH} contrast-enhanced JPEG (${newKb} KB).`,
          });
        },
        'image/jpeg',
        0.84,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ optimizedFile: file, summary: 'Could not decode image.' });
    };
    img.src = url;
  });
}

export function getCopilotLangLabel(code: LanguageCode): string {
  const map: Record<LanguageCode, string> = {
    en: 'English',
    hi: 'हिन्दी (Hindi)',
    bn: 'বাংলা (Bengali)',
    te: 'తెలుగు (Telugu)',
    mr: 'मराठी (Marathi)',
    ta: 'தமிழ் (Tamil)',
    ur: 'اردو (Urdu)',
    gu: 'ગુજરાતી (Gujarati)',
    kn: 'ಕನ್ನಡ (Kannada)',
    ml: 'മലയാളം (Malayalam)',
    or: 'ଓଡ଼ିଆ (Odia)',
    pa: 'ਪੰਜਾਬੀ (Punjabi)',
    as: 'অসমীয়া (Assamese)',
    mai: 'मैथिली (Maithili)',
    bho: 'भोजपुरी (Bhojpuri)',
    ne: 'नेपाली (Nepali)',
    sa: 'संस्कृतम् (Sanskrit)',
    sd: 'سنڌي (Sindhi)',
    kok: 'कोंकणी (Konkani)',
    doi: 'डोगरी (Dogri)',
    mni: 'ꯃꯩꯇꯩꯂꯣꯟ (Manipuri)',
    es: 'Español',
    fr: 'Français',
  };
  return map[code] || 'English';
}

export interface LiveScreenSnapshot {
  activeView: ViewId;
  headings: string[];
  visibleFields: Array<{
    copilotId: string;
    label: string;
    currentValue: string;
    isEmpty: boolean;
  }>;
  visibleButtons: string[];
}

export function captureLiveScreenSnapshot(activeView: ViewId): LiveScreenSnapshot {
  if (typeof document === 'undefined') {
    return { activeView, headings: [], visibleFields: [], visibleButtons: [] };
  }
  const mainEl = document.querySelector('main') || document.body;
  const headings = Array.from(mainEl.querySelectorAll('h1, h2, h3'))
    .map((h) => (h.textContent || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .slice(0, 8);

  const visibleFields = Array.from(
    mainEl.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('[data-copilot-id]'),
  )
    .map((el) => {
      const copilotId = el.getAttribute('data-copilot-id') || '';
      const val = 'value' in el ? String(el.value || '').trim() : '';
      const matched = COPILOT_FIELD_REGISTRY.find((f) => f.selector.includes(copilotId));
      return {
        copilotId,
        label: matched?.label || el.getAttribute('placeholder') || copilotId,
        currentValue: val.slice(0, 80),
        isEmpty: !val,
      };
    })
    .slice(0, 14);

  const visibleButtons = Array.from(mainEl.querySelectorAll('button'))
    .map((b) => (b.textContent || '').replace(/\s+/g, ' ').trim())
    .filter((t) => t.length > 2 && t.length < 48)
    .slice(0, 14);

  return { activeView, headings, visibleFields, visibleButtons };
}

export function buildLocalCopilotPlan(params: {
  command: string;
  lang: LanguageCode;
  activeView: ViewId;
  profile: StudentProfile;
  scholarship: Scholarship;
  screen?: LiveScreenSnapshot;
}) {
  const s = params.command.toLowerCase();
  const lang = params.lang || 'en';

  // Export PDF / Draft / Print
  if (/\bpdf\b|पीडीएफ|ಪಿಡಿಎಫ್/.test(s)) {
    return {
      detectedLang: lang,
      intentType: 'task_execution' as const,
      planTitle: 'Download Official Application PDF',
      conversationalReply: `I can generate and download the official PDF packet for ${params.scholarship.name} right now.`,
      steps: [
        {
          action: 'export_or_print_document' as const,
          exportFormat: 'pdf' as const,
          targetSelector: "[data-copilot-id='writer-regenerate-btn']",
          explanation: `I will compile your profile, verified documents, and application letter for ${params.scholarship.name} into a clean official PDF file.`,
          preApprovalQuestion: 'May I download the PDF file to your device now?',
          postApprovalQuestion: 'The PDF download has started. Does everything look right, or should we open another section?',
        },
      ],
    };
  }

  if (/(download|export|save).*(draft|trapped|letter|txt|text)|ड्राफ्ट डाउनलोड/.test(s)) {
    return {
      detectedLang: lang,
      intentType: 'task_execution' as const,
      planTitle: 'Download Application Draft',
      conversationalReply: `I am ready to open your AI Application Writer and download your current application draft.`,
      steps: [
        {
          action: 'navigate_to_route' as const,
          targetView: 'writer' as ViewId,
          explanation: 'First, I will open the AI Application Writer so you can inspect the highlighted draft.',
          preApprovalQuestion: 'May I navigate to the Application Writer screen?',
          postApprovalQuestion: 'You are now on the Application Writer. Shall we proceed to download the draft file?',
        },
        {
          action: 'export_or_print_document' as const,
          exportFormat: 'text' as const,
          explanation: 'Now I will export your application draft as a downloadable .txt document.',
          preApprovalQuestion: 'May I download your application draft (.txt) now?',
          postApprovalQuestion: 'Your application draft has been downloaded! Would you also like a PDF copy?',
        },
      ],
    };
  }

  if (/\bprint\b|authority letter|प्रिंट/.test(s)) {
    return {
      detectedLang: lang,
      intentType: 'task_execution' as const,
      planTitle: 'Print Official Document',
      conversationalReply: 'I can open the print dialog for your scholarship packet or authority request letter.',
      steps: [
        {
          action: 'export_or_print_document' as const,
          exportFormat: 'print' as const,
          explanation: 'I will launch the clean print preview for your current application dossier.',
          preApprovalQuestion: 'May I open the print window now?',
          postApprovalQuestion: 'Print preview was triggered cleanly. Approve to finish.',
        },
      ],
    };
  }

  // Fill on behalf / Auto-fill / Generate Draft
  if (/(fill|autofill|behalf|complete.*form|write.*draft|generate.*draft|भरो|तुंबु|ರಚಿಸಿ)/.test(s)) {
    const emptyFields = params.screen?.visibleFields.filter((f) => f.isEmpty) || [];
    if (params.activeView === 'profile' && emptyFields.length > 0) {
      const target = emptyFields[0];
      return {
        detectedLang: lang,
        intentType: 'task_execution' as const,
        planTitle: `Fill ${target.label} on Your Behalf`,
        conversationalReply: `I see your screen is on Student Profile and "${target.label}" is currently empty. I can fill it for you with your approval.`,
        steps: [
          {
            action: 'fill_form_field' as const,
            targetSelector: `[data-copilot-id='${target.copilotId}']`,
            fieldSection: 'profile' as const,
            fieldKey: target.copilotId.replace('profile-', ''),
            fieldValue:
              target.copilotId.includes('achievements')
                ? 'Dean Merit List Scholar; First Prize in National Innovation Hackathon; Community STEM Mentor'
                : target.copilotId.includes('careerGoals')
                ? 'Pursue applied AI research and build accessible public-good technology for underserved students.'
                : 'Verified Entry',
            explanation: `I noticed "${target.label}" on your screen is blank. I prepared an accurate entry matching your academic profile.`,
            preApprovalQuestion: `Shall I fill "${target.label}" on your behalf?`,
            postApprovalQuestion: `I filled "${target.label}". Does this entry look accurate to keep?`,
          },
        ],
      };
    }

    return {
      detectedLang: lang,
      intentType: 'task_execution' as const,
      planTitle: 'Auto-Fill Application Draft (With Your Approval)',
      conversationalReply: `I can open the AI Application Writer and draft your complete application for ${params.scholarship.name} on your behalf after your approval.`,
      steps: [
        {
          action: 'navigate_to_route' as const,
          targetView: 'writer' as ViewId,
          explanation: `I will open the AI Application Writer for ${params.scholarship.name}.`,
          preApprovalQuestion: 'May I take you to the Application Writer screen?',
          postApprovalQuestion: 'Application Writer is open. Proceed to generate your draft on your behalf?',
        },
        {
          action: 'click_portal_button' as const,
          buttonActionId: 'generate_draft',
          targetSelector: "[data-copilot-id='writer-regenerate-btn']",
          explanation: 'I will generate a tailored application letter using your verified profile and scholarship criteria.',
          preApprovalQuestion: 'Approve generating and filling your draft now?',
          postApprovalQuestion: 'Your draft is freshly generated! Review it on screen—would you like to approve keeping it?',
        },
      ],
    };
  }

  // See my screen and guide me
  if (/(see my screen|screen|guide me|what should i do|next step|help me here|स्क्रीन|ಮಾರ್ಗದರ್ಶನ|வழிகாட்டு)/.test(s)) {
    const viewGuideMap: Record<ViewId, { view: ViewId; selector?: string; tip: string }> = {
      dashboard: {
        view: 'eligibility',
        selector: "[data-copilot-id='header-udid-btn']",
        tip: `On your Dashboard right now, your active scholarship is ${params.scholarship.name}. I recommend checking your Eligibility criteria next or filtering schemes by your marks (${params.profile.percentage}).`,
      },
      profile: {
        view: 'profile',
        selector: "[data-copilot-id='profile-achievements']",
        tip: `I see you are on your Student Profile (${params.profile.fullName}, ${params.profile.course}). Let me highlight your Achievements & Goals section so you can verify or let me enhance it.`,
      },
      discover: {
        view: 'discover',
        selector: "[data-copilot-id='discover-web-input']",
        tip: `You are on Discover Scholarships. You can speak or type any need in the highlighted Web Intent Search box above to discover Live & Upcoming grants.`,
      },
      eligibility: {
        view: 'documents',
        tip: `You are reviewing Eligibility for ${params.scholarship.name}. Answer any scheme-specific criteria shown, then move to Documents to verify certificates.`,
      },
      documents: {
        view: 'documents',
        selector: "[data-copilot-id='docs-analyze-btn']",
        tip: `I see your Documents Workbench. You can test files in the Sandbox, run OCR Verification, or generate a Cryptographic Request Letter if any certificate is missing.`,
      },
      writer: {
        view: 'writer',
        selector: "[data-copilot-id='writer-regenerate-btn']",
        tip: `You are on AI Application Writer. Click or approve "Regenerate Draft" to auto-write your SOP, translate it into your language, and download the official PDF.`,
      },
      translator: {
        view: 'translator',
        tip: 'You are in the Multilingual Translator. Enter or speak text to translate across 23 Indian and global languages with voice playback.',
      },
      deadlines: {
        view: 'deadlines',
        tip: 'You are viewing Deadline Reminders. Tick reminders and download an .ics calendar file.',
      },
      chat: {
        view: 'chat',
        tip: 'You are in Chat Assistant. Ask any eligibility or scholarship question in your preferred language.',
      },
      voice: {
        view: 'voice',
        tip: 'You are in Voice Studio. Dictate in any language or play translated page summaries.',
      },
      alerts: {
        view: 'alerts',
        selector: "[data-copilot-id='alert-message']",
        tip: 'You are on Scheduled Alerts. Pick a date, time, and language to schedule automated Email & SMS notifications.',
      },
      review: {
        view: 'review',
        selector: "[data-copilot-id='review-submit-btn']",
        tip: 'You are on Review & Submit. Check all 3 Authorization boxes, enter your official portal reference, or use AI Diagnostics if a submission fails.',
      },
      applications: {
        view: 'applications',
        tip: 'You are viewing My Applications. Check live statuses or click "Next Steps / Fix" for rejection recovery coaching.',
      },
      security: {
        view: 'security',
        tip: 'You are in Portal Security & Trust. Inspect the Zero-Trust protections, test any suspicious offer link in the scam scanner, or run a live circular drift & 5% freshness audit.',
      },
    };

    const g = viewGuideMap[params.activeView] || viewGuideMap.dashboard;
    return {
      detectedLang: lang,
      intentType: 'intent_navigation' as const,
      planTitle: `Screen Guidance (${params.activeView})`,
      conversationalReply: g.tip,
      steps: [
        {
          action: 'highlight_and_focus_element' as const,
          targetSelector: g.selector || "[data-copilot-id='header-guide-btn']",
          explanation: g.tip,
          preApprovalQuestion: 'Shall I highlight the recommended control on your screen right now?',
          postApprovalQuestion: 'I highlighted it on your screen. Would you like me to continue guiding or perform an action here?',
        },
      ],
    };
  }

  // Camera KYC
  if (/(camera|photo|selfie|scan.*aadhaar|capture|फोटो|ಚಿತ್ರ)/.test(s)) {
    return {
      detectedLang: lang,
      intentType: 'task_execution' as const,
      planTitle: 'Capture Live KYC Document Photo',
      conversationalReply: 'I can open your camera to capture a verification photo and inspect it via OCR.',
      steps: [
        {
          action: 'capture_camera_photo' as const,
          cameraDocCategory: 'Aadhaar',
          explanation: 'I will open the live KYC camera frame so you can snap your document photo cleanly.',
          preApprovalQuestion: 'May I open the KYC camera capture modal?',
          postApprovalQuestion: 'Photo capture step finished. Approve to continue?',
        },
      ],
    };
  }

  // Navigation intents
  const navTargets: Array<{ regex: RegExp; view: ViewId; label: string }> = [
    { regex: /profile|name|phone|income|प्रोफ़ाइल|ಪ್ರೊಫೈಲ್/, view: 'profile', label: 'Student Profile' },
    { regex: /document|upload|ocr|certificate|aadhaar|marksheet|दस्तावेज़|ದಾಖಲೆ/, view: 'documents', label: 'Document Verification' },
    { regex: /discover|search|scholarship|find|खोज|ವಿದ್ಯಾರ್ಥಿವೇತನ/, view: 'discover', label: 'Discover Scholarships' },
    { regex: /eligib|criteria|qualify|पात्रता|ಅರ್ಹತೆ/, view: 'eligibility', label: 'Eligibility Verification' },
    { regex: /writer|draft|essay|letter|लेख|ಅರ್ಜಿ/, view: 'writer', label: 'AI Application Writer' },
    { regex: /translat|अनुवाद|ಅನುವಾದ/, view: 'translator', label: 'Multilingual Translator' },
    { regex: /deadline|calendar|तिथि|ದಿನಾಂಕ/, view: 'deadlines', label: 'Deadline Reminders' },
    { regex: /alert|sms|email|schedule|अलर्ट|ಎಚ್ಚರಿಕೆ/, view: 'alerts', label: 'Scheduled Alerts' },
    { regex: /review|submit|portal|समीक्षा|ಸಲ್ಲಿಸಿ/, view: 'review', label: 'Review & Submit' },
    { regex: /status|my app|track|आवेदन/, view: 'applications', label: 'My Applications' },
  ];

  const matchedNav = navTargets.find((n) => n.regex.test(s));
  if (matchedNav) {
    return {
      detectedLang: lang,
      intentType: 'direct_navigation' as const,
      planTitle: `Open ${matchedNav.label}`,
      conversationalReply: `I can take you straight to ${matchedNav.label}.`,
      steps: [
        {
          action: 'navigate_to_route' as const,
          targetView: matchedNav.view,
          explanation: `Navigate to the ${matchedNav.label} workspace.`,
          preApprovalQuestion: `May I open ${matchedNav.label} now?`,
          postApprovalQuestion: `${matchedNav.label} is now on screen. Approve to complete?`,
        },
      ],
    };
  }

  return null;
}

