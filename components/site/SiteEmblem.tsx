import Image from "next/image";
import { SITE_LOGO_PATH } from "@/lib/seo";

export function SiteEmblem() {
  return <Image src={SITE_LOGO_PATH} alt="" width={500} height={500} loading="eager" unoptimized />;
}
