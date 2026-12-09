import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import HomePage from "../pages/HomePage";

describe("HomePage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders live comparison snapshot and marketplace preview from APIs", async () => {
    const compareRes = {
      items: [
        {
          id: "c-1",
          name: "Amul Milk 500ml",
          pack_size: "500ml",
          image_url: "/images/milk.svg",
          lowest_price_paise: 3200,
          lowest_platforms: ["Zepto"],
          offers: [
            {
              id: "o-1",
              platform: "Zepto",
              location: "Bengaluru-560001",
              price_paise: 3200,
              discount_percent: 9,
              eta_minutes: 10,
              is_lowest_available: true,
            },
          ],
        },
      ],
      total: 7,
    };

    const mpRes = {
      items: [
        {
          id: "m-1",
          name: "FarmFresh Toned Milk 500ml",
          pack_size: "500ml",
          image_url: "/images/milk.svg",
          price_paise: 3100,
          vendor: { id: "v-1", business_name: "FreshMart Groceries" },
        },
      ],
      total: 6,
    };

    vi.stubGlobal(
      "fetch",
      vi.fn((url) => {
        const body = String(url).includes("/compare/") ? compareRes : mpRes;
        return Promise.resolve({
          ok: true,
          headers: { get: () => "application/json" },
          json: () => Promise.resolve(body),
        });
      })
    );

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <HomePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Amul Milk 500ml")).toBeInTheDocument();
    });
    expect(screen.getByText("FarmFresh Toned Milk 500ml")).toBeInTheDocument();
    expect(screen.getByText(/Best available: ₹32/i)).toBeInTheDocument();
  });
});
