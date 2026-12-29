export type Credential = {
  // Used in the address: #resume/<id>
  id: string
  name: string
  issuer: string
  // As YYYY-MM-DD, or YYYY-MM for just the month. Leave empty until it is known.
  completed?: string
  // One sentence on what the course covered.
  summary: string
  // One of the symbols in src/Badge.tsx.
  symbol: 'markets' | 'finance' | 'sales'
}

// The enamel, the raised symbol, the light around the badge and the original logo
// of each issuer, with the share of the badge the logo spans.
export const issuers: Record<
  string,
  { enamel: string; relief: string; light: string; logo: string; span: number }
> = {
  Bloomberg: {
    enamel: '#17181d',
    relief: '#f0a63c',
    light: '#e39a3b',
    logo: '/logos/bloomberg.svg',
    span: 0.6,
  },
  'HubSpot Academy': {
    enamel: '#c4553a',
    relief: '#ffe7dc',
    light: '#ff7a59',
    logo: '/logos/hubspot.svg',
    span: 0.5,
  },
}

// The pins on the bulletin board, from left to right. To add one, copy an entry
// and give it its own id. A new issuer also needs its colors above.
export const credentials: Credential[] = [
  {
    id: 'bloomberg-market-concepts',
    name: 'Bloomberg Market Concepts',
    issuer: 'Bloomberg',
    completed: '2026-12',
    summary: 'Covered economic indicators, currencies, fixed income and equities.',
    symbol: 'markets',
  },
  {
    id: 'bloomberg-finance-fundamentals',
    name: 'Bloomberg Finance Fundamentals',
    issuer: 'Bloomberg',
    completed: '2026-12',
    summary:
      'Covered the purpose of investing, types of investment, risk and reward, and portfolio management.',
    symbol: 'finance',
  },
  {
    id: 'hubspot-inbound-sales',
    name: 'HubSpot Inbound Sales',
    issuer: 'HubSpot Academy',
    completed: '2026-08',
    summary: 'Covered how to identify, connect with, explore and advise potential buyers.',
    symbol: 'sales',
  },
]

export function currentCredential() {
  return credentials.find(({ id }) => location.hash === '#resume/' + id)
}
