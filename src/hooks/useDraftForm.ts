import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Form state that auto-saves to this browser while editing. Closing or leaving
 * the page keeps the draft (it reopens next visit); call discard() after a
 * successful save or an explicit Cancel.
 */
export function useDraftForm<T>(key: string) {
  const storageKey = `inshiaq-draft-${key}`;
  const [form, setForm] = useState<T | null>(null);
  const loaded = useRef(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) setForm(JSON.parse(raw) as T);
    } catch { /* ignore broken drafts */ }
    loaded.current = true;
  }, [storageKey]);

  useEffect(() => {
    if (!loaded.current || form === null) return;
    try { localStorage.setItem(storageKey, JSON.stringify(form)); } catch { /* storage full */ }
  }, [form, storageKey]);

  const discard = useCallback(() => {
    localStorage.removeItem(storageKey);
    setForm(null);
  }, [storageKey]);

  return [form, setForm, discard] as const;
}
