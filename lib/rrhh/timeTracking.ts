"use client";

/**
 * lib/rrhh/timeTracking.ts
 *
 * Lógica LOCAL-FIRST para fichaje de empleados.
 *
 * PRINCIPIOS:
 * ─────────────────────────────────────────────────────────────────────────────
 * 1. Los eventos son INMUTABLES y APPEND-ONLY (como un log de auditoría).
 * 2. El `timestamp` se captura en el DISPOSITIVO en el momento del tap.
 *    Si el dispositivo estuvo offline 2 horas y luego synca, el servidor
 *    recibe el tiempo REAL en que ocurrió el evento.
 * 3. Cada evento tiene un UUID propio → no hay conflictos en el sync.
 * 4. `syncedAt: undefined` = pendiente de sync. El syncService lo enviará.
 */

import { v4 as uuidv4 } from "uuid";
import { getLocalDB, LocalRegistroTiempo } from "@/lib/db/local";

// ─── Device ID (fingerprint simple guardado en localStorage) ─────────────────

let _deviceId: string | null = null;

export function getDeviceId(): string {
  if (typeof window === "undefined") return "server";
  if (!_deviceId) {
    const stored = localStorage.getItem("rrhh_device_id");
    if (stored) {
      _deviceId = stored;
    } else {
      _deviceId = `dev_${uuidv4()}`;
      localStorage.setItem("rrhh_device_id", _deviceId);
    }
  }
  return _deviceId;
}

// ─── Parámetros para cualquier evento de tiempo ──────────────────────────────

export interface ClockParams {
  restaurantId: string;
  empleadoId: string;
  departamentoId: string; // El centro de costo / sucursal donde trabaja HOY
  rolId: string;
  tarifaPagoId: string;
  observaciones?: string;
}

// ─── Función interna — crear el evento y guardarlo localmente ─────────────────

async function registrarEvento(
  tipo: LocalRegistroTiempo["tipo"],
  params: ClockParams
): Promise<LocalRegistroTiempo> {
  const db = getLocalDB();
  const now = Date.now(); // ← Tiempo real del dispositivo

  const registro: LocalRegistroTiempo = {
    id: uuidv4(),                                   // UUID único local — sin coordinación
    restaurantId: params.restaurantId,
    empleadoId: params.empleadoId,
    departamentoId: params.departamentoId,
    rolId: params.rolId,
    tarifaPagoId: params.tarifaPagoId,
    tipo,
    timestamp: now,                                  // ← Capturado AHORA en el dispositivo
    timestampISO: new Date(now).toISOString(),        // Auditoría — ISO string original
    deviceId: getDeviceId(),
    observaciones: params.observaciones,
    createdAt: now,
    updatedAt: now,
    syncedAt: undefined,                             // undefined = pendiente de sync
  };

  await db.registrosTiempo.add(registro);
  return registro;
}

// ─── API pública ──────────────────────────────────────────────────────────────

/** Entrada al turno */
export const clockIn = (p: ClockParams) => registrarEvento("ENTRADA", p);

/** Salida del turno */
export const clockOut = (p: ClockParams) => registrarEvento("SALIDA", p);

/** Inicio de descanso */
export const startBreak = (p: ClockParams) => registrarEvento("INICIO_DESCANSO", p);

/** Fin de descanso */
export const endBreak = (p: ClockParams) => registrarEvento("FIN_DESCANSO", p);

// ─── Estado actual del empleado (para la UI del POS) ─────────────────────────

export type EstadoTurno = "SIN_TURNO" | "TRABAJANDO" | "EN_DESCANSO" | "FUERA";

export interface EstadoTurnoResult {
  estado: EstadoTurno;
  horasHoy: number;       // Horas trabajadas hoy (incluye el tiempo actual si está en turno)
  entradaActual?: number; // Timestamp de la última entrada sin salida
  ultimoEvento?: LocalRegistroTiempo;
}

export async function getEstadoTurnoLocal(
  restaurantId: string,
  empleadoId: string
): Promise<EstadoTurnoResult> {
  const db = getLocalDB();

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  const registros = await db.registrosTiempo
    .where("[restaurantId+empleadoId]")
    .equals([restaurantId, empleadoId])
    .filter((r) => r.timestamp >= hoy.getTime() && !r.deletedAt)
    .sortBy("timestamp");

  if (registros.length === 0) {
    return { estado: "SIN_TURNO", horasHoy: 0 };
  }

  const estadoMap: Record<string, EstadoTurno> = {
    ENTRADA: "TRABAJANDO",
    SALIDA: "FUERA",
    INICIO_DESCANSO: "EN_DESCANSO",
    FIN_DESCANSO: "TRABAJANDO",
  };

  // Calcular horas acumuladas hoy
  let msTrabajados = 0;
  let entradaActual: number | undefined;

  for (const reg of registros) {
    if (reg.tipo === "ENTRADA") {
      entradaActual = reg.timestamp;
    } else if (reg.tipo === "SALIDA" && entradaActual) {
      msTrabajados += reg.timestamp - entradaActual;
      entradaActual = undefined;
    }
  }

  const ultimo = registros[registros.length - 1];
  const estadoActual = estadoMap[ultimo.tipo] ?? "FUERA";

  // Si está trabajando, sumar el tiempo desde la última entrada hasta ahora
  if (estadoActual === "TRABAJANDO" && entradaActual) {
    msTrabajados += Date.now() - entradaActual;
  }

  return {
    estado: estadoActual,
    horasHoy: parseFloat((msTrabajados / 3_600_000).toFixed(2)),
    entradaActual: estadoActual === "TRABAJANDO" ? entradaActual : undefined,
    ultimoEvento: ultimo,
  };
}

// ─── Obtener registros del día para un empleado ───────────────────────────────

export async function getRegistrosHoyLocal(
  restaurantId: string,
  empleadoId: string
): Promise<LocalRegistroTiempo[]> {
  const db = getLocalDB();
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  return db.registrosTiempo
    .where("[restaurantId+empleadoId]")
    .equals([restaurantId, empleadoId])
    .filter((r) => r.timestamp >= hoy.getTime() && !r.deletedAt)
    .sortBy("timestamp");
}

// ─── Calcular horas trabajadas en un rango desde IndexedDB ───────────────────
// (Útil para mostrar el resumen semanal en el POS sin necesitar server)

export interface ResumenHoras {
  empleadoId: string;
  horasBrutas: number;
  horasDescanso: number;
  horasNetas: number;
}

export async function calcularHorasLocales(
  restaurantId: string,
  empleadoId: string,
  desde: number,
  hasta: number
): Promise<ResumenHoras> {
  const db = getLocalDB();

  const registros = await db.registrosTiempo
    .where("[restaurantId+empleadoId]")
    .equals([restaurantId, empleadoId])
    .filter(
      (r) =>
        r.timestamp >= desde &&
        r.timestamp <= hasta &&
        !r.deletedAt
    )
    .sortBy("timestamp");

  let msBrutos = 0;
  let msDescanso = 0;
  let entradaActual: number | undefined;
  let inicioDescanso: number | undefined;

  for (const reg of registros) {
    switch (reg.tipo) {
      case "ENTRADA":
        entradaActual = reg.timestamp;
        break;
      case "INICIO_DESCANSO":
        inicioDescanso = reg.timestamp;
        break;
      case "FIN_DESCANSO":
        if (inicioDescanso) {
          msDescanso += reg.timestamp - inicioDescanso;
          inicioDescanso = undefined;
        }
        break;
      case "SALIDA":
        if (entradaActual) {
          msBrutos += reg.timestamp - entradaActual;
          entradaActual = undefined;
        }
        break;
    }
  }

  const horasBrutas = msBrutos / 3_600_000;
  const horasDescanso = msDescanso / 3_600_000;

  return {
    empleadoId,
    horasBrutas: parseFloat(horasBrutas.toFixed(2)),
    horasDescanso: parseFloat(horasDescanso.toFixed(2)),
    horasNetas: parseFloat((horasBrutas - horasDescanso).toFixed(2)),
  };
}
