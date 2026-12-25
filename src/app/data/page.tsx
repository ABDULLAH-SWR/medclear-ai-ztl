import type { Metadata } from "next";
import { DataPolicies } from "@/components/governance/DataPolicies";

export const metadata: Metadata = { title: "Data and policies" };

export default function Page() {
  return <DataPolicies />;
}
