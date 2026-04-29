"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";

interface Rol {
  id: string;
  nombre: string;
}

interface TarifaVigente {
  id: string;
  tipo: string;
  monto: number;
  moneda: string;
  rol: Rol;
}

interface Empleado {
  id: string;
  nombre: string;
  apellido: string;
  documento: string;
  email?: string;
  telefono?: string;
  activo: boolean;
  fechaIngreso: string;
  pin?: string | null;
  puesto?: string | null;
  tarifas: TarifaVigente[];
}

const tipoTarifaLabel: Record<string, string> = {
  POR_HORA: "/ hora",
  FIJO_DIARIO: "/ día",
  FIJO_SEMANAL: "/ semana",
  FIJO_MENSUAL: "/ mes",
};

export default function EmpleadosPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [roles, setRoles] = useState<Rol[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    nombre: "",
    apellido: "",
    documento: "",
    email: "",
    telefono: "",
    pin: "",
    puesto: "",
    rolId: "",
    tipoTarifa: "POR_HORA",
    monto: "",
  });

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [empRes, rolRes] = await Promise.all([
        fetch(`/api/restaurants/${restaurantId}/rrhh/empleados`),
        fetch(`/api/restaurants/${restaurantId}/rrhh/roles`),
      ]);
      if (empRes.ok) setEmpleados(await empRes.json());
      if (rolRes.ok) setRoles(await rolRes.json());
    } catch {
      setError("Error al cargar datos");
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      // 1. Crear empleado
      const empRes = await fetch(
        `/api/restaurants/${restaurantId}/rrhh/empleados`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nombre: form.nombre,
            apellido: form.apellido,
            documento: form.documento,
            email: form.email || undefined,
            telefono: form.telefono || undefined,
            pin: form.pin || undefined,
            puesto: form.puesto || undefined,
          }),
        }
      );
      if (!empRes.ok) throw new Error((await empRes.json()).error);
      const empleado = await empRes.json();

      // 2. Crear tarifa de pago si se especificó rol y monto
      if (form.rolId && form.monto) {
        await fetch(
          `/api/restaurants/${restaurantId}/rrhh/empleados/${empleado.id}/tarifas`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              rolId: form.rolId,
              tipo: form.tipoTarifa,
              monto: parseFloat(form.monto),
            }),
          }
        );
      }

      setForm({
        nombre: "", apellido: "", documento: "", email: "",
        telefono: "", pin: "", puesto: "", rolId: "", tipoTarifa: "POR_HORA", monto: "",
      });
      setShowForm(false);
      await fetchData();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al guardar");
    } finally {
      setSaving(false);
    }
  };

  const toggleActivo = async (id: string, activo: boolean) => {
    await fetch(`/api/restaurants/${restaurantId}/rrhh/empleados/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ activo: !activo }),
    });
    await fetchData();
  };

  return (
    <div className="p-6 space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-white">Empleados</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            {empleados.filter((e) => e.activo).length} activos
          </p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-white text-sm font-medium transition-colors"
        >
          {showForm ? "Cancelar" : "+ Nuevo empleado"}
        </button>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {error}
        </div>
      )}

      {/* Formulario de alta */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="p-5 rounded-2xl bg-gray-900 border border-gray-700 space-y-4"
        >
          <p className="text-sm font-semibold text-white">Nuevo empleado</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-gray-400 mb-1 block">Nombre *</label>
              <input
                className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-orange-500"
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="text-xs text-gray-400 mb-1 block">Apellido *</label>
              <input
                className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-orange-500"
                value={form.apellido}
                onChange={(e) => setForm({ ...form, apellido: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="text-xs text-gray-400 mb-1 block">Documento / Cédula *</label>
              <input
                className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-orange-500"
                value={form.documento}
                onChange={(e) => setForm({ ...form, documento: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="text-xs text-gray-400 mb-1 block">Email</label>
              <input
                type="email"
                className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-orange-500"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs text-gray-400 mb-1 block">PIN de fichaje (4-6 dígitos)</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                pattern="[0-9]*"
                className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-orange-500"
                value={form.pin}
                onChange={(e) => setForm({ ...form, pin: e.target.value.replace(/\D/g, "") })}
                placeholder="ej. 1234"
              />
            </div>
            <div>
              <label className="text-xs text-gray-400 mb-1 block">Puesto / Cargo</label>
              <input
                type="text"
                className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-orange-500"
                value={form.puesto}
                onChange={(e) => setForm({ ...form, puesto: e.target.value })}
                placeholder="Ej. Cocinero, Mesero…"
              />
            </div>
          </div>

          {/* Tarifa inicial */}
          {roles.length > 0 && (
            <>
              <p className="text-xs text-gray-400 font-medium pt-2 border-t border-gray-700">
                Tarifa de pago inicial (opcional)
              </p>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs text-gray-400 mb-1 block">Rol</label>
                  <select
                    className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-orange-500"
                    value={form.rolId}
                    onChange={(e) => setForm({ ...form, rolId: e.target.value })}
                  >
                    <option value="">— Sin rol —</option>
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>{r.nombre}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-400 mb-1 block">Tipo</label>
                  <select
                    className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-orange-500"
                    value={form.tipoTarifa}
                    onChange={(e) => setForm({ ...form, tipoTarifa: e.target.value })}
                  >
                    <option value="POR_HORA">Por hora</option>
                    <option value="FIJO_DIARIO">Fijo diario</option>
                    <option value="FIJO_SEMANAL">Fijo semanal</option>
                    <option value="FIJO_MENSUAL">Fijo mensual</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-400 mb-1 block">Monto</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-orange-500"
                    value={form.monto}
                    onChange={(e) => setForm({ ...form, monto: e.target.value })}
                    placeholder="0.00"
                  />
                </div>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-white text-sm font-medium transition-colors"
          >
            {saving ? "Guardando…" : "Guardar empleado"}
          </button>
        </form>
      )}

      {/* Lista de empleados */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 rounded-2xl bg-gray-800 animate-pulse" />
          ))}
        </div>
      ) : empleados.length === 0 ? (
        <div className="p-8 rounded-2xl bg-gray-900 border border-gray-800 text-center text-gray-500 text-sm">
          No hay empleados registrados. Crea el primero.
        </div>
      ) : (
        <div className="space-y-2">
          {empleados.map((emp) => {
            const tarifaVigente = emp.tarifas?.[0];
            return (
              <div
                key={emp.id}
                className={`flex items-center justify-between p-4 rounded-2xl bg-gray-900 border ${
                  emp.activo ? "border-gray-800" : "border-gray-800/50 opacity-50"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-orange-500/20 flex items-center justify-center text-orange-400 font-bold text-sm">
                    {emp.nombre[0]}{emp.apellido[0]}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-white">
                      {emp.nombre} {emp.apellido}
                    </p>
                    <p className="text-xs text-gray-500">
                      {emp.documento}
                      {emp.puesto && <span className="ml-2 text-orange-400">{emp.puesto}</span>}
                      {emp.pin && <span className="ml-2 text-gray-600">PIN: ****</span>}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  {tarifaVigente && (
                    <div className="text-right hidden md:block">
                      <p className="text-xs text-gray-400">{tarifaVigente.rol.nombre}</p>
                      <p className="text-sm font-medium text-white">
                        {tarifaVigente.monto.toLocaleString("es", {
                          minimumFractionDigits: 2,
                        })}{" "}
                        <span className="text-gray-500 text-xs">
                          {tipoTarifaLabel[tarifaVigente.tipo]}
                        </span>
                      </p>
                    </div>
                  )}
                  <button
                    onClick={() => toggleActivo(emp.id, emp.activo)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                      emp.activo
                        ? "bg-green-500/20 text-green-400 hover:bg-red-500/20 hover:text-red-400"
                        : "bg-gray-700 text-gray-400 hover:bg-green-500/20 hover:text-green-400"
                    }`}
                  >
                    {emp.activo ? "Activo" : "Inactivo"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
