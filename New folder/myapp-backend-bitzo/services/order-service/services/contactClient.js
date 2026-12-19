import { config, internalRequest } from "@myapp/shared";

// Asks contact-service whether the contact exists in this workspace (throws 404 otherwise).
export const assertContactExists = (workspaceId, contactId) =>
  internalRequest(config.urls.contact, `/contacts/internal/${contactId}?workspaceId=${workspaceId}`);
