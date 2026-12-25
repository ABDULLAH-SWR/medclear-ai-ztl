import type { Metadata } from "next";
import { SecurityCenter } from "@/components/governance/SecurityCenter";

export const metadata: Metadata = { title: "Security" };

export default function Page() {
  return <SecurityCenter />;
}
