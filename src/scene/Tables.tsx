'use client';
import { Html } from '@react-three/drei';
import { projects, type Project } from '@/data/projects';
import { useExperience } from '@/state/experienceStore';

function Table({ project }: { project: Project }) {
  const focusProject = useExperience((s) => s.focusProject);
  const [x, y, z] = project.table.position;
  return (
    <group
      position={[x, y, z]}
      rotation={[0, project.table.rotationY ?? 0, 0]}
      data-table={project.id}
      onClick={(e) => { e.stopPropagation(); focusProject(project.id); }}
    >
      {/* table top */}
      <mesh position={[0, 0.55, 0]} receiveShadow castShadow>
        <boxGeometry args={[1.4, 0.1, 1]} />
        <meshStandardMaterial color="#8a5a2b" />
      </mesh>
      {/* legs */}
      <mesh position={[0, 0.275, 0]}>
        <boxGeometry args={[0.15, 0.55, 0.15]} />
        <meshStandardMaterial color="#6b441f" />
      </mesh>
      {/* placeholder "image" standing on the table */}
      <mesh position={[0, 1.0, 0]} castShadow>
        <planeGeometry args={[0.9, 0.6]} />
        <meshStandardMaterial color="#dcd2c0" />
      </mesh>
      <Html position={[0, 1.45, 0]} center distanceFactor={8}>
        <div style={{ color: 'white', fontSize: 12, whiteSpace: 'nowrap', textShadow: '0 1px 2px #000' }}>
          {project.title}
        </div>
      </Html>
    </group>
  );
}

export function Tables() {
  return <group>{projects.map((p) => <Table key={p.id} project={p} />)}</group>;
}
