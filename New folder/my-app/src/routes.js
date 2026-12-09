const fixedRoutes = {
  Home: "/",
  Items: "/items",
  Parties: "/party-details",
  "Whatsapp connect": "/whatsapp-connect",
  "Whatsapp Connect": "/whatsapp-connect",
  Settings: "/settings",
};

export function getPagePath(page) {
  if (fixedRoutes[page]) return fixedRoutes[page];

  const slug = page
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return `/${slug}`;
}
