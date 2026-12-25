import type { Metadata } from "next";
import { PitchDeck } from "@/components/showcase/Decks";

export const metadata: Metadata = { title: "Pitch deck" };

export default function Page() {
  return <PitchDeck />;
}
