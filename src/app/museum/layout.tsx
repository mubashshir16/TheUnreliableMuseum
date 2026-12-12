import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "3D Virtual Museum",
  description:
    "Navigate obsidian exhibition wings featuring framed evidence, witness monoliths, acoustic echoes, and contradiction prisms.",
};

export default function MuseumLayout({ children }: { children: ReactNode }) {
  return children;
}
