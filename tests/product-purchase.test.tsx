import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ProductPurchase } from "@/components/product-purchase";
import { products } from "@/data/catalog";

describe("ProductPurchase", () => {
  it("keeps a complete product purchasable", () => {
    const source = products[0]!;
    render(<ProductPurchase product={{ ...source, complianceClassification: "adult-educator" }} />);

    expect(screen.getByRole("button", { name: /add to worktable/i })).toBeInTheDocument();
  });

  it("keeps long product titles readable on narrow screens", () => {
    const source = products[0]!;
    const { container } = render(<ProductPurchase product={{
      ...source,
      title: "A concise but detailed classroom product title that should stay readable on a phone",
    }} />);

    expect(within(container).getByRole("heading", { level: 1 })).toHaveClass("text-[clamp(2.1rem,4vw,4.5rem)]");
  });
});
