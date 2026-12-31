import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export type AuthStatus = 'loading' | 'unauthenticated' | 'authenticated';

export interface AccountSession {
  readonly userId: string;
  readonly generation: number;
}

export interface AuthState {
  status: AuthStatus;
  userId: string | null;
  email: string | null;
  displayName: string | null;
  onboardingComplete: boolean;
  configMissing: boolean;
  isPasswordRecovery: boolean;
  session: AccountSession | null;
  generation: number;
}

const initialState: AuthState = {
  status: 'loading',
  userId: null,
  email: null,
  displayName: null,
  onboardingComplete: false,
  configMissing: false,
  isPasswordRecovery: false,
  session: null,
  generation: 0,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setConfigMissing(state) {
      return { ...initialState, status: 'unauthenticated', configMissing: true, generation: state.generation + 1 };
    },
    beginSession(state, action: PayloadAction<{ userId: string; recovery: boolean; verifyRecovery?: boolean }>) {
      const { userId, recovery, verifyRecovery } = action.payload;
      const generation = state.generation + 1;
      const session = { userId, generation };
      if (state.session?.userId === userId && !verifyRecovery) {
        state.session = session;
        state.generation = generation;
        state.isPasswordRecovery = recovery;
        return;
      }
      return { ...initialState, session, generation, isPasswordRecovery: recovery };
    },
    setSessionEmail(state, action: PayloadAction<string | null>) {
      state.email = action.payload;
    },
    suspendSession(state) {
      if (!state.session) return;
      const generation = state.generation + 1;
      return {
        ...initialState,
        generation,
        session: { userId: state.session.userId, generation },
        isPasswordRecovery: state.isPasswordRecovery,
      };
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
      return { ...initialState, status: 'unauthenticated', generation: state.generation + 1 };
    },
  },
});

export const {
  setConfigMissing,
  beginSession,
  setSessionEmail,
  suspendSession,
  setAuthenticated,
  setOnboardingComplete,
  setPasswordRecovery,
  clearAuth,
} = authSlice.actions;

export const authReducer = authSlice.reducer;

export function selectFinancialSession({ auth }: { auth: AuthState }): AccountSession | null {
  return auth.status === 'authenticated' && !auth.isPasswordRecovery ? auth.session : null;
}

