const fixedRoutes = {
  Home: "/",
  Items: "/items",
  Parties: "/parties",
  "Party details": "/parties",
  "Whatsapp connect": "/whatsapp-connect",
  "Whatsapp Connect": "/whatsapp-connect",
  "Vyapar network": "/vyapar-network",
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
