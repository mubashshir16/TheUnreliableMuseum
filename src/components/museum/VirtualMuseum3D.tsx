"use client";

import {
  Component,
  type ErrorInfo,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import {
  Float,
  Html,
  MeshReflectorMaterial,
  OrbitControls,
} from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  Compass,
  Eye,
  FileText,
  Gauge,
  Grid2x2,
  Maximize2,
  Minimize2,
  Move,
  Pause,
  Play,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import type {
  ApiAudioTranscript,
  ApiContradiction,
  ApiEvidence,
  ApiExhibitionSummary,
  ApiTestimony,
} from "@/lib/api";
import { museumApi } from "@/lib/api";
import type { GallerySpot } from "@/components/exhibition/ExhibitionGallery3D";

export interface MuseumExhibitItem {
  id: string;
  kind: "evidence" | "testimony" | "contradiction" | "audio";
  title: string;
  subtitle: string;
  body: string;
  zone: string;
  position: [number, number, number];
  rotationY: number;
  mediaUrl?: string | null;
  mimeType?: string;
  evidenceId?: string;
  transcriptSegments?: { start_sec: number; end_sec: number; text: string }[];
  perspectiveGroup?: string | null;
}

export interface MuseumRoomData {
  slug: string;
  id: string;
  title: string;
  subtitle: string;
  location: string;
  eventDate: string;
  isDemo: boolean;
  items: MuseumExhibitItem[];
}

/* ---------- WebGL Support & Reduced Motion Hooks ---------- */

let cachedWebGL: boolean | null = null;
function subscribeNoop() {
  return () => {};
}
function getClientWebGL(): "ok" | "no" {
  if (cachedWebGL === null) {
    try {
      const canvas = document.createElement("canvas");
      cachedWebGL = Boolean(
        canvas.getContext("webgl2") || canvas.getContext("webgl")
      );
    } catch {
      cachedWebGL = false;
    }
  }
  return cachedWebGL ? "ok" : "no";
}
function getServerWebGL(): "ssr" {
  return "ssr";
}

function subscribeReducedMotion(cb: () => void) {
  const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
  mql.addEventListener("change", cb);
  return () => mql.removeEventListener("change", cb);
}
function getClientReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
function getServerReducedMotion() {
  return false;
}

class SceneErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode; fallback: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("VirtualMuseum3D caught WebGL error:", error, info);
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

/* ---------- Spatial Room Layout Builder ---------- */

export function buildMuseumRoomFromLive(params: {
  exhibition: ApiExhibitionSummary;
  testimonies: ApiTestimony[];
  evidence: ApiEvidence[];
  contradictions: ApiContradiction[];
  audioTranscripts: ApiAudioTranscript[];
  spots?: GallerySpot[];
  signedUrls?: Record<string, string>;
}): MuseumRoomData {
  const {
    exhibition,
    testimonies,
    evidence,
    contradictions,
    audioTranscripts,
    spots = [],
    signedUrls = {},
  } = params;

  const items: MuseumExhibitItem[] = [];

  // Place framed evidence pieces along the West wing (-X wall) and alcove pedestals
  const visualOrDocEvidence = evidence.filter((e) => e.evidence_type !== "audio");
  visualOrDocEvidence.slice(0, 6).forEach((ev, idx) => {
    const z = -9 + idx * 3.8;
    items.push({
      id: `ev-${ev.id}`,
      kind: "evidence",
      title: ev.title,
      subtitle: `${ev.evidence_type.toUpperCase()} · ${ev.original_filename}`,
      body:
        ev.description ||
        "Submitted material artifact preserved for visitor cross-examination.",
      zone: "West Evidence Wall",
      position: [-6.8, 2.2, z],
      rotationY: Math.PI / 2,
      mediaUrl: signedUrls[ev.id] || null,
      mimeType: ev.mime_type,
      evidenceId: ev.id,
    });
  });

  // Place witness testimony monoliths along the East wing (+X wall)
  testimonies.slice(0, 6).forEach((t, idx) => {
    const z = -9 + idx * 3.8;
    items.push({
      id: `test-${t.id}`,
      kind: "testimony",
      title: t.witness_name,
      subtitle: t.perspective_label || t.witness_role || "Witness Account",
      body: t.content,
      zone: "East Witness Wing",
      position: [6.8, 1.5, z],
      rotationY: -Math.PI / 2,
      perspectiveGroup: t.perspective_label || t.witness_role,
    });
  });

  // Place audio echo stations near South-Center acoustic ring
  const audioEvidence = evidence.filter((e) => e.evidence_type === "audio");
  audioEvidence.slice(0, 4).forEach((ev, idx) => {
    const transcript = audioTranscripts.find((tr) => tr.evidence_id === ev.id);
    const angle = (-Math.PI / 3) + idx * (Math.PI / 4.5);
    const x = Math.sin(angle) * 4.2;
    const z = 4.6 + Math.cos(angle) * 2.1;
    items.push({
      id: `audio-${ev.id}`,
      kind: "audio",
      title: ev.title,
      subtitle: transcript
        ? `Memory Echo · ${transcript.segments.length} segments`
        : "Audio Recording",
      body:
        transcript?.full_text ||
        ev.description ||
        "Spoken witness recollection recorded for acoustic inspection.",
      zone: "Acoustic Rotunda",
      position: [x, 1.3, z],
      rotationY: Math.atan2(-x, -z),
      mediaUrl: signedUrls[ev.id] || null,
      mimeType: ev.mime_type,
      evidenceId: ev.id,
      transcriptSegments: transcript?.segments?.map((s) => ({
        start_sec: s.start_sec,
        end_sec: s.end_sec,
        text: s.text,
      })),
    });
  });

  // Place contradiction prisms along North Apse (-Z)
  if (contradictions.length > 0) {
    contradictions.slice(0, 4).forEach((c, idx) => {
      const x = -4.2 + idx * 2.8;
      items.push({
        id: `contra-${c.id}`,
        kind: "contradiction",
        title: `${c.relationship_class.replace("_", " ").toUpperCase()} (${c.contradiction_type})`,
        subtitle: `Divergence severity ${c.severity}/5`,
        body: c.explanation,
        zone: "North Contradiction Apse",
        position: [x, 1.9, -11.4],
        rotationY: 0,
      });
    });
  } else if (spots.length > 0) {
    spots.slice(0, 4).forEach((s, idx) => {
      const x = -4.2 + idx * 2.8;
      items.push({
        id: `spot-${s.spot_id}`,
        kind: "contradiction",
        title: s.title,
        subtitle: s.room_zone.replace("_", " "),
        body: s.plaque_text,
        zone: "North Contradiction Apse",
        position: [x, 1.9, -11.4],
        rotationY: 0,
        perspectiveGroup: s.perspective_group,
      });
    });
  }

  return {
    slug: exhibition.slug,
    id: exhibition.id,
    title: exhibition.title,
    subtitle: exhibition.subtitle || exhibition.category,
    location: exhibition.location || "Archival Chamber",
    eventDate: exhibition.event_date || "Date Unspecified",
    isDemo: exhibition.is_demo,
    items,
  };
}

/* ---------- 3D Subcomponents ---------- */

function useSafeImageTexture(url?: string | null) {
  const [texture, setTexture] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    if (!url) return;
    let active = true;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    let loadedTex: THREE.Texture | null = null;

    loader.load(
      url,
      (tex) => {
        if (!active) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        loadedTex = tex;
        setTexture(tex);
      },
      undefined,
      () => {
        if (active) setTexture(null);
      }
    );

    return () => {
      active = false;
      if (loadedTex) {
        loadedTex.dispose();
      }
      setTexture(null);
    };
  }, [url]);

  return texture;
}

function FramedExhibit({
  item,
  selected,
  onSelect,
  lowPerf,
}: {
  item: MuseumExhibitItem;
  selected: boolean;
  onSelect: (item: MuseumExhibitItem) => void;
  lowPerf: boolean;
}) {
  const isImage = Boolean(item.mediaUrl && item.mimeType?.startsWith("image/"));
  const texture = useSafeImageTexture(isImage ? item.mediaUrl : null);

  return (
    <group
      position={item.position}
      rotation={[0, item.rotationY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(item);
      }}
    >
      {/* Architectural backing frame with Warm Ivory gallery mat */}
      <mesh castShadow={!lowPerf} receiveShadow={!lowPerf}>
        <boxGeometry args={[2.22, 1.66, 0.12]} />
        <meshStandardMaterial
          color="#242321"
          roughness={0.38}
          metalness={0.55}
          emissive={selected ? "#22D3EE" : "#070B14"}
          emissiveIntensity={selected ? 0.35 : 0.05}
        />
      </mesh>
      <mesh position={[0, 0, 0.065]}>
        <planeGeometry args={[2.06, 1.5]} />
        <meshStandardMaterial color="#1E293B" roughness={0.65} />
      </mesh>

      {/* Photographic plate */}
      <mesh position={[0, 0, 0.08]}>
        <planeGeometry args={[1.82, 1.28]} />
        {texture ? (
          <meshStandardMaterial map={texture} roughness={0.28} metalness={0.05} />
        ) : (
          <meshStandardMaterial
            color={selected ? "#172133" : "#101827"}
            emissive="#22D3EE"
            emissiveIntensity={selected ? 0.25 : 0.08}
            roughness={0.3}
          />
        )}
      </mesh>

      {/* Archival vermilion/charcoal plaque strip */}
      <mesh position={[0, -0.96, 0.05]}>
        <boxGeometry args={[1.4, 0.12, 0.08]} />
        <meshStandardMaterial
          color="#070B14"
          emissive={selected ? "#22D3EE" : "#94A3B8"}
          emissiveIntensity={selected ? 0.8 : 0.25}
        />
      </mesh>

      {selected && (
        <Html position={[0, 1.15, 0.1]} center distanceFactor={10}>
          <div className="pointer-events-none whitespace-nowrap border border-[#22D3EE]/60 bg-[#070B14]/90 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[#F1F5F9]">
            {item.title}
          </div>
        </Html>
      )}
    </group>
  );
}

function TestimonyMonolith({
  item,
  selected,
  onSelect,
  lowPerf,
}: {
  item: MuseumExhibitItem;
  selected: boolean;
  onSelect: (item: MuseumExhibitItem) => void;
  lowPerf: boolean;
}) {
  return (
    <group
      position={item.position}
      rotation={[0, item.rotationY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(item);
      }}
    >
      {/* Plinth base */}
      <mesh position={[0, -1.05, 0]} castShadow={!lowPerf} receiveShadow={!lowPerf}>
        <boxGeometry args={[1.15, 0.9, 0.7]} />
        <meshStandardMaterial color="#101827" roughness={0.45} metalness={0.35} />
      </mesh>

      {/* Glass monolith slab */}
      <mesh position={[0, 0.2, 0]} castShadow={!lowPerf}>
        <boxGeometry args={[0.92, 1.8, 0.18]} />
        <meshPhysicalMaterial
          color={selected ? "#1A2438" : "#131C2E"}
          emissive={selected ? "#22D3EE" : "#F1F5F9"}
          emissiveIntensity={selected ? 0.35 : 0.08}
          roughness={0.12}
          metalness={0.25}
          transmission={lowPerf ? 0 : 0.4}
          thickness={0.45}
        />
      </mesh>

      {/* Illuminated header bar */}
      <mesh position={[0, 1.18, 0]}>
        <boxGeometry args={[0.92, 0.04, 0.2]} />
        <meshStandardMaterial
          color={selected ? "#22D3EE" : "#F1F5F9"}
          emissive={selected ? "#22D3EE" : "#F1F5F9"}
          emissiveIntensity={selected ? 1.1 : 0.35}
        />
      </mesh>

      {selected && (
        <Html position={[0, 1.48, 0]} center distanceFactor={10}>
          <div className="pointer-events-none whitespace-nowrap border border-[#22D3EE]/60 bg-[#070B14]/90 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[#F1F5F9]">
            {item.title}
          </div>
        </Html>
      )}
    </group>
  );
}

function ContradictionOrAudioNode({
  item,
  selected,
  onSelect,
  lowPerf,
  reducedMotion,
}: {
  item: MuseumExhibitItem;
  selected: boolean;
  onSelect: (item: MuseumExhibitItem) => void;
  lowPerf: boolean;
  reducedMotion: boolean;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const isAudio = item.kind === "audio";

  useFrame((_, delta) => {
    if (reducedMotion || lowPerf || !meshRef.current) return;
    meshRef.current.rotation.y += delta * (isAudio ? 0.45 : 0.32);
  });

  return (
    <group
      position={item.position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(item);
      }}
    >
      {/* Pedestal */}
      <mesh position={[0, -item.position[1] + 0.45, 0]} receiveShadow={!lowPerf}>
        <cylinderGeometry args={[0.42, 0.54, 0.9, 16]} />
        <meshStandardMaterial color="#101827" roughness={0.45} metalness={0.4} />
      </mesh>

      <Float
        speed={reducedMotion || lowPerf ? 0 : 1.1}
        floatIntensity={reducedMotion || lowPerf ? 0 : 0.12}
      >
        <mesh ref={meshRef} castShadow={!lowPerf}>
          {isAudio ? (
            <torusKnotGeometry args={[0.28, 0.085, lowPerf ? 36 : 64, 12]} />
          ) : (
            <octahedronGeometry args={[0.44, 0]} />
          )}
          <meshPhysicalMaterial
            color={isAudio ? "#22D3EE" : "#FB7185"}
            emissive={selected ? "#22D3EE" : isAudio ? "#22D3EE" : "#FB7185"}
            emissiveIntensity={selected ? 0.85 : isAudio ? 0.25 : 0.45}
            roughness={0.16}
            metalness={0.45}
          />
        </mesh>
      </Float>

      {selected && (
        <Html position={[0, 0.95, 0]} center distanceFactor={10}>
          <div className="pointer-events-none whitespace-nowrap border border-[#22D3EE]/60 bg-[#070B14]/90 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[#F1F5F9]">
            {item.title}
          </div>
        </Html>
      )}
    </group>
  );
}

function CenterInstallation({
  lowPerf,
  reducedMotion,
}: {
  lowPerf: boolean;
  reducedMotion: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (lowPerf || reducedMotion || !groupRef.current) return;
    groupRef.current.rotation.y += delta * 0.14;
  });

  return (
    <group position={[0, 2.7, -2]} ref={groupRef}>
      <mesh>
        <octahedronGeometry args={[0.72, 0]} />
        <meshPhysicalMaterial
          color="#18243A"
          emissive="#22D3EE"
          emissiveIntensity={0.28}
          roughness={0.1}
          metalness={0.25}
          transmission={lowPerf ? 0 : 0.58}
          thickness={0.7}
        />
      </mesh>
      <mesh rotation={[Math.PI / 3, Math.PI / 5, 0]}>
        <torusGeometry args={[1.25, 0.015, 12, 64]} />
        <meshStandardMaterial
          color="#F1F5F9"
          roughness={0.3}
          metalness={0.6}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 4, 0, Math.PI / 3]}>
        <torusGeometry args={[1.55, 0.012, 12, 64]} />
        <meshStandardMaterial
          color="#22D3EE"
          emissive="#22D3EE"
          emissiveIntensity={0.55}
        />
      </mesh>
    </group>
  );
}

function MuseumArchitecture({
  lowPerf,
  onFloorWalk,
  walkReticle,
}: {
  lowPerf: boolean;
  onFloorWalk: (pt: THREE.Vector3) => void;
  walkReticle: [number, number, number] | null;
}) {
  const pointerDownPos = useRef<{ x: number; y: number } | null>(null);

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    pointerDownPos.current = { x: e.clientX, y: e.clientY };
  };
  const handlePointerUp = (e: ThreeEvent<PointerEvent>) => {
    if (!pointerDownPos.current) return;
    const dx = e.clientX - pointerDownPos.current.x;
    const dy = e.clientY - pointerDownPos.current.y;
    pointerDownPos.current = null;
    if (Math.hypot(dx, dy) < 6) {
      e.stopPropagation();
      onFloorWalk(e.point);
    }
  };

  return (
    <group>
      {/* Reflective obsidian gallery floor */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, -2]}
        receiveShadow={!lowPerf}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
      >
        <planeGeometry args={[18, 28]} />
        {lowPerf ? (
          <meshStandardMaterial color="#181716" roughness={0.38} metalness={0.45} />
        ) : (
          <MeshReflectorMaterial
            blur={[260, 80]}
            resolution={512}
            mixBlur={0.9}
            mixStrength={22}
            roughness={0.44}
            depthScale={1}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.4}
            color="#141413"
            metalness={0.55}
            mirror={0.3}
          />
        )}
      </mesh>

      {/* Subtle architectural floor grid */}
      <gridHelper args={[26, 26, "#334155", "#162033"]} position={[0, 0.01, -2]} />

      {/* Click-to-move reticle */}
      {walkReticle && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={walkReticle}>
          <ringGeometry args={[0.25, 0.36, 32]} />
          <meshBasicMaterial color="#22D3EE" transparent opacity={0.85} />
        </mesh>
      )}

      {/* Perimeter Dark Concrete Walls */}
      <mesh position={[-8.4, 3.2, -2]} receiveShadow={!lowPerf}>
        <boxGeometry args={[0.3, 6.4, 28]} />
        <meshStandardMaterial color="#0B111E" roughness={0.85} />
      </mesh>
      <mesh position={[8.4, 3.2, -2]} receiveShadow={!lowPerf}>
        <boxGeometry args={[0.3, 6.4, 28]} />
        <meshStandardMaterial color="#0B111E" roughness={0.85} />
      </mesh>
      <mesh position={[0, 3.2, -14.2]} receiveShadow={!lowPerf}>
        <boxGeometry args={[17.1, 6.4, 0.3]} />
        <meshStandardMaterial color="#0B111E" roughness={0.85} />
      </mesh>

      {/* Overhead Brutalist Structural Ribs */}
      {[-11, -5.5, 0, 5.5].map((z) => (
        <group key={z} position={[0, 0, z]}>
          <mesh position={[-8.1, 3.2, 0]}>
            <boxGeometry args={[0.35, 6.4, 0.35]} />
            <meshStandardMaterial color="#172338" metalness={0.35} roughness={0.5} />
          </mesh>
          <mesh position={[8.1, 3.2, 0]}>
            <boxGeometry args={[0.35, 6.4, 0.35]} />
            <meshStandardMaterial color="#172338" metalness={0.35} roughness={0.5} />
          </mesh>
          <mesh position={[0, 6.2, 0]}>
            <boxGeometry args={[16.5, 0.35, 0.35]} />
            <meshStandardMaterial
              color="#172338"
              emissive="#F1F5F9"
              emissiveIntensity={0.08}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* ---------- Camera & Movement Controller ---------- */

function MuseumController({
  room,
  focusTarget,
  walkDest,
  clearWalkDest,
  keysPressed,
  dpadDir,
  reducedMotion,
  onPositionUpdate,
}: {
  room: MuseumRoomData;
  focusTarget: MuseumExhibitItem | null;
  walkDest: THREE.Vector3 | null;
  clearWalkDest: () => void;
  keysPressed: React.MutableRefObject<Set<string>>;
  dpadDir: React.MutableRefObject<{ forward: number; strafe: number }>;
  reducedMotion: boolean;
  onPositionUpdate: (x: number, z: number, yaw: number) => void;
}) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const lastRoomId = useRef<string | null>(null);
  const lastFocusId = useRef<string | null>(null);
  const lastReport = useRef(0);

  useFrame((state, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const cam = state.camera;

    // Reset camera cleanly on room switch
    if (lastRoomId.current !== room.id) {
      cam.position.set(0, 2.1, 9.2);
      controls.target.set(0, 1.8, 3.5);
      controls.update();
      lastRoomId.current = room.id;
      lastFocusId.current = null;
    }

    // 1. Focus glide if newly selected exhibit
    if (focusTarget && lastFocusId.current !== focusTarget.id) {
      const [fx, fy, fz] = focusTarget.position;
      const offsetDist = focusTarget.kind === "contradiction" ? 3.2 : 3.4;
      const normalX = Math.sin(focusTarget.rotationY);
      const normalZ = Math.cos(focusTarget.rotationY);
      const desiredCam = new THREE.Vector3(
        fx + normalX * offsetDist,
        Math.max(1.75, fy),
        fz + normalZ * offsetDist
      );
      const desiredLook = new THREE.Vector3(fx, fy, fz);

      if (reducedMotion) {
        cam.position.copy(desiredCam);
        controls.target.copy(desiredLook);
        lastFocusId.current = focusTarget.id;
      } else {
        cam.position.lerp(desiredCam, Math.min(1, delta * 5));
        controls.target.lerp(desiredLook, Math.min(1, delta * 5));
        if (cam.position.distanceTo(desiredCam) < 0.08) {
          lastFocusId.current = focusTarget.id;
        }
      }
      controls.update();
    } else if (!focusTarget) {
      lastFocusId.current = null;
    }

    // 2. Keyboard + D-pad navigation
    const k = keysPressed.current;
    let moveFwd = dpadDir.current.forward;
    let moveRight = dpadDir.current.strafe;
    if (k.has("w") || k.has("arrowup")) moveFwd += 1;
    if (k.has("s") || k.has("arrowdown")) moveFwd -= 1;
    if (k.has("d") || k.has("arrowright")) moveRight += 1;
    if (k.has("a") || k.has("arrowleft")) moveRight -= 1;

    if (moveFwd !== 0 || moveRight !== 0) {
      clearWalkDest();
      const forwardVec = new THREE.Vector3();
      const rightVec = new THREE.Vector3();
      cam.getWorldDirection(forwardVec);
      forwardVec.setY(0).normalize();
      rightVec.crossVectors(forwardVec, new THREE.Vector3(0, 1, 0)).normalize();

      const step = Math.min(delta, 0.05) * 5.2;
      const move = new THREE.Vector3()
        .addScaledVector(forwardVec, moveFwd * step)
        .addScaledVector(rightVec, moveRight * step);

      cam.position.add(move);
      controls.target.add(move);
      cam.position.set(
        THREE.MathUtils.clamp(cam.position.x, -7.2, 7.2),
        cam.position.y,
        THREE.MathUtils.clamp(cam.position.z, -12.6, 10.6)
      );
      controls.target.set(
        THREE.MathUtils.clamp(controls.target.x, -7.8, 7.8),
        THREE.MathUtils.clamp(controls.target.y, 0.4, 4.5),
        THREE.MathUtils.clamp(controls.target.z, -13.2, 11.2)
      );
      controls.update();
    } else if (walkDest) {
      // 3. Click-to-move floor walk
      const targetCamPos = new THREE.Vector3(
        THREE.MathUtils.clamp(walkDest.x, -7.2, 7.2),
        2.0,
        THREE.MathUtils.clamp(walkDest.z, -12.4, 10.4)
      );
      const deltaMove = targetCamPos.clone().sub(cam.position);
      deltaMove.setY(0);
      const dist = deltaMove.length();
      if (dist < 0.15) {
        clearWalkDest();
      } else {
        const step = Math.min(dist, Math.min(delta, 0.05) * 6.0);
        deltaMove.normalize().multiplyScalar(step);
        cam.position.add(deltaMove);
        controls.target.add(deltaMove);
        controls.update();
      }
    }

    // 4. Throttle minimap HUD callback
    if (state.clock.elapsedTime - lastReport.current > 0.08) {
      lastReport.current = state.clock.elapsedTime;
      const dir = new THREE.Vector3();
      cam.getWorldDirection(dir);
      const yaw = Math.atan2(dir.x, -dir.z);
      onPositionUpdate(cam.position.x, cam.position.z, yaw);
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping={!reducedMotion}
      dampingFactor={0.07}
      maxPolarAngle={Math.PI / 2.02}
      minPolarAngle={0.25}
      minDistance={1.5}
      maxDistance={15}
    />
  );
}

/* ---------- Main Interactive Component ---------- */

export function VirtualMuseum3D({
  rooms,
  initialSlug,
  exitHref = "/explore",
}: {
  rooms: MuseumRoomData[];
  initialSlug?: string;
  exitHref?: string;
}) {
  const [activeRoomSlug, setActiveRoomSlug] = useState<string>(
    initialSlug && rooms.some((r) => r.slug === initialSlug)
      ? initialSlug
      : rooms[0]?.slug || ""
  );
  const currentRoom = useMemo(
    () => rooms.find((r) => r.slug === activeRoomSlug) || rooms[0],
    [rooms, activeRoomSlug]
  );

  const webglSupport = useSyncExternalStore(
    subscribeNoop,
    getClientWebGL,
    getServerWebGL
  );
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getClientReducedMotion,
    getServerReducedMotion
  );

  const [viewMode, setViewMode] = useState<"3d" | "2d">("3d");
  const [lowPerf, setLowPerf] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<MuseumExhibitItem | null>(null);
  const [walkDest, setWalkDest] = useState<THREE.Vector3 | null>(null);
  const [playerPose, setPlayerPose] = useState<{ x: number; z: number; yaw: number }>({
    x: 0,
    z: 9.2,
    yaw: 0,
  });

  // Live audio playback inside inspect panel
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [dynamicSignedUrl, setDynamicSignedUrl] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const keysPressed = useRef<Set<string>>(new Set());
  const dpadDir = useRef<{ forward: number; strafe: number }>({
    forward: 0,
    strafe: 0,
  });

  const handleSelectItem = useCallback((item: MuseumExhibitItem | null) => {
    setSelectedItem(item);
    setDynamicSignedUrl(null);
    setIsPlayingAudio(false);
    if (item && !item.mediaUrl && item.evidenceId) {
      museumApi
        .getEvidenceSignedUrl(item.evidenceId)
        .then((res) => setDynamicSignedUrl(res.signed_url))
        .catch(() => setDynamicSignedUrl(null));
    }
  }, []);

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === "escape") {
        setSelectedItem(null);
      }
      keysPressed.current.add(key);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysPressed.current.delete(e.key.toLowerCase());
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  // Fullscreen sync
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      await containerRef.current.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
    }
  };

  const effectiveMediaUrl = selectedItem?.mediaUrl || dynamicSignedUrl;
  const effective2DMode = viewMode === "2d" || webglSupport === "no";

  if (!currentRoom) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#070B14] px-6 text-center text-[#F1F5F9]">
        <p className="font-mono text-xs uppercase tracking-widest text-[#22D3EE]">
          Virtual Museum Offline
        </p>
        <h1 className="mt-3 text-2xl font-medium">
          No published exhibitions available in the gallery yet.
        </h1>
        <Link
          href="/explore"
          className="mt-6 border border-[#F1F5F9]/20 px-5 py-2.5 text-sm hover:border-[#22D3EE]"
        >
          Return to Explore
        </Link>
      </div>
    );
  }

  const fallback2D = (
    <div className="h-full overflow-y-auto bg-[#070B14] px-6 pb-20 pt-24 sm:px-10">
      <div className="mx-auto max-w-[1280px]">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#F1F5F9]/10 pb-6">
          <div>
            <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#22D3EE]">
              Accessible 2D Gallery Mode · {currentRoom.location}
            </span>
            <h2 className="mt-2 text-2xl font-medium text-[#F1F5F9] sm:text-3xl">
              {currentRoom.title}
            </h2>
            <p className="mt-1 text-sm text-[#94A3B8]">{currentRoom.subtitle}</p>
          </div>
          <Link
            href={`/exhibitions/${currentRoom.slug}`}
            className="border border-[#22D3EE] bg-[#22D3EE]/15 px-4 py-2 text-xs text-[#F1F5F9] hover:bg-[#22D3EE]/30"
          >
            Open Full Exhibition File
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {currentRoom.items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectItem(item)}
              className={`cursor-pointer border p-5 text-left transition-colors ${
                selectedItem?.id === item.id
                  ? "border-[#22D3EE] bg-[#162033]"
                  : "border-[#F1F5F9]/12 bg-[#101827] hover:border-[#22D3EE]/45"
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#22D3EE]">
                <span>{item.zone}</span>
                <span>{item.kind}</span>
              </div>
              <h3 className="mt-2 text-base font-medium text-[#F1F5F9]">
                {item.title}
              </h3>
              <p className="mt-1 font-mono text-[11px] text-[#94A3B8]">
                {item.subtitle}
              </p>
              <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-[#94A3B8]">
                {item.body}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div
      ref={containerRef}
      className="relative h-screen w-screen overflow-hidden bg-[#070B14] text-[#F1F5F9] select-none"
    >
      {/* Top Floating HUD Bar */}
      <header className="pointer-events-none absolute top-0 left-0 right-0 z-30 flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="pointer-events-auto flex items-center gap-2 border border-[#F1F5F9]/12 bg-[#070B14]/88 px-3 py-2 backdrop-blur-md">
          <Link
            href={exitHref}
            className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#94A3B8] transition-colors hover:text-[#F1F5F9]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Exit Museum
          </Link>
          <span className="h-3 w-px bg-[#F1F5F9]/15" />
          <label htmlFor="museum-room-select" className="sr-only">
            Select Exhibition Room
          </label>
          <select
            id="museum-room-select"
            value={currentRoom.slug}
            onChange={(e) => {
              setActiveRoomSlug(e.target.value);
              handleSelectItem(null);
            }}
            className="cursor-pointer bg-transparent font-mono text-[11px] text-[#22D3EE] outline-none"
          >
            {rooms.map((r) => (
              <option key={r.slug} value={r.slug} className="bg-[#070B14] text-[#F1F5F9]">
                Room: {r.title} {r.isDemo ? "(Sample)" : "(Live)"}
              </option>
            ))}
          </select>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode((v) => (v === "3d" ? "2d" : "3d"))}
            disabled={webglSupport === "no"}
            className="cursor-pointer flex items-center gap-1.5 border border-[#F1F5F9]/15 bg-[#070B14]/88 px-3 py-2 font-mono text-[11px] text-[#F1F5F9] backdrop-blur-md hover:border-[#22D3EE]/60 disabled:opacity-50"
          >
            <Grid2x2 className="h-3.5 w-3.5 text-[#22D3EE]" />
            {effective2DMode ? "3D Spatial View" : "2D Gallery"}
          </button>

          {!effective2DMode && (
            <button
              type="button"
              onClick={() => setLowPerf((p) => !p)}
              className={`cursor-pointer flex items-center gap-1.5 border px-3 py-2 font-mono text-[11px] backdrop-blur-md ${
                lowPerf
                  ? "border-[#22D3EE]/60 bg-[#162033]/95 text-[#22D3EE]"
                  : "border-[#F1F5F9]/15 bg-[#070B14]/88 text-[#94A3B8] hover:text-[#F1F5F9]"
              }`}
              title="Reduce reflections and particle count for slower GPUs"
            >
              <Gauge className="h-3.5 w-3.5" />
              {lowPerf ? "Low-Perf: ON" : "Standard GPU"}
            </button>
          )}

          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
            className="cursor-pointer border border-[#F1F5F9]/15 bg-[#070B14]/88 p-2 text-[#94A3B8] backdrop-blur-md hover:border-[#22D3EE]/60 hover:text-[#F1F5F9]"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </header>

      {/* Main Viewport: 3D Scene or 2D Accessible Gallery */}
      {effective2DMode ? (
        fallback2D
      ) : (
        <SceneErrorBoundary fallback={fallback2D}>
          <div className="h-full w-full">
            {webglSupport === "ssr" ? (
              <div className="flex h-full items-center justify-center font-mono text-xs text-[#94A3B8]">
                Initializing 3D architectural chamber...
              </div>
            ) : (
              <Canvas
                shadows={!lowPerf}
                dpr={lowPerf ? [1, 1] : [1, 1.5]}
                camera={{ position: [0, 2.1, 9.2], fov: 48 }}
                onCreated={({ gl }) => {
                  const canvas = gl.domElement;
                  canvas.addEventListener("webglcontextlost", (e) => {
                    e.preventDefault();
                    setViewMode("2d");
                  });
                }}
                gl={{
                  antialias: !lowPerf,
                  powerPreference: "high-performance",
                  toneMapping: THREE.ACESFilmicToneMapping,
                  toneMappingExposure: 1.05,
                }}
              >
                <color attach="background" args={["#070B14"]} />
                <fog attach="fog" args={["#070B14", 10, 32]} />

                <ambientLight intensity={0.45} color="#F1F5F9" />
                <pointLight
                  position={[0, 5.2, -2]}
                  intensity={22}
                  distance={22}
                  color="#22D3EE"
                />
                <directionalLight
                  position={[5, 8, 5]}
                  intensity={1.35}
                  color="#F1F5F9"
                  castShadow={!lowPerf}
                />
                <spotLight
                  position={[-5, 5.5, -6]}
                  angle={0.55}
                  penumbra={0.6}
                  intensity={14}
                  color="#22D3EE"
                />

                <MuseumArchitecture
                  lowPerf={lowPerf}
                  walkReticle={
                    walkDest ? [walkDest.x, 0.03, walkDest.z] : null
                  }
                  onFloorWalk={(pt) => {
                    handleSelectItem(null);
                    setWalkDest(pt.clone());
                  }}
                />

                <CenterInstallation
                  lowPerf={lowPerf}
                  reducedMotion={reducedMotion}
                />

                {currentRoom.items.map((item) => {
                  const selected = selectedItem?.id === item.id;
                  if (item.kind === "evidence") {
                    return (
                      <FramedExhibit
                        key={item.id}
                        item={item}
                        selected={selected}
                        onSelect={handleSelectItem}
                        lowPerf={lowPerf}
                      />
                    );
                  }
                  if (item.kind === "testimony") {
                    return (
                      <TestimonyMonolith
                        key={item.id}
                        item={item}
                        selected={selected}
                        onSelect={handleSelectItem}
                        lowPerf={lowPerf}
                      />
                    );
                  }
                  return (
                    <ContradictionOrAudioNode
                      key={item.id}
                      item={item}
                      selected={selected}
                      onSelect={handleSelectItem}
                      lowPerf={lowPerf}
                      reducedMotion={reducedMotion}
                    />
                  );
                })}

                <MuseumController
                  room={currentRoom}
                  focusTarget={selectedItem}
                  walkDest={walkDest}
                  clearWalkDest={() => setWalkDest(null)}
                  keysPressed={keysPressed}
                  dpadDir={dpadDir}
                  reducedMotion={reducedMotion}
                  onPositionUpdate={(x, z, yaw) =>
                    setPlayerPose({ x, z, yaw })
                  }
                />
              </Canvas>
            )}
          </div>
        </SceneErrorBoundary>
      )}

      {/* Bottom-Left Minimap Radar & Touch D-Pad (3D Mode) */}
      {!effective2DMode && (
        <div className="pointer-events-none absolute bottom-4 left-4 z-30 flex items-end gap-3">
          {/* Interactive SVG Minimap */}
          <div className="pointer-events-auto border border-[#F1F5F9]/15 bg-[#070B14]/90 p-2.5 backdrop-blur-md">
            <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
              <span className="flex items-center gap-1">
                <Compass className="h-3 w-3 text-[#22D3EE]" />
                Floorplan
              </span>
              <span>{currentRoom.items.length} nodes</span>
            </div>
            <svg
              width={136}
              height={168}
              viewBox="-9 -15 18 28"
              className="border border-[#F1F5F9]/10 bg-[#101827]"
            >
              <rect
                x={-8.2}
                y={-14}
                width={16.4}
                height={26}
                fill="none"
                stroke="#1E293B"
                strokeWidth={0.25}
              />
              {/* Exhibit dots (clickable to focus) */}
              {currentRoom.items.map((item) => {
                const isSel = selectedItem?.id === item.id;
                const fill =
                  item.kind === "contradiction"
                    ? "#FB7185"
                    : item.kind === "audio"
                    ? "#22D3EE"
                    : item.kind === "testimony"
                    ? "#34D399"
                    : "#F1F5F9";
                return (
                  <circle
                    key={item.id}
                    cx={item.position[0]}
                    cy={item.position[2]}
                    r={isSel ? 0.72 : 0.45}
                    fill={fill}
                    className="cursor-pointer"
                    onClick={() => handleSelectItem(item)}
                  >
                    <title>{item.title}</title>
                  </circle>
                );
              })}

              {/* Visitor live pose */}
              <g
                transform={`translate(${playerPose.x}, ${playerPose.z}) rotate(${
                  (playerPose.yaw * 180) / Math.PI
                })`}
              >
                <polygon
                  points="0,-1.2 -0.6,0.6 0.6,0.6"
                  fill="#22D3EE"
                  opacity={0.95}
                />
              </g>
            </svg>
          </div>

          {/* Touch / Accessibility Movement D-Pad */}
          <div className="pointer-events-auto flex flex-col items-center gap-1 border border-[#F1F5F9]/15 bg-[#070B14]/90 p-2 backdrop-blur-md">
            <button
              type="button"
              aria-label="Move Forward"
              onPointerDown={() => (dpadDir.current.forward = 1)}
              onPointerUp={() => (dpadDir.current.forward = 0)}
              onPointerLeave={() => (dpadDir.current.forward = 0)}
              className="cursor-pointer border border-[#F1F5F9]/10 bg-[#162033] p-1.5 hover:border-[#22D3EE]"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <div className="flex gap-1">
              <button
                type="button"
                aria-label="Strafe Left"
                onPointerDown={() => (dpadDir.current.strafe = -1)}
                onPointerUp={() => (dpadDir.current.strafe = 0)}
                onPointerLeave={() => (dpadDir.current.strafe = 0)}
                className="cursor-pointer border border-[#F1F5F9]/10 bg-[#162033] p-1.5 hover:border-[#22D3EE]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Move Backward"
                onPointerDown={() => (dpadDir.current.forward = -1)}
                onPointerUp={() => (dpadDir.current.forward = 0)}
                onPointerLeave={() => (dpadDir.current.forward = 0)}
                className="cursor-pointer border border-[#F1F5F9]/10 bg-[#162033] p-1.5 hover:border-[#22D3EE]"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Strafe Right"
                onPointerDown={() => (dpadDir.current.strafe = 1)}
                onPointerUp={() => (dpadDir.current.strafe = 0)}
                onPointerLeave={() => (dpadDir.current.strafe = 0)}
                className="cursor-pointer border border-[#F1F5F9]/10 bg-[#162033] p-1.5 hover:border-[#22D3EE]"
              >
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-0.5 flex items-center gap-1 font-mono text-[9px] text-[#94A3B8]">
              <Move className="h-2.5 w-2.5" />
              WASD · Click Floor
            </div>
          </div>
        </div>
      )}

      {/* Bottom-Center Navigation Help Pill */}
      {!effective2DMode && !selectedItem && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 hidden -translate-x-1/2 border border-[#F1F5F9]/12 bg-[#070B14]/82 px-4 py-1.5 font-mono text-[10px] tracking-wider text-[#94A3B8] backdrop-blur-md md:block">
          Drag to orbit · Scroll to zoom · Click floor to walk · Click exhibits to inspect
        </div>
      )}

      {/* Right Slide-Over Exhibit Inspection Drawer */}
      {selectedItem && (
        <aside className="absolute right-4 top-16 bottom-4 z-40 flex w-[calc(100%-2rem)] max-w-md flex-col border border-[#22D3EE]/35 bg-[#070B14]/95 p-5 shadow-2xl backdrop-blur-lg">
          <div className="flex items-start justify-between gap-3 border-b border-[#F1F5F9]/10 pb-3">
            <div>
              <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#22D3EE]">
                {selectedItem.kind === "audio" && <Volume2 className="h-3 w-3" />}
                {selectedItem.kind === "contradiction" && (
                  <Sparkles className="h-3 w-3" />
                )}
                {selectedItem.kind === "evidence" && <Eye className="h-3 w-3" />}
                {selectedItem.kind === "testimony" && (
                  <FileText className="h-3 w-3" />
                )}
                <span>
                  {selectedItem.zone} · {selectedItem.kind}
                </span>
              </div>
              <h3 className="mt-1.5 text-lg font-medium text-[#F1F5F9]">
                {selectedItem.title}
              </h3>
              <p className="font-mono text-[11px] text-[#94A3B8]">
                {selectedItem.subtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleSelectItem(null)}
              aria-label="Close exhibit plaque"
              className="cursor-pointer border border-[#F1F5F9]/15 p-1.5 text-[#94A3B8] hover:text-[#F1F5F9]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-1">
            {/* Image preview when evidence is an image */}
            {effectiveMediaUrl && selectedItem.mimeType?.startsWith("image/") && (
              <div className="border border-[#F1F5F9]/15 bg-[#101827] p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={effectiveMediaUrl}
                  alt={selectedItem.title}
                  className="max-h-56 w-full object-contain"
                />
              </div>
            )}

            {/* Audio playback + timestamp segments */}
            {selectedItem.kind === "audio" && effectiveMediaUrl && (
              <div className="border border-[#22D3EE]/40 bg-[#162033]/60 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#22D3EE]">
                    Audio Recording
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (!audioRef.current) return;
                      if (audioRef.current.paused) {
                        audioRef.current.play().catch(() => {});
                        setIsPlayingAudio(true);
                      } else {
                        audioRef.current.pause();
                        setIsPlayingAudio(false);
                      }
                    }}
                    className="cursor-pointer flex items-center gap-1 border border-[#22D3EE]/40 bg-[#22D3EE]/25 px-2.5 py-1 font-mono text-[11px] text-[#F1F5F9]"
                  >
                    {isPlayingAudio ? (
                      <>
                        <Pause className="h-3 w-3" /> Pause
                      </>
                    ) : (
                      <>
                        <Play className="h-3 w-3" /> Play Echo
                      </>
                    )}
                  </button>
                </div>
                <audio
                  ref={audioRef}
                  src={effectiveMediaUrl}
                  controls
                  onPlay={() => setIsPlayingAudio(true)}
                  onPause={() => setIsPlayingAudio(false)}
                  onEnded={() => setIsPlayingAudio(false)}
                  className="w-full h-8"
                />
              </div>
            )}

            <div className="space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
                Curatorial Plaque & Excerpt
              </div>
              <p className="text-sm leading-relaxed text-[#F1F5F9]/90 whitespace-pre-wrap">
                {selectedItem.body}
              </p>
            </div>

            {selectedItem.transcriptSegments &&
              selectedItem.transcriptSegments.length > 0 && (
                <div className="space-y-2 border-t border-[#F1F5F9]/10 pt-3">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#22D3EE]">
                    Timestamped Excerpts
                  </div>
                  <div className="space-y-1.5">
                    {selectedItem.transcriptSegments.map((seg, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          if (audioRef.current) {
                            audioRef.current.currentTime = seg.start_sec;
                            audioRef.current.play().catch(() => {});
                            setIsPlayingAudio(true);
                          }
                        }}
                        className="cursor-pointer block w-full border border-[#F1F5F9]/10 bg-[#101827] p-2 text-left text-xs text-[#94A3B8] hover:border-[#22D3EE]/45 hover:text-[#F1F5F9]"
                      >
                        <span className="mr-2 font-mono text-[10px] text-[#22D3EE]">
                          {seg.start_sec.toFixed(1)}s
                        </span>
                        {seg.text}
                      </button>
                    ))}
                  </div>
                </div>
              )}
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#F1F5F9]/10 pt-3">
            <Link
              href={`/exhibitions/${currentRoom.slug}`}
              className="border border-[#22D3EE] bg-[#22D3EE]/15 px-3.5 py-2 font-mono text-[11px] text-[#F1F5F9] hover:bg-[#22D3EE]/30"
            >
              Inspect Full Case File
            </Link>
            <span className="font-mono text-[10px] text-[#94A3B8]">
              {currentRoom.location}
            </span>
          </div>
        </aside>
      )}
    </div>
  );
}
