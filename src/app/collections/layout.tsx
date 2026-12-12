import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Collections",
  description:
    "Browse published live exhibitions and interactive sample stories preserved across conflicting accounts.",
};

export default function CollectionsLayout({ children }: { children: ReactNode }) {
  return children;
}
