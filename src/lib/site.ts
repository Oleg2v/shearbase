// Single source of truth for business facts.
// Anything Shearbase has not confirmed stays `null` and renders as a visible placeholder.
// Never fill these with guesses: the site, the JSON-LD and llms.txt all read from here.

export const SITE = {
  name: 'Shearbase',
  url: 'https://shearbase.com',
  tagline: 'Foundation to frame. One crew, one contract.',
  description:
    'Concrete foundations and wood framing for general contractors and developers in Los Angeles County. One subcontractor from layout to roof sheathing.',
  locale: 'en_US',
  region: 'Los Angeles County, California',
} as const;

export type Placeholder = { ph: string };
export const ph = (label: string): Placeholder => ({ ph: label });

/** Business facts. `ph(...)` = not supplied yet: shown on the page as a dashed placeholder. */
export const FACTS = {
  license: ph('CSLB license #'),
  licenseClasses: ph('License classification'),
  glLimits: ph('GL limits'),
  workersComp: ph('Workers’ comp carrier'),
  bidTurnaround: ph('Bid turnaround'),
  crews: ph('Crew count'),
  phone: ph('Phone'),
  email: ph('Bids email'),
  serviceArea: 'Los Angeles County',
} as const;

export const NAV = [
  { href: '#services', label: 'Services' },
  { href: '#sequence', label: 'Sequence' },
  { href: '#projects', label: 'Projects' },
  { href: '#process', label: 'Process' },
  { href: '#prequal', label: 'Prequal' },
  { href: '#faq', label: 'FAQ' },
] as const;

/** Cities named in copy and in `areaServed`. Shearbase to confirm priorities. */
export const AREAS = [
  'Los Angeles',
  'Altadena',
  'Pacific Palisades',
  'Pasadena',
  'Glendale',
  'Burbank',
  'Santa Monica',
  'Malibu',
  'Long Beach',
  'Torrance',
] as const;

export const isPlaceholder = (v: unknown): v is Placeholder =>
  typeof v === 'object' && v !== null && 'ph' in v;
