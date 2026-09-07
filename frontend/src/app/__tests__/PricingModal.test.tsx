import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import { PricingModal } from "../components/saas/PricingModal";

// Mock language context
vi.mock("../context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "en",
    t: (key: string) => {
      const dict: Record<string, string> = {
        "pricing.title": "Simple, transparent quotas",
        "pricing.subtitle": "Forensic AI analysis without subscription lock-in.",
        "pricing.monthly": "Monthly",
        "pricing.annual": "Annual",
      };
      return dict[key] || key;
    },
  }),
}));

describe("PricingModal Component", () => {
  it("does not render when isOpen is false", () => {
    const { container } = render(
      <PricingModal isOpen={false} onClose={vi.fn()} />
    );
    expect(container.firstChild).toBeNull();
  });

  it("renders all 3 plans and marks current plan", () => {
    render(
      <PricingModal
        isOpen={true}
        onClose={vi.fn()}
        currentPlan="Free Starter"
      />
    );

    expect(screen.getByText("Free Starter")).toBeDefined();
    expect(screen.getByText("Pro Researcher")).toBeDefined();
    expect(screen.getByText("Institutional & Lab")).toBeDefined();
    expect(screen.getByText("Current Plan")).toBeDefined();
  });

  it("toggles billing cadence between annual and monthly", () => {
    render(<PricingModal isOpen={true} onClose={vi.fn()} />);

    // Default is annual ($24 for Pro)
    expect(screen.getByText("$24")).toBeDefined();

    // Toggle to monthly
    const monthlyBtn = screen.getByText("Monthly");
    fireEvent.click(monthlyBtn);

    // Monthly price for Pro is $29
    expect(screen.getByText("$29")).toBeDefined();
  });

  it("calls onSelectPlan when a tier CTA is clicked", () => {
    const onSelectPlan = vi.fn();
    render(
      <PricingModal
        isOpen={true}
        onClose={vi.fn()}
        currentPlan="Free Starter"
        onSelectPlan={onSelectPlan}
      />
    );

    const upgradeBtn = screen.getByText("Upgrade to Pro");
    fireEvent.click(upgradeBtn);
    expect(onSelectPlan).toHaveBeenCalledWith("Pro Researcher");
  });
});
