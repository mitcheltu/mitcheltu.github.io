import { contactLinks } from '@/data/site';
import { InterfaceIcon } from './InterfaceIcon';
export function Contact() {
  const email = contactLinks.find(link => link.label === 'Email')!;
  return <footer id="contact" className="contact-section mx-auto w-full max-w-6xl px-6 py-20 md:px-10">
    <div className="contact-panel"><div><h2>Contact</h2></div><a className="hello-button" href={email.href} aria-label="Email"><InterfaceIcon name="mail" /><span>Email me</span><InterfaceIcon name="arrow" /></a></div>
    <div className="contact-bottom"><span className="footer-signature">Mitchel Tu<span>UC Irvine · Software Engineering</span></span><ul>{contactLinks.filter(link => link.label !== 'Email').map(link => <li key={link.label}><a href={link.href} target="_blank" rel="noopener noreferrer" aria-label={link.label}>{link.label}<InterfaceIcon name="arrow" /></a></li>)}</ul></div>
  </footer>;
}
