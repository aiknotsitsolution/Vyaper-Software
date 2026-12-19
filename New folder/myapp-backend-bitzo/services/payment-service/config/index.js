export const serviceConfig = {
  name: "payment-service",
  port: 5006,
  dbName: process.env.DB_NAME || "myapp_payment",
  mount: "/payments",
};
