export const serviceConfig = {
  name: "catalog-service",
  port: 5004,
  dbName: process.env.DB_NAME || "myapp_catalog",
  mount: "/items",
};
