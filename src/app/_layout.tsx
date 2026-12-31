import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DefaultTheme, ThemeProvider, Redirect, router, Stack, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';

import AppTabs from '@/components/app-tabs';
import { palette } from '@/constants/theme';
import { fetchUserProfile } from '@/services/authService';
import { loadBudgetSnapshot, saveBudgetSnapshot } from '@/services/budgetPersistence';
import { getSupabaseClient } from '@/services/supabase';
import { store } from '@/store';
import {
  clearAuth,
  setAuthenticated,
  setConfigMissing,
  setPasswordRecovery,
} from '@/store/authSlice';
import { hydrateBudget, resetBudget, setHydrationFailed } from '@/store/budgetSlice';
import { useAppSelector } from '@/store/hooks';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

function BudgetHydrator() {
  useEffect(() => {
    const { snapshot, error } = loadBudgetSnapshot();
    if (error) {
      store.dispatch(setHydrationFailed(error));
    } else {
      store.dispatch(hydrateBudget(snapshot));
    }

    const unsubscribe = store.subscribe(() => {
      const state = store.getState().budget;
      if (!state.hydrated) return;
      saveBudgetSnapshot({
        version: 1,
        incomeEntries: state.incomeEntries,
        percentages: state.percentages,
        subPots: state.subPots,
      });
    });

    return unsubscribe;
  }, []);

  return null;
}

function AuthBootstrap() {
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      store.dispatch(setConfigMissing());
      return;
    }

    let active = true;

    const applySession = async (userId: string, email: string | null) => {
  const profile = await fetchUserProfile(userId);

  if (!active) return;

  store.dispatch(
    setAuthenticated({
      userId,
      email,
      displayName: profile?.displayName ?? null,
      onboardingComplete: Boolean(
        profile?.displayName && profile.displayName.trim().length > 0
      ),
    }),
  );
};

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY') {
        store.dispatch(setPasswordRecovery(true));
        if (session?.user) {
          void applySession(session.user.id, session.user.email ?? null);
        }
        return;
      }
      if (event === 'SIGNED_OUT' || !session?.user) {
        store.dispatch(clearAuth());
        if (event === 'SIGNED_OUT') {
          store.dispatch(resetBudget());
        }
        return;
      }
      void applySession(session.user.id, session.user.email ?? null);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  return null;
}



function RouteGuard() {
  const { status, onboardingComplete, isPasswordRecovery } = useAppSelector((state) => state.auth);
  const segments = useSegments();

  useEffect(() => {
    if (status === 'loading') return;

    if (status === 'unauthenticated') {
      const inAuth = segments[0] === '(auth)';
      const inWelcome = segments[0] === 'welcome';
      if (!inAuth && !inWelcome) router.replace('/sign-in');
      return;
    }

    if (isPasswordRecovery) return;
    const inOnboarding = segments[0] === 'onboarding';
    const inAuth = segments[0] === '(auth)';
    const currentAuthScreen = segments[1];
    if (!onboardingComplete) {
      if (!inOnboarding) router.replace('/onboarding');
      return;
    }
    if (inOnboarding || (inAuth && currentAuthScreen !== 'reset-password')) {
      router.replace('/');
    }
  }, [isPasswordRecovery, onboardingComplete, segments, status]);

  if (status === 'loading') {
    return <View style={styles.loadingScreen} />;
  }

  if (status === 'unauthenticated') {
    const inAuth = segments[0] === '(auth)';
    const inWelcome = segments[0] === 'welcome';
    if (inAuth || inWelcome) {
      return <Stack screenOptions={{ headerShown: false }} />;
    }
    return <Redirect href="/sign-in" />;
  }

  return <AppTabs />;
}


export default function RootLayout() {
  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);

  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <KeyboardProvider>
          <SafeAreaProvider>
             <ThemeProvider value={DefaultTheme}> 
               <BudgetHydrator />
              <AuthBootstrap />
              <RouteGuard /> 
             </ThemeProvider> 
          </SafeAreaProvider>
        </KeyboardProvider>
      </QueryClientProvider>
    </Provider>
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    backgroundColor: palette.background,
  },
});
