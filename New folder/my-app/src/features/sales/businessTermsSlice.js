import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import {
  createBusinessTerm, listBusinessTerms, updateBusinessTerm,
} from "./businessTermsApi";

const emptyTermsState = () => ({
  customTerms: [],
  loading: false,
  saving: false,
  error: "",
  saveMessage: "",
});

const initialState = { byBusinessId: {} };

function getBusinessTerms(state, businessId) {
  if (!state.byBusinessId[businessId]) {
    state.byBusinessId[businessId] = emptyTermsState();
  }
  return state.byBusinessId[businessId];
}

export const fetchBusinessTerms = createAsyncThunk(
  "businessTerms/fetch",
  async (businessId, { rejectWithValue, signal }) => {
    try {
      const result = await listBusinessTerms(businessId, signal);
      return { businessId, customTerms: result.data };
    } catch (error) {
      if (error.name === "AbortError") throw error;
      return rejectWithValue(error.message || "Terms could not be loaded.");
    }
  },
);

export const saveBusinessTerm = createAsyncThunk(
  "businessTerms/save",
  async ({ businessId, term }, { getState, rejectWithValue }) => {
    try {
      const existing = getState().businessTerms.byBusinessId[businessId]?.customTerms
        .find((entry) => entry.title.toLocaleLowerCase() === term.title.toLocaleLowerCase());
      const savedTerm = existing?.id
        ? await updateBusinessTerm(businessId, existing.id, term)
        : await createBusinessTerm(businessId, term);
      return { businessId, term: savedTerm };
    } catch (error) {
      return rejectWithValue(error.message || "Terms could not be saved.");
    }
  },
);

const businessTermsSlice = createSlice({
  name: "businessTerms",
  initialState,
  reducers: {
    businessTermsCleared() {
      return initialState;
    },
  },
  extraReducers(builder) {
    builder
      .addCase(fetchBusinessTerms.pending, (state, action) => {
        const terms = getBusinessTerms(state, action.meta.arg);
        terms.loading = true;
        terms.error = "";
      })
      .addCase(fetchBusinessTerms.fulfilled, (state, action) => {
        const terms = getBusinessTerms(state, action.payload.businessId);
        terms.customTerms = action.payload.customTerms;
        terms.loading = false;
        terms.error = "";
      })
      .addCase(fetchBusinessTerms.rejected, (state, action) => {
        const terms = getBusinessTerms(state, action.meta.arg);
        terms.loading = false;
        if (!action.meta.aborted) {
          terms.error = action.payload || action.error.message || "Terms could not be loaded.";
        }
      })
      .addCase(saveBusinessTerm.pending, (state, action) => {
        const terms = getBusinessTerms(state, action.meta.arg.businessId);
        terms.saving = true;
        terms.saveMessage = "Saving...";
        terms.error = "";
      })
      .addCase(saveBusinessTerm.fulfilled, (state, action) => {
        const { businessId, term } = action.payload;
        const terms = getBusinessTerms(state, businessId);
        const titleKey = term.title.toLocaleLowerCase();
        terms.customTerms = [
          ...terms.customTerms.filter((entry) => entry.title.toLocaleLowerCase() !== titleKey),
          term,
        ];
        terms.saving = false;
        terms.saveMessage = "Saved";
        terms.error = "";
      })
      .addCase(saveBusinessTerm.rejected, (state, action) => {
        const terms = getBusinessTerms(state, action.meta.arg.businessId);
        terms.saving = false;
        terms.saveMessage = "";
        terms.error = action.payload || action.error.message || "Terms could not be saved.";
      });
  },
});

export const { businessTermsCleared } = businessTermsSlice.actions;
export { emptyTermsState };
export default businessTermsSlice.reducer;
