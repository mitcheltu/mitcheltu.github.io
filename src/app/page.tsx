import { Stage } from '@/scene/Stage';
import { IntroGate } from '@/ui/IntroGate';
import { ProjectNav } from '@/ui/ProjectNav';
import { ProjectPanel } from '@/ui/ProjectPanel';
import { BackButton } from '@/ui/BackButton';

export default function Home() {
  return (
    <main>
      <Stage />
      <IntroGate />
      <ProjectNav />
      <ProjectPanel />
      <BackButton />
    </main>
  );
}
