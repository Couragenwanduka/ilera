// Simple line icons for the department list. Unknown departments get a cross.
const PATHS: Record<string, string> = {
  GEN: 'M6 3v6a4 4 0 0 0 8 0V3M10 13v3a5 5 0 0 0 10 0v-2M20 11a2 2 0 1 0 0 .01',
  CARD: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  PAED: 'M12 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM7 22v-6l-2-4 4-3h6l4 3-2 4v6',
  OBGY: 'M12 14a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 14v8M9 19h6',
  OPHT: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  DENT: 'M7 3c-2.5 0-4 2-4 4.5 0 3 1.5 4.5 2 7S6 21 8 21s2-4 4-4 2 4 4 4 2.5-4 3-6.5 2-4 2-7C21 5 19.5 3 17 3c-2 0-3 1-5 1S9 3 7 3z',
}

const DepartmentIcon = ({ code }: { code: string }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={PATHS[code] ?? 'M12 5v14M5 12h14'} />
  </svg>
)

export default DepartmentIcon
