import { useCallback, useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';

const LOCAL_STORAGE_SYNC_EVENT = 'badminton-matcher:local-storage-sync';

interface LocalStorageSyncDetail {
  key: string;
  rawValue: string | null;
}

export interface UseLocalStorageOptions<T> {
  /** 커스텀 직렬화 함수 (기본: JSON.stringify) */
  serialize?: (value: T) => string;
  /** 커스텀 역직렬화 함수 (기본: JSON.parse) */
  deserialize?: (raw: string) => T;
  /** 저장된 데이터가 예상 스키마와 다를 때 마이그레이션/정규화하는 선택 훅 */
  migrate?: (parsed: unknown) => T;
}

function resolveInitialValue<T>(initialValue: T | (() => T)): T {
  return typeof initialValue === 'function' ? (initialValue as () => T)() : initialValue;
}

/**
 * localStorage와 자동 동기화되는 타입 안전 커스텀 훅.
 * - SSR/프라이빗 모드/손상된 JSON에도 안전하게 폴백합니다.
 * - 동일 탭의 다른 훅 인스턴스 및 브라우저 멀티 탭 간 변경 사항을 자동 동기화합니다.
 */
export function useLocalStorage<T>(
  key: string,
  initialValue: T | (() => T),
  options?: UseLocalStorageOptions<T>,
): readonly [T, Dispatch<SetStateAction<T>>, () => void] {
  const serialize = options?.serialize ?? JSON.stringify;
  const deserialize = options?.deserialize ?? (JSON.parse as (raw: string) => T);
  const migrate = options?.migrate;

  const initialValueRef = useRef(initialValue);
  const serializeRef = useRef(serialize);
  const deserializeRef = useRef(deserialize);
  const migrateRef = useRef(migrate);

  useEffect(() => {
    initialValueRef.current = initialValue;
    serializeRef.current = serialize;
    deserializeRef.current = deserialize;
    migrateRef.current = migrate;
  });

  const readFromStorage = useCallback((): T => {
    if (typeof window === 'undefined') {
      return resolveInitialValue(initialValueRef.current);
    }

    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) {
        return resolveInitialValue(initialValueRef.current);
      }

      const parsed = deserializeRef.current(raw);
      return migrateRef.current ? migrateRef.current(parsed) : parsed;
    } catch (error) {
      console.warn(`[useLocalStorage] "${key}" 키를 읽는 중 오류가 발생해 기본값으로 복구합니다.`, error);
      return resolveInitialValue(initialValueRef.current);
    }
  }, [key]);

  const [storedValue, setStoredValue] = useState<T>(readFromStorage);
  const lastWrittenRawRef = useRef<string | null>(null);
  const isFirstRenderRef = useRef(true);
  const skipNextWriteRef = useRef(false);

  // 키가 변경되면 새 키의 값을 다시 읽어옵니다.
  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    setStoredValue(readFromStorage());
  }, [key, readFromStorage]);

  // 상태가 바뀔 때마다 localStorage에 자동 저장하고 동일 탭 내 구독자에게 알립니다.
  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    if (skipNextWriteRef.current) {
      skipNextWriteRef.current = false;
      return;
    }

    try {
      const serialized = serializeRef.current(storedValue);
      if (window.localStorage.getItem(key) === serialized) {
        lastWrittenRawRef.current = serialized;
        return;
      }

      window.localStorage.setItem(key, serialized);
      lastWrittenRawRef.current = serialized;

      window.dispatchEvent(
        new CustomEvent<LocalStorageSyncDetail>(LOCAL_STORAGE_SYNC_EVENT, {
          detail: { key, rawValue: serialized },
        }),
      );
    } catch (error) {
      console.warn(`[useLocalStorage] "${key}" 키를 저장하는 중 오류가 발생했습니다.`, error);
    }
  }, [key, storedValue]);

  // 다른 브라우저 탭(storage 이벤트) 및 동일 탭 내 다른 훅(커스텀 이벤트) 동기화
  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const syncFromRaw = (rawValue: string | null) => {
      if (rawValue === lastWrittenRawRef.current) {
        return;
      }
      lastWrittenRawRef.current = rawValue;

      if (rawValue === null) {
        setStoredValue(resolveInitialValue(initialValueRef.current));
        return;
      }

      try {
        const parsed = deserializeRef.current(rawValue);
        setStoredValue(migrateRef.current ? migrateRef.current(parsed) : parsed);
      } catch {
        setStoredValue(resolveInitialValue(initialValueRef.current));
      }
    };

    const handleStorageEvent = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage) {
        return;
      }
      if (event.key !== null && event.key !== key) {
        return;
      }
      syncFromRaw(event.newValue);
    };

    const handleCustomSyncEvent = (event: Event) => {
      const customEvent = event as CustomEvent<LocalStorageSyncDetail>;
      if (customEvent.detail?.key !== key) {
        return;
      }
      syncFromRaw(customEvent.detail.rawValue);
    };

    window.addEventListener('storage', handleStorageEvent);
    window.addEventListener(LOCAL_STORAGE_SYNC_EVENT, handleCustomSyncEvent);

    return () => {
      window.removeEventListener('storage', handleStorageEvent);
      window.removeEventListener(LOCAL_STORAGE_SYNC_EVENT, handleCustomSyncEvent);
    };
  }, [key]);

  const removeValue = useCallback(() => {
    const nextDefault = resolveInitialValue(initialValueRef.current);
    skipNextWriteRef.current = true;
    setStoredValue(nextDefault);

    if (typeof window === 'undefined') {
      return;
    }

    try {
      window.localStorage.removeItem(key);
      lastWrittenRawRef.current = null;
      window.dispatchEvent(
        new CustomEvent<LocalStorageSyncDetail>(LOCAL_STORAGE_SYNC_EVENT, {
          detail: { key, rawValue: null },
        }),
      );
    } catch (error) {
      console.warn(`[useLocalStorage] "${key}" 키를 삭제하는 중 오류가 발생했습니다.`, error);
    }
  }, [key]);

  return [storedValue, setStoredValue, removeValue] as const;
}
