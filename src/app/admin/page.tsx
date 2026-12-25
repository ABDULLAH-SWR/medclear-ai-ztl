import type { Metadata } from "next";
import { AdminConsole } from "@/components/governance/AdminConsole";

export const metadata: Metadata = { title: "Admin" };

export default function Page() {
  return <AdminConsole />;
}
