import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "Pitch deck" };

export default function Page() {
  return <div className="page"><PageHeader title="Pitch deck" /></div>;
}
