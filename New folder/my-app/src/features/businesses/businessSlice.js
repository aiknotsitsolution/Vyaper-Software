import { createSlice } from "@reduxjs/toolkit";

const businessesSlice = createSlice({
  name: "businesses",
  initialState: [],
  reducers: {
    businessesLoaded(_state, action) {
      return action.payload;
    },
    businessAddedOrUpdated(state, action) {
      const business = action.payload;
      const index = state.findIndex((entry) => entry.id === business.id);
      if (index === -1) state.push(business);
      else state[index] = business;
    },
    businessesCleared() {
      return [];
    },
  },
});

export const { businessAddedOrUpdated, businessesCleared, businessesLoaded } = businessesSlice.actions;

export default businessesSlice.reducer;
