import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { getDashboardSummary, getGstSummary, getReportDetails, getSalesTrend } from "./reportsApi";

export const fetchReports = createAsyncThunk(
  "reports/fetch",
  async (params, { rejectWithValue, signal }) => {
    try {
      const [dashboard, gstSummary, reportDetails] = await Promise.all([
        getDashboardSummary(params, signal),
        getGstSummary(params, signal),
        getReportDetails(params, signal),
      ]);
      return { dashboard, gstSummary, reportDetails };
    } catch (error) {
      if (error.name === "AbortError") throw error;
      return rejectWithValue(error.message || "Reports could not be loaded.");
    }
  },
);

export const fetchHomeData = createAsyncThunk(
  "reports/fetchHome",
  async (params, { rejectWithValue, signal }) => {
    try {
      const [dashboard, salesTrend] = await Promise.all([
        getDashboardSummary(params.dashboardParams, signal),
        getSalesTrend(params.trendParams, signal),
      ]);
      return { dashboard, salesTrend };
    } catch (error) {
      if (error.name === "AbortError") throw error;
      return rejectWithValue(error.message || "Home dashboard could not be loaded.");
    }
  },
);

const reportsSlice = createSlice({
  name: "reports",
  initialState: {
    selectedReport: "Cash flow",
    period: "This Month",
    dateRange: null,
    firm: "ALL FIRMS",
    showZero: false,
    reportView: "Vyapar",
    expandAllAccounts: true,
    search: "",
    dashboard: null,
    gstSummary: null,
    reportDetails: null,
    homeDashboard: null,
    homeSalesTrend: [],
    homeLoading: false,
    homeError: "",
    loading: false,
    error: "",
  },
  reducers: {
    setSelectedReport(state, action) {
      state.selectedReport = action.payload;
    },
    setPeriod(state, action) {
      state.period = action.payload;
    },
    setDateRange(state, action) {
      state.dateRange = action.payload;
    },
    setFirm(state, action) {
      state.firm = action.payload;
    },
    setShowZero(state, action) {
      state.showZero = action.payload;
    },
    setReportView(state, action) {
      state.reportView = action.payload;
    },
    setExpandAllAccounts(state, action) {
      state.expandAllAccounts = action.payload;
    },
    setSearch(state, action) {
      state.search = action.payload;
    },
    reportsCleared() {
      return reportsSlice.getInitialState();
    },
  },
  extraReducers(builder) {
    builder
      .addCase(fetchReports.pending, (state) => {
        state.loading = true;
        state.error = "";
      })
      .addCase(fetchReports.fulfilled, (state, action) => {
        state.dashboard = action.payload.dashboard;
        state.gstSummary = action.payload.gstSummary;
        state.reportDetails = action.payload.reportDetails;
        state.loading = false;
        state.error = "";
      })
      .addCase(fetchReports.rejected, (state, action) => {
        state.loading = false;
        if (!action.meta.aborted) {
          state.error = action.payload || action.error.message || "Reports could not be loaded.";
        }
      })
      .addCase(fetchHomeData.pending, (state) => {
        state.homeLoading = true;
        state.homeError = "";
      })
      .addCase(fetchHomeData.fulfilled, (state, action) => {
        state.homeDashboard = action.payload.dashboard;
        state.homeSalesTrend = action.payload.salesTrend;
        state.homeLoading = false;
        state.homeError = "";
      })
      .addCase(fetchHomeData.rejected, (state, action) => {
        state.homeLoading = false;
        if (!action.meta.aborted) {
          state.homeError = action.payload || action.error.message || "Home dashboard could not be loaded.";
        }
      });
  },
});

export const {
  setSelectedReport,
  setPeriod,
  setDateRange,
  setFirm,
  setShowZero,
  setReportView,
  setExpandAllAccounts,
  setSearch,
  reportsCleared,
} = reportsSlice.actions;

export default reportsSlice.reducer;
