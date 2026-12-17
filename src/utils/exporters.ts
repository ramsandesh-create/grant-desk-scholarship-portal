import type { Scholarship, StudentProfile, VerificationDocument } from '../types/scholarship';

export function downloadTextFile(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function downloadRealPDF(
  profile: StudentProfile,
  scholarship: Scholarship,
  documents: VerificationDocument[],
  draftText: string,
  filename = 'GrantDesk_Application.pdf',
) {
  const lines = [
    'GRANTDESK — OFFICIAL SCHOLARSHIP APPLICATION DOSSIER',
    '==========================================================',
    `Applicant Name: ${profile.fullName}`,
    `Email: ${profile.email} | Phone: ${profile.phone}`,
    `Course & Institution: ${profile.course}, ${profile.institution}`,
    `Academic Score: ${profile.percentage} | Annual Family Income: ${profile.income}`,
    `Category & State: ${profile.category} | ${profile.state}`,
    `Selected Scholarship: ${scholarship.name} (${scholarship.id})`,
    `Official Portal: ${scholarship.portalUrl}`,
    `Grant Amount: ${scholarship.amount} | Deadline: ${scholarship.deadline}`,
    `Verified Documents: ${documents.map((d) => d.name).join(', ')}`,
    '----------------------------------------------------------',
    ...draftText.split('\n'),
  ];

  const sanitizePdfText = (s: string) =>
    s
      .replace(/[^\x20-\x7E]/g, ' ')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');

  const wrappedLines: string[] = [];
  lines.forEach((line) => {
    if (!line.trim()) {
      wrappedLines.push('');
      return;
    }
    let rem = sanitizePdfText(line);
    while (rem.length > 82) {
      wrappedLines.push(rem.slice(0, 82));
      rem = rem.slice(82);
    }
    wrappedLines.push(rem);
  });

  const pageLines = wrappedLines.slice(0, 52);
  let contentStream = 'BT\n/F1 10 Tf\n45 780 Td\n13 TL\n';
  pageLines.forEach((l, idx) => {
    if (idx === 0) contentStream += `(${l}) Tj\n`;
    else contentStream += `T* (${l}) Tj\n`;
  });
  contentStream += 'ET';

  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${contentStream.length} >> stream\n${contentStream}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((obj) => {
    offsets.push(pdf.length);
    pdf += obj + '\n';
  });
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  const blob = new Blob([pdf], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function downloadICSFile(scholarships: Scholarship[]) {
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//GrantDesk//Scholarship Deadlines//EN',
    'CALSCALE:GREGORIAN',
  ];

  scholarships.forEach((s) => {
    const dt = s.deadline.replace(/-/g, '');
    ics.push(
      'BEGIN:VEVENT',
      `UID:${s.id}-${dt}@grantdesk.app`,
      'DTSTAMP:20261210T120000Z',
      `DTSTART;VALUE=DATE:${dt}`,
      `SUMMARY:Scholarship Deadline: ${s.name}`,
      `DESCRIPTION:Submit your ${s.name} (${s.amount}) application at ${s.portalUrl}`,
      'END:VEVENT',
    );
  });

  ics.push('END:VCALENDAR');
  downloadTextFile(ics.join('\r\n'), 'GrantDesk_Deadlines.ics');
}

export function downloadTextAsPDF(
  title: string,
  bodyText: string,
  filename = 'GrantDesk_Official_Document.pdf',
) {
  const sanitizePdfText = (s: string) =>
    s
      .replace(/[^\x20-\x7E]/g, ' ')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');

  const wrappedLines: string[] = [title, '='.repeat(58), ''];
  bodyText.split('\n').forEach((line) => {
    if (!line.trim()) {
      wrappedLines.push('');
      return;
    }
    let rem = sanitizePdfText(line);
    while (rem.length > 82) {
      wrappedLines.push(rem.slice(0, 82));
      rem = rem.slice(82);
    }
    wrappedLines.push(rem);
  });

  const pageLines = wrappedLines.slice(0, 56);
  let contentStream = 'BT\n/F1 10 Tf\n45 785 Td\n13 TL\n';
  pageLines.forEach((l, idx) => {
    if (idx === 0) contentStream += `(${sanitizePdfText(l)}) Tj\n`;
    else contentStream += `T* (${l}) Tj\n`;
  });
  contentStream += 'ET';

  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${contentStream.length} >> stream\n${contentStream}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((obj) => {
    offsets.push(pdf.length);
    pdf += obj + '\n';
  });
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  const blob = new Blob([pdf], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function printAuthorityLetter(
  letterText: string,
  sha256Hash: string,
  timestampIso: string,
): boolean {
  try {
    const escaped = letterText
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>GrantDesk Authority Request Letter</title>
  <style>
    body { font-family: Georgia, serif; margin: 36px; color: #111827; line-height: 1.55; }
    .seal { background: #ecfdf5; border: 1px solid #10b981; padding: 10px 14px; font-family: monospace; font-size: 11px; margin-bottom: 18px; word-break: break-all; }
    pre { font-family: "Times New Roman", Georgia, serif; white-space: pre-wrap; font-size: 14px; }
  </style>
</head>
<body>
  <div class="seal"><strong>GRANTDESK CRYPTOGRAPHIC TIMESTAMP SEAL</strong><br/>SHA-256: ${sha256Hash}<br/>UTC Timestamp: ${timestampIso}</div>
  <pre>${escaped}</pre>
</body>
</html>`;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '1px';
    iframe.style.height = '1px';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document || iframe.contentDocument;
    if (!doc) {
      iframe.remove();
      window.print();
      return false;
    }
    doc.open();
    doc.write(html);
    doc.close();

    window.setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        window.print();
      } finally {
        window.setTimeout(() => iframe.remove(), 2000);
      }
    }, 180);
    return true;
  } catch {
    try {
      window.print();
    } catch {
      // ignore
    }
    return false;
  }
}
