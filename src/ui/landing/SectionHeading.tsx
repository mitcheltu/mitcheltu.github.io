export function SectionHeading({ index, title }: { index: string; title: string }) {
  return <div className="section-heading refined-heading"><div><span className="section-number" aria-hidden="true">{index.replace('Sec. ', '')}</span><h2>{title}</h2></div></div>;
}
