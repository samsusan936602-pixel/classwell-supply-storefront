import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AcceptJsCardForm } from "@/components/acceptjs-card-form";

describe("AcceptJsCardForm", () => {
  it("shows a visible loading message before secure card processing is ready", () => {
    render(<AcceptJsCardForm onNonce={async () => undefined} onError={() => undefined} />);

    expect(screen.getByText("Loading secure payment…")).toBeInTheDocument();
  });
});
