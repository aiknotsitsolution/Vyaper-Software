import { createSlice } from "@reduxjs/toolkit";
import { readAccessToken } from "./authStorage.js";

const initialState = {
  status: readAccessToken() ? "checking" : "unauthenticated",
  error: "",
  retryCount: 0,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    sessionChecking(state) {
      state.status = "checking";
      state.error = "";
    },
    sessionAuthenticated(state) {
      state.status = "authenticated";
      state.error = "";
    },
    sessionUnavailable(state, action) {
      state.status = "unavailable";
      state.error = action.payload || "The backend could not validate your session.";
    },
    sessionUnauthenticated(state, action) {
      state.status = "unauthenticated";
      state.error = action.payload || "";
    },
    retrySession(state) {
      state.status = "checking";
      state.error = "";
      state.retryCount += 1;
    },
  },
});

export const {
  retrySession,
  sessionAuthenticated,
  sessionChecking,
  sessionUnauthenticated,
  sessionUnavailable,
} = authSlice.actions;

export default authSlice.reducer;
