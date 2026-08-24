import type { CategoryHandle, Product } from "@/commerce/types";

type Field = { value?: unknown } | undefined;
type CrawlObservation = {
  complete?: unknown;
  source_url?: unknown;
  title?: Field;
  sku?: Field;
  brand?: Field;
  price?: Field;
  currency?: Field;
  category?: Field;
  specifications?: unknown;
  image_urls?: unknown;
};

const categories = new Set<CategoryHandle>([
  "teacher-planners",
  "classroom-labels",
  "dry-erase-tools",
  "classroom-organization",
  "bulletin-board-kits",
]);

const namedHtmlEntities: Record<string, string> = {
  amp: "&",
  apos: "'",
  gt: ">",
  lt: "<",
  nbsp: " ",
  quot: '"',
  reg: "®",
  trade: "™",
};

function stringValue(field: Field) {
  return typeof field?.value === "string" && field.value.trim() ? field.value.trim() : undefined;
}

function decodeHtmlEntities(value: string) {
  return value.replace(/&(?:(#x[\da-f]+)|(#\d+)|([a-z]+));/gi, (entity, hexadecimal, decimal, named) => {
    if (hexadecimal || decimal) {
      const codePoint = Number.parseInt((hexadecimal ?? decimal).slice(hexadecimal ? 2 : 1), hexadecimal ? 16 : 10);
      return Number.isInteger(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : entity;
    }
    return namedHtmlEntities[named.toLowerCase()] ?? entity;
  });
}

function cleanPreviewCopy(value: string) {
  return decodeHtmlEntities(value)
    .replace(/^really\s+good\s+stuff\s*[®™]?\s*(?:[-–—,:]\s*)?/i, "")
    .replace(/(\d+)"\s*[x×]\s*(\d+)"/g, '$1" × $2"')
    .replace(/\s+-\s+set\s+of\s+(\d+)\b/gi, " (Set of $1)")
    .replace(/\s+/g, " ")
    .trim();
}

function numberValue(field: Field) {
  return typeof field?.value === "number" && Number.isFinite(field.value) ? field.value : undefined;
}

function previewHandle(sku: string) {
  return `preview-${sku.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}`;
}

function previewSpecs(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).flatMap(([key, item]) => {
    const field = item as Field;
    return typeof field?.value === "string" && field.value.trim() ? [[key, field.value.trim()]] : [];
  }));
}

function imageDimensions(url: string) {
  const match = url.match(/\/(\d+)(?:w|W)[xX](\d+)(?:h|H)\/|\/(\d+)[xX](\d+)\//);
  const width = Number(match?.[1] ?? match?.[3] ?? 0);
  const height = Number(match?.[2] ?? match?.[4] ?? 0);
  return width * height;
}

function imageIdentity(url: string) {
  return url.split("?")[0]!.replace(/\/(?:\d+(?:w|W)[xX]\d+(?:h|H)|\d+[xX]\d+)\//, "/{size}/");
}

function isExcludedPreviewImage(url: string) {
  const identity = imageIdentity(url);
  // Really Good Stuff stores the repeated Product Safety & Quality card as S<number>_0.jpg.
  return /^https:\/\/dmzn2b8hkpq8b\.cloudfront\.net\/images\/products\/\{size\}\/S\d+_0\.jpg$/i.test(identity);
}

function selectPreviewImages(urls: string[]) {
  const bestByIdentity = new Map<string, { url: string; position: number; pixels: number }>();
  urls.forEach((url, position) => {
    const identity = imageIdentity(url);
    if (isExcludedPreviewImage(url)) return;
    const pixels = imageDimensions(url);
    const current = bestByIdentity.get(identity);
    if (!current || pixels > current.pixels) bestByIdentity.set(identity, { url, position, pixels });
  });
  return [...bestByIdentity.values()]
    .toSorted((left, right) => left.position - right.position)
    .slice(0, 5)
    .map(({ url }) => url);
}

function retainProductsWithUniqueMedia(products: Product[]) {
  const usedImageIdentities = new Set<string>();
  return products.flatMap((product) => {
    const media = product.media
      .filter((item) => !usedImageIdentities.has(imageIdentity(item.url)))
      .slice(0, 5);
    if (media.length < 3) return [];

    media.forEach((item) => usedImageIdentities.add(imageIdentity(item.url)));
    return [{
      ...product,
      media: media.map((item, index) => ({
        ...item,
        id: `${product.handle}-media-${index + 1}`,
        altText: `${product.title} supplier candidate image ${index + 1}`,
      })),
    }];
  });
}

export function selectLatestCompleteObservations(runs: unknown[][]) {
  const latestBySku = new Map<string, unknown>();
  for (const run of runs) {
    for (const input of run) {
      const observation = input as CrawlObservation;
      const sku = stringValue(observation.sku);
      if (observation.complete === true && sku) latestBySku.set(sku, input);
    }
  }
  return [...latestBySku.values()];
}

export function buildLocalPreviewProducts(observations: unknown[]): Product[] {
  const usedHandles = new Set<string>();
  const products = observations.flatMap((input) => {
    const observation = input as CrawlObservation;
    const sourceTitle = stringValue(observation.title);
    const title = sourceTitle ? cleanPreviewCopy(sourceTitle) : undefined;
    const sku = stringValue(observation.sku);
    const sourceUrl = typeof observation.source_url === "string" ? observation.source_url : undefined;
    const category = stringValue(observation.category);
    const price = numberValue(observation.price);
    const currency = stringValue(observation.currency);
    const sourceImages = Array.isArray(observation.image_urls)
      ? observation.image_urls.filter((item): item is string => typeof item === "string" && item.startsWith("https://"))
      : [];
    const images = selectPreviewImages(sourceImages);

    if (observation.complete !== true || !title || !sku || !sourceUrl || !price || currency !== "USD" || !categories.has(category as CategoryHandle) || images.length < 3) return [];
    const handle = previewHandle(sku);
    if (usedHandles.has(handle)) return [];
    usedHandles.add(handle);
    const sourceBrand = stringValue(observation.brand);
    const brand = sourceBrand ? cleanPreviewCopy(sourceBrand) : "Supplier candidate";

    return [{
      id: `local-preview-${handle}`,
      handle,
      title,
      eyebrow: "Local candidate preview",
      description: `${title}${brand ? ` from ${brand}` : ""}. This local-only preview is not purchasable or publicly published.`,
      category: category as CategoryHandle,
      tags: ["local-preview", "supplier-candidate"],
      options: [{ name: "Status", values: ["Preview only"] }],
      variants: [{
        id: `${handle}-preview`,
        sku,
        title: "Preview only",
        price,
        currency: "USD" as const,
        inventoryStatus: "out-of-stock" as const,
        optionValues: { Status: "Preview only" },
      }],
      media: images.map((url, index) => ({
        id: `${handle}-media-${index + 1}`,
        url,
        altText: `${title} supplier candidate image ${index + 1}`,
        rightsStatus: "unverified" as const,
        sourceUrl,
      })),
      specs: previewSpecs(observation.specifications),
      productAudience: "adult-educator" as const,
      complianceClassification: "local-candidate-preview",
      certificateType: "not-required" as const,
      certificateReference: null,
      sourceMetadata: { sourceType: "supplier-feed" as const, sourceUrl, lastVerifiedAt: new Date().toISOString().slice(0, 10) },
    }];
  });
  return retainProductsWithUniqueMedia(products);
}
