import { HeroSection } from "@/components/landing/HeroSection";
import { InteractiveDemo } from "@/components/landing/InteractiveDemo";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { FeaturedExhibitions } from "@/components/landing/FeaturedExhibitions";
import { PerspectiveShowcase } from "@/components/landing/PerspectiveShowcase";

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <InteractiveDemo />
      <HowItWorks />
      <FeaturedExhibitions />
      <PerspectiveShowcase />
    </>
  );
}
