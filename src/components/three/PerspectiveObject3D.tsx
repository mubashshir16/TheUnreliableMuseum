"use client";

import { useRef, useSyncExternalStore } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { useReducedMotion } from "@/lib/useReducedMotion";

export type SightlineAngle = "stage-left" | "front-row" | "balcony";

const ANGLE_ROTATIONS: Record<SightlineAngle, [number, number, number]> = {
  "stage-left": [0.18, -1.15, 0.05],
  "front-row": [0.08, 0.25, -0.06],
  balcony: [0.85, 0.52, 0.12],
};

function RelicRig({
  angle,
  reducedMotion,
}: {
  angle: SightlineAngle;
  reducedMotion: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const target = ANGLE_ROTATIONS[angle];

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    if (groupRef.current) {
      const pointerYaw = reducedMotion ? 0 : state.pointer.x * 0.26;
      const pointerPitch = reducedMotion ? 0 : -state.pointer.y * 0.16;
      const lerpAlpha = 1 - Math.exp(-delta * 4.5);

      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x,
        target[0] + pointerPitch,
        lerpAlpha
      );
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        target[1] + pointerYaw,
        lerpAlpha
      );
      groupRef.current.rotation.z = THREE.MathUtils.lerp(
        groupRef.current.rotation.z,
        target[2],
        lerpAlpha
      );
    }

    if (ringRef.current && !reducedMotion) {
      ringRef.current.rotation.z = t * 0.22;
    }
  });

  return (
    <>
      <ambientLight intensity={0.45} color="#F1F5F9" />
      <directionalLight position={[4, 4, 4]} intensity={1.7} color="#FFFFFF" />
      <pointLight
        position={[-2.5, 1.5, 2]}
        intensity={10}
        distance={9}
        color="#22D3EE"
      />

      <Environment resolution={128} frames={1}>
        <Lightformer
          form="rect"
          intensity={2.2}
          color="#22D3EE"
          scale={[5, 1, 1]}
          position={[0, 3, 2]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.7}
          color="#FB7185"
          scale={[1, 4, 1]}
          position={[3, 0, 1]}
          target={[0, 0, 0]}
        />
      </Environment>

      <group ref={groupRef}>
        <mesh position={[-0.28, 0, 0.15]} rotation={[0, 0.2, 0]}>
          <boxGeometry args={[1.35, 1.65, 0.09]} />
          <meshPhysicalMaterial
            color="#101827"
            transmission={0.68}
            thickness={1.1}
            ior={1.54}
            roughness={0.08}
            metalness={0.12}
            clearcoat={1}
          />
        </mesh>

        <mesh position={[0.38, -0.05, -0.15]} rotation={[0, -0.35, 0.08]}>
          <boxGeometry args={[0.38, 2.05, 0.85]} />
          <meshPhysicalMaterial
            color="#0B1220"
            roughness={0.28}
            metalness={0.75}
            clearcoat={0.7}
          />
        </mesh>

        <mesh position={[0.04, 0.1, 0]}>
          <octahedronGeometry args={[0.42, 0]} />
          <meshStandardMaterial
            color="#FB7185"
            emissive="#FB7185"
            emissiveIntensity={0.65}
            roughness={0.2}
          />
        </mesh>

        <mesh ref={ringRef} rotation={[Math.PI / 2.2, 0.2, 0]}>
          <torusGeometry args={[1.55, 0.012, 12, 84]} />
          <meshStandardMaterial
            color="#22D3EE"
            emissive="#22D3EE"
            emissiveIntensity={0.45}
            roughness={0.3}
            metalness={0.6}
          />
        </mesh>
      </group>
    </>
  );
}

let cachedSupport: boolean | null = null;
function subscribeNoop() {
  return () => {};
}
function getClientSupport(): "ok" | "no" {
  if (cachedSupport === null) {
    try {
      const c = document.createElement("canvas");
      cachedSupport = Boolean(c.getContext("webgl2") || c.getContext("webgl"));
    } catch {
      cachedSupport = false;
    }
  }
  return cachedSupport ? "ok" : "no";
}
function getServerSupport(): "ssr" {
  return "ssr";
}

export function PerspectiveObject3D({ angle }: { angle: SightlineAngle }) {
  const reducedMotion = useReducedMotion();
  const support = useSyncExternalStore(
    subscribeNoop,
    getClientSupport,
    getServerSupport
  );

  if (support !== "ok") {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <div className="h-44 w-44 rotate-6 border border-[#22D3EE]/35 bg-[#101827]" />
      </div>
    );
  }

  return (
    <div
      className="h-full w-full"
      aria-label="Interactive 3D spatial reconstruction sightline model"
    >
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0.2, 4.7], fov: 38 }}
        gl={{
          antialias: true,
          alpha: true,
          toneMapping: THREE.ACESFilmicToneMapping,
        }}
      >
        <RelicRig angle={angle} reducedMotion={reducedMotion} />
      </Canvas>
    </div>
  );
}
