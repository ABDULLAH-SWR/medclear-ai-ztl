import type { Metadata } from "next";
import { ProductDeck } from "@/components/showcase/Decks";

export const metadata: Metadata = { title: "Presentation" };

export default function Page() {
  return <ProductDeck />;
}
