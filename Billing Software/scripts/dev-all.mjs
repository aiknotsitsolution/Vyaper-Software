import { spawn } from "node:child_process";
import { createConnection } from "node:net";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const services = [
  {
    name: "Auth API",
    project: "src/Services/AuthService/Auth.API/Auth.API.csproj",
    healthUrl: "http://localhost:5192/api/v1/auth/health",
    healthService: "Auth.API",
  },
  {
    name: "Business API",
    project: "src/Services/BusinessService/Business.API/Business.API.csproj",
    healthUrl: "http://localhost:5112/api/v1/businesses/health",
    healthService: "Business.API",
    requiredRoute: {
      url: "http://localhost:5112/api/v1/businesses",
      acceptedStatuses: [200, 401],
    },
  },
  {
    name: "User API",
    project: "src/Services/UserService/User.API/User.API.csproj",
    healthUrl: "http://localhost:5113/api/v1/users/health",
    healthService: "User.API",
  },
  {
    name: "Product API",
    project: "src/Services/ProductService/Product.API/Product.API.csproj",
    healthUrl: "http://localhost:5114/api/v1/products/health",
    healthService: "Product.API",
  },
  {
    name: "Inventory API",
    project: "src/Services/InventoryService/Inventory.API/Inventory.API.csproj",
    healthUrl: "http://localhost:5115/api/v1/inventory/health",
    healthService: "Inventory.API",
  },
  {
    name: "Party API",
    project: "src/Services/PartyService/Party.API/Party.API.csproj",
    healthUrl: "http://localhost:5116/api/v1/parties/health",
    healthService: "Party.API",
  },
  {
    name: "Sales API",
    project: "src/Services/SalesService/Sales.API/Sales.API.csproj",
    healthUrl: "http://localhost:5117/api/v1/sales/health",
    healthService: "Sales.API",
  },
  {
    name: "Purchase API",
    project: "src/Services/PurchaseService/Purchase.API/Purchase.API.csproj",
    healthUrl: "http://localhost:5118/api/v1/purchases/health",
    healthService: "Purchase.API",
  },
  {
    name: "Billing API",
    project: "src/Services/BillingService/Billing.API/Billing.API.csproj",
    healthUrl: "http://localhost:5119/api/v1/billing/health",
    healthService: "Billing.API",
  },
  {
    name: "Accounting API",
    project: "src/Services/AccountingService/Accounting.API/Accounting.API.csproj",
    healthUrl: "http://localhost:5120/api/v1/accounting/health",
    healthService: "Accounting.API",
  },
  {
    name: "Payment API",
    project: "src/Services/PaymentService/Payment.API/Payment.API.csproj",
    healthUrl: "http://localhost:5121/api/v1/payments/health",
    healthService: "Payment.API",
  },
  {
    name: "Expense API",
    project: "src/Services/ExpenseService/Expense.API/Expense.API.csproj",
    healthUrl: "http://localhost:5122/api/v1/expenses/health",
    healthService: "Expense.API",
  },
  {
    name: "Report API",
    project: "src/Services/ReportService/Report.API/Report.API.csproj",
    healthUrl: "http://localhost:5123/api/v1/reports/health",
    healthService: "Report.API",
  },
  {
    name: "Notification API",
    project: "src/Services/NotificationService/Notification.API/Notification.API.csproj",
    healthUrl: "http://localhost:5124/api/v1/notifications/health",
    healthService: "Notification.API",
  },
  {
    name: "API Gateway",
    project: "src/ApiGateway/ApiGateway.csproj",
    healthUrl: "http://localhost:5165/api/v1/health",
    healthService: "ApiGateway",
  },
];

const children = [];
let stopping = false;

function stopAll(exitCode) {
  if (stopping) {
    return;
  }

  stopping = true;
  process.exitCode = exitCode;

  for (const child of children) {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill();
    }
  }
}

process.on("SIGINT", () => stopAll(130));
process.on("SIGTERM", () => stopAll(143));

async function isHealthy(service) {
  let response;
  try {
    response = await fetch(service.healthUrl, {
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    const errorCode = error.cause?.code ?? error.code;
    if (
      errorCode === "ECONNREFUSED"
      || errorCode === "ECONNRESET"
      || errorCode === "ETIMEDOUT"
      || errorCode === "UND_ERR_CONNECT_TIMEOUT"
      || error.name === "TimeoutError"
      || error.name === "AbortError"
    ) {
      return false;
    }

    throw new Error(
      `Could not check ${service.name} health at ${service.healthUrl}: ${error.message}`,
    );
  }

  if (response.status === 503) {
    return false;
  }

  if (!response.ok) {
    throw new Error(
      `${service.name} is responding at ${service.healthUrl} with HTTP ${response.status}, but is not healthy.`,
    );
  }

  const health = await response.json();
  if (health.service !== service.healthService || health.status !== "Healthy") {
    throw new Error(
      `${service.name} is responding at ${service.healthUrl}, but its health check did not report Healthy.`,
    );
  }

  if (service.requiredRoute) {
    let routeResponse;
    try {
      routeResponse = await fetch(service.requiredRoute.url, {
        signal: AbortSignal.timeout(3_000),
      });
    } catch {
      return false;
    }

    if (routeResponse.status === 404) {
      throw new Error(
        `${service.name} is healthy, but its required route ${service.requiredRoute.url} returns 404. Stop the existing backend stack with Ctrl+C, then run npm run dev:all again to load the updated API.`,
      );
    }

    if (!service.requiredRoute.acceptedStatuses.includes(routeResponse.status)) {
      return false;
    }
  }

  return true;
}

function isListening(service) {
  const port = Number(new URL(service.healthUrl).port);

  return new Promise((resolve) => {
    const socket = createConnection({ host: "127.0.0.1", port });
    let settled = false;
    const finish = (listening) => {
      if (settled) {
        return;
      }

      settled = true;
      socket.destroy();
      resolve(listening);
    };

    socket.setTimeout(1000, () => finish(false));
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
  });
}

async function waitUntilHealthy(service, child = null, state = null) {
  const deadline = Date.now() + 120_000;

  while (Date.now() < deadline) {
    if (await isHealthy(service)) {
      if (state) {
        state.ready = true;
      }

      console.log(`${service.name} is healthy.`);
      return;
    }

    if (
      child
      && (child.exitCode !== null || child.signalCode !== null)
      && !(await isListening(service))
    ) {
      throw new Error(`${service.name} exited before becoming healthy.`);
    }

    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  throw new Error(`${service.name} did not become healthy within 120 seconds.`);
}

async function main() {
  const toStart = [];

  for (const service of services) {
    if (await isHealthy(service)) {
      console.log(`${service.name} is already healthy; skipping startup.`);
    } else if (await isListening(service)) {
      console.log(`${service.name} is listening; waiting for its health check instead of starting a duplicate.`);
      await waitUntilHealthy(service);
      console.log(`${service.name} is already healthy; skipping startup.`);
    } else {
      toStart.push(service);
    }
  }

  if (toStart.length === 0) {
    console.log("All backend APIs and the API Gateway are already healthy.");
    return;
  }

  for (const service of toStart) {
    if (stopping) {
      throw new Error("Backend startup was interrupted.");
    }

    const child = spawn(
      "dotnet",
      [
        "run",
        "--project",
        service.project,
        "--launch-profile",
        "http",
        "-p:UseAppHost=false",
      ],
      {
        cwd: root,
        env: { ...process.env, ASPNETCORE_ENVIRONMENT: "Development" },
        stdio: "inherit",
      },
    );

    children.push(child);
    const state = { ready: false };
    child.on("error", (error) => {
      console.error(`${service.name} failed to start: ${error.message}`);
      stopAll(1);
    });
    child.on("exit", (code, signal) => {
      if (!stopping && state.ready) {
        isHealthy(service)
          .then((healthy) => {
            if (!healthy && !stopping) {
              console.error(
                `${service.name} exited${signal ? ` after ${signal}` : ` with code ${code}`}.`,
              );
              stopAll(code === 0 ? 1 : code ?? 1);
            }
          })
          .catch((error) => {
            console.error(error.message);
            stopAll(1);
          });
      }
    });

    await waitUntilHealthy(service, child, state);
  }
}

main().catch((error) => {
  console.error(error.message);
  stopAll(1);
});
