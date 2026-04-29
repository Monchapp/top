"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";

interface PaymentMethod {
  type: string;
  isActive: boolean;
  label: string | null;
  instructions: string | null;
}

const PAYMENT_TYPES = [
  { type: "SINPE", label: "SINPE Movil", icon: "📱" },
  { type: "CASH", label: "Efectivo", icon: "💵" },
  { type: "CARD", label: "Tarjeta", icon: "💳" },
  { type: "TRANSFER", label: "Transferencia", icon: "🏦" },
];

export default function PaymentsPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const [methods, setMethods] = useState<PaymentMethod[]>(
    PAYMENT_TYPES.map((t) => ({ type: t.type, isActive: false, label: null, instructions: null }))
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const fetchPayments = useCallback(async () => {
    const res = await fetch(`/api/restaurants/${restaurantId}/payments`);
    const data: PaymentMethod[] = await res.json();

    setMethods(
      PAYMENT_TYPES.map((t) => {
        const existing = data.find((d) => d.type === t.type);
        return existing || { type: t.type, isActive: false, label: null, instructions: null };
      })
    );
    setLoading(false);
  }, [restaurantId]);

  useEffect(() => { fetchPayments(); }, [fetchPayments]);

  const toggleMethod = (type: string) => {
    setMethods((prev) =>
      prev.map((m) => (m.type === type ? { ...m, isActive: !m.isActive } : m))
    );
    setSaved(false);
  };

  const updateField = (type: string, field: string, value: string) => {
    setMethods((prev) =>
      prev.map((m) => (m.type === type ? { ...m, [field]: value } : m))
    );
    setSaved(false);
  };

  const handleSave = async () => {
    setSaving(true);
    await fetch(`/api/restaurants/${restaurantId}/payments`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ methods }),
    });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  if (loading) {
    return <div className="p-6"><div className="skeleton-shimmer h-8 w-48 rounded-lg" /></div>;
  }

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-white">Metodos de pago</h2>
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-white text-sm font-medium transition-colors"
        >
          {saving ? "Guardando..." : saved ? "Guardado!" : "Guardar"}
        </button>
      </div>

      <div className="space-y-3">
        {methods.map((method) => {
          const typeInfo = PAYMENT_TYPES.find((t) => t.type === method.type)!;
          return (
            <div key={method.type} className="rounded-xl bg-gray-900 border border-gray-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-lg">{typeInfo.icon}</span>
                  <span className="text-sm font-medium text-white">{typeInfo.label}</span>
                </div>
                <button
                  onClick={() => toggleMethod(method.type)}
                  className={`w-10 h-5 rounded-full transition-colors relative ${
                    method.isActive ? "bg-orange-500" : "bg-gray-700"
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-white absolute top-0.5 transition-transform ${
                      method.isActive ? "translate-x-5" : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>

              {method.isActive && (
                <div className="space-y-2 pl-8">
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Instrucciones (opcional)</label>
                    <textarea
                      value={method.instructions || ""}
                      onChange={(e) => updateField(method.type, "instructions", e.target.value)}
                      rows={2}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-gray-800 border border-gray-700 text-white text-xs placeholder-gray-500 outline-none focus:border-orange-500 resize-none"
                      placeholder="Instrucciones especiales para este metodo..."
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
