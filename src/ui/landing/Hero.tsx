import { about } from '@/data/site';
import { InterfaceIcon } from './InterfaceIcon';
export function Hero() {
  return <header className="portfolio-header personal-header">
    <a className="personal-identity" href="#work"><span className="identity-mark" aria-hidden="true">mt</span><div><p className="identity-eyebrow">Software engineering · UC Irvine</p><h1>{about.name}</h1></div></a>
    <nav className="personal-nav" aria-label="Main navigation"><a href="#work"><InterfaceIcon name="grid" />Work</a><a href="#experience"><InterfaceIcon name="person" />About</a><a href="/resume.pdf" target="_blank" rel="noopener noreferrer"><InterfaceIcon name="file" />Résumé ↗</a><a href="#thoughts"><InterfaceIcon name="mail" />Notes</a><a href="#contact"><InterfaceIcon name="arrow" />Contact</a></nav>
  </header>;
}
