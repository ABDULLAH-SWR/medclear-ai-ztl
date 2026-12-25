import type { Metadata } from "next";
import { DemoUser } from "@/components/workspace/DemoUser";

export const metadata: Metadata = { title: "Clinic demo" };

export default function Page() {
  return <DemoUser />;
}
