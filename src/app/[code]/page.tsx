import type { Metadata } from "next";
import { PadLoader } from "@/components/pad/pad-loader";

export const metadata: Metadata = { title: "Pad · slothpad" };

export default function PadPage() {
  return <PadLoader />;
}
