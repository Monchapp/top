import { getLocalDB } from "@/lib/db/local";

type SyncEntity =
  | "departamentos"
  | "productos"
  | "proveedores"
  | "stockDepartamento"
  | "facturasCompra"
  | "ventas"
  | "traslados"
  // RRHH
  | "empleados"
  | "rolesEmpleado"
  | "tarifasPago"
  | "registrosTiempo";

interface SyncResult {
  pushed: number;
  pulled: number;
  errors: string[];
}

// ─── PUSH: local → servidor ──────────────────────────────────────────────────

async function pushEntity(
  restaurantId: string,
  entity: SyncEntity
): Promise<{ pushed: number; errors: string[] }> {
  const localDB = getLocalDB();
  const table = localDB[entity] as ReturnType<typeof localDB.table>;

  // Obtener registros no sincronizados (syncedAt undefined)
  const pending = (await table
    .where("restaurantId")
    .equals(restaurantId)
    .toArray()).filter((r) => (r as { syncedAt?: number }).syncedAt === undefined);

  if (pending.length === 0) return { pushed: 0, errors: [] };

  try {
    const res = await fetch(`/api/restaurants/${restaurantId}/sync`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity, records: pending }),
    });

    if (!res.ok) {
      return { pushed: 0, errors: [`${entity}: HTTP ${res.status}`] };
    }

    const now = Date.now();

    // Marcar como sincronizados
    await localDB.transaction("rw", table, async () => {
      for (const record of pending) {
        await table.update((record as { id: string }).id, { syncedAt: now });
      }
    });

    return { pushed: pending.length, errors: [] };
  } catch {
    return { pushed: 0, errors: [`${entity}: error de red`] };
  }
}

// ─── PULL: servidor → local ──────────────────────────────────────────────────

async function pullEntity(
  restaurantId: string,
  entity: SyncEntity,
  since?: number
): Promise<{ pulled: number; errors: string[] }> {
  const localDB = getLocalDB();
  const table = localDB[entity] as ReturnType<typeof localDB.table>;

  try {
    const url = since
      ? `/api/restaurants/${restaurantId}/sync?entity=${entity}&since=${since}`
      : `/api/restaurants/${restaurantId}/sync?entity=${entity}`;

    const res = await fetch(url);
    if (!res.ok) {
      return { pulled: 0, errors: [`${entity}: HTTP ${res.status}`] };
    }

    const { records } = await res.json();
    if (!records || records.length === 0) return { pulled: 0, errors: [] };

    // Convertir fechas del servidor a timestamps
    const now = Date.now();
    const normalized = records.map((r: Record<string, unknown>) => ({
      ...r,
      syncedAt: now,
      createdAt: r.createdAt ? new Date(r.createdAt as string).getTime() : now,
      updatedAt: r.updatedAt ? new Date(r.updatedAt as string).getTime() : now,
      deletedAt: r.deletedAt ? new Date(r.deletedAt as string).getTime() : undefined,
      fecha: r.fecha ? new Date(r.fecha as string).getTime() : undefined,
      // RRHH — campos de fecha extra
      fechaIngreso: r.fechaIngreso ? new Date(r.fechaIngreso as string).getTime() : undefined,
      vigenciaDesde: r.vigenciaDesde ? new Date(r.vigenciaDesde as string).getTime() : undefined,
      vigenciaHasta: r.vigenciaHasta ? new Date(r.vigenciaHasta as string).getTime() : undefined,
      timestamp: r.timestamp ? new Date(r.timestamp as string).getTime() : undefined,
    }));

    await table.bulkPut(normalized);
    return { pulled: records.length, errors: [] };
  } catch {
    return { pulled: 0, errors: [`${entity}: error de red`] };
  }
}

// ─── SYNC COMPLETO ───────────────────────────────────────────────────────────

const ENTITIES: SyncEntity[] = [
  "departamentos",
  "productos",
  "proveedores",
  "stockDepartamento",
  "facturasCompra",
  "ventas",
  "traslados",
  // RRHH
  "empleados",
  "rolesEmpleado",
  "tarifasPago",
  "registrosTiempo",
];

const LAST_SYNC_KEY = (restaurantId: string) =>
  `lastSync_${restaurantId}`;

export async function syncAll(restaurantId: string): Promise<SyncResult> {
  const result: SyncResult = { pushed: 0, pulled: 0, errors: [] };

  const lastSyncStr = localStorage.getItem(LAST_SYNC_KEY(restaurantId));
  const lastSync = lastSyncStr ? parseInt(lastSyncStr) : undefined;

  for (const entity of ENTITIES) {
    const pushResult = await pushEntity(restaurantId, entity);
    result.pushed += pushResult.pushed;
    result.errors.push(...pushResult.errors);

    const pullResult = await pullEntity(restaurantId, entity, lastSync);
    result.pulled += pullResult.pulled;
    result.errors.push(...pullResult.errors);
  }

  localStorage.setItem(LAST_SYNC_KEY(restaurantId), Date.now().toString());
  return result;
}

// ─── INICIALIZACIÓN: cargar datos del servidor al montar ────────────────────

export async function initializeFromServer(restaurantId: string): Promise<void> {
  if (!navigator.onLine) return;

  const localDB = getLocalDB();

  // Si ya hay datos locales, solo hacer pull incremental
  const hasData = await localDB.departamentos
    .where("restaurantId")
    .equals(restaurantId)
    .count();

  if (hasData > 0) {
    await syncAll(restaurantId);
    return;
  }

  // Primera carga: pull completo
  for (const entity of ENTITIES) {
    await pullEntity(restaurantId, entity);
  }

  localStorage.setItem(LAST_SYNC_KEY(restaurantId), Date.now().toString());
}
