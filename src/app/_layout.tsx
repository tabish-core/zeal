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
import { useBudgetHydration } from '@/hooks/useBudgetHydration';
import { subscribeToAuth } from '@/services/authBootstrap';
import { getSupabaseClient } from '@/services/supabase';
import { store } from '@/store';
import { setConfigMissing } from '@/store/authSlice';
import { useAppSelector } from '@/store/hooks';
import { resolveAuthRedirect } from '@/utils/resolveAuthRedirect';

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

  useEffect(() => {
    const redirect = resolveAuthRedirect(
      status,
      onboardingComplete,
      isPasswordRecovery,
      segments[0],
      segments[1],
    );
    if (redirect !== null) router.replace(redirect);
  }, [isPasswordRecovery, onboardingComplete, segments, status]);

  if (status === 'loading') {
    return <View style={styles.loadingScreen} />;
  }

  if (isPasswordRecovery) {
    return segments[0] === '(auth)' && segments[1] === 'reset-password'
      ? <Stack screenOptions={{ headerShown: false }} />
      : <Redirect href="/reset-password" />;
  }

  if (status === 'unauthenticated') {
    const inAuth = segments[0] === '(auth)';
    const inWelcome = segments[0] === 'welcome';
    if (inAuth || inWelcome) {
      return <Stack screenOptions={{ headerShown: false }} />;
    }
    return <Redirect href="/sign-in" />;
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

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    backgroundColor: palette.background,
  },
});
