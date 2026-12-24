import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export type AuthStatus = 'loading' | 'unauthenticated' | 'authenticated';

export interface AuthState {
  status: AuthStatus;
  userId: string | null;
  email: string | null;
  displayName: string | null;
  onboardingComplete: boolean;
  configMissing: boolean;
  isPasswordRecovery: boolean;
}

const initialState: AuthState = {
  status: 'loading',
  userId: null,
  email: null,
  displayName: null,
  onboardingComplete: false,
  configMissing: false,
  isPasswordRecovery: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setConfigMissing(state) {
      state.status = 'unauthenticated';
      state.configMissing = true;
    },
    setAuthenticated(
      state,
      action: PayloadAction<{
        userId: string;
        email: string | null;
        displayName: string | null;
        onboardingComplete: boolean;
      }>,
    ) {
      state.status = 'authenticated';
      state.userId = action.payload.userId;
      state.email = action.payload.email;
      state.displayName = action.payload.displayName;
      state.onboardingComplete = action.payload.onboardingComplete;
      state.configMissing = false;
    },
    setOnboardingComplete(state, action: PayloadAction<{ displayName: string }>) {
      state.displayName = action.payload.displayName;
      state.onboardingComplete = true;
    },
    setPasswordRecovery(state, action: PayloadAction<boolean>) {
      state.isPasswordRecovery = action.payload;
    },
    clearAuth(state) {
      state.status = 'unauthenticated';
      state.userId = null;
      state.email = null;
      state.displayName = null;
      state.onboardingComplete = false;
      state.isPasswordRecovery = false;
    },
  },
});

export const {
  setConfigMissing,
  setAuthenticated,
  setOnboardingComplete,
  setPasswordRecovery,
  clearAuth,
} = authSlice.actions;

export const authReducer = authSlice.reducer;

