import type { Metadata } from "next";
import { AuditLedger } from "@/components/governance/AuditLedger";

export const metadata: Metadata = { title: "Audit ledger" };

export default function Page() {
  return <AuditLedger />;
}
