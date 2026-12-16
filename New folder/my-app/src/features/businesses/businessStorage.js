const ACTIVE_BUSINESS_KEY = "vyapar-active-business-id";

export function getActiveBusinessId() {
  try {
    return window.localStorage.getItem(ACTIVE_BUSINESS_KEY);
  } catch {
    return null;
  }
}

export function saveActiveBusinessId(businessId) {
  try {
    window.localStorage.setItem(ACTIVE_BUSINESS_KEY, businessId);
  } catch {
    throw new Error("The active business could not be saved in this browser.");
  }
}

export function clearActiveBusinessId() {
  try {
    window.localStorage.removeItem(ACTIVE_BUSINESS_KEY);
  } catch {
    throw new Error("The active business could not be cleared from this browser.");
  }
}
