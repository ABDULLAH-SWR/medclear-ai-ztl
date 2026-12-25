import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "Admin" };

export default function Page() {
  return <div className="page"><PageHeader title="Admin" /></div>;
}
