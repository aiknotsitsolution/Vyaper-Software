export const serviceConfig = {
  name: "report-service",
  port: 5007,
  dbName: process.env.DB_NAME || "myapp_report",
  mount: "/reports",
};
