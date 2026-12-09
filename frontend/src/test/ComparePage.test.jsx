import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ComparePage from "../pages/ComparePage";

describe("ComparePage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders comparison products and highlights lowest available offer", async () => {
    const mockPlatforms = [
      { id: "1", name: "Blinkit", slug: "blinkit", enabled: true },
      { id: "2", name: "Zepto", slug: "zepto", enabled: true },
    ];
    const mockCompare = {
      items: [
        {
          id: "prod-1",
          name: "Amul Milk 500ml",
          normalized_name: "amul milk",
          brand: "Amul",
          pack_size: "500ml",
          image_url: "/images/milk.svg",
          lowest_price_paise: 3200,
          lowest_platforms: ["Zepto"],
          has_stale_offers: false,
          offers: [
            {
              id: "off-2",
              platform: "Zepto",
              platform_slug: "zepto",
              location: "Bengaluru-560001",
              price_paise: 3200,
              mrp_paise: 3500,
              discount_percent: 9,
              availability: "in_stock",
              eta_minutes: 10,
              observed_at: "2026-12-09T10:00:00Z",
              source_type: "sample",
              source_url: "https://www.zeptonow.com/sample-reference",
              is_stale: false,
              is_lowest_available: true,
            },
            {
              id: "off-1",
              platform: "Blinkit",
              platform_slug: "blinkit",
              location: "Bengaluru-560001",
              price_paise: 3400,
              mrp_paise: 3500,
              discount_percent: 3,
              availability: "in_stock",
              eta_minutes: 11,
              observed_at: "2026-12-09T10:00:00Z",
              source_type: "sample",
              source_url: "https://blinkit.com/sample-reference",
              is_stale: false,
              is_lowest_available: false,
            },
          ],
        },
      ],
      total: 1,
      page: 1,
      page_size: 6,
    };

    vi.stubGlobal(
      "fetch",
      vi.fn((url) => {
        const str = String(url);
        const body = str.includes("/platforms") ? mockPlatforms : mockCompare;
        return Promise.resolve({
          ok: true,
          headers: { get: () => "application/json" },
          json: () => Promise.resolve(body),
        });
      })
    );

    render(
      <MemoryRouter>
        <ComparePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Amul Milk 500ml")).toBeInTheDocument();
    });
    expect(screen.getByText(/Lowest Available/i)).toBeInTheDocument();
    expect(screen.getByText(/Best available: ₹32/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Sample Data/i).length).toBeGreaterThan(0);
  });

  it("shows empty state when no offers match", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url) => {
        const body = String(url).includes("/platforms")
          ? []
          : { items: [], total: 0, page: 1, page_size: 6 };
        return Promise.resolve({
          ok: true,
          headers: { get: () => "application/json" },
          json: () => Promise.resolve(body),
        });
      })
    );

    render(
      <MemoryRouter>
        <ComparePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/No matching comparison offers/i)).toBeInTheDocument();
    });
  });
});
