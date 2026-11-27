import { asset } from '@/lib/asset';

export interface ContactLink { label: string; href: string }
export interface ExperienceEntry { org: string; role: string; period: string; detail: string }

export const about = {
  name: 'Mitchel Tu',
  tagline: 'Software engineering · Applied AI · Autonomous systems',
  bio: 'I’m a Software Engineering student at UC Irvine, building across applied machine learning, robotics, and web applications. I research NBA shot value with UCI’s Department of Statistics and develop campaign management software at EcoServants.',
};

export const experience: ExperienceEntry[] = [
  { org: 'EcoServants — Ecological Servants Project', role: 'Software Developer Intern', period: 'Aug 2026 — Present', detail: 'Built a persistent campaign management system and interactive Kanban assignment interface in a custom WordPress plugin. Used PHP and MySQL to support campaign editing, duplication, scheduling, resend workflows, spam filtering, integration tests, and delivery analytics.' },
  { org: 'UCI Department of Statistics · Prof. Weining Shen', role: 'Undergraduate AI Researcher', period: 'Jul 2026 — Present', detail: 'Built an NBA shot-value pipeline using pandas, NumPy, scikit-learn, and XGBoost, combining play-by-play and tracking data to estimate expected points and counterfactual three-point dependence. Replaced in-sample scoring with grouped five-fold cross-validation to eliminate leakage and evaluate honest out-of-fold performance.' },
  { org: 'UC Irvine · Intermediate Python Programming', role: 'Peer Learning Assistant', period: 'Jan — Jun 2026', detail: 'Facilitated Python programming labs and reviewed code for more than 30 students, helping diagnose logic errors in API integrations, unit tests, and third-party libraries.' },
];

export const education = {
  school: 'University of California, Irvine',
  degree: 'B.S. Software Engineering',
  period: 'September 2024 — Expected June 2028',
  gpa: '3.70',
  coursework: ['Machine Learning & Artificial Intelligence', 'Data Structures', 'Algorithms Analysis', 'Databases & Web Apps', 'Database Management', 'Operating Systems', 'Computer Architecture', 'Project Management', 'Requirements Analysis'],
};

export const skills = [
  { label: 'Languages', items: ['Python', 'C++', 'JavaScript / TypeScript', 'Java', 'SQL', 'Swift'] },
  { label: 'AI & applications', items: ['PyTorch', 'XGBoost', 'MediaPipe', 'ONNX', 'TGCN', 'React / Next.js', 'FastAPI'] },
  { label: 'Systems & cloud', items: ['AWS Lambda', 'Bedrock', 'DynamoDB', 'S3', 'WebSockets', 'WebRTC', 'Asyncio', 'ROS 2', 'Docker', 'AWS SAM', 'CI/CD'] },
];

export const contactLinks: ContactLink[] = [
  { label: 'Email', href: 'mailto:mitcheltu.2@gmail.com' },
  { label: 'GitHub', href: 'https://github.com/mitcheltu' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/mitcheltu/' },
  { label: 'Résumé', href: asset('/resume.pdf') },
];
