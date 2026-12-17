// Persisted progress of cross-service side effects (party balance, stock, allocations).
// Lets a failed step be retried or reverted without ever applying it twice.
export const effectsStateFields = {
  effectsState: {
    party: { type: Boolean, default: false },
    stock: { type: Boolean, default: false },
    allocations: { type: Boolean, default: false },
  },
};

export async function runSteps(doc, steps, mode) {
  const want = mode === "apply";
  const ordered = want ? steps : [...steps].reverse();
  for (const step of ordered) {
    if (!step.needed) continue;
    const done = Boolean(doc.effectsState?.[step.key]);
    if (done === want) continue;
    await (want ? step.apply() : step.revert());
    doc.set(`effectsState.${step.key}`, want);
    await doc.save();
  }
}

export const allEffectsDone = (doc, steps) => steps.filter((s) => s.needed).every((s) => doc.effectsState?.[s.key]);
