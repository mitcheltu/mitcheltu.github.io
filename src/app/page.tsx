import { Stage } from '@/scene/Stage';
import { IntroGate } from '@/ui/IntroGate';
import { OpeningSelector } from '@/ui/OpeningSelector';
import { BackButton } from '@/ui/BackButton';

export default function Home() {
  return (
    <main>
      <Stage />
      <IntroGate />
      <OpeningSelector />
      <BackButton />
    </main>
  );
}
