import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "Audit ledger" };

export default function Page() {
  return <div className="page"><PageHeader title="Audit ledger" /></div>;
}
