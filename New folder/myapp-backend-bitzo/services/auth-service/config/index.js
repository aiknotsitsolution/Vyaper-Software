export const serviceConfig = {
  name: "auth-service",
  port: 5001,
  dbName: process.env.DB_NAME || "myapp_auth",
  mount: "/auth",
};
