"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const CURRENCIES = [
  { value: "CRC", label: "Colones (CRC)" },
  { value: "USD", label: "Dolares (USD)" },
  { value: "MXN", label: "Pesos MX (MXN)" },
  { value: "EUR", label: "Euros (EUR)" },
];

export default function NewRestaurantPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [currency, setCurrency] = useState("CRC");
  const [welcomeMessage, setWelcomeMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/restaurants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, address, currency, welcomeMessage }),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Error al crear restaurante");
        setLoading(false);
        return;
      }

      const data = await res.json();
      router.push(`/restaurant/${data.id}/menu`);
      router.refresh();
    } catch {
      setError("Error de conexion");
      setLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Nuevo restaurante</h1>
        <p className="text-gray-400 text-sm mt-1">Configura los datos basicos de tu restaurante</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
            {error}
          </div>
        )}

        <div>
          <label className="block text-sm text-gray-300 mb-1.5">Nombre del restaurante *</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="w-full px-3 py-2.5 rounded-lg bg-gray-900 border border-gray-800 text-white text-sm placeholder-gray-500 outline-none focus:border-orange-500 transition-colors"
            placeholder="Ej: Taiko Sushi"
          />
        </div>

        <div>
          <label className="block text-sm text-gray-300 mb-1.5">Telefono / WhatsApp</label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg bg-gray-900 border border-gray-800 text-white text-sm placeholder-gray-500 outline-none focus:border-orange-500 transition-colors"
            placeholder="+506 8888-8888"
          />
        </div>

        <div>
          <label className="block text-sm text-gray-300 mb-1.5">Direccion</label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg bg-gray-900 border border-gray-800 text-white text-sm placeholder-gray-500 outline-none focus:border-orange-500 transition-colors"
            placeholder="Direccion del local"
          />
        </div>

        <div>
          <label className="block text-sm text-gray-300 mb-1.5">Moneda</label>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg bg-gray-900 border border-gray-800 text-white text-sm outline-none focus:border-orange-500 transition-colors"
          >
            {CURRENCIES.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm text-gray-300 mb-1.5">Mensaje de bienvenida del bot</label>
          <textarea
            value={welcomeMessage}
            onChange={(e) => setWelcomeMessage(e.target.value)}
            rows={3}
            className="w-full px-3 py-2.5 rounded-lg bg-gray-900 border border-gray-800 text-white text-sm placeholder-gray-500 outline-none focus:border-orange-500 transition-colors resize-none"
            placeholder="Hola! Bienvenido a nuestro restaurante. En que te puedo ayudar?"
          />
        </div>

        <button
          type="submit"
          disabled={loading || !name.trim()}
          className="w-full py-2.5 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-white font-medium text-sm transition-colors"
        >
          {loading ? "Creando..." : "Crear restaurante"}
        </button>
      </form>
    </div>
  );
}
