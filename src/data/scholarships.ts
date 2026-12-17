import type {
  AppState,
  CircularDriftAlert,
  DocumentAccessLog,
  OutcomeTagType,
  QuarantineRecord,
  Scholarship,
  StudentProfile,
} from '../types/scholarship';
import { generateTranslatedApplicationDraft } from './languages';
import {
  buildSeedSnapshot,
  computeTrustMetrics,
  createAccessAuditLog,
  evaluateDocumentVaultMeta,
} from '../utils/zeroTrustVault';

type RawScholarshipSeed = Omit<
  Scholarship,
  'verification_status' | 'verified_source_partner' | 'trust_score' | 'trust_breakdown' | 'snapshot'
> & {
  verification_status?: Scholarship['verification_status'];
  verified_source_partner?: string;
};

const RAW_SCHOLARSHIP_SEEDS: RawScholarshipSeed[] = [
  {
    id: 'SCH-004',
    name: 'Postgraduate Scholarship',
    provider: 'University Grants Commission (UGC) · Govt. of India',
    amount: '₹1,20,000 / year',
    numericAmount: 120000,
    deadline: '2026-12-28',
    status: 'Live',
    category: 'Postgraduate / Merit',
    minScore: 75,
    maxIncome: 600000,
    matchScore: 96,
    portalUrl: 'https://scholarships.gov.in/',
    portalLabel: 'scholarships.gov.in (UGC NSP)',
    description:
      'Supports high-achieving engineering and science graduates pursuing postgraduate research and data science specializations.',
    exceptionTags: ['First-Gen Scholar', 'Merit Rank'],
    acceptedAlternatives: [
      'Provisional Degree + Final Semester Result Printout (attested by Dean)',
      'Tehsildar Income Application Receipt + Employer Pay Slip (if Income Cert delayed)',
    ],
    probableSources: {
      Aadhaar: 'UIDAI e-Aadhaar Portal (myaadhaar.uidai.gov.in) or Campus Aadhaar Kendra',
      'Income Certificate': 'State e-District / Nadakacheri / Tehsildar Revenue Office (Mandal Office)',
      'Graduation Marksheets': 'University Controller of Examinations / Academic Section Counter 2',
      'Admission Proof': 'Institute Academic Registrar Office (Bonafide Certificate) + Bank Branch Passbook',
    },
    specificCriteria: [
      { key: 'gateScore', label: 'GATE / GPAT / Postgraduate Rank (Optional/If Applicable)', type: 'text', hint: 'Enter rank or score if admitted under PG merit quota' },
      { key: 'fullTimePg', label: 'Enrolled in Full-Time Regular PG Programme', type: 'select', options: ['Yes — Regular Full-Time', 'No — Part-Time / Distance'], hint: 'UGC PG scholarship requires regular full-time enrollment' },
    ],
  },
  {
    id: 'SCH-006',
    name: 'Reliance Foundation Postgraduate Scholarship',
    provider: 'Reliance Foundation',
    amount: '₹6,00,000 (Total Grant)',
    numericAmount: 600000,
    deadline: '2027-02-05',
    status: 'Live',
    category: 'AI & Computer Science',
    minScore: 75,
    maxIncome: 1500000,
    matchScore: 95,
    portalUrl: 'https://www.scholarships.reliancefoundation.org/',
    portalLabel: 'scholarships.reliancefoundation.org',
    description:
      'Supports future leaders in Artificial Intelligence, Computer Science, and Data Science across premier Indian institutes.',
    exceptionTags: ['STEM Leadership', 'Aptitude Test'],
    acceptedAlternatives: [
      'Offer Letter + Fee Payment Receipt (if Bonafide Certificate is pending)',
      'Guardian Self-Declaration + ITR Acknowledgement (while Tehsildar Income Cert is under process)',
    ],
    specificCriteria: [
      { key: 'stemDomain', label: 'Specialization Stream', type: 'select', options: ['AI / Data Science', 'Computer Science', 'Renewable Energy / Sustainability', 'Life Sciences'], hint: 'Must be an eligible future-technology PG specialization' },
      { key: 'aptitudeReady', label: 'Willing to Complete 60-Min Online Aptitude Test', type: 'select', options: ['Yes', 'Needs Accessibility Accommodation (Extra Time/Scribe)'], hint: 'Select accommodation if you need UDID exam support' },
    ],
  },
  {
    id: 'SCH-001',
    name: 'National Scholarship Programme (NSP)',
    provider: 'Ministry of Electronics & IT · Govt. of India',
    amount: '₹85,000 / year',
    numericAmount: 85000,
    deadline: '2026-12-24',
    status: 'Live',
    category: 'Central Sector Merit',
    minScore: 80,
    maxIncome: 450000,
    matchScore: 94,
    portalUrl: 'https://scholarships.gov.in/',
    portalLabel: 'scholarships.gov.in (NSP Central)',
    description:
      'Central sector merit-cum-means financial assistance for top-performing university students across accredited Indian institutions.',
    exceptionTags: ['BPL / Ration Card Priority', 'Minority Quota'],
    acceptedAlternatives: [
      'Aadhaar Enrolment Slip (EID) + College Photo ID (if PVC Aadhaar reprint pending)',
      'State Ration / BPL Income Certificate Receipt (if fresh annual cert is awaiting signature)',
    ],
    specificCriteria: [
      { key: 'otrNumber', label: 'NSP One-Time Registration (OTR) ID', type: 'text', hint: 'Required on scholarships.gov.in since 2024-25 cycle' },
      { key: 'hosteller', label: 'Day Scholar or Hosteller', type: 'select', options: ['Hosteller', 'Day Scholar'], hint: 'Hostellers receive higher maintenance allowance' },
    ],
  },
  {
    id: 'SCH-002',
    name: 'Top Class Education Scheme',
    provider: 'Ministry of Social Justice & Empowerment',
    amount: '₹2,00,000 / year',
    numericAmount: 200000,
    deadline: '2027-01-10',
    status: 'Updating',
    category: 'Premier Institutions (IIT/NIT)',
    minScore: 70,
    maxIncome: 800000,
    matchScore: 92,
    portalUrl: 'https://scholarships.gov.in/',
    portalLabel: 'scholarships.gov.in (Top Class)',
    description:
      'Full tuition fee reimbursement, living expenses, and computer grant for students admitted to notified premier institutes like IIT Madras.',
    exceptionTags: ['SC /PwD / UDID Eligible', 'Computer Grant'],
    specificCriteria: [
      { key: 'notifiedInstitute', label: 'Admitted via JEE / GATE / CAT into Notified Institute', type: 'select', options: ['Yes — IIT/NIT/IIM/IIIT', 'Other State University'], hint: 'Covers up to ₹2L tuition + ₹45,000 computer allowance' },
    ],
  },
  {
    id: 'SCH-005',
    name: 'INSPIRE Scholarship for Higher Education',
    provider: 'Department of Science & Technology (DST)',
    amount: '₹80,000 / year',
    numericAmount: 80000,
    deadline: '2027-01-18',
    status: 'Live',
    category: 'Science & Innovation',
    minScore: 85,
    maxIncome: 1000000,
    matchScore: 91,
    portalUrl: 'https://online-inspire.gov.in/',
    portalLabel: 'online-inspire.gov.in (DST)',
    description:
      'Awarded to top 1% science and technology scholars demonstrating research aptitude and national Olympiad excellence.',
    exceptionTags: ['Top 1% Board Merit', 'Basic Sciences'],
  },
  {
    id: 'SCH-003',
    name: 'AICTE Pragati & Technical Merit Scholarship',
    provider: 'All India Council for Technical Education (AICTE)',
    amount: '₹50,000 / year',
    numericAmount: 50000,
    deadline: '2026-12-20',
    status: 'Live',
    category: 'Technical Education',
    minScore: 65,
    maxIncome: 800000,
    matchScore: 88,
    portalUrl: 'https://www.aicte-india.org/schemes/students-development-schemes',
    portalLabel: 'aicte-india.org (Schemes)',
    description:
      'Technical degree and diploma scholarship encouraging innovation, computing, and applied engineering excellence.',
    exceptionTags: ['Single Girl Child / Female', 'AICTE Approved'],
  },
  {
    id: 'SCH-023',
    name: 'AICTE Saksham Scholarship (Differently Abled / UDID)',
    provider: 'AICTE · Ministry of Education',
    amount: '₹50,000 / year + Assistive Allowance',
    numericAmount: 95000,
    deadline: '2027-01-31',
    status: 'Live',
    category: 'Divyang / Assistive Aid',
    minScore: 50,
    maxIncome: 800000,
    matchScore: 90,
    portalUrl: 'https://scholarships.gov.in/',
    portalLabel: 'scholarships.gov.in (Saksham)',
    description:
      'Dedicated financial support for differently abled students (≥40% disability / UDID) in technical education, integrated with GrantDesk assistive device & home-visit medical verification support.',
    exceptionTags: ['Disability / UDID ≥40%', 'Assistive Equipment'],
    acceptedAlternatives: [
      'UDID Enrolment Acknowledgement + Interim Civil Surgeon Certificate (while Permanent UDID Medical Board visit is scheduled)',
    ],
    specificCriteria: [
      { key: 'udidPercent', label: 'Disability Percentage (≥40% required)', type: 'number', hint: 'Use GrantDesk UDID Home-Visit Coordinator if card is pending' },
      { key: 'assistiveNeed', label: 'Primary Assistive Support Needed', type: 'select', options: ['Screen Reader / Braille Tech', 'Mobility Device / Transport', 'Scribe / Exam Reader', 'Hostel Attendant'], hint: 'GrantDesk includes this exact cost breakdown in your application' },
    ],
  },
  {
    id: 'SCH-007',
    name: 'PM Yasasvi Central Sector Scholarship',
    provider: 'Ministry of Social Justice & Empowerment · NTA',
    amount: '₹1,25,000 / year',
    numericAmount: 125000,
    deadline: '2027-01-25',
    status: 'Live',
    category: 'Merit & Tuition Grant',
    minScore: 70,
    maxIncome: 250000,
    matchScore: 90,
    portalUrl: 'https://yet.nta.ac.in/',
    portalLabel: 'yet.nta.ac.in (PM Yasasvi)',
    description:
      'Covers full tuition fees and hostel allowances for meritorious students from low-income families studying at top-ranked institutions.',
    exceptionTags: ['OBC / EBC / DNT', 'BPL Priority'],
  },
  {
    id: 'SCH-008',
    name: 'HDFC Bank Parivartan ECSS Programme',
    provider: 'HDFC Bank CSR · Parivartan',
    amount: '₹75,000 / year',
    numericAmount: 75000,
    deadline: '2027-01-30',
    status: 'Live',
    category: 'Merit-cum-Means CSR',
    minScore: 55,
    maxIncome: 250000,
    matchScore: 89,
    portalUrl: 'https://www.buddy4study.com/page/hdfc-bank-parivartans-ecs-scholarship',
    portalLabel: 'buddy4study.com (HDFC ECSS)',
    description:
      'Supports undergraduate and postgraduate students facing financial challenges to continue professional technical education.',
    exceptionTags: ['Crisis / Financial Hardship', 'BPL Helpful'],
  },
  {
    id: 'SCH-009',
    name: 'Reliance Foundation Undergraduate Scholarship',
    provider: 'Reliance Foundation',
    amount: '₹2,00,000 (Total Grant)',
    numericAmount: 200000,
    deadline: '2027-02-12',
    status: 'Upcoming',
    category: 'Undergraduate Merit',
    minScore: 60,
    maxIncome: 1500000,
    matchScore: 93,
    portalUrl: 'https://www.scholarships.reliancefoundation.org/',
    portalLabel: 'scholarships.reliancefoundation.org',
    description:
      'Merit-cum-means scholarship awarding up to ₹2 lakh for full-time undergraduate students across all streams in India.',
  },
  {
    id: 'SCH-010',
    name: 'Tata Capital Pankh Scholarship Programme',
    provider: 'Tata Capital Limited CSR',
    amount: '₹50,000 / year',
    numericAmount: 50000,
    deadline: '2027-02-15',
    status: 'Live',
    category: 'CSR Technical Grant',
    minScore: 60,
    maxIncome: 250000,
    matchScore: 87,
    portalUrl: 'https://www.buddy4study.com/page/the-tata-capital-pankh-scholarship-programme',
    portalLabel: 'buddy4study.com (Tata Pankh)',
    description:
      'Covers up to 80% of tuition fees for meritorious students enrolled in undergraduate, diploma, or polytechnic programmes.',
  },
  {
    id: 'SCH-011',
    name: 'ONGC Foundation Merit Scholarship',
    provider: 'Oil & Natural Gas Corporation (ONGC Foundation)',
    amount: '₹48,000 / year',
    numericAmount: 48000,
    deadline: '2027-02-20',
    status: 'Upcoming',
    category: 'Engineering & PSU CSR',
    minScore: 60,
    maxIncome: 450000,
    matchScore: 86,
    portalUrl: 'https://ongcscholar.org/',
    portalLabel: 'ongcscholar.org',
    description:
      'Supports meritorious engineering, MBBS, MBA, and Master in Geology/Geophysics students from economically weaker backgrounds.',
  },
  {
    id: 'SCH-012',
    name: 'LIC Golden Jubilee Scholarship Scheme',
    provider: 'Life Insurance Corporation of India (LIC)',
    amount: '₹40,000 / year',
    numericAmount: 40000,
    deadline: '2027-01-22',
    status: 'Live',
    category: 'National Financial Aid',
    minScore: 60,
    maxIncome: 250000,
    matchScore: 85,
    portalUrl: 'https://licindia.in/golden-jubilee-foundation',
    portalLabel: 'licindia.in (Golden Jubilee)',
    description:
      'Provides recurring financial assistance to meritorious students from economically constrained households pursuing higher studies.',
    exceptionTags: ['Single Girl Child', 'Low Income'],
  },
  {
    id: 'SCH-013',
    name: 'Kotak Kanya Scholarship',
    provider: 'Kotak Mahindra Group & Kotak Education Foundation',
    amount: '₹1,50,000 / year',
    numericAmount: 150000,
    deadline: '2027-02-10',
    status: 'Upcoming',
    category: 'Women in Professional Studies',
    minScore: 75,
    maxIncome: 600000,
    matchScore: 84,
    portalUrl: 'https://www.buddy4study.com/page/kotak-kanya-scholarship',
    portalLabel: 'buddy4study.com (Kotak Kanya)',
    description:
      'Supports meritorious female students pursuing professional graduation degrees in engineering, medicine, architecture, and design.',
    exceptionTags: ['Women / Single Girl Child'],
  },
  {
    id: 'SCH-014',
    name: 'Aditya Birla Scholarship Programme',
    provider: 'Aditya Birla Group',
    amount: '₹1,80,000 / year',
    numericAmount: 180000,
    deadline: '2027-03-05',
    status: 'Upcoming',
    category: 'Premier Institutes (IIT/IIM)',
    minScore: 75,
    maxIncome: 1500000,
    matchScore: 91,
    portalUrl: 'https://www.adityabirlascholars.net/',
    portalLabel: 'adityabirlascholars.net',
    description:
      'Prestigious merit fellowship for scholars admitted to IITs, IIMs, BITS Pilani, and premier national law universities.',
  },
  {
    id: 'SCH-015',
    name: 'Sitaram Jindal Foundation Scholarship',
    provider: 'Sitaram Jindal Foundation',
    amount: '₹38,400 / year',
    numericAmount: 38400,
    deadline: '2027-03-15',
    status: 'Live',
    category: 'Philanthropic Trust',
    minScore: 65,
    maxIncome: 400000,
    matchScore: 85,
    portalUrl: 'https://www.sitaramjindalfoundation.org/scholarships-for-students-in-india.php',
    portalLabel: 'sitaramjindalfoundation.org',
    description:
      'Year-round charitable scholarship assisting deserving engineering, science, and postgraduate students across India.',
  },
  {
    id: 'SCH-016',
    name: 'JN Tata Endowment Loan Scholarship',
    provider: 'Tata Trusts · JN Tata Endowment',
    amount: '₹10,00,000 (Loan + Gift Award)',
    numericAmount: 1000000,
    deadline: '2027-03-10',
    status: 'Updating',
    category: 'Global Higher Studies',
    minScore: 75,
    maxIncome: 2500000,
    matchScore: 88,
    portalUrl: 'https://jntataendowment.org/',
    portalLabel: 'jntataendowment.org',
    description:
      'Low-interest loan scholarship with travel grant and partial gift waiver for Indian students pursuing postgraduate studies abroad.',
  },
  {
    id: 'SCH-017',
    name: 'Narotam Sekhsaria Foundation PG Scholarship',
    provider: 'Narotam Sekhsaria Foundation',
    amount: '₹20,00,000 (Merit Award)',
    numericAmount: 2000000,
    deadline: '2027-03-18',
    status: 'Upcoming',
    category: 'Postgraduate Research',
    minScore: 80,
    maxIncome: 2500000,
    matchScore: 89,
    portalUrl: 'https://pg.nsfoundation.co.in/',
    portalLabel: 'pg.nsfoundation.co.in',
    description:
      'Interest-free scholarship award for outstanding Indian graduates pursuing Masters and PhD degrees at top global or Indian universities.',
  },
  {
    id: 'SCH-018',
    name: 'Inlaks Shivdasani Scholarship',
    provider: 'Inlaks Shivdasani Foundation',
    amount: 'USD 100,000 (Full Funding)',
    numericAmount: 8500000,
    deadline: '2027-03-22',
    status: 'Upcoming',
    category: 'International Fellowship',
    minScore: 80,
    maxIncome: 5000000,
    matchScore: 84,
    portalUrl: 'https://www.inlaksfoundation.org/scholarships/',
    portalLabel: 'inlaksfoundation.org',
    description:
      'Covers full tuition, living allowance, and airfare for exceptional Indian students admitted to top universities in the US, UK, or Europe.',
  },
  {
    id: 'SCH-019',
    name: 'Fulbright-Nehru Master’s Fellowship',
    provider: 'USIEF · U.S. Dept of State & Govt. of India',
    amount: 'Full Tuition + Living Stipend',
    numericAmount: 4500000,
    deadline: '2027-05-15',
    status: 'Upcoming',
    category: 'International (USA)',
    minScore: 75,
    maxIncome: 5000000,
    matchScore: 83,
    portalUrl: 'https://www.usief.org.in/Fellowships/Fulbright-Nehru-Masters-Fellowships.aspx',
    portalLabel: 'usief.org.in (Fulbright)',
    description:
      'Fully funded graduate fellowship in the United States covering J-1 visa, tuition, round-trip airfare, and monthly living stipend.',
  },
  {
    id: 'SCH-020',
    name: 'Erasmus Mundus Joint Master Scholarship',
    provider: 'European Commission · Education & Culture',
    amount: '€1,400 / month + Full Tuition',
    numericAmount: 2400000,
    deadline: '2027-02-25',
    status: 'Live',
    category: 'International (Europe)',
    minScore: 75,
    maxIncome: 9999999,
    matchScore: 86,
    portalUrl: 'https://www.eacea.ec.europa.eu/scholarships/erasmus-mundus-catalogue_en',
    portalLabel: 'eacea.ec.europa.eu (Erasmus)',
    description:
      'EU-funded consortium scholarship covering tuition fees, travel, visa, and monthly living stipend across multiple European universities.',
  },
  {
    id: 'SCH-021',
    name: 'Chevening International Scholarship',
    provider: 'UK Foreign, Commonwealth & Development Office',
    amount: 'Full UK Tuition + Stipend',
    numericAmount: 3800000,
    deadline: '2027-11-01',
    status: 'Updating',
    category: 'International (UK)',
    minScore: 70,
    maxIncome: 9999999,
    matchScore: 82,
    portalUrl: 'https://www.chevening.org/scholarships/',
    portalLabel: 'chevening.org',
    description:
      'Global UK government scholarship funding one-year master’s degrees at any accredited UK university for future leaders.',
  },
  {
    id: 'SCH-022',
    name: 'DAAD Study Scholarships (STEM & Engineering)',
    provider: 'German Academic Exchange Service (DAAD)',
    amount: '€934 / month + Travel & Insurance',
    numericAmount: 1200000,
    deadline: '2027-04-30',
    status: 'Live',
    category: 'International (Germany)',
    minScore: 75,
    maxIncome: 9999999,
    matchScore: 84,
    portalUrl: 'https://www.daad.in/en/find-funding/scholarship-database/',
    portalLabel: 'daad.in (Database)',
    description:
      'Supports STEM, engineering, and postgraduate research scholars pursuing accredited Master’s or research stays in Germany.',
  },
];

export const DEFAULT_OUTCOME_COUNTS: Record<string, Record<OutcomeTagType, number>> = {
  'SCH-004': { Approved: 418, 'Rejected: Doc Expired': 14, 'Portal Down': 9, 'Delayed Disbursement': 27 },
  'SCH-006': { Approved: 295, 'Rejected: Doc Expired': 6, 'Portal Down': 2, 'Delayed Disbursement': 8 },
  'SCH-001': { Approved: 812, 'Rejected: Doc Expired': 39, 'Portal Down': 22, 'Delayed Disbursement': 54 },
  'SCH-002': { Approved: 194, 'Rejected: Doc Expired': 18, 'Portal Down': 11, 'Delayed Disbursement': 29 },
  'SCH-005': { Approved: 342, 'Rejected: Doc Expired': 7, 'Portal Down': 4, 'Delayed Disbursement': 12 },
  'SCH-003': { Approved: 520, 'Rejected: Doc Expired': 21, 'Portal Down': 8, 'Delayed Disbursement': 19 },
  'SCH-023': { Approved: 164, 'Rejected: Doc Expired': 5, 'Portal Down': 3, 'Delayed Disbursement': 7 },
};

export const DEFAULT_SCHOLARSHIPS: Scholarship[] = RAW_SCHOLARSHIP_SEEDS.map((raw) => {
  const snapshot = buildSeedSnapshot(raw);
  const baseObj: Scholarship = {
    ...raw,
    verification_status: raw.verification_status || 'verified',
    snapshot,
  };
  const trust = computeTrustMetrics(baseObj, DEFAULT_OUTCOME_COUNTS[raw.id]);
  return {
    ...baseObj,
    ...trust,
  };
});

export const INITIAL_DRIFT_ALERTS: CircularDriftAlert[] = [
  {
    id: 'DRIFT-SCH-002-1',
    scholarship_id: 'SCH-002',
    scholarship_name: 'Top Class Education Scheme',
    field_changed: 'required_documents',
    old_value: 'Aadhaar, Income Certificate, Marksheets',
    new_value: 'Aadhaar, Fresh FY Income Certificate, Marksheets, NSP OTR ID',
    severity: 'high',
    summary: 'Mid-cycle circular update: NSP One-Time Registration (OTR) ID is now mandatory before institute verification.',
    detected_at: '2026-12-13T10:15:00.000Z',
    acknowledged: false,
  },
  {
    id: 'DRIFT-SCH-001-1',
    scholarship_id: 'SCH-001',
    scholarship_name: 'National Scholarship Programme (NSP)',
    field_changed: 'deadline_at',
    old_value: '2026-12-31',
    new_value: '2026-12-24',
    severity: 'high',
    summary: 'Ministry circular pulled closing deadline 7 days earlier from Dec 31 to Dec 24. Submit documents ahead of institute verification cutoff.',
    detected_at: '2026-12-12T16:40:00.000Z',
    acknowledged: false,
  },
];

export const INITIAL_QUARANTINE_RECORDS: QuarantineRecord[] = [
  {
    id: 'QRN-DEMO-001',
    scheme_name: 'PM Free Laptop & ₹50,000 Instant Student Grant',
    submitted_url: 'https://pm-free-scholarshlp-gov-in.xyz/apply-now',
    risk_score: 96,
    triggered_flags: [
      'Upfront Registration / Processing Fee Request',
      'Lookalike / Typosquatted Official Domain (pm-free-scholarshlp-gov-in.xyz)',
      'Logically Impossible Guarantee / Zero-Criteria Cash Claim',
    ],
    quarantined_at: '2026-12-14T06:20:00.000Z',
    reason: 'Blocked automatically by Zero-Trust Anomaly Engine: asks for ₹499 registration deposit and mimics .gov.in domain.',
  },
  {
    id: 'QRN-DEMO-002',
    scheme_name: 'Fast-Track Merit Payout Helpdesk (WhatsApp Direct)',
    submitted_url: 'https://chat.whatsapp.com/FakeGrantDeskOffer991',
    risk_score: 88,
    triggered_flags: [
      'WhatsApp / Telegram-Only Submission Link',
      'Personal UPI / Bank Account Payment Prompt',
    ],
    quarantined_at: '2026-12-13T14:05:00.000Z',
    reason: 'Blocked automatically: routes applicants to an unverified WhatsApp group requesting personal UPI verification.',
  },
];

export const DEFAULT_PROFILE: StudentProfile = {
  fullName: 'Sharukh Khan',
  email: 'billonare@gmail.com',
  phone: '+91 98765 43210',
  course: 'B.Tech CSE',
  institution: 'IIT Madras',
  percentage: '85%',
  numericPercentage: 85,
  income: '₹2,40,000',
  numericIncome: 240000,
  category: 'General / Merit-cum-Means',
  state: 'Tamil Nadu',
  achievements:
    "National Science Olympiad Gold Medalist; Built an AI crop disease detector for local farmers; Dean's Merit List 2025",
  careerGoals: 'Become a data scientist',
  exceptions: {
    hasDisabilityUdid: false,
    disabilityPercent: 0,
    hasBplOrRationCard: false,
    isSingleGirlChild: false,
    isFirstGenScholar: true,
    isMinorityCategory: false,
  },
  specificAnswers: {},
};

export function buildDefaultDraft(
  profile: StudentProfile,
  scholarship: Scholarship,
  tone: AppState['draftTone'] = 'Formal Academic',
): string {
  const toneIntro =
    tone === 'Impact-Focused'
      ? `Driven by a commitment to applying artificial intelligence for grassroots social impact, I am honored to submit my application for the ${scholarship.name}.`
      : tone === 'Concise'
      ? `I am writing to apply for the ${scholarship.name} to support my advanced studies in Computer Science and Data Science.`
      : `I am writing to formally submit my application for the ${scholarship.name} offered through the ${scholarship.provider}.`;

  return `To,
The Selection Committee,
${scholarship.name},
${scholarship.provider},
Official Portal: ${scholarship.portalUrl}

Subject: Application for ${scholarship.name} (${scholarship.id})

Respected Sir/Madam,

${toneIntro} I am currently pursuing ${profile.course} at ${profile.institution}, where I have maintained a strong academic record of ${profile.percentage}. My annual family income is ${profile.income}, and receiving this scholarship will significantly alleviate financial constraints and enable me to dedicate my full focus to academic research.

During my undergraduate studies, I have actively pursued excellence in computing and applied problem-solving. My key achievements include:
• ${profile.achievements}

My long-term career goal is to ${profile.careerGoals.toLowerCase()}, leveraging machine learning and statistical modeling to solve real-world healthcare, agricultural, and public-infrastructure challenges in India.

I have attached my verified supporting documents (Aadhaar Identity Proof, Academic Marksheets, and DBT-enabled Bank Passbook) for your review. I assure the committee that all information provided in this application is accurate and true to the best of my knowledge.

Thank you very much for considering my application.

Yours sincerely,

${profile.fullName}
Course & Institution: ${profile.course}, ${profile.institution}
Email: ${profile.email} | Phone: ${profile.phone}`;
}

export const STORAGE_KEY = 'grantdesk_state_v1';

export function createInitialState(): AppState {
  const firstScholarship = DEFAULT_SCHOLARSHIPS[0];
  const initialDraft = buildDefaultDraft(DEFAULT_PROFILE, firstScholarship, 'Formal Academic');
  const initialTranslated = generateTranslatedApplicationDraft('bn', DEFAULT_PROFILE, firstScholarship, initialDraft);

  return {
    activeView: 'dashboard',
    portalLang: 'en',
    selectedScholarshipId: firstScholarship.id,
    webScholarships: [],
    profile: { ...DEFAULT_PROFILE, exceptions: { ...DEFAULT_PROFILE.exceptions }, specificAnswers: {} },
    documents: [
      {
        id: 'doc-1',
        name: 'EAadhaar_Identity.pdf',
        category: 'Aadhaar',
        status: 'Verified',
        size: '420 KB',
        uploadedAt: '2026-12-08',
        showText: false,
        extractedText:
          'GOVERNMENT OF INDIA | UNIQUE IDENTIFICATION AUTHORITY OF INDIA (UIDAI)\nName: Sharukh Khan\nDOB: 14/05/2003 | Gender: Male\nAadhaar Number: XXXX-XXXX-4829\nAddress: IIT Madras Campus, Guindy, Chennai, Tamil Nadu - 600036\nVerification Status: Digitally Signed & Valid',
        structuredFields: [
          { label: 'Candidate Name', value: 'Sharukh Khan', important: true },
          { label: 'Aadhaar Number', value: 'XXXX-XXXX-4829', important: true },
          { label: 'Verification Status', value: 'Digitally Signed & Valid', important: true },
          { label: 'Date of Birth', value: '14/05/2003', important: false },
          { label: 'Domicile State', value: 'Tamil Nadu (600036)', important: true },
        ],
        vaultMeta: evaluateDocumentVaultMeta(
          'Aadhaar',
          'GOVERNMENT OF INDIA | UNIQUE IDENTIFICATION AUTHORITY OF INDIA (UIDAI)\nName: Sharukh Khan\nAadhaar Number: XXXX-XXXX-4829',
          '2026-12-08',
        ),
      },
      {
        id: 'doc-2',
        name: '12th_Marks_Transcript.jpg',
        category: 'Graduation Marksheets',
        status: 'Verified',
        size: '1.1 MB',
        uploadedAt: '2026-12-08',
        showText: false,
        extractedText:
          'CENTRAL BOARD OF SECONDARY EDUCATION — ACADEMIC TRANSCRIPT\nCandidate Name: Sharukh Khan | Institution: IIT Madras (B.Tech CSE)\nAggregate Percentage: 85.0% (First Class with Distinction)\nMathematics: 94/100 | Computer Science: 96/100 | Physics: 88/100',
        structuredFields: [
          { label: 'Candidate Name', value: 'Sharukh Khan', important: true },
          { label: 'Aggregate Score', value: '85.0% (First Class)', important: true },
          { label: 'Institution & Course', value: 'IIT Madras (B.Tech CSE)', important: true },
          { label: 'Core STEM Marks', value: 'Math 94, CS 96, Physics 88', important: false },
        ],
        vaultMeta: evaluateDocumentVaultMeta(
          'Graduation Marksheets',
          'CENTRAL BOARD OF SECONDARY EDUCATION — ACADEMIC TRANSCRIPT\nCandidate Name: Sharukh Khan | Aggregate Percentage: 85.0%',
          '2026-12-08',
        ),
      },
      {
        id: 'doc-3',
        name: 'Bank_Passbook_DBT.pdf',
        category: 'Admission Proof',
        status: 'Verified',
        size: '315 KB',
        uploadedAt: '2026-12-09',
        showText: false,
        extractedText:
          'STATE BANK OF INDIA — IIT MADRAS BRANCH\nAccount Holder: Sharukh Khan\nAccount Number: XXXXXX7841 | IFSC: SBIN0001055\nDBT / Aadhaar Seeding Status: ACTIVE (Eligible for Direct Benefit Transfer)',
        structuredFields: [
          { label: 'Account Holder', value: 'Sharukh Khan', important: true },
          { label: 'DBT / Seeding Status', value: 'ACTIVE (Eligible for DBT)', important: true },
          { label: 'IFSC Code', value: 'SBIN0001055', important: true },
          { label: 'Account Number', value: 'XXXXXX7841', important: false },
        ],
        vaultMeta: evaluateDocumentVaultMeta(
          'Admission Proof',
          'STATE BANK OF INDIA\nAccount Holder: Sharukh Khan\nAccount Number: XXXXXX7841 | IFSC: SBIN0001055',
          '2026-12-09',
        ),
      },
    ],
    sandboxDocuments: [],
    checklist: {
      Aadhaar: true,
      'Income Certificate': false,
      'Graduation Marksheets': true,
      'Admission Proof': true,
    },
    draftTone: 'Formal Academic',
    draftText: initialDraft,
    draftTranslateLang: 'bn',
    translatedDraftText: initialTranslated,
    draftReviewed: true,
    draftApproved: true,
    translatorFrom: 'en',
    translatorTo: 'te',
    translatorSource: 'custom',
    translatorInput: 'Hi how are you',
    translatorOutput: 'హాయ్, మీరు ఎలా ఉన్నారు?',
    reminders: {
      'SCH-001': true,
      'SCH-002': true,
      'SCH-003': true,
      'SCH-004': true,
      'SCH-005': false,
      'SCH-006': true,
      'SCH-007': false,
      'SCH-008': false,
    },
    chatAutoRead: false,
    chatMessages: [
      {
        id: 'msg-1',
        sender: 'assistant',
        text: 'Welcome to GrantDesk. Your dossier (B.Tech CSE, IIT Madras, 85%, Income ₹2,40,000) matches 23+ verified national, CSR, assistive, and international scholarships—plus live internet scholarship search—led by Postgraduate Scholarship (96% match). Ask me anything by text or voice in any of our 12 supported languages.',
      },
    ],
    voiceSpeakLang: 'en',
    voiceTranscript: '',
    voiceSaveTarget: 'achievements',
    voiceListenSource: 'draft',
    voiceListenLang: 'en',
    voiceListenCustomText: '',
    alertTab: 'deadline',
    alertSubject: 'GrantDesk: Upcoming Scholarship Deadline Reminder',
    alertMessage:
      'Hello Sharukh Khan,\n\nReminder: Your selected Postgraduate Scholarship deadline is approaching (2026-12-28). Your application draft is approved and 3/4 checklist documents are verified.\n\n— GrantDesk',
    alertScheduleDate: '2026-12-20',
    alertScheduleTime: '09:30',
    alertLanguage: 'en',
    alertEmailEnabled: true,
    alertSmsEnabled: true,
    alertHistory: [
      {
        id: 'ALT-101',
        date: '2026-12-09 18:30',
        scheduledFor: '2026-12-09 18:30',
        language: 'en',
        channel: 'Email & SMS',
        recipient: 'billonare@gmail.com / +91 98765 43210',
        subject: 'Document Verification Complete (3/4 Verified)',
        status: 'Delivered',
      },
    ],
    authChecks: {
      terms: true,
      accurate: true,
      authorize: true,
    },
    portalRefInput: '',
    portalStatusInput: 'Submitted',
    portalNotesInput: '',
    portalVerifiedCheck: false,
    applications: [
      {
        id: 'GD-20261208114205',
        scholarshipId: 'SCH-004',
        scholarshipName: 'Postgraduate Scholarship',
        submittedDate: '2026-12-08',
        portalRef: 'NSP-2026-884120',
        status: 'Under Review',
        lifecycleStage: 'Institute Verified',
        renewalDate: '2027-07-15',
        notes: 'Initial draft & Aadhaar/Marksheet verified via GrantDesk.',
      },
    ],
    deadlinesOverrides: {},
    authSession: {
      isAuthenticated: false,
      userEmail: 'billonare@gmail.com',
      userName: 'Sharukh Khan',
      authLang: 'en',
      savedCredentials: [
        {
          id: 'cred-nsp',
          domain: 'scholarships.gov.in',
          portalName: 'National Scholarship Portal (NSP)',
          username: 'SHARUKH_NSP_2026',
          password: 'GD#NSP@9841',
        },
        {
          id: 'cred-reliance',
          domain: 'scholarships.reliancefoundation.org',
          portalName: 'Reliance Foundation Portal',
          username: 'billonare@gmail.com',
          password: 'RF#Scholar@26',
        },
      ],
    },
    udidAssist: {
      udidStatus: 'None',
      udidNumber: '',
      disabilityType: 'Locomotor / Mobility Impairment',
      disabilityPercentage: 40,
      homeVisitRequested: false,
      districtHospital: 'Rajiv Gandhi Govt General Hospital, Chennai',
      preferredVisitDate: '2026-12-22',
      assistiveDevicesCost: 18000,
      screenReaderSoftwareCost: 6500,
      accessibleTransportCost: 12000,
      scribeAndAttendantCost: 9000,
    },
    helpdeskTickets: [],
    driftAlerts: INITIAL_DRIFT_ALERTS,
    quarantineRecords: INITIAL_QUARANTINE_RECORDS,
    documentAccessLogs: [
      createAccessAuditLog('doc-1', 'EAadhaar_Identity.pdf', 'UPLOAD_ENCRYPTED'),
      createAccessAuditLog('doc-1', 'EAadhaar_Identity.pdf', 'OCR_PII_REDACTED'),
      createAccessAuditLog('doc-2', '12th_Marks_Transcript.jpg', 'UPLOAD_ENCRYPTED'),
      createAccessAuditLog('doc-3', 'Bank_Passbook_DBT.pdf', 'OCR_PII_REDACTED'),
    ] as DocumentAccessLog[],
    outcomeTagCounts: DEFAULT_OUTCOME_COUNTS,
    userOutcomeTags: {},
    lastSavedAt: new Date().toISOString(),
  };
}

export function loadPersistedState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppState>;
      const base = createInitialState();
      return {
        ...base,
        ...parsed,
        profile: {
          ...base.profile,
          ...(parsed.profile || {}),
          exceptions: {
            ...base.profile.exceptions,
            ...(parsed.profile?.exceptions || {}),
          },
          specificAnswers: {
            ...base.profile.specificAnswers,
            ...(parsed.profile?.specificAnswers || {}),
          },
        },
        authSession: {
          ...base.authSession,
          ...(parsed.authSession || {}),
          savedCredentials: Array.isArray(parsed.authSession?.savedCredentials)
            ? parsed.authSession!.savedCredentials
            : base.authSession.savedCredentials,
        },
        udidAssist: {
          ...base.udidAssist,
          ...(parsed.udidAssist || {}),
        },
        sandboxDocuments: Array.isArray(parsed.sandboxDocuments) ? parsed.sandboxDocuments : [],
        helpdeskTickets: Array.isArray(parsed.helpdeskTickets) ? parsed.helpdeskTickets : [],
        webScholarships: Array.isArray(parsed.webScholarships) ? parsed.webScholarships : [],
        driftAlerts: Array.isArray(parsed.driftAlerts) ? parsed.driftAlerts : base.driftAlerts,
        quarantineRecords: Array.isArray(parsed.quarantineRecords)
          ? parsed.quarantineRecords
          : base.quarantineRecords,
        documentAccessLogs: Array.isArray(parsed.documentAccessLogs)
          ? parsed.documentAccessLogs
          : base.documentAccessLogs,
        outcomeTagCounts:
          parsed.outcomeTagCounts && typeof parsed.outcomeTagCounts === 'object'
            ? { ...base.outcomeTagCounts, ...parsed.outcomeTagCounts }
            : base.outcomeTagCounts,
        userOutcomeTags:
          parsed.userOutcomeTags && typeof parsed.userOutcomeTags === 'object'
            ? parsed.userOutcomeTags
            : base.userOutcomeTags,
      };
    }
  } catch {
    // ignore corrupted local storage
  }
  return createInitialState();
}
