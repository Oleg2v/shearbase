// JSON-LD builders. Only facts that are true today go in; no ratings, no reviews, no invented numbers.
import { SITE, AREAS, FACTS, isPlaceholder } from './site';

const ORG_ID = `${SITE.url}/#organization`;
const SITE_ID = `${SITE.url}/#website`;

export function organization() {
  const node: Record<string, unknown> = {
    '@type': 'HomeAndConstructionBusiness',
    '@id': ORG_ID,
    name: SITE.name,
    url: SITE.url,
    logo: `${SITE.url}/brand/shearbase-mark.png`,
    image: `${SITE.url}/og/shearbase-og.png`,
    description: SITE.description,
    slogan: SITE.tagline,
    areaServed: [
      { '@type': 'AdministrativeArea', name: 'Los Angeles County, CA' },
      ...AREAS.map((name) => ({ '@type': 'City', name: `${name}, CA` })),
    ],
    knowsAbout: [
      'Concrete foundations',
      'Slab-on-grade foundations',
      'Raised foundations',
      'Wood framing',
      'Type V construction',
      'Shear walls',
      'Hold-downs',
      'Anchor bolts',
      'Simpson Strong-Wall',
      'Hardy Frame',
      'LADBS inspections',
      'Fire rebuilds',
      'ADU construction',
      'SB 9 projects',
    ],
    makesOffer: ['Concrete foundations', 'Wood framing', 'Foundation and framing package'].map((name) => ({
      '@type': 'Offer',
      itemOffered: { '@id': `${SITE.url}/#service-${slug(name)}` },
    })),
  };
  // Added automatically once the CSLB number is supplied in site.ts.
  if (!isPlaceholder(FACTS.license)) {
    node.hasCredential = {
      '@type': 'EducationalOccupationalCredential',
      credentialCategory: 'license',
      name: `CSLB License ${FACTS.license}`,
      recognizedBy: { '@type': 'GovernmentOrganization', name: 'Contractors State License Board', url: 'https://www.cslb.ca.gov/' },
    };
  }
  return node;
}

export function website() {
  return { '@type': 'WebSite', '@id': SITE_ID, url: SITE.url, name: SITE.name, publisher: { '@id': ORG_ID }, inLanguage: 'en-US' };
}

export function service(name: string, description: string) {
  return {
    '@type': 'Service',
    '@id': `${SITE.url}/#service-${slug(name)}`,
    name,
    serviceType: name,
    description,
    provider: { '@id': ORG_ID },
    areaServed: { '@type': 'AdministrativeArea', name: 'Los Angeles County, CA' },
    audience: { '@type': 'BusinessAudience', audienceType: 'General contractors, developers, architects and structural engineers' },
  };
}

export function faq(items: { q: string; a: string }[]) {
  return {
    '@type': 'FAQPage',
    mainEntity: items.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };
}

export function graph(...nodes: unknown[]) {
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replace(/</g, '\\u003c');
}

export function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}
