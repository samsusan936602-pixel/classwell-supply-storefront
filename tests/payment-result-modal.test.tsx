import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PaymentResultModal } from "@/components/payment-result-modal";

describe("PaymentResultModal", () => {
  it("shows a centered approved result without a retry action", () => {
    render(<PaymentResultModal result={{ status: "approved", message: "Payment approved. Your order confirmation is being finalized." }} onRetry={() => undefined} />);

    expect(screen.getByRole("dialog", { name: "Payment result" })).toHaveTextContent("Payment approved");
    expect(screen.queryByRole("button", { name: "Try payment again" })).not.toBeInTheDocument();
  });

  it("offers a retry action for a declined result", () => {
    render(<PaymentResultModal result={{ status: "declined", message: "Your bank did not approve the payment." }} onRetry={() => undefined} />);

    expect(screen.getByRole("button", { name: "Try payment again" })).toBeInTheDocument();
  });
});
