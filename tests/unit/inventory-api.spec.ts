import { describe, expect, it, vi } from "vitest";
import { createInventoryApi } from "../../public/js/inventory-api.js";

describe("inventory API adapter", () => {
  it("uses household-scoped collection and item paths", async () => {
    const request = vi.fn()
      .mockResolvedValueOnce({ items: [] })
      .mockResolvedValueOnce({ item: { id: "item 1" } });
    const api = createInventoryApi({ request });
    await api.listItems("home 1");
    await api.getItem("home 1", "item/1");
    expect(request).toHaveBeenNthCalledWith(1, "/households/home%201/items");
    expect(request).toHaveBeenNthCalledWith(2, "/households/home%201/items/item%201");
  });

  it("sends create and update mutations with their expected methods and version", async () => {
    const request = vi.fn().mockResolvedValue({});
    const api = createInventoryApi({ request });
    const payload = { name: "Beras", quantity: "1.25", unitLabel: "kg" };
    await api.createItem("household", payload);
    await api.updateItem("household", "item-1", payload, 4);
    expect(request).toHaveBeenNthCalledWith(1, "/households/household/items", { method: "POST", body: payload });
    expect(request).toHaveBeenNthCalledWith(2, "/households/household/items/item-1", {
      method: "PATCH", body: { ...payload, version: 4 }
    });
  });

  it("archives via DELETE and never substitutes a local success", async () => {
    const request = vi.fn().mockResolvedValue(null);
    const api = createInventoryApi({ request });
    await api.archiveItem("household", "item-1");
    expect(request).toHaveBeenCalledWith("/households/household/items/item-1", { method: "DELETE" });
  });

  it("rejects missing household context before issuing a request", async () => {
    const request = vi.fn();
    const api = createInventoryApi({ request });
    expect(() => api.listItems("")).toThrow("Konteks rumah tangga belum tersedia.");
    expect(request).not.toHaveBeenCalled();
  });
});
