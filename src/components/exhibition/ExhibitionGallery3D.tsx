"use client";

import { useState, useSyncExternalStore } from "react";
import { Canvas } from "@react-three/fiber";
import { Environment, Float, Lightformer, OrbitControls } from "@react-three/drei";
import * as THREE from "three";

export interface GallerySpot {
  spot_id: string;
  title: string;
  room_zone: string;
  position: number[];
  rotation: number[];
  item_kind: string;
  item_id: string;
  plaque_text: string;
  perspective_group?: string | null;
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

export function ExhibitionGallery3D({
  roomTitle,
  spots,
}: {
  roomTitle: string;
  spots: GallerySpot[];
}) {
  const [selectedSpot, setSelectedSpot] = useState<GallerySpot | null>(
    spots[0] ?? null
  );
  const support = useSyncExternalStore(
    subscribeNoop,
    getClientSupport,
    getServerSupport
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="h-[420px] border border-[#F1F5F9]/12 bg-[#070B14] lg:col-span-8">
        {support !== "ok" ? (
          <div className="flex h-full items-center justify-center font-mono text-xs text-[#94A3B8]">
            3D Gallery Layout Prepared ({spots.length} spatial exhibits)
          </div>
        ) : (
          <Canvas
            dpr={[1, 1.5]}
            camera={{ position: [0, 3.2, 8.5], fov: 44 }}
            gl={{
              antialias: true,
              alpha: true,
              toneMapping: THREE.ACESFilmicToneMapping,
            }}
          >
            <ambientLight intensity={0.45} color="#F1F5F9" />
            <pointLight position={[0, 4, 0]} intensity={14} color="#22D3EE" />
            <directionalLight position={[4, 6, 4]} intensity={1.3} color="#FFFFFF" />
            <Environment resolution={128} frames={1}>
              <Lightformer
                form="rect"
                intensity={2}
                color="#22D3EE"
                scale={[6, 1, 1]}
                position={[0, 4, 0]}
              />
            </Environment>

            <gridHelper args={[16, 16, "#1E293B", "#101827"]} position={[0, 0, -2]} />

            {spots.map((spot) => {
              const isSelected = selectedSpot?.spot_id === spot.spot_id;
              const color =
                spot.item_kind === "contradiction"
                  ? "#FB7185"
                  : spot.item_kind === "echo"
                  ? "#22D3EE"
                  : "#34D399";
              return (
                <Float key={spot.spot_id} speed={1.1} floatIntensity={0.07}>
                  <mesh
                    position={[
                      spot.position[0] ?? 0,
                      spot.position[1] ?? 1.2,
                      spot.position[2] ?? 0,
                    ]}
                    rotation={[
                      spot.rotation[0] ?? 0,
                      spot.rotation[1] ?? 0,
                      spot.rotation[2] ?? 0,
                    ]}
                    onClick={() => setSelectedSpot(spot)}
                  >
                    {spot.item_kind === "contradiction" ? (
                      <octahedronGeometry args={[0.45, 0]} />
                    ) : (
                      <boxGeometry args={[0.9, 1.3, 0.14]} />
                    )}
                    <meshPhysicalMaterial
                      color={color}
                      emissive={isSelected ? "#22D3EE" : "#070B14"}
                      emissiveIntensity={isSelected ? 0.65 : 0.15}
                      roughness={0.14}
                      metalness={0.35}
                      transmission={spot.item_kind === "contradiction" ? 0.45 : 0.2}
                    />
                  </mesh>
                </Float>
              );
            })}

            <OrbitControls enablePan={false} maxPolarAngle={Math.PI / 2.1} />
          </Canvas>
        )}
      </div>

      <div className="border border-[#F1F5F9]/12 bg-[#101827] p-6 space-y-4 lg:col-span-4">
        <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#22D3EE]">
          3D Exhibition Layout · {roomTitle}
        </div>
        {selectedSpot ? (
          <div className="space-y-3">
            <div className="font-mono text-[10px] uppercase text-[#94A3B8]">
              {selectedSpot.room_zone.replace("_", " ")} · {selectedSpot.item_kind}
            </div>
            <h4 className="text-lg font-medium text-[#F1F5F9]">
              {selectedSpot.title}
            </h4>
            <p className="text-xs leading-relaxed text-[#94A3B8]">
              {selectedSpot.plaque_text}
            </p>
          </div>
        ) : (
          <p className="text-xs text-[#94A3B8]">
            Click an exhibit monolith in the 3D gallery to inspect its curatorial plaque.
          </p>
        )}

        <div className="border-t border-[#F1F5F9]/10 pt-3 space-y-1.5 max-h-44 overflow-y-auto">
          {spots.map((s) => (
            <button
              key={s.spot_id}
              type="button"
              onClick={() => setSelectedSpot(s)}
              className={`cursor-pointer w-full text-left px-2.5 py-1.5 font-mono text-[11px] border ${
                selectedSpot?.spot_id === s.spot_id
                  ? "border-[#22D3EE] bg-[#070B14] text-[#F1F5F9]"
                  : "border-transparent text-[#94A3B8] hover:text-[#F1F5F9]"
              }`}
            >
              {s.title}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
