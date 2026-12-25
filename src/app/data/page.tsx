import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "Data and policies" };

export default function Page() {
  return <div className="page"><PageHeader title="Data and policies" /></div>;
}
