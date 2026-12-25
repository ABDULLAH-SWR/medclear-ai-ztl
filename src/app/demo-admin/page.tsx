import type { Metadata } from "next";
import { DemoAdmin } from "@/components/workspace/DemoAdmin";

export const metadata: Metadata = { title: "Director demo" };

export default function Page() {
  return <DemoAdmin />;
}
