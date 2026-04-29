"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";

// ── Types ─────────────────────────────────────────────────────────────────────

interface EmpleadoMin {
  id: string;
  nombre: string;
  apellido: string;
  puesto: string | null;
  activo: boolean;
}

interface Asignacion {
  id: string;
  empleadoId: string;
  desde: string;
  hasta: string | null;
  empleado: { id: string; nombre: string; apellido: string };
}

interface Horario {
  id: string;
  nombre: string;
  descripcion: string | null;
  color: string;
  activo: boolean;
  dias: number[];
  horaEntrada: string;
  horaSalida: string;
  toleranciaMin: number;
  horasOrdinarias: number;
  asignaciones: Asignacion[];
}

// ── Constants ─────────────────────────────────────────────────────────────────

const DIAS_LABELS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const DIAS_LABELS_FULL = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const MAX_HORAS_SEMANALES = 48;

const COLORS = [
  { value: "#6366f1", label: "Índigo" },
  { value: "#3b82f6", label: "Azul" },
  { value: "#10b981", label: "Verde" },
  { value: "#f97316", label: "Naranja" },
  { value: "#ef4444", label: "Rojo" },
  { value: "#eab308", label: "Amarillo" },
  { value: "#8b5cf6", label: "Violeta" },
  { value: "#ec4899", label: "Rosa" },
];

const FORM_INIT = {
  nombre: "",
  descripcion: "",
  color: "#6366f1",
  dias: [1, 2, 3, 4, 5] as number[],
  horaEntrada: "08:00",
  horaSalida: "17:00",
  toleranciaMin: 5,
  horasOrdinarias: 8,
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function calcHorasSemanales(horarios: Horario[]): number {
  return horarios.reduce((sum, h) => sum + h.horasOrdinarias * h.dias.length, 0);
}

function getHorariosEmpleado(empleadoId: string, horarios: Horario[]): Horario[] {
  return horarios.filter((h) => h.asignaciones.some((a) => a.empleadoId === empleadoId && !a.hasta));
}

function initials(nombre: string, apellido: string) {
  return `${nombre[0] ?? ""}${apellido[0] ?? ""}`.toUpperCase();
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function HorariosPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const [tab, setTab] = useState<"turnos" | "empleados">("empleados");
  const [horarios, setHorarios] = useState<Horario[]>([]);
  const [empleados, setEmpleados] = useState<EmpleadoMin[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal: Crear/Editar horario
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...FORM_INIT });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Modal: Asignar empleados a un turno
  const [showAsign, setShowAsign] = useState(false);
  const [asignHorario, setAsignHorario] = useState<Horario | null>(null);
  const [asignSelected, setAsignSelected] = useState<Set<string>>(new Set());
  const [asignDesde, setAsignDesde] = useState(new Date().toISOString().slice(0, 10));
  const [savingAsign, setSavingAsign] = useState(false);

  // Panel: Empleado seleccionado (vista semanal)
  const [selectedEmpleado, setSelectedEmpleado] = useState<EmpleadoMin | null>(null);

  // ── Fetch ──────────────────────────────────────────────────────────────────

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [hRes, eRes] = await Promise.all([
        fetch(`/api/restaurants/${restaurantId}/rrhh/horarios`),
        fetch(`/api/restaurants/${restaurantId}/rrhh/empleados`),
      ]);
      if (hRes.ok) setHorarios(await hRes.json());
      if (eRes.ok) {
        const data = await eRes.json();
        setEmpleados(data.filter((e: EmpleadoMin) => e.activo));
      }
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // ── Horario CRUD ───────────────────────────────────────────────────────────

  const openNew = () => {
    setEditId(null);
    setForm({ ...FORM_INIT });
    setFormError("");
    setShowForm(true);
  };

  const openEdit = (h: Horario) => {
    setEditId(h.id);
    setForm({
      nombre: h.nombre,
      descripcion: h.descripcion ?? "",
      color: h.color,
      dias: [...h.dias],
      horaEntrada: h.horaEntrada,
      horaSalida: h.horaSalida,
      toleranciaMin: h.toleranciaMin,
      horasOrdinarias: h.horasOrdinarias,
    });
    setFormError("");
    setShowForm(true);
  };

  const toggleDia = (d: number) => {
    setForm((f) => ({
      ...f,
      dias: f.dias.includes(d) ? f.dias.filter((x) => x !== d) : [...f.dias, d].sort(),
    }));
  };

  const calcHorasOrdinarias = (entrada: string, salida: string): number => {
    const [hE, mE] = entrada.split(":").map(Number);
    const [hS, mS] = salida.split(":").map(Number);
    let mins = (hS * 60 + mS) - (hE * 60 + mE);
    if (mins <= 0) mins += 24 * 60; // turno nocturno cruza medianoche
    return Math.round((mins / 60) * 10) / 10;
  };

  const handleHoraEntrada = (val: string) => {
    const horas = calcHorasOrdinarias(val, form.horaSalida);
    setForm((f) => ({ ...f, horaEntrada: val, horasOrdinarias: horas }));
  };

  const handleHoraSalida = (val: string) => {
    const horas = calcHorasOrdinarias(form.horaEntrada, val);
    setForm((f) => ({ ...f, horaSalida: val, horasOrdinarias: horas }));
  };

  const handleSave = async () => {
    if (!form.nombre.trim()) { setFormError("El nombre es requerido"); return; }
    setSaving(true);
    setFormError("");
    try {
      const url = editId
        ? `/api/restaurants/${restaurantId}/rrhh/horarios/${editId}`
        : `/api/restaurants/${restaurantId}/rrhh/horarios`;
      const res = await fetch(url, {
        method: editId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error();
      setShowForm(false);
      fetchAll();
    } catch {
      setFormError("Error al guardar.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (h: Horario) => {
    if (!confirm(`¿Desactivar "${h.nombre}"?`)) return;
    await fetch(`/api/restaurants/${restaurantId}/rrhh/horarios/${h.id}`, { method: "DELETE" });
    fetchAll();
  };

  // ── Asignaciones ───────────────────────────────────────────────────────────

  const openAsign = (h: Horario) => {
    setAsignHorario(h);
    const assigned = new Set(h.asignaciones.filter((a) => !a.hasta).map((a) => a.empleadoId));
    setAsignSelected(assigned);
    setAsignDesde(new Date().toISOString().slice(0, 10));
    setShowAsign(true);
  };

  const saveAsignaciones = async () => {
    if (!asignHorario) return;
    setSavingAsign(true);
    try {
      const prevIds = new Set(asignHorario.asignaciones.filter((a) => !a.hasta).map((a) => a.empleadoId));
      for (const empId of prevIds) {
        if (!asignSelected.has(empId)) {
          await fetch(`/api/restaurants/${restaurantId}/rrhh/horarios/${asignHorario.id}/asignaciones`, {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ empleadoId: empId }),
          });
        }
      }
      for (const empId of asignSelected) {
        if (!prevIds.has(empId)) {
          await fetch(`/api/restaurants/${restaurantId}/rrhh/horarios/${asignHorario.id}/asignaciones`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ empleadoId: empId, desde: asignDesde }),
          });
        }
      }
      setShowAsign(false);
      fetchAll();
    } finally {
      setSavingAsign(false);
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="p-6 space-y-5">

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Horarios de Personal</h1>
          <p className="text-sm text-gray-400 mt-1">Configura turnos y asigna empleados a cada horario</p>
        </div>
        {tab === "turnos" && (
          <button
            onClick={openNew}
            className="px-4 py-2 bg-orange-600 hover:bg-orange-500 text-white text-sm rounded-lg font-medium transition-colors"
          >
            + Nuevo turno
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-gray-900 border border-gray-800 rounded-xl w-fit">
        {(["empleados", "turnos"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              tab === t ? "bg-gray-700 text-white" : "text-gray-500 hover:text-gray-300"
            }`}
          >
            {t === "empleados" ? "👤 Por Empleado" : "🗓️ Turnos"}
          </button>
        ))}
      </div>

      {/* ── TAB: EMPLEADOS ──────────────────────────────────────────────────── */}
      {tab === "empleados" && (
        <>
          {loading ? (
            <div className="space-y-2">
              {[1,2,3,4].map((i) => <div key={i} className="h-20 bg-gray-800 rounded-xl animate-pulse" />)}
            </div>
          ) : empleados.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              <p className="text-4xl mb-3">👥</p>
              <p>No hay empleados activos registrados</p>
            </div>
          ) : (
            <div className="space-y-2">
              {empleados.map((emp) => {
                const misHorarios = getHorariosEmpleado(emp.id, horarios);
                const horasSemanales = calcHorasSemanales(misHorarios);
                const horasExtra = Math.max(0, horasSemanales - MAX_HORAS_SEMANALES);
                const sinAsignar = misHorarios.length === 0;

                return (
                  <button
                    key={emp.id}
                    onClick={() => setSelectedEmpleado(emp)}
                    className="w-full text-left p-4 rounded-xl bg-gray-900 border border-gray-800 hover:border-gray-600 transition-all flex items-center gap-4"
                  >
                    {/* Avatar */}
                    <div className="w-11 h-11 rounded-full bg-orange-800/40 border border-orange-700/50 flex items-center justify-center text-sm font-bold text-orange-300 flex-shrink-0">
                      {initials(emp.nombre, emp.apellido)}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-white">{emp.nombre} {emp.apellido}</p>
                      {sinAsignar ? (
                        <p className="text-xs text-amber-500 mt-0.5">Sin horario asignado</p>
                      ) : (
                        <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5">
                          {misHorarios.map((h) => (
                            <span key={h.id} className="text-xs flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: h.color }} />
                              <span className="text-gray-400">{h.nombre}</span>
                              <span className="text-gray-600">
                                {h.horaEntrada}–{h.horaSalida}
                              </span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Horas */}
                    {!sinAsignar && (
                      <div className="text-right flex-shrink-0">
                        <p className={`text-sm font-bold ${horasExtra > 0 ? "text-amber-400" : "text-white"}`}>
                          {horasSemanales}h/sem
                        </p>
                        {horasExtra > 0 && (
                          <p className="text-xs text-amber-500">+{horasExtra}h extra</p>
                        )}
                        {horasSemanales <= MAX_HORAS_SEMANALES && horasSemanales > 0 && (
                          <p className="text-xs text-gray-600">{MAX_HORAS_SEMANALES - horasSemanales}h disponibles</p>
                        )}
                      </div>
                    )}

                    <svg className="w-4 h-4 text-gray-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ── TAB: TURNOS ─────────────────────────────────────────────────────── */}
      {tab === "turnos" && (
        <>
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {[1,2,3].map((i) => <div key={i} className="h-48 bg-gray-800 rounded-xl animate-pulse" />)}
            </div>
          ) : horarios.length === 0 ? (
            <div className="text-center py-20 text-gray-500">
              <p className="text-4xl mb-3">🗓️</p>
              <p className="text-lg">No hay turnos configurados.</p>
              <button onClick={openNew} className="mt-4 text-orange-400 hover:underline text-sm">
                + Crear primer turno
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {horarios.map((h) => {
                const empleadosCount = h.asignaciones.filter((a) => !a.hasta).length;
                return (
                  <div key={h.id} className="bg-gray-800 border border-gray-700 rounded-xl p-5 hover:border-gray-600 transition-all">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: h.color }} />
                        <h3 className="font-bold text-white">{h.nombre}</h3>
                      </div>
                      <div className="flex gap-1">
                        <button onClick={() => openEdit(h)} className="p-1.5 text-gray-500 hover:text-white hover:bg-gray-700 rounded transition-colors" title="Editar">
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        <button onClick={() => handleDelete(h)} className="p-1.5 text-gray-500 hover:text-red-400 hover:bg-gray-700 rounded transition-colors" title="Desactivar">
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                    {h.descripcion && <p className="text-xs text-gray-400 mb-3">{h.descripcion}</p>}
                    <div className="space-y-2 mb-4">
                      <div className="flex items-center gap-2 text-sm">
                        <span>⏰</span>
                        <span className="text-white font-medium">{h.horaEntrada}</span>
                        <span className="text-gray-500">→</span>
                        <span className="text-white font-medium">{h.horaSalida}</span>
                        <span className="text-xs text-gray-500 ml-auto">{h.horasOrdinarias}h/día</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {DIAS_LABELS.map((d, i) => (
                          <span
                            key={i}
                            className={`text-xs px-2 py-0.5 rounded-full border font-medium ${
                              h.dias.includes(i) ? "border-transparent" : "bg-gray-700/50 border-gray-600 text-gray-500"
                            }`}
                            style={h.dias.includes(i) ? { backgroundColor: h.color + "33", borderColor: h.color + "88", color: h.color } : {}}
                          >
                            {d}
                          </span>
                        ))}
                      </div>
                      {h.toleranciaMin > 0 && <p className="text-xs text-gray-500">Tolerancia: {h.toleranciaMin} min</p>}
                    </div>
                    <div className="border-t border-gray-700 pt-3 flex items-center justify-between">
                      <span className="text-xs text-gray-400">👥 {empleadosCount} empleado{empleadosCount !== 1 ? "s" : ""}</span>
                      <button onClick={() => openAsign(h)} className="text-xs px-3 py-1 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors">
                        Asignar empleados
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ── Panel: Horario semanal del empleado ─────────────────────────────── */}
      {selectedEmpleado && (
        <EmpleadoHorarioPanel
          empleado={selectedEmpleado}
          horarios={horarios}
          empleados={empleados}
          restaurantId={restaurantId}
          onClose={() => setSelectedEmpleado(null)}
          onSaved={() => { fetchAll(); }}
          onOpenAsign={(h) => { setSelectedEmpleado(null); openAsign(h); }}
        />
      )}

      {/* ── Modal: Crear/Editar Horario ─────────────────────────────────────── */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
          <div className="bg-gray-800 border border-gray-700 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-700">
              <h2 className="text-lg font-bold text-white">{editId ? "Editar turno" : "Nuevo turno"}</h2>
              <button onClick={() => setShowForm(false)} className="text-gray-400 hover:text-white text-2xl leading-none">×</button>
            </div>
            <div className="p-6 space-y-4">
              {formError && <div className="bg-red-900/30 border border-red-700/50 text-red-400 text-sm px-3 py-2 rounded-lg">{formError}</div>}
              <div>
                <label className="block text-xs text-gray-400 mb-1">Nombre del turno *</label>
                <input type="text" value={form.nombre} onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))} placeholder="Turno mañana, Turno noche…" className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-orange-500" />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Descripción</label>
                <input type="text" value={form.descripcion} onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))} placeholder="Cocina, barra…" className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-orange-500" />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-2">Color</label>
                <div className="flex gap-2 flex-wrap">
                  {COLORS.map((c) => (
                    <button key={c.value} onClick={() => setForm((f) => ({ ...f, color: c.value }))} title={c.label} className={`w-8 h-8 rounded-full border-2 transition-all ${form.color === c.value ? "border-white scale-110" : "border-transparent"}`} style={{ backgroundColor: c.value }} />
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-2">Días laborales</label>
                <div className="flex gap-2 flex-wrap">
                  {DIAS_LABELS_FULL.map((_, i) => (
                    <button key={i} onClick={() => toggleDia(i)} className={`px-3 py-1.5 text-xs rounded-lg border font-medium transition-all ${form.dias.includes(i) ? "text-white border-transparent" : "bg-gray-700 border-gray-600 text-gray-400"}`} style={form.dias.includes(i) ? { backgroundColor: form.color + "33", borderColor: form.color, color: form.color } : {}}>
                      {DIAS_LABELS[i]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Hora entrada</label>
                  <input type="time" value={form.horaEntrada} onChange={(e) => handleHoraEntrada(e.target.value)} className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-orange-500" />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Hora salida</label>
                  <input type="time" value={form.horaSalida} onChange={(e) => handleHoraSalida(e.target.value)} className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-orange-500" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Tolerancia entrada (min)</label>
                  <input type="number" min={0} max={60} value={form.toleranciaMin} onChange={(e) => setForm((f) => ({ ...f, toleranciaMin: Number(e.target.value) }))} className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-orange-500" />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Horas ordinarias / día</label>
                  <input type="number" min={1} max={24} step={0.5} value={form.horasOrdinarias} onChange={(e) => setForm((f) => ({ ...f, horasOrdinarias: Number(e.target.value) }))} className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-orange-500" />
                </div>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-gray-700 flex justify-end gap-3">
              <button onClick={() => setShowForm(false)} className="px-4 py-2 text-sm bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors">Cancelar</button>
              <button onClick={handleSave} disabled={saving} className="px-4 py-2 text-sm bg-orange-600 hover:bg-orange-500 text-white rounded-lg font-medium transition-colors disabled:opacity-50">
                {saving ? "Guardando…" : editId ? "Guardar cambios" : "Crear turno"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Asignar Empleados ─────────────────────────────────────────── */}
      {showAsign && asignHorario && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
          <div className="bg-gray-800 border border-gray-700 rounded-2xl w-full max-w-md max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-700">
              <div>
                <h2 className="text-lg font-bold text-white">Asignar empleados</h2>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: asignHorario.color }} />
                  <p className="text-xs text-gray-400">{asignHorario.nombre}</p>
                </div>
              </div>
              <button onClick={() => setShowAsign(false)} className="text-gray-400 hover:text-white text-2xl leading-none">×</button>
            </div>
            <div className="p-4 border-b border-gray-700">
              <label className="block text-xs text-gray-400 mb-1">Vigente desde</label>
              <input type="date" value={asignDesde} onChange={(e) => setAsignDesde(e.target.value)} className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-orange-500" />
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-1">
              {empleados.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-4">No hay empleados activos</p>
              ) : (
                empleados.map((emp) => {
                  const checked = asignSelected.has(emp.id);
                  return (
                    <label key={emp.id} className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-colors ${checked ? "bg-orange-900/20 border border-orange-700/30" : "hover:bg-gray-700"}`}>
                      <input type="checkbox" checked={checked} onChange={() => setAsignSelected((prev) => { const next = new Set(prev); next.has(emp.id) ? next.delete(emp.id) : next.add(emp.id); return next; })} className="accent-orange-500" />
                      <div className="w-8 h-8 rounded-full bg-gray-700 flex items-center justify-center text-xs font-bold text-gray-300">
                        {initials(emp.nombre, emp.apellido)}
                      </div>
                      <span className="text-sm text-white">{emp.nombre} {emp.apellido}</span>
                      {checked && <span className="ml-auto text-xs text-orange-400">✓</span>}
                    </label>
                  );
                })
              )}
            </div>
            <div className="px-6 py-4 border-t border-gray-700 flex justify-between items-center">
              <span className="text-xs text-gray-500">{asignSelected.size} seleccionado{asignSelected.size !== 1 ? "s" : ""}</span>
              <div className="flex gap-3">
                <button onClick={() => setShowAsign(false)} className="px-4 py-2 text-sm bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors">Cancelar</button>
                <button onClick={saveAsignaciones} disabled={savingAsign} className="px-4 py-2 text-sm bg-orange-600 hover:bg-orange-500 text-white rounded-lg font-medium transition-colors disabled:opacity-50">
                  {savingAsign ? "Guardando…" : "Guardar"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Panel de horario semanal por empleado ─────────────────────────────────────

function EmpleadoHorarioPanel({
  empleado,
  horarios,
  empleados,
  restaurantId,
  onClose,
  onSaved,
  onOpenAsign,
}: {
  empleado: EmpleadoMin;
  horarios: Horario[];
  empleados: EmpleadoMin[];
  restaurantId: string;
  onClose: () => void;
  onSaved: () => void;
  onOpenAsign: (h: Horario) => void;
}) {
  const misHorarios = getHorariosEmpleado(empleado.id, horarios);
  const horasSemanales = calcHorasSemanales(misHorarios);
  const horasExtra = Math.max(0, horasSemanales - MAX_HORAS_SEMANALES);
  const horasOrdinarias = Math.min(horasSemanales, MAX_HORAS_SEMANALES);
  const pctUsado = Math.min(100, (horasSemanales / MAX_HORAS_SEMANALES) * 100);

  // Build week grid: for each day, which horarios apply
  const semana = DIAS_LABELS.map((label, i) => ({
    dia: i,
    label,
    turnos: misHorarios.filter((h) => h.dias.includes(i)),
  }));

  const handleRemoveFromHorario = async (horarioId: string) => {
    if (!confirm("¿Quitar a este empleado del turno?")) return;
    await fetch(`/api/restaurants/${restaurantId}/rrhh/horarios/${horarioId}/asignaciones`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ empleadoId: empleado.id }),
    });
    onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60" onClick={onClose}>
      <div
        className="bg-gray-900 border border-gray-700 rounded-t-2xl sm:rounded-2xl w-full sm:max-w-xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-gray-800 sticky top-0 bg-gray-900 z-10">
          <div className="w-10 h-10 rounded-full bg-orange-800/40 border border-orange-700/50 flex items-center justify-center font-bold text-orange-300">
            {initials(empleado.nombre, empleado.apellido)}
          </div>
          <div className="flex-1">
            <p className="font-bold text-white">{empleado.nombre} {empleado.apellido}</p>
            {empleado.puesto && <p className="text-xs text-gray-500">{empleado.puesto}</p>}
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-white text-xl leading-none w-8 h-8 flex items-center justify-center">×</button>
        </div>

        <div className="p-5 space-y-5">
          {/* Resumen semanal */}
          <div className="rounded-xl bg-gray-800 border border-gray-700 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-gray-300">Resumen semanal</p>
              <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                horasExtra > 0
                  ? "bg-amber-900/50 text-amber-400 border border-amber-700"
                  : horasSemanales >= MAX_HORAS_SEMANALES
                  ? "bg-red-900/50 text-red-400 border border-red-700"
                  : "bg-gray-700 text-gray-400 border border-gray-600"
              }`}>
                {horasSemanales}h / {MAX_HORAS_SEMANALES}h
              </span>
            </div>

            {/* Barra de progreso */}
            <div className="h-2.5 bg-gray-700 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  horasExtra > 0 ? "bg-amber-500" : pctUsado >= 90 ? "bg-orange-500" : "bg-emerald-500"
                }`}
                style={{ width: `${pctUsado}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="text-center">
                <p className="text-lg font-bold text-white">{horasOrdinarias}h</p>
                <p className="text-xs text-gray-500">Ordinarias</p>
              </div>
              <div className="text-center">
                <p className={`text-lg font-bold ${horasExtra > 0 ? "text-amber-400" : "text-gray-600"}`}>{horasExtra}h</p>
                <p className="text-xs text-gray-500">Extras</p>
              </div>
              <div className="text-center">
                <p className="text-lg font-bold text-gray-400">{Math.max(0, MAX_HORAS_SEMANALES - horasSemanales)}h</p>
                <p className="text-xs text-gray-500">Disponibles</p>
              </div>
            </div>

            {horasExtra > 0 && (
              <p className="text-xs text-amber-500 bg-amber-900/20 border border-amber-800/50 px-3 py-2 rounded-lg">
                ⚠️ Supera el límite de {MAX_HORAS_SEMANALES}h/sem — {horasExtra}h serán contabilizadas como horas extra
              </p>
            )}
          </div>

          {/* Calendario semanal */}
          <div>
            <p className="text-sm font-semibold text-gray-300 mb-2">Horario semanal</p>
            <div className="rounded-xl border border-gray-800 overflow-hidden">
              {semana.map(({ dia, label, turnos }, idx) => {
                const esDiaTrabajo = turnos.length > 0;
                return (
                  <div
                    key={dia}
                    className={`flex items-center gap-3 px-4 py-3 ${idx < semana.length - 1 ? "border-b border-gray-800" : ""} ${esDiaTrabajo ? "" : "opacity-40"}`}
                  >
                    {/* Día */}
                    <div className="w-8 text-center">
                      <p className={`text-xs font-bold ${esDiaTrabajo ? "text-white" : "text-gray-600"}`}>{label}</p>
                    </div>

                    {/* Turnos del día */}
                    {esDiaTrabajo ? (
                      <div className="flex-1 flex flex-wrap gap-1.5">
                        {turnos.map((h) => (
                          <span
                            key={h.id}
                            className="text-xs px-2 py-0.5 rounded-full font-medium flex items-center gap-1"
                            style={{ backgroundColor: h.color + "22", color: h.color, border: `1px solid ${h.color}55` }}
                          >
                            {h.horaEntrada}–{h.horaSalida}
                            <span className="opacity-60">({h.horasOrdinarias}h)</span>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="flex-1 text-xs text-gray-700">Descanso</span>
                    )}

                    {/* Horas del día */}
                    {esDiaTrabajo && (
                      <span className="text-xs text-gray-500 flex-shrink-0">
                        {turnos.reduce((s, h) => s + h.horasOrdinarias, 0)}h
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Turnos asignados */}
          <div>
            <p className="text-sm font-semibold text-gray-300 mb-2">Turnos asignados</p>
            {misHorarios.length === 0 ? (
              <p className="text-xs text-gray-500 py-2">Sin turnos asignados</p>
            ) : (
              <div className="space-y-2">
                {misHorarios.map((h) => (
                  <div key={h.id} className="flex items-center gap-3 p-3 rounded-xl bg-gray-800 border border-gray-700">
                    <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: h.color }} />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-white">{h.nombre}</p>
                      <p className="text-xs text-gray-500">
                        {h.horaEntrada}–{h.horaSalida} · {h.dias.map((d) => DIAS_LABELS[d]).join(", ")}
                      </p>
                    </div>
                    <button
                      onClick={() => handleRemoveFromHorario(h.id)}
                      className="text-xs text-red-500 hover:text-red-400 transition-colors"
                    >
                      Quitar
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Acciones */}
          <div className="flex gap-2 pt-1">
            <button
              onClick={() => {
                // Open assign modal for all available horarios
                // Find a horario to assign to or create one first
                if (horarios.length === 0) {
                  alert("Primero crea un turno en la pestaña Turnos");
                  return;
                }
                // Open the first unassigned horario for convenience
                const sinAsignar = horarios.find((h) => !misHorarios.find((m) => m.id === h.id));
                onOpenAsign(sinAsignar ?? horarios[0]);
              }}
              className="flex-1 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-sm font-medium transition-colors"
            >
              + Asignar turno
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
