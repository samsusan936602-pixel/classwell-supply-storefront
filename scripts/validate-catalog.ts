import { evaluateProductForPublish } from "../src/compliance/publish-gate";
import { categories, products } from "../src/data/catalog";

const errors: string[] = [];
if (products.length !== 100) errors.push(`Expected 100 products, found ${products.length}`);
if (categories.length !== 5) errors.push(`Expected 5 categories, found ${categories.length}`);
for (const category of categories) {
  const count = products.filter((product) => product.category === category.handle).length;
  if (count !== 20) errors.push(`${category.handle}: expected 20 products, found ${count}`);
}
for (const product of products) {
  const result = evaluateProductForPublish(product);
  if (!result.ok) errors.push(`${product.handle}: ${result.reasons.join(", ")}`);
}
const skus = products.flatMap((product) => product.variants.map((variant) => variant.sku));
if (new Set(skus).size !== skus.length) errors.push("Duplicate SKUs found");
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
console.log(`Catalog valid: ${products.length} products, ${skus.length} variants, ${categories.length} categories.`);
