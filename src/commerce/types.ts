export type CategoryHandle =
  | "teacher-planners"
  | "classroom-labels"
  | "dry-erase-tools"
  | "classroom-organization"
  | "bulletin-board-kits";

export type RightsStatus =
  | "licensed"
  | "supplier-authorized"
  | "open-license"
  | "original-generated"
  | "unverified";

export interface ProductMedia {
  id: string;
  url: string;
  altText: string;
  rightsStatus: RightsStatus;
  sourceUrl: string;
  photographer?: string;
}

export interface ProductVariant {
  id: string;
  sku: string;
  title: string;
  price: number;
  compareAtPrice?: number;
  currency: "USD";
  inventoryStatus: "in-stock" | "low-stock" | "out-of-stock";
  optionValues: Record<string, string>;
}

export interface Product {
  id: string;
  handle: string;
  title: string;
  eyebrow: string;
  description: string;
  category: CategoryHandle;
  tags: string[];
  options: { name: string; values: string[] }[];
  variants: ProductVariant[];
  media: ProductMedia[];
  specs: Record<string, string>;
  productAudience: "adult-educator";
  complianceClassification: string;
  certificateType: "not-required" | "CPC";
  certificateReference: string | null;
  sourceMetadata: {
    sourceType: "editorial-demo" | "supplier-feed";
    sourceUrl: string;
    lastVerifiedAt: string;
  };
}

export interface Category {
  handle: CategoryHandle;
  name: string;
  shortName: string;
  description: string;
  accent: string;
  image: string;
}

export interface CatalogSearchInput {
  query?: string;
  category?: CategoryHandle;
  priceMin?: number;
  priceMax?: number;
  tags?: string[];
  inStock?: boolean;
  sort?: "featured" | "price-asc" | "price-desc" | "title";
}

export interface CatalogSearchResult {
  items: Product[];
  total: number;
  filters: { categories: Category[]; priceRange: [number, number] };
}

export interface CatalogRepository {
  getCategories(): Promise<Category[]>;
  search(input?: CatalogSearchInput): Promise<CatalogSearchResult>;
  getProduct(handle: string): Promise<Product | null>;
  getRelated(product: Product, limit?: number): Promise<Product[]>;
}

export interface CartLine {
  id: string;
  productId: string;
  productHandle: string;
  title: string;
  image: string;
  variant: ProductVariant;
  quantity: number;
  lineTotal: number;
}

export interface Cart {
  lines: CartLine[];
  itemCount: number;
  subtotal: number;
  currency: "USD";
}

export interface CartGateway {
  read(): Promise<Cart>;
  add(product: Product, variant: ProductVariant, quantity?: number): Promise<Cart>;
  setQuantity(lineId: string, quantity: number): Promise<Cart>;
  remove(lineId: string): Promise<Cart>;
  clear(): Promise<Cart>;
}

export interface AuthGateway {
  login(input: { email: string; password: string }): Promise<{ ok: boolean; message: string }>;
  register(input: { firstName: string; lastName: string; email: string; password: string }): Promise<{ ok: boolean; message: string }>;
  recover(email: string): Promise<{ ok: boolean; message: string }>;
  logout(): Promise<void>;
}

export interface CheckoutGateway {
  quote(input: { state: string; postalCode: string; subtotal: number }): Promise<{ shipping: number; estimatedTax: number | null; retailDeliveryFee: null; totalBeforeTax: number }>;
  placeDemoOrder(): Promise<{ orderNumber: string; charged: false }>;
}

export interface ConsentGateway {
  read(): Promise<{ analytics: boolean; advertising: boolean; gpc: boolean }>;
  save(input: { analytics: boolean; advertising: boolean }): Promise<void>;
  detectGpc(): boolean;
}
