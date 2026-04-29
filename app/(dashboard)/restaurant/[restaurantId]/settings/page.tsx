"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";

export default function RestaurantSettingsPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [currency, setCurrency] = useState("CRC");
  const [menuLink, setMenuLink] = useState("");
  const [codigoDescuento, setCodigoDescuento] = useState("1221");

  const fetchRestaurant = useCallback(async () => {
    const res = await fetch(`/api/restaurants/${restaurantId}`);
    const data = await res.json();
    setName(data.name || "");
    setPhone(data.phone || "");
    setAddress(data.address || "");
    setCurrency(data.currency || "CRC");
    setMenuLink(data.menuLink || "");
    setCodigoDescuento(data.codigoDescuento || "1221");
    setLoading(false);
  }, [restaurantId]);

  useEffect(() => { fetchRestaurant(); }, [fetchRestaurant]);

  const handleSave = async () => {
    setSaving(true);
    await fetch(`/api/restaurants/${restaurantId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, phone, address, currency, menuLink, codigoDescuento }),
    });
    setSaving(false);
    setSaved(true);
    router.refresh();
    setTimeout(() => setSaved(false), 2000);
  };

  if (loading) {
    return <div className="p-6"><div className="skeleton-shimmer h-8 w-48 rounded-lg" /></div>;
  }

  return (
    <div className="p-6 space-y-6 max-w-xl">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-white">Configuracion</h2>
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-white text-sm font-medium transition-colors"
        >
          {saving ? "Guardando..." : saved ? "Guardado!" : "Guardar"}
        </button>
      </div>

      <div className="space-y-4 p-4 rounded-xl bg-gray-900 border border-gray-800">
        <div>
          <label className="block text-xs text-gray-400 mb-1">Nombre</label>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm outline-none focus:border-orange-500" />
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Telefono</label>
          <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm outline-none focus:border-orange-500" />
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Direccion</label>
          <input type="text" value={address} onChange={(e) => setAddress(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm outline-none focus:border-orange-500" />
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Moneda</label>
          <select value={currency} onChange={(e) => setCurrency(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm outline-none focus:border-orange-500">
            <option value="CRC">Colones (CRC)</option>
            <option value="USD">Dolares (USD)</option>
            <option value="MXN">Pesos MX (MXN)</option>
            <option value="EUR">Euros (EUR)</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Link del menu (opcional)</label>
          <input type="url" value={menuLink} onChange={(e) => setMenuLink(e.target.value)}
            placeholder="https://..."
            className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm placeholder-gray-500 outline-none focus:border-orange-500" />
        </div>
      </div>

      <div className="space-y-4 p-4 rounded-xl bg-gray-900 border border-gray-800">
        <div>
          <h3 className="text-sm font-semibold text-white mb-1">Código de descuento</h3>
          <p className="text-xs text-gray-500 mb-3">
            Este código se solicita al cajero para aplicar descuentos en el cobro de órdenes y ventas.
          </p>
          <label className="block text-xs text-gray-400 mb-1">Código secreto</label>
          <input
            type="text"
            value={codigoDescuento}
            onChange={(e) => setCodigoDescuento(e.target.value)}
            placeholder="Ej: 1221"
            className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm placeholder-gray-500 outline-none focus:border-orange-500 font-mono tracking-widest"
          />
        </div>
      </div>
    </div>
  );
}
