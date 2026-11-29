export type VehicleGallerySource = {
  id: string;
  src?: string | null;
  alt?: string | null;
  caption?: string | null;
};

export type VehicleGalleryView = {
  id: string;
  src: string;
  alt: string;
  caption?: string | null;
};

export type VehicleModelImageSource = {
  url: string;
  type?: string | null;
  sourceName?: string | null;
  attribution?: string | null;
};

export function isLikelyDetailVehicleImage(value: string | null | undefined) {
  return Boolean(value && /interior|wheel|rim|tire|tyre|engine|seat|dashboard|steering|badge|emblem|logo|detail|close.?up|carfax|autocheck/i.test(value));
}

export function createVehicleGallery(input: {
  title: string;
  heroUrl?: string | null;
  ownerPhotos?: ReadonlyArray<VehicleGallerySource>;
  importedImages?: ReadonlyArray<VehicleGallerySource>;
  listingImageUrl?: string | null;
}): VehicleGalleryView[] {
  const seen = new Set<string>();
  const gallery: VehicleGalleryView[] = [];
  const add = (image: VehicleGallerySource) => {
    const src = image.src?.trim();
    if (!src || seen.has(src)) return;
    seen.add(src);
    gallery.push({ id: image.id, src, alt: image.alt || input.title, caption: image.caption });
  };
  add({ id: "resolved-hero", src: input.heroUrl, alt: input.title });
  for (const photo of input.ownerPhotos ?? []) add(photo);
  for (const image of input.importedImages ?? []) add(image);
  add({ id: "active-listing-image", src: input.listingImageUrl, alt: input.title });
  return gallery;
}

export function selectVehicleModelHeroImage<T extends VehicleModelImageSource>(
  images: ReadonlyArray<T> | null | undefined,
  isRejectedUrl: (url: string) => boolean,
) {
  if (!images?.length) return null;
  return images
    .filter((image) => image.url && !isRejectedUrl(image.url))
    .map((image) => {
      const text = [image.url, image.type, image.sourceName, image.attribution].filter(Boolean).join(" ");
      let score = image.type === "hero" ? 40 : 0;
      if (/exterior|side|profile|three.?quarter|front|rear|studio|press|official|media/i.test(text)) score += 18;
      if (/flickr|wikimedia|wikipedia|manufacturer|official/i.test(text)) score += 8;
      if (isLikelyDetailVehicleImage(text)) score -= 60;
      return { url: image.url, score };
    })
    .sort((left, right) => right.score - left.score)[0]?.url ?? null;
}
