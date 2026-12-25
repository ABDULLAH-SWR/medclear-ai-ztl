import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "Master prompt" };

export default function Page() {
  return <div className="page"><PageHeader title="Master prompt" /></div>;
}
