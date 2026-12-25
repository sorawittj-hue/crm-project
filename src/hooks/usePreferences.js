import { useCallback, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '../components/ui/Toast';
import { updateAppSettings } from '../services/apiSettings';
import { onPreferencesChange, syncPreferences, writePreference } from '../utils/preferences';
import { useAuth } from './useAuth';
import { useSettings } from './useSettings';

function useSaveToAccount() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const userId = user?.id;
  return useCallback(async (changes) => {
    const key = ['settings', userId];
    const current = queryClient.getQueryData(key)?.preferences || {};
    const preferences = { ...current, ...changes };
    queryClient.setQueryData(key, (old) => old && { ...old, preferences });
    await updateAppSettings({ preferences });
  }, [queryClient, userId]);
}

/** Keeps this browser and the account the same. Mounted once, in the app layout. */
export function usePreferencesSync() {
  const { user } = useAuth();
  const { data: settings } = useSettings();
  const saveToAccount = useSaveToAccount();
  const userId = user?.id;
  const preferences = settings?.preferences;

  useEffect(() => {
    if (!userId || !preferences) return;
    const onlyHere = syncPreferences(userId, preferences);
    if (onlyHere) saveToAccount(onlyHere).catch((error) => console.error('Preferences were not saved to the account:', error));
  }, [userId, preferences, saveToAccount]);
}

/** One group of settings: `const [value, save] = usePreference('customFields', loadCustomFields)`. */
export function usePreference(name, load) {
  const { user } = useAuth();
  const userId = user?.id;
  const { error } = useToast();
  const saveToAccount = useSaveToAccount();
  const [value, setValue] = useState(() => load());

  useEffect(() => onPreferencesChange(() => setValue(load())), [load]);

  const save = useCallback(async (next) => {
    try {
      writePreference(name, next);
      if (userId) await saveToAccount({ [name]: next });
    } catch (err) {
      console.error('Setting was not saved:', err);
      error('บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง');
    }
  }, [name, userId, saveToAccount, error]);

  return [value, save];
}
