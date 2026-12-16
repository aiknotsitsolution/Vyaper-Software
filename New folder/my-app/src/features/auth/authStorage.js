const ACCESS_TOKEN_KEY = "vyapar-access-token";

export function readAccessToken() {
  try {
    return window.localStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function saveAccessToken(token) {
  try {
    window.localStorage.setItem(ACCESS_TOKEN_KEY, token);
  } catch {
    throw new Error("Your session could not be saved in this browser. Check browser storage settings and try again.");
  }
}

export function clearAccessToken() {
  try {
    window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  } catch {
    throw new Error("The saved session could not be cleared from this browser.");
  }
}
