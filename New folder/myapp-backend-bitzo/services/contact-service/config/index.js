export const serviceConfig = {
  name: "contact-service",
  port: 5003,
  dbName: process.env.DB_NAME || "myapp_contact",
  mount: "/contacts",
};
