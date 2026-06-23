// Portfolio site content (placeholder — edit with your real details).

export interface ContactLink { label: string; href: string }

export const about = {
  name: 'Your Name',
  tagline: 'Developer & maker',
  bio: 'TODO: a short about-me. I build things — this garden is one of them. '
    + 'Click around the tables to see my projects, or play a move in the community chess game.',
  photo: '/projects/placeholder.svg', // swap for a real headshot
};

export const contactLinks: ContactLink[] = [
  { label: 'Email', href: 'mailto:tumk@uci.edu' },
  { label: 'GitHub', href: 'https://github.com/' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/' },
  { label: 'Résumé', href: '/resume.pdf' },
];
