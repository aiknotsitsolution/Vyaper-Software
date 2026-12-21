const ACTIVE_BUSINESS_KEY = "vyapar-active-business-id";
const ACTIVE_BUSINESS_OVERRIDE_VERSION_KEY = "vyapar-active-business-override-version";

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
    window.localStorage.setItem(ACTIVE_BUSINESS_OVERRIDE_VERSION_KEY, "none");
  } catch {
    throw new Error("The active business could not be saved in this browser.");
  }
}

export function saveActiveBusinessOverride(businessId, defaultVersion) {
  try {
    window.localStorage.setItem(ACTIVE_BUSINESS_KEY, businessId);
    window.localStorage.setItem(ACTIVE_BUSINESS_OVERRIDE_VERSION_KEY, defaultVersion);
  } catch {
    throw new Error("The active business could not be saved in this browser.");
  }
}

export function saveActiveBusinessAsDefault(businessId) {
  try {
    window.localStorage.setItem(ACTIVE_BUSINESS_KEY, businessId);
    window.localStorage.removeItem(ACTIVE_BUSINESS_OVERRIDE_VERSION_KEY);
  } catch {
    throw new Error("The active business could not be saved in this browser.");
  }
}

export function getActiveBusinessOverrideVersion() {
  try {
    return window.localStorage.getItem(ACTIVE_BUSINESS_OVERRIDE_VERSION_KEY);
  } catch {
    return null;
  }
}

export function getBusinessDefaultVersion(businesses) {
  const defaultBusiness = businesses.find((business) => business.isDefault);
  const timestamp = new Date(defaultBusiness?.defaultUpdatedAt || "").getTime();
  return Number.isFinite(timestamp) ? String(timestamp) : "none";
}

export function clearActiveBusinessId() {
  try {
    window.localStorage.removeItem(ACTIVE_BUSINESS_KEY);
    window.localStorage.removeItem(ACTIVE_BUSINESS_OVERRIDE_VERSION_KEY);
  } catch {
    throw new Error("The active business could not be cleared from this browser.");
  }
}
