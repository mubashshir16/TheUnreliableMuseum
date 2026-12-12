import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Explore Rooms",
  description:
    "Step inside featured contested-memory exhibitions and launch the navigable 3D Virtual Museum.",
};

export default function ExploreLayout({ children }: { children: ReactNode }) {
  return children;
}
