/**
 * What the map shows: projects and the career timeline. Each entry is a stop
 * on the hexagon map; the order here is the order the arrows step through.
 * Wording checked against the résumé (Nov 2026) and the public repositories.
 */

export type GraphicKind = 'car3d' | 'wearable' | 'nimbus' | 'house' | 'mathnasium';

export interface ShowcaseLink { label: string; href: string }

/** A headline number, taken from the project's own description. */
export interface Stat { value: string; label: string }

export interface ProjectStop {
  id: string;
  title: string;
  kicker: string;
  period: string;
  summary: string;
  /** One or two numbers worth seeing at a glance. */
  stats: Stat[];
  stack: string[];
  graphic: GraphicKind;
  links: ShowcaseLink[];
}

export interface CareerStop {
  id: string;
  role: string;
  org: string;
  place: string;
  start: string;
  end: string;
  /** Year shown on the timeline rail. */
  year: string;
  summary: string;
  stack: string[];
}

export const projectStops: ProjectStop[] = [
  {
    id: 'lidar-rc-car',
    title: 'Autonomous LiDAR RC Car',
    kicker: 'Robotics',
    period: 'Jun 2026 — Present',
    summary:
      'A 4WD rover whose eyes are an iPhone’s LiDAR. A custom Swift app streams depth and pose over a binary TCP protocol (75% smaller than JSON) to ten ROS 2 nodes that map the room, pick frontiers and route with A*, then drive the ESP32 at 10 Hz behind a 500 ms watchdog.',
    stats: [{ value: '75%', label: 'smaller packets than JSON' }, { value: '10 Hz', label: 'drive loop, 500 ms watchdog' }],
    stack: ['ROS 2', 'Python', 'Swift / ARKit', 'C++', 'ESP32', 'A*', 'ICP SLAM'],
    graphic: 'car3d',
    links: [{ label: 'Code', href: 'https://github.com/mitcheltu/Lidar-Mapping-Autonomous-RC-Car' }],
  },
  {
    id: 'drowning-wearable',
    title: 'Drowning-Detection Wearable',
    kicker: 'Embedded / Health',
    period: '2026',
    summary:
      'A chest-worn ESP32-S3 prototype that reads depth, motion and blood oxygen underwater and streams them over Bluetooth to web and iOS apps. On-device CNNs watch for hypoxia in scripted scenarios, and an SOS button inflates a flotation bladder through a pump.',
    stats: [{ value: '3', label: 'signals read underwater' }, { value: 'SOS', label: 'inflates a flotation bladder' }],
    stack: ['ESP32-S3', 'C++', 'BLE', 'On-device CNN', 'BMI270 IMU', 'MAX30102 SpO₂', 'React / Expo', 'SwiftUI'],
    graphic: 'wearable',
    links: [{ label: 'Code', href: 'https://github.com/mitcheltu/KappaBetaEngineeringProject' }],
  },
  {
    id: 'nimbus',
    title: 'NIMBUS',
    kicker: 'Live ASL translation',
    period: 'Mar 2026',
    summary:
      'Sign language, spoken aloud during a video call. MediaPipe and ONNX recognise signs locally in 15 ms; AWS Lambda, Bedrock and Polly turn them into context-aware speech in under 1.5 s end to end.',
    stats: [{ value: '15 ms', label: 'to recognise a sign' }, { value: '< 1.5 s', label: 'from sign to speech' }],
    stack: ['MediaPipe', 'ONNX', 'AWS Lambda', 'Bedrock', 'Polly', 'DynamoDB', 'WebSockets'],
    graphic: 'nimbus',
    links: [
      { label: 'Demo', href: 'https://d3flolz4ys8yu.cloudfront.net/session/8bbe42d4' },
      { label: 'Devpost', href: 'https://devpost.com/software/nimbus-rbas5u' },
    ],
  },
  {
    id: 'house-advantage',
    title: 'House Advantage',
    kicker: 'Congressional trade tracker',
    period: 'Mar 2026',
    summary:
      'Flags suspicious congressional stock trades. Two anomaly models score every STOCK Act disclosure against Congress and against ordinary investors; Gemini investigates the worst against bills and votes, and Veo and TTS turn them into a daily news video.',
    stats: [{ value: '2', label: 'anomaly models per trade' }, { value: 'Daily', label: 'AI news video' }],
    stack: ['Python', 'FastAPI', 'scikit-learn', 'MySQL', 'Gemini', 'Veo', 'Next.js', 'Cloud Run'],
    graphic: 'house',
    links: [
      { label: 'Code', href: 'https://github.com/mitcheltu/house_advantage' },
      { label: 'Live', href: 'https://house-advantage-frontend-115145734496.us-west1.run.app' },
    ],
  },
  {
    id: 'mathnasium',
    title: 'Mathnasium Extension',
    kicker: 'Workflow automation',
    period: 'Sep 2025',
    summary:
      'A Chrome extension in the tutor dashboard for 10+ instructors. Tesseract.js reads the problem on screen and a serverless LLM gateway writes a hint, cutting session prep time by 30%.',
    stats: [{ value: '30%', label: 'less session prep' }, { value: '10+', label: 'instructors using it' }],
    stack: ['JavaScript', 'React', 'Tesseract.js', 'Serverless', 'LLM gateway', 'Chrome Extension'],
    graphic: 'mathnasium',
    links: [{ label: 'Code', href: 'https://github.com/mitcheltu/Mathnasium-Extension' }],
  },
];

/** Oldest first: the timeline runs left to right; the map opens on the newest. */
export const careerStops: CareerStop[] = [
  {
    id: 'uci',
    role: 'B.S. Software Engineering',
    org: 'University of California, Irvine',
    place: 'Irvine, CA',
    start: 'Sep 2024',
    end: 'Jun 2028',
    year: '2024',
    summary: 'GPA 3.70. Coursework in machine learning and AI, data structures, algorithms, databases and web apps, operating systems, statistics and project management.',
    stack: ['Machine Learning', 'Algorithms', 'Databases', 'Operating Systems'],
  },
  {
    id: 'pla',
    role: 'Peer Learning Assistant',
    org: 'UCI Intermediate Python Programming',
    place: 'Irvine, CA',
    start: 'Jan 2026',
    end: 'Jun 2026',
    year: '2026',
    summary: 'Ran Python labs and reviewed code for 30+ students, finding logic errors in API integrations, unit tests and third-party libraries.',
    stack: ['Python', 'Unit testing', 'Code review'],
  },
  {
    id: 'stats',
    role: 'Undergraduate Data Analytics Researcher',
    org: 'UCI Department of Statistics · Prof. Weining Shen',
    place: 'Irvine, CA',
    start: 'Jul 2026',
    end: 'Oct 2026',
    year: '2026',
    summary: 'Built Python pipelines and player-level dependence metrics from NBA game logs and tracking data. Replaced a leaky 75/25 split with grouped 5-fold cross-validation, taking an inflated 90% AUC to an honest out-of-fold score under 60%.',
    stack: ['Python', 'pandas', 'scikit-learn', 'XGBoost', 'Cross-validation'],
  },
  {
    id: 'ecoservants',
    role: 'Software Developer Intern',
    org: 'EcoServants — Ecological Servants Project',
    place: 'Remote',
    start: 'Aug 2026',
    end: 'Present',
    year: '2026',
    summary: 'Built the PHP/MySQL backend of a WordPress campaign plugin: schemas and CRUD for campaigns and drafts, a Kanban assignment board, bulk email scheduling and resends, spam filtering, delivery reports and integration tests.',
    stack: ['PHP', 'MySQL', 'WordPress', 'Integration tests'],
  },
  {
    id: 'f1tenth',
    role: 'Autonomous Vehicles Software Researcher',
    org: 'F1Tenth @ UCI',
    place: 'Irvine, CA',
    start: 'Sep 2026',
    end: 'Present',
    year: '2026',
    summary: 'Builds high-fidelity 3D SLAM mapping pipelines for autonomous race simulation, using NVIDIA Warp and Mojo for parallel GPU code that turns tracks into low-latency digital twins.',
    stack: ['SLAM', 'NVIDIA Warp', 'Mojo', 'GPU programming', 'Simulation'],
  },
];
