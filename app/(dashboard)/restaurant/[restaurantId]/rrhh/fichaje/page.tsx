"use client";

/**
 * Página de Fichaje (Clock-In / Clock-Out)
 *
 * 100% LOCAL-FIRST: los eventos se guardan en IndexedDB inmediatamente.
 * El sync al servidor ocurre en background vía el syncService existente.
 * Si no hay internet, el empleado puede igualmente fichar y los datos
 * llegarán al servidor cuando se recupere la conexión.
 *
 * Modos:
 *   - Admin: selector desplegable de empleado (comportamiento original)
 *   - Empleado (PIN): teclado numérico kiosk para auto-identificación
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { useParams } from "next/navigation";
import {
  clockIn,
  clockOut,
  startBreak,
  endBreak,
  getEstadoTurnoLocal,
  type EstadoTurno,
  type ClockParams,
} from "@/lib/rrhh/timeTracking";
import { useNetworkStatus } from "@/lib/sync/useNetworkStatus";

interface Empleado {
  id: string;
  nombre: string;
  apellido: string;
  activo: boolean;
  tarifas: { id: string; rolId: string; tipo: string; rol: { id: string; nombre: string } }[];
}

interface Departamento {
  id: string;
  nombre: string;
}

interface PinEmpleado {
  id: string;
  nombre: string;
  apellido: string;
  puesto: string | null;
  tarifaId: string | null;
  rolId: string | null;
  rolNombre: string | null;
}

interface HorarioAsignado {
  id: string;
  nombre: string;
  color: string;
  horaEntrada: string;
  horaSalida: string;
  toleranciaMin: number;
  horasOrdinarias: number;
  dias: number[];
}

// Calcula si el empleado llegó tarde respecto a su horario de hoy
function calcTardanza(horarios: HorarioAsignado[], ahora: Date): {
  libre: boolean;
  horaEntrada: string;
  toleranciaMin: number;
  minutosRetraso: number;
  tarde: boolean;
} | null {
  const hoy = ahora.getDay();
  const horariosHoy = horarios.filter((h) => h.dias.includes(hoy));
  if (horariosHoy.length === 0) return null; // día libre

  // El horario más temprano de hoy
  const horario = horariosHoy.reduce((min, h) =>
    h.horaEntrada < min.horaEntrada ? h : min
  );

  const [hh, mm] = horario.horaEntrada.split(":").map(Number);
  const entradaMin = hh * 60 + mm;
  const ahoraMin = ahora.getHours() * 60 + ahora.getMinutes();
  const diferencia = ahoraMin - entradaMin;

  return {
    libre: false,
    horaEntrada: horario.horaEntrada,
    toleranciaMin: horario.toleranciaMin,
    minutosRetraso: diferencia,
    tarde: diferencia > horario.toleranciaMin,
  };
}

const estadoConfig: Record<
  EstadoTurno,
  { label: string; color: string; bg: string; icon: string }
> = {
  SIN_TURNO: {
    label: "Sin turno activo",
    color: "text-gray-400",
    bg: "border-gray-700",
    icon: "⏸️",
  },
  TRABAJANDO: {
    label: "Trabajando",
    color: "text-green-400",
    bg: "border-green-500/30",
    icon: "🟢",
  },
  EN_DESCANSO: {
    label: "En descanso",
    color: "text-yellow-400",
    bg: "border-yellow-500/30",
    icon: "☕",
  },
  FUERA: {
    label: "Fuera del turno",
    color: "text-gray-500",
    bg: "border-gray-700",
    icon: "⬛",
  },
};

// ── PIN Keypad ────────────────────────────────────────────────────────────────

function PinKeypad({
  onConfirm,
  loading,
  error,
}: {
  onConfirm: (pin: string) => void;
  loading: boolean;
  error: string;
}) {
  const [digits, setDigits] = useState("");

  const press = (d: string) => {
    if (digits.length >= 6) return;
    setDigits((p) => p + d);
  };
  const backspace = () => setDigits((p) => p.slice(0, -1));
  const confirm = () => {
    if (digits.length >= 4) onConfirm(digits);
  };

  // Reset digits on error
  useEffect(() => {
    if (error) {
      const t = setTimeout(() => setDigits(""), 2000);
      return () => clearTimeout(t);
    }
  }, [error]);

  const KEYS = ["1","2","3","4","5","6","7","8","9","←","0","✓"];

  return (
    <div className="flex flex-col items-center gap-6">
      {/* PIN dots */}
      <div className="flex gap-3">
        {Array.from({ length: Math.max(4, digits.length) }).map((_, i) => (
          <div
            key={i}
            className={`w-4 h-4 rounded-full border-2 transition-all ${
              i < digits.length
                ? "bg-orange-500 border-orange-500"
                : "bg-transparent border-gray-600"
            }`}
          />
        ))}
      </div>

      {error && (
        <p className="text-red-400 text-sm font-medium animate-pulse">{error}</p>
      )}

      {/* Keypad grid */}
      <div className="grid grid-cols-3 gap-3 w-full max-w-xs">
        {KEYS.map((key) => {
          const isBackspace = key === "←";
          const isConfirm = key === "✓";
          return (
            <button
              key={key}
              onClick={() => {
                if (isBackspace) backspace();
                else if (isConfirm) confirm();
                else press(key);
              }}
              disabled={loading || (isConfirm && digits.length < 4)}
              className={`h-16 rounded-2xl text-xl font-bold transition-all select-none ${
                isConfirm
                  ? "bg-green-600 hover:bg-green-500 text-white disabled:opacity-30"
                  : isBackspace
                  ? "bg-gray-700 hover:bg-gray-600 text-gray-300"
                  : "bg-gray-800 hover:bg-gray-700 active:scale-95 text-white border border-gray-700"
              }`}
            >
              {loading && isConfirm ? "…" : key}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function FichajePage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const isOnline = useNetworkStatus();

  // Mode: "admin" = dropdown selector, "pin" = kiosk PIN keypad
  const [mode, setMode] = useState<"admin" | "pin">("admin");

  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [departamentos, setDepartamentos] = useState<Departamento[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Admin mode selection
  const [empleadoId, setEmpleadoId] = useState("");
  const [departamentoId, setDepartamentoId] = useState("");
  const [tarifaId, setTarifaId] = useState("");
  const [rolId, setRolId] = useState("");

  // PIN mode state
  const [pinLoading, setPinLoading] = useState(false);
  const [pinError, setPinError] = useState("");
  const [pinEmpleado, setPinEmpleado] = useState<PinEmpleado | null>(null);
  const [pinDepartamentoId, setPinDepartamentoId] = useState("");
  const autoResetRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Horario del empleado activo
  const [horariosEmpleado, setHorariosEmpleado] = useState<HorarioAsignado[]>([]);
  const [tardanza, setTardanza] = useState<ReturnType<typeof calcTardanza>>(null);

  // Estado del turno del empleado seleccionado
  const [estadoTurno, setEstadoTurno] = useState<EstadoTurno>("SIN_TURNO");
  const [horasHoy, setHorasHoy] = useState(0);
  const [working, setWorking] = useState(false);

  // Reloj en tiempo real
  const [ahora, setAhora] = useState(new Date());
  useEffect(() => {
    const interval = setInterval(() => setAhora(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [empRes, deptRes] = await Promise.all([
        fetch(`/api/restaurants/${restaurantId}/rrhh/empleados`),
        fetch(`/api/restaurants/${restaurantId}/departamentos`),
      ]);
      if (empRes.ok) setEmpleados(await empRes.json());
      if (deptRes.ok) setDepartamentos(await deptRes.json());
    } catch {
      setError("Sin conexión — modo offline activo");
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  const fetchHorariosEmpleado = useCallback(async (empId: string) => {
    try {
      const res = await fetch(`/api/restaurants/${restaurantId}/rrhh/horarios`);
      if (!res.ok) return;
      const todos: (HorarioAsignado & { asignaciones: { empleadoId: string; hasta: string | null }[] })[] = await res.json();
      const mios = todos.filter((h) =>
        h.asignaciones.some((a) => a.empleadoId === empId && !a.hasta)
      );
      setHorariosEmpleado(mios);
      setTardanza(calcTardanza(mios, new Date()));
    } catch {
      // offline, skip
    }
  }, [restaurantId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Actualizar estado del turno cuando cambia el empleado seleccionado (admin mode)
  useEffect(() => {
    if (!empleadoId) {
      setEstadoTurno("SIN_TURNO");
      setHorasHoy(0);
      setHorariosEmpleado([]);
      setTardanza(null);
      return;
    }

    (async () => {
      const resultado = await getEstadoTurnoLocal(restaurantId, empleadoId);
      setEstadoTurno(resultado.estado);
      setHorasHoy(resultado.horasHoy);
    })();
    fetchHorariosEmpleado(empleadoId);
  }, [restaurantId, empleadoId, fetchHorariosEmpleado]);

  // Auto-seleccionar tarifa y rol cuando cambia el empleado (admin mode)
  useEffect(() => {
    if (!empleadoId) return;
    const emp = empleados.find((e) => e.id === empleadoId);
    const tarifa = emp?.tarifas?.[0];
    if (tarifa) {
      setTarifaId(tarifa.id);
      setRolId(tarifa.rolId);
    }
  }, [empleadoId, empleados]);

  // Actualizar estado de turno cuando se identifica un empleado con PIN
  useEffect(() => {
    if (!pinEmpleado) {
      setEstadoTurno("SIN_TURNO");
      setHorasHoy(0);
      setHorariosEmpleado([]);
      setTardanza(null);
      return;
    }
    (async () => {
      const resultado = await getEstadoTurnoLocal(restaurantId, pinEmpleado.id);
      setEstadoTurno(resultado.estado);
      setHorasHoy(resultado.horasHoy);
    })();
    fetchHorariosEmpleado(pinEmpleado.id);
  }, [restaurantId, pinEmpleado, fetchHorariosEmpleado]);

  // Auto-reset PIN mode after 30 seconds of inactivity
  const scheduleAutoReset = useCallback(() => {
    if (autoResetRef.current) clearTimeout(autoResetRef.current);
    autoResetRef.current = setTimeout(() => {
      setPinEmpleado(null);
      setPinDepartamentoId("");
      setPinError("");
      setEstadoTurno("SIN_TURNO");
      setHorasHoy(0);
    }, 30000);
  }, []);

  useEffect(() => {
    return () => {
      if (autoResetRef.current) clearTimeout(autoResetRef.current);
    };
  }, []);

  // ── PIN verification ───────────────────────────────────────────────────────

  const handlePinConfirm = async (pin: string) => {
    setPinLoading(true);
    setPinError("");
    try {
      const res = await fetch(`/api/restaurants/${restaurantId}/rrhh/empleados/pin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      if (res.ok) {
        const emp = await res.json();
        setPinEmpleado(emp);
        scheduleAutoReset();
      } else {
        const data = await res.json();
        setPinError(data.error ?? "PIN incorrecto");
      }
    } catch {
      setPinError("Error de conexión");
    } finally {
      setPinLoading(false);
    }
  };

  const resetPinMode = () => {
    if (autoResetRef.current) clearTimeout(autoResetRef.current);
    setPinEmpleado(null);
    setPinDepartamentoId("");
    setPinError("");
    setEstadoTurno("SIN_TURNO");
    setHorasHoy(0);
    setSuccess("");
    setError("");
  };

  // ── Clock actions ──────────────────────────────────────────────────────────

  const getAdminParams = (): ClockParams => ({
    restaurantId,
    empleadoId,
    departamentoId,
    rolId,
    tarifaPagoId: tarifaId,
  });

  const getPinParams = (): ClockParams | null => {
    if (!pinEmpleado || !pinDepartamentoId || !pinEmpleado.tarifaId || !pinEmpleado.rolId) return null;
    return {
      restaurantId,
      empleadoId: pinEmpleado.id,
      departamentoId: pinDepartamentoId,
      rolId: pinEmpleado.rolId,
      tarifaPagoId: pinEmpleado.tarifaId,
    };
  };

  const mostrarExito = (msg: string) => {
    setSuccess(msg);
    setTimeout(() => setSuccess(""), 3000);
  };

  const handleAccion = async (
    accion: "entrada" | "salida" | "inicio_descanso" | "fin_descanso"
  ) => {
    const p = mode === "pin" ? getPinParams() : getAdminParams();

    if (mode === "admin" && (!empleadoId || !departamentoId || !tarifaId)) {
      setError("Selecciona empleado, departamento y tarifa");
      return;
    }
    if (mode === "pin" && !p) {
      setError("Selecciona un departamento primero");
      return;
    }
    if (!p) return;

    setWorking(true);
    setError("");
    try {
      switch (accion) {
        case "entrada": {
          await clockIn(p);
          setEstadoTurno("TRABAJANDO");
          const t = calcTardanza(horariosEmpleado, new Date());
          if (t && !t.libre && t.tarde) {
            mostrarExito(`⚠️ Entrada registrada — ${t.minutosRetraso} min tarde (límite ${t.toleranciaMin} min)`);
          } else if (t && !t.libre && !t.tarde) {
            mostrarExito(`✅ Entrada registrada a tiempo (horario: ${t.horaEntrada})`);
          } else {
            mostrarExito("✅ Entrada registrada localmente");
          }
          break;
        }
        case "salida":
          await clockOut(p);
          setEstadoTurno("FUERA");
          mostrarExito("✅ Salida registrada localmente");
          break;
        case "inicio_descanso":
          await startBreak(p);
          setEstadoTurno("EN_DESCANSO");
          mostrarExito("☕ Descanso iniciado");
          break;
        case "fin_descanso":
          await endBreak(p);
          setEstadoTurno("TRABAJANDO");
          mostrarExito("▶️ Descanso terminado");
          break;
      }
      // Refrescar horas
      const res = await getEstadoTurnoLocal(restaurantId, p.empleadoId);
      setHorasHoy(res.horasHoy);

      if (mode === "pin") {
        scheduleAutoReset();
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al registrar");
    } finally {
      setWorking(false);
    }
  };

  const config = estadoConfig[estadoTurno];
  const adminEmpleado = empleados.find((e) => e.id === empleadoId);
  const activeEmpleadoName = mode === "pin"
    ? (pinEmpleado ? `${pinEmpleado.nombre} ${pinEmpleado.apellido}` : null)
    : (adminEmpleado ? `${adminEmpleado.nombre} ${adminEmpleado.apellido}` : null);

  // Determine if action buttons should be shown
  const showActionButtons = mode === "admin"
    ? (!!empleadoId && !!departamentoId && !!tarifaId)
    : (!!pinEmpleado && !!pinDepartamentoId && !!pinEmpleado.tarifaId);

  return (
    <div className="p-6 space-y-6 max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-white">Fichaje</h2>
          <p className="text-xs text-gray-500">
            {ahora.toLocaleDateString("es", {
              weekday: "long",
              day: "2-digit",
              month: "long",
            })}
          </p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-mono font-bold text-white">
            {ahora.toLocaleTimeString("es")}
          </p>
          <p className={`text-xs font-medium ${isOnline ? "text-green-400" : "text-yellow-400"}`}>
            {isOnline ? "● Online" : "◐ Offline — guardando localmente"}
          </p>
        </div>
      </div>

      {/* Mode toggle */}
      <div className="flex p-1 bg-gray-900 border border-gray-800 rounded-xl gap-1">
        <button
          onClick={() => { setMode("admin"); resetPinMode(); }}
          className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
            mode === "admin"
              ? "bg-gray-700 text-white"
              : "text-gray-500 hover:text-gray-300"
          }`}
        >
          👨‍💼 Modo Admin
        </button>
        <button
          onClick={() => { setMode("pin"); setEmpleadoId(""); setDepartamentoId(""); }}
          className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
            mode === "pin"
              ? "bg-gray-700 text-white"
              : "text-gray-500 hover:text-gray-300"
          }`}
        >
          🔢 Modo Empleado (PIN)
        </button>
      </div>

      {/* Mensajes */}
      {error && (
        <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {error}
        </div>
      )}
      {success && (
        <div className="px-4 py-3 rounded-xl bg-green-500/10 border border-green-500/20 text-green-400 text-sm">
          {success}
        </div>
      )}

      {/* ── ADMIN MODE ────────────────────────────────────────────────────────── */}
      {mode === "admin" && (
        <>
          {/* Selector de empleado */}
          <div className="p-5 rounded-2xl bg-gray-900 border border-gray-800 space-y-4">
            <p className="text-sm font-medium text-gray-300">1. Selecciona tu empleado</p>
            <select
              className="w-full px-3 py-2.5 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-orange-500"
              value={empleadoId}
              onChange={(e) => setEmpleadoId(e.target.value)}
              disabled={loading}
            >
              <option value="">— Selecciona un empleado —</option>
              {empleados
                .filter((e) => e.activo)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nombre} {e.apellido}
                  </option>
                ))}
            </select>

            <div>
              <p className="text-sm font-medium text-gray-300 mb-2">
                2. Selecciona el departamento / sucursal
              </p>
              <select
                className="w-full px-3 py-2.5 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-orange-500"
                value={departamentoId}
                onChange={(e) => setDepartamentoId(e.target.value)}
                disabled={loading}
              >
                <option value="">— Selecciona un departamento —</option>
                {departamentos.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nombre}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </>
      )}

      {/* ── PIN MODE ──────────────────────────────────────────────────────────── */}
      {mode === "pin" && (
        <>
          {!pinEmpleado ? (
            /* PIN entry screen */
            <div className="p-6 rounded-2xl bg-gray-900 border border-gray-800 space-y-6">
              <div className="text-center">
                <p className="text-lg font-semibold text-white">Ingresa tu PIN</p>
                <p className="text-sm text-gray-500 mt-1">4 a 6 dígitos</p>
              </div>
              <PinKeypad
                onConfirm={handlePinConfirm}
                loading={pinLoading}
                error={pinError}
              />
            </div>
          ) : (
            /* Employee identified — show department selector */
            <div className="p-5 rounded-2xl bg-gray-900 border border-gray-800 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-400">Bienvenido,</p>
                  <p className="text-lg font-bold text-white">{pinEmpleado.nombre} {pinEmpleado.apellido}</p>
                  {pinEmpleado.puesto && (
                    <p className="text-xs text-orange-400">{pinEmpleado.puesto}</p>
                  )}
                  {pinEmpleado.rolNombre && (
                    <p className="text-xs text-gray-500">{pinEmpleado.rolNombre}</p>
                  )}
                </div>
                <button
                  onClick={resetPinMode}
                  className="text-xs text-gray-500 hover:text-gray-300 underline"
                >
                  Cambiar
                </button>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-300 block mb-2">
                  Selecciona el departamento
                </label>
                <select
                  className="w-full px-3 py-2.5 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-orange-500"
                  value={pinDepartamentoId}
                  onChange={(e) => { setPinDepartamentoId(e.target.value); scheduleAutoReset(); }}
                  disabled={loading}
                >
                  <option value="">— Selecciona un departamento —</option>
                  {departamentos.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nombre}
                    </option>
                  ))}
                </select>
              </div>

              {!pinEmpleado.tarifaId && (
                <p className="text-xs text-yellow-400 bg-yellow-900/20 border border-yellow-700/30 px-3 py-2 rounded-lg">
                  Este empleado no tiene tarifa de pago activa. Contacta al administrador.
                </p>
              )}
            </div>
          )}
        </>
      )}

      {/* Horario del día */}
      {(mode === "admin" ? !!empleadoId : !!pinEmpleado) && horariosEmpleado.length > 0 && (() => {
        const hoy = new Date().getDay();
        const horariosHoy = horariosEmpleado.filter((h) => h.dias.includes(hoy));
        if (horariosHoy.length === 0) return (
          <div className="px-4 py-3 rounded-xl bg-gray-800/60 border border-gray-700 flex items-center gap-2 text-sm text-gray-500">
            <span>📅</span>
            <span>Hoy es día de descanso según el horario asignado</span>
          </div>
        );
        return (
          <div className={`px-4 py-3 rounded-xl border flex items-center gap-3 ${
            tardanza?.tarde
              ? "bg-red-900/20 border-red-800/50"
              : "bg-gray-800/60 border-gray-700"
          }`}>
            <div className="flex-1 space-y-1">
              {horariosHoy.map((h) => (
                <div key={h.id} className="flex items-center gap-2 text-sm">
                  <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: h.color }} />
                  <span className="text-gray-400">{h.nombre}:</span>
                  <span className="text-white font-medium">{h.horaEntrada} → {h.horaSalida}</span>
                  <span className="text-gray-600 text-xs ml-auto">tol. {h.toleranciaMin}min</span>
                </div>
              ))}
            </div>
            {tardanza && !tardanza.libre && (
              <div className={`text-xs font-semibold px-2.5 py-1 rounded-lg flex-shrink-0 ${
                tardanza.tarde
                  ? "bg-red-800/60 text-red-300"
                  : tardanza.minutosRetraso > -15
                  ? "bg-emerald-800/60 text-emerald-300"
                  : "bg-gray-700 text-gray-400"
              }`}>
                {tardanza.tarde
                  ? `⚠️ ${tardanza.minutosRetraso}min tarde`
                  : tardanza.minutosRetraso >= 0
                  ? "✅ A tiempo"
                  : `⏰ En ${Math.abs(tardanza.minutosRetraso)}min`}
              </div>
            )}
          </div>
        );
      })()}

      {/* Estado del turno */}
      {(mode === "admin" ? !!empleadoId : !!pinEmpleado) && (
        <div className={`p-5 rounded-2xl bg-gray-900 border ${config.bg} text-center space-y-2`}>
          <p className="text-3xl">{config.icon}</p>
          <p className={`text-lg font-bold ${config.color}`}>{config.label}</p>
          {activeEmpleadoName && (
            <p className="text-sm text-gray-400">{activeEmpleadoName}</p>
          )}
          {estadoTurno !== "SIN_TURNO" && estadoTurno !== "FUERA" && (
            <p className="text-2xl font-mono font-bold text-white">
              {horasHoy.toFixed(2)}h
              <span className="text-sm text-gray-500 font-normal ml-1">hoy</span>
            </p>
          )}
        </div>
      )}

      {/* Botones de acción */}
      {showActionButtons && (
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => handleAccion("entrada")}
            disabled={working || estadoTurno === "TRABAJANDO" || estadoTurno === "EN_DESCANSO"}
            className="py-4 rounded-2xl bg-green-600 hover:bg-green-500 disabled:opacity-30 disabled:cursor-not-allowed text-white font-semibold text-sm transition-colors"
          >
            ▶️ Entrada
          </button>
          <button
            onClick={() => handleAccion("salida")}
            disabled={working || estadoTurno === "SIN_TURNO" || estadoTurno === "FUERA"}
            className="py-4 rounded-2xl bg-red-600 hover:bg-red-500 disabled:opacity-30 disabled:cursor-not-allowed text-white font-semibold text-sm transition-colors"
          >
            ⏹️ Salida
          </button>
          <button
            onClick={() => handleAccion("inicio_descanso")}
            disabled={working || estadoTurno !== "TRABAJANDO"}
            className="py-4 rounded-2xl bg-yellow-600 hover:bg-yellow-500 disabled:opacity-30 disabled:cursor-not-allowed text-white font-semibold text-sm transition-colors"
          >
            ☕ Inicio descanso
          </button>
          <button
            onClick={() => handleAccion("fin_descanso")}
            disabled={working || estadoTurno !== "EN_DESCANSO"}
            className="py-4 rounded-2xl bg-blue-600 hover:bg-blue-500 disabled:opacity-30 disabled:cursor-not-allowed text-white font-semibold text-sm transition-colors"
          >
            ▶️ Fin descanso
          </button>
        </div>
      )}

      {/* Indicador offline */}
      {!isOnline && (
        <div className="px-4 py-3 rounded-xl bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 text-xs">
          <strong>Modo offline activo.</strong> Los fichajes se están guardando en este
          dispositivo. Se sincronizarán automáticamente cuando recuperes internet.
          Los timestamps quedan registrados con la hora exacta del evento.
        </div>
      )}
    </div>
  );
}
