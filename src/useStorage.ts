import { useState, useEffect, useCallback } from 'react';

type StorageArea = 'sync' | 'local';

export function useStorage<T>(key: string, defaultValue: T, area: StorageArea = 'sync'): [T, (val: T) => void] {
  const [value, setValue] = useState<T>(defaultValue);

  useEffect(() => {
    const storage = typeof chrome !== 'undefined' && chrome.storage
      ? chrome.storage[area]
      : null;

    if (storage) {
      storage.get(key, (result) => {
        if (result[key] !== undefined) setValue(result[key] as T);
      });
      const listener = (changes: Record<string, chrome.storage.StorageChange>, areaName: string) => {
        if (areaName === area && changes[key] !== undefined) {
          setValue(changes[key].newValue as T);
        }
      };
      chrome.storage.onChanged.addListener(listener);
      return () => chrome.storage.onChanged.removeListener(listener);
    } else {
      try {
        const raw = localStorage.getItem(key);
        if (raw !== null) setValue(JSON.parse(raw) as T);
      } catch {}
    }
  }, [key, area]);

  const set = useCallback((val: T) => {
    setValue(val);
    const storage = typeof chrome !== 'undefined' && chrome.storage
      ? chrome.storage[area]
      : null;
    if (storage) {
      storage.set({ [key]: val });
    } else {
      try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
    }
  }, [key, area]);

  return [value, set];
}
