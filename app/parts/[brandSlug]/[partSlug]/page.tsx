import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PartDetailPageView } from "@/components/parts/detail/PartDetailPageView";
import { auditPerformancePartTrust } from "@/lib/parts/trust";
import { buildPublicMetadata, privateMetadata } from "@/lib/seo";
import { getPublicPartDetail, getRelatedParts } from "@/modules/parts-catalog/application/public-part-detail-query";

type PartDetailPageProps = {
  params: Promise<{ brandSlug: string; partSlug: string }>;
};

export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: PartDetailPageProps): Promise<Metadata> {
  const { brandSlug, partSlug } = await params;
  const part = await getPublicPartDetail(brandSlug, partSlug);
  if (!part || !auditPerformancePartTrust(part).publicEligible) return privateMetadata;
  const fitmentNames = Array.from(new Set(
    part.compatibility
      .flatMap((fitment) => [fitment.make?.name, fitment.model?.name])
      .filter((value): value is string => Boolean(value)),
  )).slice(0, 4);

  return buildPublicMetadata({
    title: `${part.brand.name} ${part.name}`,
    description: (part.description || `${part.brand.name} ${part.name} for ${fitmentNames.join(" ") || "compatible enthusiast vehicles"}. View fitment, specifications, and current marketplace offers.`).slice(0, 160),
    path: `/parts/${brandSlug}/${partSlug}`,
    image: part.imageUrl,
    keywords: [part.brand.name, part.name, part.category.name, ...fitmentNames],
  });
}

export default async function PartDetailPage({ params }: PartDetailPageProps) {
  const { brandSlug, partSlug } = await params;
  const part = await getPublicPartDetail(brandSlug, partSlug);
  if (!part || !auditPerformancePartTrust(part).publicEligible) notFound();

  const makeIds = unique(part.compatibility.map((fitment) => fitment.makeId).filter(isPresent));
  const modelIds = unique(part.compatibility.map((fitment) => fitment.modelId).filter(isPresent));
  const relatedParts = await getRelatedParts(part.id, part.categoryId, part.brandId, makeIds, modelIds);
  return <PartDetailPageView part={part} relatedParts={relatedParts} />;
}

function unique(values: string[]) {
  return Array.from(new Set(values));
}

function isPresent(value: string | null | undefined): value is string {
  return Boolean(value);
}
