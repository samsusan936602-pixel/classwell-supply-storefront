import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Footer } from "@/components/footer";

afterEach(cleanup);

describe("Footer", () => {
  it("shows accepted payment methods in the footer trust area", () => {
    render(<Footer />);

    expect(screen.getByRole("heading", { name: "Accepted payments" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Accepted payments" })).toHaveClass("mt-11");
    expect(screen.getByRole("img", { name: "Visa" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Mastercard" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "American Express" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "PayPal" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Apple Pay" })).toBeInTheDocument();
  });

  it("shows public business contact details without identity credentials", () => {
    render(<Footer />);

    expect(screen.getByText("ADAM RONALD DROPIK")).toBeInTheDocument();
    expect(screen.getByText("28323 Hillfield Ln 6, Canyon Country, CA 91351, Los Angeles County")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "+1 (332) 269-7220" })).toHaveAttribute("href", "tel:+13322697220");
    expect(screen.queryByText(/SSN|Driver License|Date of Birth/i)).not.toBeInTheDocument();
  });
});
