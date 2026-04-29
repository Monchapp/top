"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";

interface Proveedor {
  id: string;
  nombre: string;
  telefono: string | null;
  email: string | null;
  rfc: string | null;
  notas: string | null;
}

export default function ProveedoresPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ nombre: "", telefono: "", email: "", rfc: "", notas: "" });

  const fetchProveedores = useCallback(async () => {
    try {
      const res = await fetch(`/api/restaurants/${restaurantId}/proveedores`);
      const data = await res.json();
      setProveedores(Array.isArray(data) ? data : []);
    } catch {
      setProveedores([]);
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => { fetchProveedores(); }, [fetchProveedores]);

  const crear = async () => {
    if (!form.nombre.trim()) return;
    await fetch(`/api/restaurants/${restaurantId}/proveedores`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setForm({ nombre: "", telefono: "", email: "", rfc: "", notas: "" });
    setShowForm(false);
    fetchProveedores();
  };

  const eliminar = async (id: string) => {
    if (!confirm("¿Eliminar este proveedor?")) return;
    await fetch(`/api/restaurants/${restaurantId}/proveedores/${id}`, { method: "DELETE" });
    fetchProveedores();
  };

  if (loading) {
    return <div className="p-6"><div className="h-8 w-48 rounded-lg bg-gray-800 animate-pulse" /></div>;
  }

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-white">Proveedores</h2>
        <button
          onClick={() => setShowForm(!showForm)}
          className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-white text-sm font-medium transition-colors"
        >
          + Nuevo proveedor
        </button>
      </div>

      {showForm && (
        <div className="p-4 rounded-xl bg-gray-900 border border-gray-800 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            {[
              { key: "nombre", label: "Nombre *", placeholder: "Distribuidora XYZ" },
              { key: "telefono", label: "Teléfono", placeholder: "+506 8888-0000" },
              { key: "email", label: "Email", placeholder: "ventas@xyz.com" },
              { key: "rfc", label: "RFC / Cédula Jurídica", placeholder: "3-101-..." },
            ].map(({ key, label, placeholder }) => (
              <div key={key}>
                <label className="block text-xs text-gray-400 mb-1">{label}</label>
                <input
                  type="text"
                  value={form[key as keyof typeof form]}
                  onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                  placeholder={placeholder}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm placeholder-gray-600 outline-none focus:border-orange-500"
                />
              </div>
            ))}
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Notas</label>
            <textarea
              value={form.notas}
              onChange={(e) => setForm((f) => ({ ...f, notas: e.target.value }))}
              rows={2}
              className="w-full px-2.5 py-1.5 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm placeholder-gray-600 outline-none focus:border-orange-500 resize-none"
            />
          </div>
          <div className="flex gap-2">
            <button onClick={crear} className="px-4 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-white text-sm font-medium">
              Crear
            </button>
            <button onClick={() => setShowForm(false)} className="px-4 py-1.5 rounded-lg bg-gray-800 text-gray-400 text-sm">
              Cancelar
            </button>
          </div>
        </div>
      )}

      {!Array.isArray(proveedores) || proveedores.length === 0 ? (
        <div className="text-center py-12 text-gray-500 text-sm">
          Agrega tus proveedores para vincularlos a las facturas de compra
        </div>
      ) : (
        <div className="space-y-2">
          {proveedores.map((prov) => (
            <div key={prov.id} className="flex items-center justify-between p-4 rounded-xl bg-gray-900 border border-gray-800">
              <div>
                <p className="font-semibold text-white">{prov.nombre}</p>
                <div className="flex gap-3 mt-0.5">
                  {prov.telefono && <span className="text-xs text-gray-400">{prov.telefono}</span>}
                  {prov.email && <span className="text-xs text-gray-400">{prov.email}</span>}
                  {prov.rfc && <span className="text-xs text-gray-500">{prov.rfc}</span>}
                </div>
              </div>
              <button
                onClick={() => eliminar(prov.id)}
                className="text-gray-600 hover:text-red-400 transition-colors text-sm"
              >
                Eliminar
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
