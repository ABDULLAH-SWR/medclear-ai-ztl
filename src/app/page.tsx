import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "MedClear AI" };

export default function Page() {
  return <div className="page"><PageHeader title="MedClear AI" /></div>;
}
