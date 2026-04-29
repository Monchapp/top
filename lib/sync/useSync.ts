"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { syncAll, initializeFromServer } from "./syncService";
import { useNetworkStatus } from "./useNetworkStatus";

type SyncStatus = "idle" | "syncing" | "synced" | "offline" | "error";

interface UseSyncResult {
  status: SyncStatus;
  pendingCount: number;
  lastSyncAt?: Date;
  triggerSync: () => Promise<void>;
}

export function useSync(restaurantId: string): UseSyncResult {
  const isOnline = useNetworkStatus();
  const [status, setStatus] = useState<SyncStatus>("idle");
  const [lastSyncAt, setLastSyncAt] = useState<Date | undefined>();
  const [pendingCount] = useState(0);
  const syncingRef = useRef(false);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const triggerSync = useCallback(async () => {
    if (syncingRef.current || !isOnline || !restaurantId) return;

    syncingRef.current = true;
    setStatus("syncing");

    try {
      await syncAll(restaurantId);
      setStatus("synced");
      setLastSyncAt(new Date());
    } catch {
      setStatus("error");
    } finally {
      syncingRef.current = false;
    }
  }, [isOnline, restaurantId]);

  // Inicializar datos al montar
  useEffect(() => {
    if (!restaurantId || !isOnline) return;

    initializeFromServer(restaurantId)
      .then(() => {
        setStatus("synced");
        setLastSyncAt(new Date());
      })
      .catch(() => setStatus("error"));
  }, [restaurantId, isOnline]);

  // Sync al recuperar conexión
  useEffect(() => {
    if (isOnline) {
      setStatus((prev) => (prev === "offline" ? "idle" : prev));
      triggerSync();
    } else {
      setStatus("offline");
    }
  }, [isOnline, triggerSync]);

  // Polling cada 30s cuando está online
  useEffect(() => {
    if (!isOnline) {
      if (pollingRef.current) clearInterval(pollingRef.current);
      return;
    }

    pollingRef.current = setInterval(triggerSync, 30_000);
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [isOnline, triggerSync]);

  return { status, pendingCount, lastSyncAt, triggerSync };
}
