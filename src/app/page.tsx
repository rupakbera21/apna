import { ApnaApp } from "@/features/ApnaApp";
import { isDemoFamiliesEnabled } from "@/lib/demo-families";

export default function HomePage() {
  const demoFamiliesEnabled = isDemoFamiliesEnabled();
  return (
    <ApnaApp
      allowSetup={process.env.APNA_DEMO_ONBOARDING_ENABLED !== "false"}
      demoFamiliesEnabled={demoFamiliesEnabled}
    />
  );
}
