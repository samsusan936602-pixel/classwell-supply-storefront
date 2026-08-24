import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import ContactPage from "@/app/contact/page";

describe("ContactPage", () => {
  it("shows the public company identity and business contact channels", () => {
    render(<ContactPage />);

    expect(screen.getByText("ADAM RONALD DROPIK")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "+1 (332) 269-7220" })).toHaveAttribute("href", "tel:+13322697220");
    expect(screen.getByText(/ADRON LAVENO LLC/)).toBeInTheDocument();
    expect(screen.getByText(/28323 Hillfield Ln 6/)).toBeInTheDocument();
  });
});
