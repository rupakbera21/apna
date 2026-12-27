import { ApnaApp } from "@/features/ApnaApp";
import { isDemoFamiliesEnabled } from "@/lib/demo-families";

export default function HomePage() {
  const demoFamiliesEnabled = isDemoFamiliesEnabled();
  return <ApnaApp demoFamiliesEnabled={demoFamiliesEnabled} />;
}
