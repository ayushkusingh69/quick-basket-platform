import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "../context/AuthContext";
import { CartProvider } from "../context/CartContext";
import MarketplacePage from "../pages/MarketplacePage";

describe("MarketplacePage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("renders approved vendor marketplace products", async () => {
    const mockCategories = [
      { id: "cat-1", name: "Dairy & Breakfast", slug: "dairy-breakfast", active: true },
    ];
    const mockProducts = {
      items: [
        {
          id: "mp-1",
          name: "FarmFresh Toned Milk 500ml",
          brand: "FarmFresh",
          description: "Fresh milk",
          pack_size: "500ml",
          image_url: "/images/milk.svg",
          price_paise: 3100,
          stock_quantity: 25,
          active: true,
          category: mockCategories[0],
          vendor: { id: "v-1", business_name: "FreshMart Groceries" },
          created_at: "2026-12-09T10:00:00Z",
        },
      ],
      total: 1,
      page: 1,
      page_size: 9,
    };

    vi.stubGlobal(
      "fetch",
      vi.fn((url) => {
        const body = String(url).includes("/categories") ? mockCategories : mockProducts;
        return Promise.resolve({
          ok: true,
          headers: { get: () => "application/json" },
          json: () => Promise.resolve(body),
        });
      })
    );

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider>
          <CartProvider>
            <MarketplacePage />
          </CartProvider>
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("FarmFresh Toned Milk 500ml")).toBeInTheDocument();
    });
    expect(screen.getByText("FreshMart Groceries")).toBeInTheDocument();
    expect(screen.getByText("₹31")).toBeInTheDocument();
    expect(screen.getByText("25 in stock")).toBeInTheDocument();
  });
});
