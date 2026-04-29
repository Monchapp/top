"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";

interface Empleado {
  id: string;
  nombre: string;
  apellido: string;
  puesto: string | null;
  pin: string | null;
}

export default function AperturaCajaPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const router = useRouter();

  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [loadingEmpleados, setLoadingEmpleados] = useState(true);

  const [responsableId, setResponsableId] = useState("");
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState("");
  const [montoInicial, setMontoInicial] = useState("");
  const [notas, setNotas] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/restaurants/${restaurantId}/rrhh/empleados`)
      .then((r) => r.json())
      .then((data) => {
        setEmpleados(Array.isArray(data) ? data.filter((e: Empleado & { deletedAt?: string }) => !e.deletedAt) : []);
        setLoadingEmpleados(false);
      });
  }, [restaurantId]);

  const empleadoSeleccionado = empleados.find((e) => e.id === responsableId);

  function verificarPin(): boolean {
    if (!empleadoSeleccionado) return false;
    if (!empleadoSeleccionado.pin) return true; // sin PIN configurado, se permite
    if (empleadoSeleccionado.pin !== pin) {
      setPinError("PIN incorrecto");
      return false;
    }
    setPinError("");
    return true;
  }

  async function handleAbrir() {
    if (!responsableId) {
      setError("Selecciona un responsable");
      return;
    }
    if (!montoInicial || parseFloat(montoInicial) < 0) {
      setError("Ingresa un monto inicial válido");
      return;
    }
    if (!verificarPin()) return;

    setLoading(true);
    setError("");

    const res = await fetch(`/api/restaurants/${restaurantId}/caja`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        responsableId,
        montoInicial: parseFloat(montoInicial),
        notasApertura: notas.trim() || null,
      }),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "Error al abrir caja");
      setLoading(false);
      return;
    }

    router.push(`/restaurant/${restaurantId}/caja`);
  }

  return (
    <div className="p-6 max-w-md mx-auto">
      <div className="mb-6">
        <button
          onClick={() => router.back()}
          className="text-gray-500 hover:text-gray-300 text-sm mb-4 flex items-center gap-1 transition-colors"
        >
          ← Volver
        </button>
        <h2 className="text-xl font-bold text-white">Apertura de Caja</h2>
        <p className="text-gray-500 text-sm mt-1">
          {new Date().toLocaleDateString("es", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </p>
      </div>

      <div className="rounded-2xl bg-gray-900 border border-gray-800 overflow-hidden">
        {/* Banner */}
        <div className="flex items-center justify-center py-8 bg-gradient-to-br from-emerald-950/80 to-gray-900 border-b border-gray-800">
          <div className="text-center">
            <div className="text-5xl mb-2">🟢</div>
            <p className="text-emerald-400 font-semibold">Abrir nueva sesión de caja</p>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {/* Responsable (empleado del sistema) */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">
              Responsable <span className="text-red-400">*</span>
            </label>
            {loadingEmpleados ? (
              <div className="h-10 rounded-xl bg-gray-800 animate-pulse" />
            ) : empleados.length === 0 ? (
              <div className="px-4 py-3 rounded-xl bg-amber-900/30 border border-amber-800 text-amber-300 text-sm">
                No hay empleados registrados.{" "}
                <button
                  onClick={() => router.push(`/restaurant/${restaurantId}/rrhh/empleados`)}
                  className="underline"
                >
                  Crear empleado
                </button>
              </div>
            ) : (
              <select
                value={responsableId}
                onChange={(e) => { setResponsableId(e.target.value); setPin(""); setPinError(""); }}
                className="w-full px-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white text-sm outline-none focus:border-emerald-500 transition-colors appearance-none"
              >
                <option value="">— Selecciona un empleado —</option>
                {empleados.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nombre} {e.apellido}{e.puesto ? ` · ${e.puesto}` : ""}
                  </option>
                ))}
              </select>
            )}
            <p className="text-xs text-gray-600 mt-1">
              Solo empleados registrados en el sistema pueden abrir caja
            </p>
          </div>

          {/* PIN del empleado */}
          {empleadoSeleccionado && (
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                PIN del responsable
                {empleadoSeleccionado.pin ? (
                  <span className="text-red-400"> *</span>
                ) : (
                  <span className="text-gray-600 text-xs ml-2">(sin PIN configurado)</span>
                )}
              </label>
              <div className="flex gap-2">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <div
                    key={i}
                    className={`flex-1 h-3 rounded-full transition-colors ${
                      i < pin.length ? "bg-emerald-500" : "bg-gray-700"
                    }`}
                  />
                ))}
              </div>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                placeholder={empleadoSeleccionado.pin ? "Ingresa tu PIN" : "Sin PIN requerido"}
                value={pin}
                onChange={(e) => { setPin(e.target.value.replace(/\D/g, "")); setPinError(""); }}
                disabled={!empleadoSeleccionado.pin}
                className="mt-2 w-full px-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white text-sm text-center tracking-[0.4em] outline-none focus:border-emerald-500 transition-colors disabled:opacity-40"
              />
              {pinError && (
                <p className="text-red-400 text-xs mt-1">{pinError}</p>
              )}
            </div>
          )}

          {/* Monto inicial */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">
              Monto inicial en caja <span className="text-red-400">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-medium">₡</span>
              <input
                type="number"
                min="0"
                placeholder="0"
                value={montoInicial}
                onChange={(e) => setMontoInicial(e.target.value)}
                className="w-full pl-7 pr-4 py-3 rounded-xl bg-gray-800 border border-gray-700 text-white text-lg font-semibold outline-none focus:border-emerald-500 transition-colors"
              />
            </div>
            <p className="text-xs text-gray-600 mt-1">
              Efectivo físico en caja al inicio del turno
            </p>
          </div>

          {/* Notas */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">Notas</label>
            <textarea
              placeholder="Observaciones al abrir (opcional)"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              rows={2}
              className="w-full px-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white text-sm outline-none focus:border-emerald-500 transition-colors resize-none"
            />
          </div>

          {error && (
            <div className="px-4 py-3 rounded-xl bg-red-900/40 border border-red-800 text-red-300 text-sm">
              {error}
            </div>
          )}

          <div className="flex gap-3 pt-1">
            <button
              onClick={() => router.back()}
              className="flex-1 py-3 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 font-medium text-sm transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={handleAbrir}
              disabled={loading || !responsableId || !montoInicial || empleados.length === 0}
              className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold text-sm transition-all shadow-lg shadow-emerald-900/30"
            >
              {loading ? "Abriendo..." : "Abrir Caja"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
