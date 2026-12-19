import { config, internalRequest } from "@myapp/shared";

export const getOrder = (workspaceId, orderId) =>
  internalRequest(config.urls.order, `/orders/internal/${orderId}?workspaceId=${workspaceId}`);

// amount > 0 adds a payment to the order, amount < 0 reverses one.
export const applyToOrder = (workspaceId, orderId, amount) =>
  internalRequest(config.urls.order, `/orders/internal/${orderId}/payment`, { method: "POST", body: { workspaceId, amount } });
