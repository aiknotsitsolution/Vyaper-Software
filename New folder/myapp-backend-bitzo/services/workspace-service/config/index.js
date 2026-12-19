export const serviceConfig = {
  name: "workspace-service",
  port: 5002,
  dbName: process.env.DB_NAME || "myapp_workspace",
  mount: "/workspaces",
};
