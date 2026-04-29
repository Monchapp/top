"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";

interface Salon { id: string; nombre: string; orden: number }
interface Table {
  id: string; number: number; capacity: number; status: string;
  zone: string | null; salonId: string | null;
  forma: string; ancho: number; alto: number;
}

const STATUS_COLORS: Record<string, string> = {
  AVAILABLE:      "bg-green-500/10 border-green-500/30 text-green-600",
  OCCUPIED:       "bg-red-500/10 border-red-500/30 text-red-600",
  RESERVED:       "bg-yellow-500/10 border-yellow-500/30 text-yellow-600",
  OUT_OF_SERVICE: "bg-gray-500/10 border-gray-500/30 text-gray-500",
};
const STATUS_LABELS: Record<string, string> = {
  AVAILABLE: "Disponible", OCCUPIED: "Ocupada",
  RESERVED: "Reservada", OUT_OF_SERVICE: "Fuera de servicio",
};
const FORMA_LABELS: Record<string, string> = {
  CUADRADA: "Cuadrada", REDONDA: "Redonda", RECTANGULAR: "Rectangular",
};

// ── Representación visual de la mesa ──────────────────────────────────────────
function TableShape({ forma, ancho, alto }: { forma: string; ancho: number; alto: number }) {
  const unit = 10;
  const w = Math.min((ancho || 2) * unit, 50);
  const h = forma === "REDONDA" ? w : Math.min((alto || 2) * unit, 50);
  return (
    <div style={{
      width: w, height: h,
      borderRadius: forma === "REDONDA" ? "50%" : 6,
      backgroundColor: "currentColor",
      opacity: 0.2,
      flexShrink: 0,
    }} />
  );
}

// ── Asientos alrededor de la mesa ─────────────────────────────────────────────
function Seats({ count }: { count: number }) {
  return (
    <div className="flex flex-wrap gap-0.5 mt-1">
      {Array.from({ length: Math.min(count, 12) }).map((_, i) => (
        <span key={i} className="text-[9px] opacity-60">🪑</span>
      ))}
      {count > 12 && <span className="text-[9px] opacity-60">+{count - 12}</span>}
    </div>
  );
}

// ── Tarjeta de mesa ───────────────────────────────────────────────────────────
function TableCard({
  table, onEdit, onDelete, onStatusChange,
}: {
  table: Table;
  onEdit: () => void;
  onDelete: (id: string) => void;
  onStatusChange: (table: Table, status: string) => void;
}) {
  return (
    <div className={`p-3 rounded-xl border transition-colors ${STATUS_COLORS[table.status]}`}>
      <div className="flex items-start justify-between mb-2">
        <button onClick={onEdit} className="flex items-center gap-2 flex-1 text-left hover:opacity-80">
          <TableShape forma={table.forma} ancho={table.ancho} alto={table.alto} />
          <div>
            <p className="text-base font-bold leading-tight">Mesa {table.number}</p>
            <p className="text-[11px] opacity-70">{table.capacity} personas · {FORMA_LABELS[table.forma] ?? table.forma}</p>
          </div>
        </button>
        <button onClick={() => onDelete(table.id)} className="opacity-30 hover:opacity-100 transition-opacity ml-1">
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      <Seats count={table.capacity} />
      <p className="text-xs mt-1.5 font-medium">{STATUS_LABELS[table.status]}</p>
      <select
        value={table.status}
        onChange={(e) => onStatusChange(table, e.target.value)}
        className="mt-1.5 w-full px-2 py-1 rounded bg-surface-overlay border border-border text-foreground text-xs outline-none"
      >
        {Object.entries(STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );
}

// ── Modal: configurar mesa ────────────────────────────────────────────────────
function TableConfigModal({
  table, salones, onClose, onSave,
}: {
  table: Table; salones: Salon[];
  onClose: () => void;
  onSave: (data: Partial<Table> & { id: string }) => void;
}) {
  const [number, setNumber]     = useState(String(table.number));
  const [capacity, setCapacity] = useState(String(table.capacity));
  const [forma, setForma]       = useState(table.forma || "CUADRADA");
  const [ancho, setAncho]       = useState(table.ancho || 2);
  const [alto, setAlto]         = useState(table.alto || 2);
  const [status, setStatus]     = useState(table.status);
  const [salonId, setSalonId]   = useState(table.salonId ?? "");

  const handleSubmit = () => {
    onSave({
      id: table.id,
      number: parseInt(number) || table.number,
      capacity: parseInt(capacity) || table.capacity,
      forma, ancho, alto, status,
      salonId: salonId || null,
    });
    onClose();
  };

  const inp = "w-full px-2.5 py-1.5 rounded-lg bg-surface-overlay border border-border-strong text-foreground text-sm outline-none focus:border-orange-500";
  const lbl = "block text-xs text-foreground-muted mb-1";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: "rgba(0,0,0,0.6)" }} onClick={onClose}>
      <div className="bg-surface-raised border border-border rounded-2xl p-5 w-full max-w-sm space-y-4" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-base font-semibold text-foreground">Configurar Mesa {table.number}</h3>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={lbl}>Número</label>
            <input type="number" value={number} onChange={(e) => setNumber(e.target.value)} className={inp} />
          </div>
          <div>
            <label className={lbl}>Capacidad (personas)</label>
            <input type="number" min={1} max={30} value={capacity} onChange={(e) => setCapacity(e.target.value)} className={inp} />
          </div>
        </div>

        <div>
          <label className={lbl}>Forma de la mesa</label>
          <select value={forma} onChange={(e) => setForma(e.target.value)} className={inp}>
            {Object.entries(FORMA_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>

        {forma === "RECTANGULAR" ? (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={lbl}>Ancho ({ancho})</label>
              <input type="range" min={1} max={6} value={ancho}
                onChange={(e) => setAncho(parseInt(e.target.value))}
                className="w-full accent-orange-500" />
            </div>
            <div>
              <label className={lbl}>Alto ({alto})</label>
              <input type="range" min={1} max={6} value={alto}
                onChange={(e) => setAlto(parseInt(e.target.value))}
                className="w-full accent-orange-500" />
            </div>
          </div>
        ) : (
          <div>
            <label className={lbl}>Tamaño ({ancho})</label>
            <input type="range" min={1} max={6} value={ancho}
              onChange={(e) => { const v = parseInt(e.target.value); setAncho(v); setAlto(v); }}
              className="w-full accent-orange-500" />
          </div>
        )}

        {/* Preview */}
        <div className="flex items-center justify-center p-3 rounded-lg bg-surface-overlay">
          <div className={`flex flex-col items-center gap-1 ${STATUS_COLORS[status]}`}>
            <TableShape forma={forma} ancho={ancho} alto={alto} />
            <Seats count={parseInt(capacity) || 1} />
          </div>
        </div>

        <div>
          <label className={lbl}>Salón</label>
          <select value={salonId} onChange={(e) => setSalonId(e.target.value)} className={inp}>
            <option value="">Sin salón (General)</option>
            {salones.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
          </select>
        </div>

        <div>
          <label className={lbl}>Estado</label>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={inp}>
            {Object.entries(STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>

        <div className="flex gap-2 pt-1">
          <button onClick={handleSubmit} className="flex-1 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-white text-sm font-medium">
            Guardar
          </button>
          <button onClick={onClose} className="px-4 py-2 rounded-lg bg-surface-overlay text-foreground-muted text-sm">
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Modal: nuevo salón ────────────────────────────────────────────────────────
function NewSalonModal({ onClose, onCreate }: { onClose: () => void; onCreate: (nombre: string) => void }) {
  const [nombre, setNombre] = useState("");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: "rgba(0,0,0,0.6)" }} onClick={onClose}>
      <div className="bg-surface-raised border border-border rounded-2xl p-5 w-full max-w-xs space-y-4" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-base font-semibold text-foreground">Nuevo salón</h3>
        <input
          autoFocus
          type="text"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && nombre.trim() && onCreate(nombre.trim())}
          placeholder="Ej: Terraza, Sala VIP..."
          className="w-full px-2.5 py-1.5 rounded-lg bg-surface-overlay border border-border-strong text-foreground text-sm placeholder-foreground-subtle outline-none focus:border-orange-500"
        />
        <div className="flex gap-2">
          <button
            onClick={() => nombre.trim() && onCreate(nombre.trim())}
            className="flex-1 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-white text-sm font-medium"
          >
            Crear
          </button>
          <button onClick={onClose} className="px-4 py-2 rounded-lg bg-surface-overlay text-foreground-muted text-sm">Cancelar</button>
        </div>
      </div>
    </div>
  );
}

// ── Página principal ──────────────────────────────────────────────────────────
export default function TablesPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const [tables, setTables]   = useState<Table[]>([]);
  const [salones, setSalones] = useState<Salon[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeSalonId, setActiveSalonId] = useState<string>("general");
  const [configTable, setConfigTable]     = useState<Table | null>(null);
  const [showNewSalon, setShowNewSalon]   = useState(false);
  const [showNewTable, setShowNewTable]   = useState(false);

  // New table form state
  const [newNum, setNewNum]       = useState("");
  const [newCap, setNewCap]       = useState("4");
  const [newForma, setNewForma]   = useState("CUADRADA");
  const [newAncho, setNewAncho]   = useState(2);
  const [newAlto, setNewAlto]     = useState(2);

  const fetchAll = useCallback(async () => {
    const [tRes, sRes] = await Promise.all([
      fetch(`/api/restaurants/${restaurantId}/tables`),
      fetch(`/api/restaurants/${restaurantId}/salones`),
    ]);
    const tData = await tRes.json();
    const sData = await sRes.json();
    setTables(Array.isArray(tData) ? tData : []);
    setSalones(Array.isArray(sData) ? sData : []);
    setLoading(false);
  }, [restaurantId]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const createTable = async () => {
    if (!newNum) return;
    await fetch(`/api/restaurants/${restaurantId}/tables`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        number: newNum, capacity: newCap, forma: newForma,
        ancho: newAncho, alto: newAlto,
        salonId: activeSalonId === "general" ? null : activeSalonId,
      }),
    });
    setNewNum(""); setNewCap("4"); setNewForma("CUADRADA"); setNewAncho(2); setNewAlto(2);
    setShowNewTable(false);
    fetchAll();
  };

  const createSalon = async (nombre: string) => {
    const res = await fetch(`/api/restaurants/${restaurantId}/salones`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombre }),
    });
    const salon = await res.json();
    setShowNewSalon(false);
    await fetchAll();
    if (salon?.id) setActiveSalonId(salon.id);
  };

  const deleteSalon = async (id: string) => {
    if (!confirm("¿Eliminar este salón? Las mesas quedarán en General.")) return;
    await fetch(`/api/restaurants/${restaurantId}/salones?id=${id}`, { method: "DELETE" });
    if (activeSalonId === id) setActiveSalonId("general");
    fetchAll();
  };

  const updateStatus = async (table: Table, status: string) => {
    await fetch(`/api/restaurants/${restaurantId}/tables`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: table.id, status }),
    });
    fetchAll();
  };

  const saveTableConfig = async (data: Partial<Table> & { id: string }) => {
    await fetch(`/api/restaurants/${restaurantId}/tables`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    fetchAll();
  };

  const deleteTable = async (tableId: string) => {
    if (!confirm("¿Eliminar esta mesa?")) return;
    await fetch(`/api/restaurants/${restaurantId}/tables?id=${tableId}`, { method: "DELETE" });
    fetchAll();
  };

  const visibleTables = activeSalonId === "general"
    ? tables.filter((t) => !t.salonId)
    : tables.filter((t) => t.salonId === activeSalonId);

  const inp = "w-full px-2.5 py-1.5 rounded-lg bg-surface-overlay border border-border-strong text-foreground text-sm outline-none focus:border-orange-500";
  const lbl = "block text-xs text-foreground-muted mb-1";

  if (loading) return <div className="p-6"><div className="skeleton-shimmer h-8 w-48 rounded-lg" /></div>;

  return (
    <div className="p-6 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-foreground">Mesas / Salones</h2>
        <button
          onClick={() => setShowNewSalon(true)}
          className="px-3 py-2 rounded-lg bg-surface-raised border border-border text-foreground-muted text-sm hover:border-orange-500/40 hover:text-foreground transition-colors"
        >
          + Nuevo salón
        </button>
      </div>

      {/* Tabs de salones */}
      <div className="flex gap-1 flex-wrap border-b border-border pb-0 -mb-px">
        {[{ id: "general", nombre: "General" }, ...salones].map((s) => (
          <div key={s.id} className="relative group flex items-center">
            <button
              onClick={() => setActiveSalonId(s.id)}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                activeSalonId === s.id
                  ? "border-orange-500 text-orange-500"
                  : "border-transparent text-foreground-muted hover:text-foreground"
              }`}
            >
              {s.nombre}
              <span className="ml-1.5 text-xs opacity-50">
                {s.id === "general"
                  ? tables.filter((t) => !t.salonId).length
                  : tables.filter((t) => t.salonId === s.id).length}
              </span>
            </button>
            {s.id !== "general" && (
              <button
                onClick={() => deleteSalon(s.id)}
                className="hidden group-hover:flex items-center justify-center w-4 h-4 rounded-full bg-surface-overlay text-foreground-muted hover:text-red-500 text-[10px] mb-0.5 ml-0.5"
              >×</button>
            )}
          </div>
        ))}
      </div>

      {/* Botón nueva mesa + formulario */}
      <div className="flex justify-end">
        <button
          onClick={() => setShowNewTable(!showNewTable)}
          className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-white text-sm font-medium transition-colors"
        >
          + Nueva mesa
        </button>
      </div>

      {showNewTable && (
        <div className="p-4 rounded-xl bg-surface-raised border border-border space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={lbl}>Número *</label>
              <input type="number" value={newNum} onChange={(e) => setNewNum(e.target.value)} className={inp} placeholder="1" />
            </div>
            <div>
              <label className={lbl}>Capacidad</label>
              <input type="number" min={1} max={30} value={newCap} onChange={(e) => setNewCap(e.target.value)} className={inp} />
            </div>
          </div>
          <div>
            <label className={lbl}>Forma</label>
            <select value={newForma} onChange={(e) => setNewForma(e.target.value)} className={inp}>
              {Object.entries(FORMA_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          {newForma === "RECTANGULAR" ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={lbl}>Ancho ({newAncho})</label>
                <input type="range" min={1} max={6} value={newAncho}
                  onChange={(e) => setNewAncho(parseInt(e.target.value))} className="w-full accent-orange-500" />
              </div>
              <div>
                <label className={lbl}>Alto ({newAlto})</label>
                <input type="range" min={1} max={6} value={newAlto}
                  onChange={(e) => setNewAlto(parseInt(e.target.value))} className="w-full accent-orange-500" />
              </div>
            </div>
          ) : (
            <div>
              <label className={lbl}>Tamaño ({newAncho})</label>
              <input type="range" min={1} max={6} value={newAncho}
                onChange={(e) => { const v = parseInt(e.target.value); setNewAncho(v); setNewAlto(v); }}
                className="w-full accent-orange-500" />
            </div>
          )}
          <div className="flex gap-2">
            <button onClick={createTable} className="px-4 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-white text-sm font-medium">Crear</button>
            <button onClick={() => setShowNewTable(false)} className="px-4 py-1.5 rounded-lg bg-surface-overlay text-foreground-muted text-sm">Cancelar</button>
          </div>
        </div>
      )}

      {/* Grid de mesas */}
      {visibleTables.length === 0 ? (
        <div className="text-center py-12 text-foreground-muted text-sm">
          {activeSalonId === "general"
            ? "No hay mesas en General. Crea una nueva mesa o crea un salón."
            : "Este salón no tiene mesas. Agrega una mesa con el botón de arriba."}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
          {visibleTables.map((table) => (
            <TableCard
              key={table.id}
              table={table}
              onEdit={() => setConfigTable(table)}
              onDelete={deleteTable}
              onStatusChange={updateStatus}
            />
          ))}
        </div>
      )}

      {/* Modals */}
      {configTable && (
        <TableConfigModal
          table={configTable}
          salones={salones}
          onClose={() => setConfigTable(null)}
          onSave={saveTableConfig}
        />
      )}
      {showNewSalon && <NewSalonModal onClose={() => setShowNewSalon(false)} onCreate={createSalon} />}
    </div>
  );
}
