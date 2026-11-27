import { z } from 'zod';
import repositories from './github-repositories.json';

export const ProjectSchema = z.object({
  id: z.string().min(1), title: z.string().min(1), image: z.string(), description: z.string(),
  year: z.string().min(1), role: z.string().min(1), tags: z.array(z.string()),
  links: z.array(z.object({ label: z.string(), url: z.url() })),
  featured: z.boolean().optional(),
});
export type Project = z.infer<typeof ProjectSchema>;

// Summaries checked against the supplied résumé, public READMEs and repository
// contents on 2026-09-18. No visitor-side GitHub API calls or access tokens.
const details: Record<string, { title: string; description: string; tags?: string[]; featured?: boolean; links?: Project['links'] }> = {
  'Lidar-Mapping-Autonomous-RC-Car': { title: 'Autonomous LiDAR RC Car', featured: true, description: 'An autonomous room-mapping robot connecting an iPhone’s ARKit LiDAR, ROS 2 mapping and A* navigation, and ESP32 motor control. Streams compact binary point clouds into incremental voxel mapping, frontier exploration, and a hardware watchdog.', tags: ['Swift', 'ROS 2', 'Python', 'ESP32'] },
  NIMBUS: { title: 'NIMBUS', featured: true, description: 'Real-time ASL interpretation for video calls. Combines local MediaPipe and ONNX gesture recognition with an AWS pipeline for contextual translation and expressive speech. Recognizes gestures locally in 15 ms, with end-to-end latency below 1.5 seconds.', tags: ['MediaPipe', 'ONNX', 'AWS', 'WebSockets'], links: [{ label: 'Devpost', url: 'https://devpost.com/software/nimbus-rbas5u' }, { label: 'Demo', url: 'https://d3flolz4ys8yu.cloudfront.net/session/8bbe42d4' }] },
  'Mathnasium-Extension': { title: 'Mathnasium Extension', featured: true, description: 'A Chrome extension that brings instructional tools into the tutor dashboard. Uses React, Tesseract.js OCR, and a serverless LLM gateway for math hints, with a reported 30% reduction in instructor preparation time.', tags: ['React', 'OCR', 'Chrome Extension'] },
  DroneReinforcementLearning: { title: 'AeroRL 3D', featured: true, description: 'Simulation-only autonomous drone racing with a Python simulator, randomized courses, PPO training, and a browser replay viewer. Includes checkpoint workflows and cross-language trajectory checks; a qualified trained model is not yet included.', tags: ['Python', 'PyTorch', 'PPO', 'Next.js'] },
  house_advantage: { title: 'House Advantage', description: 'A civic-news prototype that flags anomalous congressional stock trades with two statistical models and generates contextual news reports using Gemini and generative media.', tags: ['Python', 'Machine Learning', 'Gemini'] },
  DepthPredict: { title: 'DepthPredict', description: 'Monocular depth estimation with an EfficientNet-B4 encoder and a lightweight decoder. Exports PyTorch models to ONNX for local inference in a React web application.', tags: ['PyTorch', 'ONNX', 'React'], links: [{ label: 'Demo', url: 'https://mitcheltu.github.io/DepthPredict/' }] },
  JapaneseFoodClassifier: { title: 'Japanese Food Classifier', description: 'A convolutional neural network for classifying Japanese food images, with dataset, training, evaluation, and model checkpoint code.', tags: ['Python', 'CNN', 'Computer Vision'] },
  'UCI-Marketplace': { title: 'UCI Marketplace', description: 'A marketplace web project with separate frontend and backend applications.', tags: ['JavaScript', 'Web Applications'] },
  'Medical-Network': { title: 'Medical Network', description: 'A social-network application using JavaScript, a Node.js backend, and Neo4j.', tags: ['JavaScript', 'Node.js', 'Neo4j'] },
  'INF113-Codesafe-Challenge': { title: 'Codesafe Challenge', description: 'A proof-of-concept security-learning challenge for the Codesafe platform, including a suspicious-login exercise.', tags: ['Python', 'Security', 'Education'] },
  'math-extension-server': { title: 'Math Extension Server', description: 'The serverless LLM gateway for the math Chrome extension, built with Vercel functions and the OpenRouter SDK.', tags: ['JavaScript', 'Vercel', 'LLM Gateway'] },
  PediatricTrivia: { title: 'Pediatric Trivia', description: 'A Python command-line quiz application with question generation, stored question banks, answer checks, and question-management workflows.', tags: ['Python', 'SQLite'] },
  'FIP-project': { title: 'FIP Project', description: 'A collaborative FIP 2026 project repository. The public README currently provides contribution resources rather than a detailed product description.', tags: ['JavaScript', 'Collaboration'] },
  FIPlearning: { title: 'FIP Learning', description: 'A practice repository for learning GitHub collaboration and pull-request workflows.', tags: ['Git', 'Learning'] },
  'DJ-App': { title: 'DJ App', description: 'An early project scaffold. The public repository currently contains a starter directory and no documented application implementation.', tags: ['Project Scaffold'] },
  mitcheltu: { title: 'GitHub Profile', description: 'My public GitHub profile, with a project overview, résumé, contact links, and contribution summaries.', tags: ['Profile', 'Documentation'] },
};
export const projects: Project[] = repositories.filter(repo => repo.name !== 'mitcheltu').sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 6).map(repo => {
  const info = details[repo.name];
  return {
    id: repo.name, title: info?.title ?? repo.name, image: '',
    description: info?.description ?? repo.description ?? 'Public repository.',
    year: repo.created_at.slice(0, 4), role: repo.fork ? 'Public fork' : repo.name === 'mitcheltu' ? 'Profile repository' : 'Public repository',
    tags: info?.tags ?? (repo.language ? [repo.language] : []), featured: info?.featured ?? false,
    links: [{ label: 'GitHub', url: repo.html_url }, ...(info?.links ?? [])],
  };
});

export function getProject(id: string): Project {
  const project = projects.find(project => project.id === id);
  if (!project) throw new Error(`unknown project: ${id}`);
  return project;
}
