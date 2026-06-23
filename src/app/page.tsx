import { Stage } from '@/scene/Stage';
import { TopNav } from '@/ui/TopNav';
import { IntroGate } from '@/ui/IntroGate';
import { ProjectNav } from '@/ui/ProjectNav';
import { ProjectPanel } from '@/ui/ProjectPanel';
import { ChessPanel } from '@/ui/ChessPanel';
import { ChessArchive } from '@/ui/ChessArchive';
import { BackButton } from '@/ui/BackButton';

export default function Home() {
  return (
    <main>
      <Stage />
      <TopNav />
      <IntroGate />
      <ProjectNav />
      <ProjectPanel />
      <ChessPanel />
      <ChessArchive />
      <BackButton />
    </main>
  );
}
