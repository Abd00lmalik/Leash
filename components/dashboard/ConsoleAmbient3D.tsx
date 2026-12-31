'use client';

import { Canvas, useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

/**
 * Lightweight WebGL ambience behind the Firewall Console's card deck:
 * two slowly counter-rotating emerald/cyan guard rings and a sparse particle
 * drift. Deliberately cheap (2 tori + ~90 points, no post-processing) so the
 * console stays fast even on modest GPUs; the CSS gradient fallback covers
 * everything else.
 */
function GuardRings() {
  const outer = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (outer.current) outer.current.rotation.z = t * 0.08;
    if (inner.current) {
      inner.current.rotation.z = -t * 0.12;
      inner.current.rotation.x = Math.sin(t * 0.2) * 0.12;
    }
  });

  return (
    <group position={[0, 0, -1.6]} rotation={[0.34, 0, 0]}>
      <group ref={outer}>
        <mesh>
          <torusGeometry args={[3.1, 0.012, 8, 128]} />
          <meshBasicMaterial color="#10B981" transparent opacity={0.3} depthWrite={false} />
        </mesh>
      </group>
      <group ref={inner}>
        <mesh>
          <torusGeometry args={[2.55, 0.009, 8, 128]} />
          <meshBasicMaterial color="#06B6D4" transparent opacity={0.22} depthWrite={false} />
        </mesh>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[Math.cos((i / 3) * Math.PI * 2) * 2.55, Math.sin((i / 3) * Math.PI * 2) * 2.55, 0]}>
            <sphereGeometry args={[0.035, 12, 12]} />
            <meshBasicMaterial color="#34D399" transparent opacity={0.75} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function DriftParticles({ count = 90 }: { count?: number }) {
  const points = useRef<THREE.Points>(null);
  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 9;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 5.5;
      positions[i * 3 + 2] = -Math.random() * 2.5 - 0.4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [count]);

  useFrame(({ clock }) => {
    if (points.current) {
      const t = clock.getElapsedTime();
      points.current.rotation.z = t * 0.02;
      points.current.position.y = Math.sin(t * 0.14) * 0.16;
    }
  });

  return (
    <points ref={points} geometry={geometry}>
      <pointsMaterial size={0.035} color="#7DD3FC" transparent opacity={0.4} sizeAttenuation depthWrite={false} />
    </points>
  );
}

export default function ConsoleAmbient3D() {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 5.4], fov: 42, near: 0.1, far: 40 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
      style={{ background: 'transparent' }}
    >
      <GuardRings />
      <DriftParticles />
    </Canvas>
  );
}
