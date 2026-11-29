export type RecommendedPartCard = {
  id: string;
  href: string;
  title: string;
  categoryLabel: string;
  brandLabel: string;
  imageUrl: string | null;
  detailLabel: string;
  reason: string | null;
  ctaLabel: string;
  ariaLabel: string;
};

export function createRecommendedPartCard(card: RecommendedPartCard): RecommendedPartCard {
  return card;
}
