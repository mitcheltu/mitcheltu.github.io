export function InterfaceIcon({ name }: { name: 'arrow' | 'code' | 'mail' | 'file' | 'spark' | 'grid' | 'person' }) {
  const paths = {
    arrow: 'M5 19 19 5M5 5h14v14',
    code: 'm8 7-5 5 5 5m8-10 5 5-5 5m-3-13-2 16',
    mail: 'M3 6h18v12H3ZM3 7l9 6 9-6',
    file: 'M6 3h8l4 4v14H6ZM14 3v5h4M9 12h6m-6 4h6',
    spark: 'm12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z',
    grid: 'M4 4h6v6H4Zm10 0h6v6h-6ZM4 14h6v6H4Zm10 0h6v6h-6Z',
    person: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a8 8 0 0 1 16 0v2',
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}
