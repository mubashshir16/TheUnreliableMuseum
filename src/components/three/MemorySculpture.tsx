"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import * as THREE from "three";
import { useReducedMotion } from "@/lib/useReducedMotion";

export interface NetworkNodeInfo {
  id: string;
  label: string;
  kind: "testimony" | "photo" | "audio" | "contradiction";
  detail: string;
  position: [number, number, number];
  color: string;
}

export const NETWORK_NODES: NetworkNodeInfo[] = [
  {
    id: "w-a",
    label: "Testimony A · Stagehand",
    kind: "testimony",
    detail: "\"The fallboard was eased shut before house lights returned.\"",
    position: [-1.55, 0.95, 0.35],
    color: "#FB7185",
  },
  {
    id: "w-b",
    label: "Testimony B · Front Row",
    kind: "testimony",
    detail: "\"The piano lid remained propped open through the whole applause.\"",
    position: [1.55, 0.85, 0.25],
    color: "#FB7185",
  },
  {
    id: "w-c",
    label: "Testimony C · Sound Desk",
    kind: "testimony",
    detail: "\"Breakers tripped at 22:14, cutting stage power for 11 seconds.\"",
    position: [0.05, 1.55, -0.45],
    color: "#34D399",
  },
  {
    id: "photo-1",
    label: "Photo · Stage Floor 22:16",
    kind: "photo",
    detail: "Metadata confirms wide-angle hall exposure two minutes after blackout.",
    position: [-1.25, -0.75, 0.45],
    color: "#22D3EE",
  },
  {
    id: "photo-2",
    label: "Photo · North Terminal",
    kind: "photo",
    detail: "Secondary lighting telemetry showing residual bench reflection.",
    position: [1.35, -0.7, -0.35],
    color: "#22D3EE",
  },
  {
    id: "audio-1",
    label: "Audio · Booth Recording",
    kind: "audio",
    detail: "18.4s ambient waveform capturing relay click and spoken timestamp.",
    position: [0.0, -1.25, 0.4],
    color: "#22D3EE",
  },
  {
    id: "conflict-hub",
    label: "Contradiction · Fallboard State",
    kind: "contradiction",
    detail: "Direct discrepancy detected between Stagehand and Front Row statements.",
    position: [0.0, 0.25, 0.65],
    color: "#FB7185",
  },
];

const EDGES: {
  id: string;
  from: string;
  to: string;
  type: "contradiction" | "agreement" | "evidence";
}[] = [
  { id: "e1", from: "w-a", to: "conflict-hub", type: "contradiction" },
  { id: "e2", from: "w-b", to: "conflict-hub", type: "contradiction" },
  { id: "e3", from: "w-c", to: "w-a", type: "agreement" },
  { id: "e4", from: "w-c", to: "w-b", type: "agreement" },
  { id: "e5", from: "photo-1", to: "conflict-hub", type: "evidence" },
  { id: "e6", from: "audio-1", to: "w-c", type: "evidence" },
  { id: "e7", from: "photo-2", to: "w-b", type: "evidence" },
  { id: "e8", from: "audio-1", to: "photo-1", type: "evidence" },
];

function useLoadedTexture(url: string) {
  const [texture, setTexture] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    let active = true;
    let loaded: THREE.Texture | null = null;
    new THREE.TextureLoader().load(
      url,
      (tex) => {
        if (!active) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        loaded = tex;
        setTexture(tex);
      },
      undefined,
      () => {
        if (active) setTexture(null);
      }
    );
    return () => {
      active = false;
      if (loaded) loaded.dispose();
      setTexture(null);
    };
  }, [url]);
  return texture;
}

function PhotoEvidenceCard({
  url,
  node,
  selected,
  onSelect,
}: {
  url: string;
  node: NetworkNodeInfo;
  selected: boolean;
  onSelect: (n: NetworkNodeInfo) => void;
}) {
  const texture = useLoadedTexture(url);

  return (
    <group
      position={node.position}
      rotation={[0, node.id === "photo-1" ? 0.24 : -0.24, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(node);
      }}
    >
      <mesh>
        <boxGeometry args={[1.08, 0.72, 0.04]} />
        <meshStandardMaterial
          color="#101827"
          roughness={0.35}
          metalness={0.5}
        />
      </mesh>
      <mesh position={[0, 0, 0.025]}>
        <planeGeometry args={[0.98, 0.62]} />
        {texture ? (
          <meshStandardMaterial
            map={texture}
            emissiveMap={texture}
            emissive="#F1F5F9"
            emissiveIntensity={0.45}
            roughness={0.35}
          />
        ) : (
          <meshStandardMaterial color="#162033" />
        )}
      </mesh>
      <mesh position={[0, -0.37, 0.02]}>
        <boxGeometry args={[1.08, 0.02, 0.05]} />
        <meshStandardMaterial
          color={selected ? "#22D3EE" : "#334155"}
          emissive={selected ? "#22D3EE" : "#000000"}
          emissiveIntensity={selected ? 0.9 : 0}
        />
      </mesh>
    </group>
  );
}

function AudioWaveformCluster({
  node,
  selected,
  onSelect,
  reducedMotion,
}: {
  node: NetworkNodeInfo;
  selected: boolean;
  onSelect: (n: NetworkNodeInfo) => void;
  reducedMotion: boolean;
}) {
  const barsRef = useRef<(THREE.Mesh | null)[]>([]);
  const barHeights = useMemo(
    () => [0.22, 0.42, 0.65, 0.35, 0.78, 0.52, 0.28, 0.6, 0.38, 0.24],
    []
  );

  useFrame((state) => {
    if (reducedMotion) return;
    const t = state.clock.getElapsedTime();
    barsRef.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const scaleY = 0.7 + Math.abs(Math.sin(t * 2.2 + idx * 0.6)) * 0.65;
      mesh.scale.set(1, scaleY, 1);
    });
  });

  return (
    <group
      position={node.position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(node);
      }}
    >
      <mesh position={[0, -0.28, 0]}>
        <boxGeometry args={[1.25, 0.03, 0.28]} />
        <meshStandardMaterial
          color="#101827"
          emissive={selected ? "#22D3EE" : "#0F172A"}
          emissiveIntensity={0.5}
        />
      </mesh>
      {barHeights.map((h, i) => (
        <mesh
          key={i}
          ref={(el) => {
            barsRef.current[i] = el;
          }}
          position={[(i - 4.5) * 0.11, -0.25 + h * 0.3, 0]}
        >
          <boxGeometry args={[0.045, h * 0.55, 0.045]} />
          <meshStandardMaterial
            color="#22D3EE"
            emissive="#22D3EE"
            emissiveIntensity={selected ? 0.95 : 0.45}
          />
        </mesh>
      ))}
    </group>
  );
}

function EvidenceNetworkRig({
  selectedNode,
  onSelectNode,
  reducedMotion,
}: {
  selectedNode: NetworkNodeInfo | null;
  onSelectNode: (n: NetworkNodeInfo) => void;
  reducedMotion: boolean;
}) {
  const rigRef = useRef<THREE.Group>(null);
  const pulseRef = useRef<THREE.Mesh>(null);
  const nodeMap = useMemo(
    () => new Map(NETWORK_NODES.map((n) => [n.id, n])),
    []
  );

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    if (rigRef.current) {
      const targetY = reducedMotion
        ? -0.06
        : state.pointer.x * 0.32 + Math.sin(t * 0.22) * 0.08;
      const targetX = reducedMotion ? 0.04 : -state.pointer.y * 0.2;
      const alpha = reducedMotion ? 1 : 1 - Math.exp(-delta * 4.5);
      rigRef.current.rotation.y = THREE.MathUtils.lerp(
        rigRef.current.rotation.y,
        targetY,
        alpha
      );
      rigRef.current.rotation.x = THREE.MathUtils.lerp(
        rigRef.current.rotation.x,
        targetX,
        alpha
      );
    }

    if (pulseRef.current && !reducedMotion) {
      const s = 1 + Math.sin(t * 3.1) * 0.16;
      pulseRef.current.scale.set(s, s, s);
      pulseRef.current.rotation.y = t * 0.55;
    }
  });

  return (
    <>
      <ambientLight intensity={0.65} color="#F1F5F9" />
      <directionalLight position={[4, 6, 5]} intensity={1.35} color="#FFFFFF" />
      <pointLight position={[0, 1, 3]} intensity={9} distance={12} color="#22D3EE" />
      <pointLight
        position={[-2, 1.2, 2]}
        intensity={6}
        distance={10}
        color="#FB7185"
      />

      <group ref={rigRef}>
        {/* Connection edges */}
        {EDGES.map((edge) => {
          const a = nodeMap.get(edge.from);
          const b = nodeMap.get(edge.to);
          if (!a || !b) return null;
          const isHighlighted =
            selectedNode?.id === a.id || selectedNode?.id === b.id;
          const color =
            edge.type === "contradiction"
              ? "#FB7185"
              : edge.type === "agreement"
              ? "#34D399"
              : "#22D3EE";

          return (
            <Line
              key={edge.id}
              points={[a.position, b.position]}
              color={color}
              lineWidth={isHighlighted ? 2.2 : 1.15}
              dashed={edge.type === "contradiction"}
              dashScale={8}
              dashSize={0.5}
              gapSize={0.3}
              transparent
              opacity={selectedNode && !isHighlighted ? 0.28 : 0.85}
            />
          );
        })}

        {/* Render Nodes by Type */}
        {NETWORK_NODES.map((node) => {
          const isSelected = selectedNode?.id === node.id;

          if (node.kind === "photo") {
            return (
              <PhotoEvidenceCard
                key={node.id}
                url={
                  node.id === "photo-1"
                    ? "/images/exhibitions/the-last-encore.jpg"
                    : "/images/exhibitions/platform-at-midnight.jpg"
                }
                node={node}
                selected={isSelected}
                onSelect={onSelectNode}
              />
            );
          }

          if (node.kind === "audio") {
            return (
              <AudioWaveformCluster
                key={node.id}
                node={node}
                selected={isSelected}
                onSelect={onSelectNode}
                reducedMotion={reducedMotion}
              />
            );
          }

          if (node.kind === "contradiction") {
            return (
              <group
                key={node.id}
                position={node.position}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectNode(node);
                }}
              >
                <mesh ref={pulseRef}>
                  <octahedronGeometry args={[0.24, 0]} />
                  <meshStandardMaterial
                    color="#FB7185"
                    emissive="#FB7185"
                    emissiveIntensity={isSelected ? 1.2 : 0.75}
                    roughness={0.2}
                  />
                </mesh>
              </group>
            );
          }

          return (
            <group
              key={node.id}
              position={node.position}
              onClick={(e) => {
                e.stopPropagation();
                onSelectNode(node);
              }}
            >
              <mesh>
                <icosahedronGeometry args={[0.2, 0]} />
                <meshStandardMaterial
                  color={node.color}
                  emissive={node.color}
                  emissiveIntensity={isSelected ? 1.1 : 0.45}
                  roughness={0.22}
                  metalness={0.35}
                />
              </mesh>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.28, 0.31, 32]} />
                <meshBasicMaterial
                  color={node.color}
                  transparent
                  opacity={isSelected ? 0.95 : 0.45}
                  side={THREE.DoubleSide}
                />
              </mesh>
            </group>
          );
        })}
      </group>
    </>
  );
}

let cachedWebglSupport: boolean | null = null;
function subscribeNoop() {
  return () => {};
}
function getClientWebglSnapshot(): "supported" | "unsupported" {
  if (cachedWebglSupport === null) {
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
      cachedWebglSupport = Boolean(gl);
    } catch {
      cachedWebglSupport = false;
    }
  }
  return cachedWebglSupport ? "supported" : "unsupported";
}
function getServerWebglSnapshot(): "ssr" {
  return "ssr";
}

export function MemorySculpture({
  selectedNode,
  onSelectNode,
}: {
  selectedNode: NetworkNodeInfo | null;
  onSelectNode: (node: NetworkNodeInfo) => void;
}) {
  const reducedMotion = useReducedMotion();
  const webglState = useSyncExternalStore(
    subscribeNoop,
    getClientWebglSnapshot,
    getServerWebglSnapshot
  );

  if (webglState !== "supported") {
    return (
      <div className="flex h-full w-full items-center justify-center p-6">
        <div className="grid grid-cols-2 gap-3 max-w-sm w-full border border-[#F1F5F9]/15 bg-[#101827] p-5 font-mono text-xs">
          <div className="border border-[#34D399]/40 p-2 text-[#34D399]">
            Witness C: Agreed Power Cut
          </div>
          <div className="border border-[#FB7185]/40 p-2 text-[#FB7185]">
            A vs B: Lid Conflict
          </div>
          <div className="col-span-2 border border-[#22D3EE]/35 p-2 text-[#22D3EE]">
            Evidence Linked: 2 Photos · 1 Audio Waveform
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative h-full w-full"
      aria-label="Interactive 3D Evidence Network showing floating photographs, testimonies, audio waveform, and contradiction links"
    >
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0.1, 5.1], fov: 44 }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
        }}
      >
        <EvidenceNetworkRig
          selectedNode={selectedNode}
          onSelectNode={onSelectNode}
          reducedMotion={reducedMotion}
        />
      </Canvas>
    </div>
  );
}
