'use client';

import { RoundedBox } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import * as THREE from 'three';

export interface HeroPointer {
  x: number;
  y: number;
}


/** Reads the next/font CSS variables so the canvas texture uses the real brand fonts. */
function cssFontFamily(variable: 'display' | 'body' | 'mono'): string {
  if (typeof document === 'undefined') return 'system-ui';
  const map = { display: '--font-display', body: '--font-body', mono: '--font-mono' } as const;
  const value = getComputedStyle(document.documentElement).getPropertyValue(map[variable]).trim();
  return value.length > 0 ? value : variable === 'mono' ? 'monospace' : 'system-ui';
}

/** Draws the printed face of the card (brand, masked PAN, sheen) into a texture. */
function useFaceTexture(): THREE.CanvasTexture | null {
  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const fonts = document.fonts;
    if (!fonts) {
      setFontsReady(true);
      return;
    }
    Promise.all([fonts.load('600 54px "Space Grotesk"'), fonts.load('500 30px "JetBrains Mono"'), fonts.load('500 22px "Inter"')])
      .catch(() => undefined)
      .then(() => {
        if (!cancelled) setFontsReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return useMemo(() => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 646;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const display = cssFontFamily('display');
    const body = cssFontFamily('body');
    const mono = cssFontFamily('mono');

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Diagonal holographic sheen
    const sheen = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.42, 'rgba(16,185,129,0.08)');
    sheen.addColorStop(0.5, 'rgba(6,182,212,0.16)');
    sheen.addColorStop(0.58, 'rgba(99,102,241,0.06)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Fine guilloché arcs
    ctx.strokeStyle = 'rgba(148,163,184,0.08)';
    ctx.lineWidth = 1;
    for (let r = 120; r <= 520; r += 22) {
      ctx.beginPath();
      ctx.arc(canvas.width - 40, canvas.height - 30, r, Math.PI, Math.PI * 1.5);
      ctx.stroke();
    }

    // Text
    ctx.fillStyle = '#E6EDF3';
    ctx.font = `600 54px ${display}`;
    ctx.fillText('Leash', 68, 108);
    ctx.fillStyle = 'rgba(154,167,180,0.95)';
    ctx.font = `500 22px ${body}`;
    ctx.fillText('VIRTUAL CARD', 68, 146);
    ctx.font = `500 22px ${mono}`;
    ctx.fillStyle = 'rgba(16,185,129,0.95)';
    ctx.fillText('only openai.com', 68, 570);
    ctx.fillStyle = '#E6EDF3';
    ctx.font = `500 34px ${mono}`;
    ctx.fillText('•••• •••• •••• 1996', 68, 520);
    ctx.textAlign = 'right';
    ctx.font = `600 30px ${mono}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('$25.00', 960, 118);
    ctx.fillStyle = 'rgba(92,103,115,1)';
    ctx.font = `500 18px ${body}`;
    ctx.fillText('BALANCE', 960, 146);
    ctx.textAlign = 'left';

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    return texture;
  }, [fontsReady]);
}

function FloatingCard({ pointer }: { pointer: MutableRefObject<HeroPointer> }) {
  const group = useRef<THREE.Group>(null);
  const texture = useFaceTexture();

  useFrame(({ clock }) => {
    const g = group.current;
    if (!g) return;
    const t = clock.getElapsedTime();
    const targetX = -pointer.current.y * 0.28 + 0.12;
    const targetY = pointer.current.x * 0.45 - 0.5;
    g.rotation.x += (targetX - g.rotation.x) * 0.06;
    g.rotation.y += (targetY - g.rotation.y) * 0.06;
    g.position.y = Math.sin(t * 0.9) * 0.09;
    g.rotation.z = Math.sin(t * 0.5) * 0.02 + 0.04;
  });

  return (
    <group ref={group} rotation={[0.12, -0.5, 0.04]} position={[0, 0.25, 0]}>
      {/* Metallic bevel frame */}
      <RoundedBox args={[3.46, 2.2, 0.055]} radius={0.11} smoothness={4}>
        <meshStandardMaterial color="#aab6c4" metalness={1} roughness={0.22} />
      </RoundedBox>
      {/* Dark glass body */}
      <RoundedBox args={[3.38, 2.12, 0.09]} radius={0.1} smoothness={4}>
        <meshPhysicalMaterial
          color="#0b101c"
          metalness={0.72}
          roughness={0.3}
          clearcoat={1}
          clearcoatRoughness={0.18}
          reflectivity={0.7}
        />
      </RoundedBox>
      {/* Printed face */}
      <mesh position={[0, 0, 0.048]}>
        <planeGeometry args={[3.3, 2.04]} />
        <meshStandardMaterial map={texture ?? undefined} transparent roughness={0.38} metalness={0.25} />
      </mesh>
      {/* EMV-style chip */}
      <group position={[-1.05, 0.42, 0.095]}>
        <RoundedBox args={[0.46, 0.34, 0.03]} radius={0.03} smoothness={3}>
          <meshStandardMaterial color="#d6b35a" metalness={0.95} roughness={0.28} />
        </RoundedBox>
        {[-0.06, 0.06].map((y) => (
          <mesh key={y} position={[0, y, 0.017]}>
            <boxGeometry args={[0.38, 0.006, 0.004]} />
            <meshStandardMaterial color="#7a5a14" metalness={0.6} roughness={0.5} />
          </mesh>
        ))}
        <mesh position={[0, 0, 0.017]}>
          <boxGeometry args={[0.006, 0.26, 0.004]} />
          <meshStandardMaterial color="#7a5a14" metalness={0.6} roughness={0.5} />
        </mesh>
      </group>
      {/* Contactless waves */}
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[-0.55 + i * 0.09, 0.42, 0.052]} rotation={[0, 0, -Math.PI / 2]}>
          <ringGeometry args={[0.05 + i * 0.035, 0.058 + i * 0.035, 24, 1, 0, Math.PI]} />
          <meshBasicMaterial color="#9aa7b4" transparent opacity={0.55} />
        </mesh>
      ))}
    </group>
  );
}

interface RingDef {
  radius: number;
  tube: number;
  color: string;
  opacity: number;
  tilt: [number, number, number];
  speed: number;
}

const RINGS: RingDef[] = [
  { radius: 2.25, tube: 0.014, color: '#10B981', opacity: 0.7, tilt: [Math.PI / 2.6, 0.2, 0.3], speed: 0.35 },
  { radius: 2.7, tube: 0.01, color: '#06B6D4', opacity: 0.55, tilt: [Math.PI / 1.85, 0.5, -0.5], speed: -0.24 },
  { radius: 3.15, tube: 0.007, color: '#38BDF8', opacity: 0.35, tilt: [0.6, 1.0, 0.15], speed: 0.16 },
];

/** Orbital firewall rings: the deterministic veto layer encircling the virtual card. */
function FirewallRings() {
  const groups = useRef<(THREE.Group | null)[]>([]);
  const nodes = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    RINGS.forEach((ring, i) => {
      const g = groups.current[i];
      if (g) g.rotation.y = t * ring.speed + i * 1.3;
      const node = nodes.current[i];
      if (node) {
        const theta = t * (1.4 + i * 0.5) + i * 2;
        node.position.set(Math.cos(theta) * ring.radius, Math.sin(theta) * ring.radius, 0);
      }
    });
  });

  return (
    <group position={[0, 0.25, -0.2]}>
      {RINGS.map((ring, i) => (
        <group
          key={i}
          ref={(el) => {
            groups.current[i] = el;
          }}
          rotation={ring.tilt}
        >
          <mesh>
            <torusGeometry args={[ring.radius, ring.tube, 12, 200]} />
            <meshStandardMaterial color={ring.color} emissive={ring.color} emissiveIntensity={1.6} transparent opacity={ring.opacity} depthWrite={false} />
          </mesh>
          <mesh
            ref={(el) => {
              nodes.current[i] = el;
            }}
          >
            <sphereGeometry args={[0.045, 16, 16]} />
            <meshStandardMaterial color="#ffffff" emissive={ring.color} emissiveIntensity={3} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Particle field drifting in obsidian space. */
function ParticleField({ count = 650 }: { count?: number }) {
  const points = useRef<THREE.Points>(null);
  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 14;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 9;
      positions[i * 3 + 2] = -Math.random() * 6 - 0.5;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [count]);

  useFrame(({ clock }) => {
    const p = points.current;
    if (!p) return;
    const t = clock.getElapsedTime();
    p.rotation.y = t * 0.015;
    p.position.y = Math.sin(t * 0.2) * 0.1;
  });

  return (
    <points ref={points} geometry={geometry}>
      <pointsMaterial size={0.028} color="#8aa0b4" transparent opacity={0.55} sizeAttenuation depthWrite={false} />
    </points>
  );
}

export default function HeroScene3D({
  pointer,
  impulse,
  dprMax = 1.8,
}: {
  pointer: MutableRefObject<HeroPointer>;
  /** performance.now() timestamp of the last click, driving the attack shockwave. */
  impulse: MutableRefObject<number>;
  dprMax?: number;
}) {
  return (
    <Canvas
      dpr={[1, dprMax]}
      camera={{ position: [0, 0, 6.6], fov: 38, near: 0.1, far: 60 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      style={{ background: 'transparent' }}
    >
      <ambientLight intensity={0.4} />
      <directionalLight position={[4, 6, 6]} intensity={2.2} color="#eafff7" />
      <pointLight position={[-5, -2, 4]} intensity={18} color="#06B6D4" distance={22} />
      <pointLight position={[5, 2, 3]} intensity={16} color="#10B981" distance={22} />
      <spotLight position={[0, 6, 5]} angle={0.55} penumbra={1} intensity={14} color="#ffffff" />
      <FloatingCard pointer={pointer} />
      <FirewallRings />
      <ParticleField />
      <AttackShockwave impulse={impulse} />
    </Canvas>
  );
}

/**
 * "ATTACK BLOCKED" interaction: a simulated attack on the hero card spawns an
 * expanding crimson shockwave (two counter-rotating rings + a light flash)
 * from the card's position. The meshes stay mounted and are only made
 * visible during the ~1.3s window, so no React re-render is involved.
 */
function AttackShockwave({ impulse }: { impulse: MutableRefObject<number> }) {
  const ringA = useRef<THREE.Mesh>(null);
  const ringB = useRef<THREE.Mesh>(null);
  const flash = useRef<THREE.PointLight>(null);
  const DURATION_MS = 1300;

  useFrame(() => {
    const age = performance.now() - impulse.current;
    const active = age >= 0 && age < DURATION_MS;
    const t = active ? Math.min(age / DURATION_MS, 1) : 1;
    const ease = 1 - Math.pow(1 - t, 3); // cubic ease-out
    for (const [mesh, dir] of [
      [ringA.current, 1],
      [ringB.current, -1],
    ] as const) {
      if (!mesh) continue;
      mesh.visible = active;
      if (!active) continue;
      mesh.scale.setScalar(0.35 + ease * 7.2);
      mesh.rotation.z = dir * ease * 0.9;
      const material = mesh.material as THREE.MeshBasicMaterial;
      material.opacity = Math.pow(1 - t, 2) * 0.95;
    }
    if (flash.current) {
      flash.current.intensity = active ? Math.pow(1 - t, 1.6) * 46 : 0;
    }
  });

  return (
    <group position={[0, 0.25, 0.35]}>
      <mesh ref={ringA}>
        <torusGeometry args={[1.15, 0.05, 8, 96]} />
        <meshBasicMaterial color="#F43F5E" transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh ref={ringB}>
        <torusGeometry args={[1.15, 0.028, 8, 96]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0} depthWrite={false} />
      </mesh>
      <pointLight ref={flash} color="#F43F5E" distance={12} intensity={0} />
    </group>
  );
}
