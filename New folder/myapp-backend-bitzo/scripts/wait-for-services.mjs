const servicePorts = [5001, 5002, 5003, 5004, 5005, 5006, 5007];
const timeoutMs = 60_000;
const startedAt = Date.now();

async function isReady(port) {
  try {
    const r = await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(1_000) });
    if (!r.ok) return false;
    const h = await r.json();
    return h.status === "ok" && h.db === true;
  } catch { return false; }
}

console.log("[gateway startup] Waiting for backend services...");
let ok = false;
while (Date.now() - startedAt < timeoutMs) {
  const ready = await Promise.all(servicePorts.map(isReady));
  if (ready.every(Boolean)) { ok = true; break; }
  await new Promise((r) => setTimeout(r, 500));
}
if (!ok) { console.error("[gateway startup] Services not healthy within 60s."); process.exitCode = 1; }
else console.log("[gateway startup] All services healthy.");
