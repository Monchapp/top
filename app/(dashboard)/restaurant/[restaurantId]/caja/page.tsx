"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";

interface Movimiento {
  id: string;
  tipo: "ENTRADA" | "SALIDA";
  monto: number;
  descripcion: string | null;
  createdAt: string;
}

interface SesionCaja {
  id: string;
  fechaApertura: string;
  fechaCierre: string | null;
  montoInicial: number;
  responsable: { nombre: string; apellido: string; puesto: string | null } | null;
  estado: "ABIERTA" | "CERRADA";
  totalVentas: number | null;
  totalVentasEfectivo: number | null;
  totalVentasTarjeta: number | null;
  totalVentasSinpe: number | null;
  montoContado: number | null;
  diferencia: number | null;
  movimientos: Movimiento[];
}

function fmt(n: number) {
  return n.toLocaleString("es", { style: "currency", currency: "CRC", maximumFractionDigits: 0 });
}

function fmtHora(d: string) {
  return new Date(d).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
}

function fmtFecha(d: string) {
  return new Date(d).toLocaleDateString("es", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

export default function CajaPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const router = useRouter();
  const [cajaAbierta, setCajaAbierta] = useState<SesionCaja | null>(null);
  const [historial, setHistorial] = useState<SesionCaja[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [abiertas, cerradas] = await Promise.all([
      fetch(`/api/restaurants/${restaurantId}/caja?estado=ABIERTA&limite=1`).then((r) => r.json()),
      fetch(`/api/restaurants/${restaurantId}/caja?estado=CERRADA&limite=10`).then((r) => r.json()),
    ]);
    setCajaAbierta(Array.isArray(abiertas) && abiertas.length > 0 ? abiertas[0] : null);
    setHistorial(Array.isArray(cerradas) ? cerradas : []);
    setLoading(false);
  }, [restaurantId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  if (loading) {
    return (
      <div className="p-6 space-y-4">
        <div className="h-10 w-48 bg-gray-800 rounded-xl animate-pulse" />
        <div className="h-48 bg-gray-800 rounded-2xl animate-pulse" />
        <div className="h-32 bg-gray-800 rounded-2xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white">Control de Caja</h2>
          <p className="text-sm text-gray-500 mt-0.5">Gestiona aperturas, cierres y movimientos</p>
        </div>
        {!cajaAbierta && (
          <button
            onClick={() => router.push(`/restaurant/${restaurantId}/caja/apertura`)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition-all shadow-lg shadow-emerald-900/30"
          >
            <span className="text-lg leading-none">⊕</span>
            Abrir Caja
          </button>
        )}
      </div>

      {/* Estado actual */}
      {cajaAbierta ? (
        <CajaAbiertaCard caja={cajaAbierta} restaurantId={restaurantId} onAction={fetchData} />
      ) : (
        <div className="rounded-2xl border border-dashed border-gray-700 bg-gray-900/50 p-10 text-center">
          <div className="text-5xl mb-3">🔒</div>
          <p className="text-gray-400 font-medium">No hay caja abierta</p>
          <p className="text-gray-600 text-sm mt-1">Abre una caja para registrar ventas y movimientos</p>
          <button
            onClick={() => router.push(`/restaurant/${restaurantId}/caja/apertura`)}
            className="mt-4 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition-all"
          >
            Abrir Caja Ahora
          </button>
        </div>
      )}

      {/* Historial */}
      {historial.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">Historial de cierres</h3>
          <div className="space-y-2">
            {historial.map((s) => (
              <button
                key={s.id}
                onClick={() => router.push(`/restaurant/${restaurantId}/caja/${s.id}`)}
                className="w-full p-4 rounded-xl bg-gray-900 border border-gray-800 hover:border-gray-700 transition-colors flex items-center justify-between gap-4 text-left"
              >
                <div>
                  <p className="text-white font-medium text-sm">{fmtFecha(s.fechaApertura)}</p>
                  <div className="flex gap-3 mt-0.5 text-xs text-gray-500">
                    <span>{fmtHora(s.fechaApertura)} → {s.fechaCierre ? fmtHora(s.fechaCierre) : "—"}</span>
                    {s.responsable && <span>· {s.responsable.nombre} {s.responsable.apellido}</span>}
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-white font-bold">{fmt(s.totalVentas ?? 0)}</p>
                  {s.diferencia !== null && (
                    <p className={`text-xs font-medium mt-0.5 ${s.diferencia >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                      {s.diferencia >= 0 ? "+" : ""}{fmt(s.diferencia)}
                    </p>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function CajaAbiertaCard({
  caja,
  restaurantId,
  onAction,
}: {
  caja: SesionCaja;
  restaurantId: string;
  onAction: () => void;
}) {
  const router = useRouter();
  const [showMovimiento, setShowMovimiento] = useState(false);
  const [tipoMov, setTipoMov] = useState<"ENTRADA" | "SALIDA">("ENTRADA");
  const [montoMov, setMontoMov] = useState("");
  const [descMov, setDescMov] = useState("");
  const [savingMov, setSavingMov] = useState(false);

  const totalEntradas = caja.movimientos.filter((m) => m.tipo === "ENTRADA").reduce((s, m) => s + m.monto, 0);
  const totalSalidas = caja.movimientos.filter((m) => m.tipo === "SALIDA").reduce((s, m) => s + m.monto, 0);

  async function registrarMovimiento() {
    if (!montoMov || parseFloat(montoMov) <= 0) return;
    setSavingMov(true);
    await fetch(`/api/restaurants/${restaurantId}/caja/${caja.id}/movimientos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tipo: tipoMov, monto: parseFloat(montoMov), descripcion: descMov }),
    });
    setMontoMov("");
    setDescMov("");
    setShowMovimiento(false);
    setSavingMov(false);
    onAction();
  }

  return (
    <div className="rounded-2xl border border-emerald-800/60 bg-gradient-to-br from-emerald-950/60 to-gray-900 overflow-hidden">
      {/* Banner estado */}
      <div className="flex items-center gap-2 px-5 py-3 bg-emerald-600/20 border-b border-emerald-800/40">
        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
        <span className="text-emerald-300 text-sm font-semibold">CAJA ABIERTA</span>
        <span className="text-emerald-600 text-xs ml-auto">desde {new Date(caja.fechaApertura).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}</span>
      </div>

      <div className="p-5 space-y-5">
        {/* Datos apertura */}
        <div className="flex items-start justify-between">
          <div>
            <p className="text-gray-400 text-xs">Monto inicial</p>
            <p className="text-2xl font-bold text-white mt-0.5">{fmt(caja.montoInicial)}</p>
            {caja.responsable && <p className="text-gray-500 text-xs mt-1">Responsable: {caja.responsable.nombre} {caja.responsable.apellido}</p>}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setShowMovimiento(!showMovimiento)}
              className="px-4 py-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-white text-sm font-medium transition-colors"
            >
              + Movimiento
            </button>
            <button
              onClick={() => router.push(`/restaurant/${restaurantId}/caja/${caja.id}`)}
              className="px-4 py-2 rounded-xl bg-red-700 hover:bg-red-600 text-white text-sm font-semibold transition-colors"
            >
              Cerrar Caja
            </button>
          </div>
        </div>

        {/* Form movimiento rápido */}
        {showMovimiento && (
          <div className="rounded-xl bg-gray-800/60 border border-gray-700 p-4 space-y-3">
            <p className="text-sm font-medium text-gray-300">Registrar movimiento</p>
            <div className="flex gap-2">
              {(["ENTRADA", "SALIDA"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTipoMov(t)}
                  className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-colors ${
                    tipoMov === t
                      ? t === "ENTRADA"
                        ? "bg-emerald-600 text-white"
                        : "bg-red-700 text-white"
                      : "bg-gray-700 text-gray-400"
                  }`}
                >
                  {t === "ENTRADA" ? "↓ Entrada" : "↑ Salida"}
                </button>
              ))}
            </div>
            <input
              type="number"
              placeholder="Monto"
              value={montoMov}
              onChange={(e) => setMontoMov(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-gray-900 border border-gray-700 text-white text-sm outline-none focus:border-orange-500"
            />
            <input
              type="text"
              placeholder="Descripción (opcional)"
              value={descMov}
              onChange={(e) => setDescMov(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-gray-900 border border-gray-700 text-white text-sm outline-none focus:border-orange-500"
            />
            <div className="flex gap-2">
              <button
                onClick={() => setShowMovimiento(false)}
                className="flex-1 py-2 rounded-lg bg-gray-700 text-gray-300 text-sm transition-colors hover:bg-gray-600"
              >
                Cancelar
              </button>
              <button
                onClick={registrarMovimiento}
                disabled={savingMov || !montoMov}
                className="flex-1 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
              >
                {savingMov ? "Guardando..." : "Registrar"}
              </button>
            </div>
          </div>
        )}

        {/* Resumen movimientos */}
        {caja.movimientos.length > 0 && (
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-emerald-900/30 border border-emerald-800/40">
              <p className="text-xs text-emerald-400">Entradas manuales</p>
              <p className="text-lg font-bold text-emerald-300 mt-0.5">{fmt(totalEntradas)}</p>
            </div>
            <div className="p-3 rounded-xl bg-red-900/30 border border-red-800/40">
              <p className="text-xs text-red-400">Salidas manuales</p>
              <p className="text-lg font-bold text-red-300 mt-0.5">{fmt(totalSalidas)}</p>
            </div>
          </div>
        )}

        {/* Lista movimientos */}
        {caja.movimientos.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs text-gray-500 uppercase tracking-wider">Movimientos del turno</p>
            {caja.movimientos.map((m) => (
              <div key={m.id} className="flex items-center justify-between text-sm py-1.5 border-b border-gray-800/50">
                <div className="flex items-center gap-2">
                  <span className={m.tipo === "ENTRADA" ? "text-emerald-400" : "text-red-400"}>
                    {m.tipo === "ENTRADA" ? "↓" : "↑"}
                  </span>
                  <span className="text-gray-300">{m.descripcion || m.tipo.toLowerCase()}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`font-semibold ${m.tipo === "ENTRADA" ? "text-emerald-400" : "text-red-400"}`}>
                    {m.tipo === "SALIDA" ? "-" : "+"}{fmt(m.monto)}
                  </span>
                  <span className="text-gray-600 text-xs">{new Date(m.createdAt).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
