import { DefaultTheme, ThemeProvider, Redirect, router, Stack, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { View } from 'react-native';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';

import AppTabs from '@/components/navigation/AppTabs';
import { useBudgetHydration } from '@/hooks/budget/useBudgetHydration';
import { subscribeToAuth } from '@/services/auth/authBootstrapService';
import { getSupabaseClient } from '@/services/auth/supabaseService';
import { store } from '@/store';
import { setConfigMissing } from '@/store/authSlice';
import { useAppSelector } from '@/store/hooks';
import { resolveAuthRedirect } from '@/utils/resolveAuthRedirect';
import { styles } from '@/components/navigation/RootLayout.styles';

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
  useBudgetHydration();
  return null;
}

function AuthBootstrap() {
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      store.dispatch(setConfigMissing());
      return;
    }

    return subscribeToAuth(supabase.auth, queryClient);
  }, []);

  return null;
}

function RouteGuard() {
  const { status, onboardingComplete, isPasswordRecovery, session } = useAppSelector((state) => state.auth);
  const segments = useSegments();
  const redirect = resolveAuthRedirect(
    status,
    onboardingComplete,
    isPasswordRecovery,
    segments[0],
    segments[1],
  );

  useEffect(() => {
    if (redirect !== null) router.replace(redirect);
  }, [redirect]);

  if (status === 'loading') {
    return <View style={styles.loadingScreen} />;
  }

  if (isPasswordRecovery) {
    return segments[0] === '(auth)' && segments[1] === 'reset-password'
      ? <Stack screenOptions={{ headerShown: false }} />
      : <Redirect href="/reset-password" />;
  }

  if (status === 'unauthenticated') {
    if (redirect === null) {
      return (
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen
            name="calculator"
            options={{ headerShown: true, title: 'Budget Split Calculator' }}
          />
        </Stack>
      );
    }
    return <Redirect href={redirect} />;
  }

  return <AppTabs key={session?.generation} />;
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
