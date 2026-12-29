import Image from "next/image";
import { SPACE_ART, type SpaceArt } from "@/lib/space-illustrations";

export function Art({ name, width, height, className }: { name: SpaceArt; width: number; height: number; className?: string }) {
  return <Image src={SPACE_ART[name]} alt="" width={width} height={height} unoptimized className={className} />;
}
