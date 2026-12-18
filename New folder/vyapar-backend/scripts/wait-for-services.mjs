const servicePorts = [5001, 5002, 5003, 5004, 5005, 5006, 5007, 5008];
const timeoutMs = 60_000;
const pollIntervalMs = 500;
const startedAt = Date.now();
let lastNoticeAt = 0;
let allServicesReady = false;

async function isServiceReady(port) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/health`, {
      signal: AbortSignal.timeout(1_000),
    });
    if (!response.ok) return false;
    const health = await response.json();
    return health.status === "ok" && health.db === true;
  } catch {
    return false;
  }
}

console.log("[gateway startup] Waiting for backend services to become healthy...");

while (Date.now() - startedAt < timeoutMs) {
  const ready = await Promise.all(servicePorts.map(isServiceReady));
  if (ready.every(Boolean)) {
    console.log("[gateway startup] All backend services are healthy.");
    allServicesReady = true;
    break;
  }

  if (Date.now() - lastNoticeAt >= 5_000) {
    const unavailable = servicePorts.filter((_, index) => !ready[index]);
    console.log(`[gateway startup] Still waiting for ports: ${unavailable.join(", ")}.`);
    lastNoticeAt = Date.now();
  }

  await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
}

if (!allServicesReady) {
  console.error(`[gateway startup] Services did not become healthy within ${timeoutMs / 1_000} seconds.`);
  process.exitCode = 1;
}
