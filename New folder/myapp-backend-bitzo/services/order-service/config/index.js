export const serviceConfig = {
  name: "order-service",
  port: 5005,
  dbName: process.env.DB_NAME || "myapp_order",
  mount: "/orders",
};
