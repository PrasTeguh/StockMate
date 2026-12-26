import { apiRequest } from "./api-client.js";

function householdItemsPath(householdId) {
  if (typeof householdId !== "string" || !householdId.trim()) {
    throw new TypeError("Konteks rumah tangga belum tersedia.");
  }
  return `/households/${encodeURIComponent(householdId)}/items`;
}

export function createInventoryApi({ request = apiRequest } = {}) {
  return {
    listItems(householdId) {
      return request(householdItemsPath(householdId));
    },
    getItem(householdId, itemId) {
      return request(`${householdItemsPath(householdId)}/${encodeURIComponent(itemId)}`);
    },
    createItem(householdId, payload) {
      return request(householdItemsPath(householdId), { method: "POST", body: payload });
    },
    updateItem(householdId, itemId, payload, version) {
      const body = version === undefined ? payload : { ...payload, version };
      return request(`${householdItemsPath(householdId)}/${encodeURIComponent(itemId)}`, { method: "PATCH", body });
    },
    archiveItem(householdId, itemId) {
      return request(`${householdItemsPath(householdId)}/${encodeURIComponent(itemId)}`, { method: "DELETE" });
    }
  };
}
