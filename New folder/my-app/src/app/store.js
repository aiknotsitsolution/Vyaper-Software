import { configureStore } from "@reduxjs/toolkit";
import authReducer from "@/features/auth/authSlice";
import businessesReducer from "@/features/businesses/businessSlice";
import businessTermsReducer from "@/features/sales/businessTermsSlice";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    businesses: businessesReducer,
    businessTerms: businessTermsReducer,
  },
});
