import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { signOut } from '@/services/auth/authService';
import { store } from '@/store';
import { useAppSelector } from '@/store/hooks';

export function useSettingsScreen() {

  const { displayName, email, session } = useAppSelector((state) => state.auth);
  const [signingOut, setSigningOut] = useState(false);

  const performSignOut = async () => {
    if (signingOut || !session || store.getState().auth.session !== session) return;
    setSigningOut(true);
    const result = await signOut(session);
    setSigningOut(false);

    if (result.error) {
      if (store.getState().auth.session === session) Alert.alert('Sign out failed', result.error);
      return;
    }

    const current = store.getState().auth;
    if (current.status === 'unauthenticated' && current.generation === session.generation + 1) {
      router.replace('/(auth)/welcome');
    }
  };

  const handleConfirmSignOut = () => {
    Alert.alert('Sign out', 'Sign out of your ZEAL account on this device?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: () => void performSignOut(),
      },
    ]);
  };
  return { displayName, email, signingOut, handleConfirmSignOut };
}
