/** Certificate registry seed for the public verification page (PRD §6.7). Issued certificates are added by the store. */
export type CertificateRecord = {
  id: string; // unique certificate ID
  userId?: string;
  studentName: string;
  courseId: string;
  issuedAt: string;
  status: 'valid' | 'revoked';
  revokedAt?: string;
};

export const COURSE_CODE: Record<string, string> = {
  'c-uiux': 'UX', 'c-pm': 'PM', 'c-fe': 'FE', 'c-data': 'DA', 'c-mkt': 'MK', 'c-career': 'CR', 'c-sec': 'CS', 'c-nocode': 'NC',
};

export const CERTIFICATES: CertificateRecord[] = [
  { id: 'MERP-CR-2025-00142', studentName: 'Amaka Obi', courseId: 'c-career', issuedAt: '2025-09-12', status: 'valid' },
  { id: 'MERP-DA-2025-00087', studentName: 'Yusuf Danjuma', courseId: 'c-data', issuedAt: '2025-07-03', status: 'valid' },
  { id: 'MERP-FE-2024-00311', studentName: 'Grace Etim', courseId: 'c-fe', issuedAt: '2024-12-18', status: 'revoked', revokedAt: '2025-02-01' },
];

/** Public pages show only first name + last initial (PRD §11.1 — no unnecessary student information). */
export const maskName = (full: string) => {
  const [first, ...rest] = full.split(' ');
  const last = rest.pop();
  return last ? `${first} ${last[0]}.` : first;
};
