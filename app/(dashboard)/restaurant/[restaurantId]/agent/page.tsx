"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";

interface AgentConfigState {
  agentName: string;
  tone: string;
  deliveryMode: string;
  coverageZone: string;
  pickupAddress: string;
  sinpePhone: string;
  sinpeOwnerName: string;
  aiModel: string;
  customRules: string;
  welcomeMessage: string;
  businessHours: Record<string, { open: string; close: string; closed: boolean }> | null;
}

const DAYS = [
  { key: "mon", label: "Lunes" },
  { key: "tue", label: "Martes" },
  { key: "wed", label: "Miercoles" },
  { key: "thu", label: "Jueves" },
  { key: "fri", label: "Viernes" },
  { key: "sat", label: "Sabado" },
  { key: "sun", label: "Domingo" },
];

const defaultHours = Object.fromEntries(
  DAYS.map((d) => [d.key, { open: "10:00", close: "22:00", closed: false }])
);

export default function AgentPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const [config, setConfig] = useState<AgentConfigState>({
    agentName: "Asistente",
    tone: "FRIENDLY",
    deliveryMode: "BOTH",
    coverageZone: "",
    pickupAddress: "",
    sinpePhone: "",
    sinpeOwnerName: "",
    aiModel: "gpt-4.1-mini",
    customRules: "",
    welcomeMessage: "",
    businessHours: defaultHours,
  });

  const fetchConfig = useCallback(async () => {
    const res = await fetch(`/api/restaurants/${restaurantId}/agent`);
    const data = await res.json();
    if (data) {
      setConfig({
        agentName: data.agentName || "Asistente",
        tone: data.tone || "FRIENDLY",
        deliveryMode: data.deliveryMode || "BOTH",
        coverageZone: data.coverageZone || "",
        pickupAddress: data.pickupAddress || "",
        sinpePhone: data.sinpePhone || "",
        sinpeOwnerName: data.sinpeOwnerName || "",
        aiModel: data.aiModel || "gpt-4.1-mini",
        customRules: data.customRules || "",
        welcomeMessage: data.welcomeMessage || "",
        businessHours: data.businessHours || defaultHours,
      });
    }
    setLoading(false);
  }, [restaurantId]);

  useEffect(() => { fetchConfig(); }, [fetchConfig]);

  const update = (field: string, value: string) => {
    setConfig((prev) => ({ ...prev, [field]: value }));
    setSaved(false);
  };

  const updateHours = (day: string, field: string, value: string | boolean) => {
    setConfig((prev) => ({
      ...prev,
      businessHours: {
        ...(prev.businessHours || defaultHours),
        [day]: { ...(prev.businessHours || defaultHours)[day], [field]: value },
      },
    }));
    setSaved(false);
  };

  const handleSave = async () => {
    setSaving(true);
    await fetch(`/api/restaurants/${restaurantId}/agent`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(config),
    });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  if (loading) {
    return <div className="p-6"><div className="skeleton-shimmer h-8 w-48 rounded-lg" /></div>;
  }

  return (
    <div className="p-6 space-y-6 max-w-2xl">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-white">Agente WhatsApp</h2>
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-white text-sm font-medium transition-colors"
        >
          {saving ? "Guardando..." : saved ? "Guardado!" : "Guardar"}
        </button>
      </div>

      {/* Identidad */}
      <section className="space-y-3 p-4 rounded-xl bg-gray-900 border border-gray-800">
        <h3 className="text-sm font-medium text-gray-300">Identidad del agente</h3>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Nombre del agente</label>
          <input
            type="text"
            value={config.agentName}
            onChange={(e) => update("agentName", e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm outline-none focus:border-orange-500"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Tono</label>
          <select
            value={config.tone}
            onChange={(e) => update("tone", e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm outline-none focus:border-orange-500"
          >
            <option value="CASUAL">Casual (tuteo)</option>
            <option value="FORMAL">Formal (usted)</option>
            <option value="FRIENDLY">Amigable</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Mensaje de bienvenida</label>
          <textarea
            value={config.welcomeMessage}
            onChange={(e) => update("welcomeMessage", e.target.value)}
            rows={3}
            className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm placeholder-gray-500 outline-none focus:border-orange-500 resize-none"
            placeholder="Hola! Bienvenido a nuestro restaurante..."
          />
        </div>
      </section>

      {/* Modalidad */}
      <section className="space-y-3 p-4 rounded-xl bg-gray-900 border border-gray-800">
        <h3 className="text-sm font-medium text-gray-300">Modalidad de entrega</h3>
        <div className="flex gap-2">
          {[
            { value: "BOTH", label: "Express + Retiro" },
            { value: "EXPRESS_ONLY", label: "Solo Express" },
            { value: "PICKUP_ONLY", label: "Solo Retiro" },
          ].map((opt) => (
            <button
              key={opt.value}
              onClick={() => update("deliveryMode", opt.value)}
              className={`flex-1 py-2 rounded-lg text-xs font-medium transition-colors ${
                config.deliveryMode === opt.value
                  ? "bg-orange-500 text-white"
                  : "bg-gray-800 text-gray-400 hover:bg-gray-700"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {config.deliveryMode !== "PICKUP_ONLY" && (
          <div>
            <label className="block text-xs text-gray-400 mb-1">Zona de cobertura express</label>
            <textarea
              value={config.coverageZone}
              onChange={(e) => update("coverageZone", e.target.value)}
              rows={2}
              className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm placeholder-gray-500 outline-none focus:border-orange-500 resize-none"
              placeholder="San Jose centro, Escazu, Santa Ana..."
            />
          </div>
        )}

        {config.deliveryMode !== "EXPRESS_ONLY" && (
          <div>
            <label className="block text-xs text-gray-400 mb-1">Direccion de retiro</label>
            <input
              type="text"
              value={config.pickupAddress}
              onChange={(e) => update("pickupAddress", e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm placeholder-gray-500 outline-none focus:border-orange-500"
              placeholder="Direccion completa del local"
            />
          </div>
        )}
      </section>

      {/* SINPE */}
      <section className="space-y-3 p-4 rounded-xl bg-gray-900 border border-gray-800">
        <h3 className="text-sm font-medium text-gray-300">SINPE Movil</h3>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-gray-400 mb-1">Numero SINPE</label>
            <input
              type="text"
              value={config.sinpePhone}
              onChange={(e) => update("sinpePhone", e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm outline-none focus:border-orange-500"
              placeholder="8888-8888"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Nombre del titular</label>
            <input
              type="text"
              value={config.sinpeOwnerName}
              onChange={(e) => update("sinpeOwnerName", e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm outline-none focus:border-orange-500"
              placeholder="Nombre completo"
            />
          </div>
        </div>
      </section>

      {/* Horario */}
      <section className="space-y-3 p-4 rounded-xl bg-gray-900 border border-gray-800">
        <h3 className="text-sm font-medium text-gray-300">Horario de atencion</h3>
        <div className="space-y-2">
          {DAYS.map((day) => {
            const hours = (config.businessHours || defaultHours)[day.key];
            return (
              <div key={day.key} className="flex items-center gap-3">
                <span className="w-20 text-xs text-gray-400">{day.label}</span>
                <label className="flex items-center gap-1.5 text-xs text-gray-500">
                  <input
                    type="checkbox"
                    checked={!hours?.closed}
                    onChange={(e) => updateHours(day.key, "closed", !e.target.checked)}
                    className="rounded"
                  />
                  Abierto
                </label>
                {!hours?.closed && (
                  <>
                    <input
                      type="time"
                      value={hours?.open || "10:00"}
                      onChange={(e) => updateHours(day.key, "open", e.target.value)}
                      className="px-2 py-1 rounded bg-gray-800 border border-gray-700 text-white text-xs outline-none"
                    />
                    <span className="text-xs text-gray-500">a</span>
                    <input
                      type="time"
                      value={hours?.close || "22:00"}
                      onChange={(e) => updateHours(day.key, "close", e.target.value)}
                      className="px-2 py-1 rounded bg-gray-800 border border-gray-700 text-white text-xs outline-none"
                    />
                  </>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* IA */}
      <section className="space-y-3 p-4 rounded-xl bg-gray-900 border border-gray-800">
        <h3 className="text-sm font-medium text-gray-300">Modelo de IA</h3>
        <select
          value={config.aiModel}
          onChange={(e) => update("aiModel", e.target.value)}
          className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm outline-none focus:border-orange-500"
        >
          <option value="gpt-4.1-mini">GPT-4.1 Mini (recomendado)</option>
          <option value="gpt-4.1">GPT-4.1</option>
          <option value="gpt-4o">GPT-4o</option>
          <option value="gpt-4o-mini">GPT-4o Mini</option>
        </select>
      </section>

      {/* Reglas */}
      <section className="space-y-3 p-4 rounded-xl bg-gray-900 border border-gray-800">
        <h3 className="text-sm font-medium text-gray-300">Reglas personalizadas</h3>
        <textarea
          value={config.customRules}
          onChange={(e) => update("customRules", e.target.value)}
          rows={4}
          className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm placeholder-gray-500 outline-none focus:border-orange-500 resize-none"
          placeholder="Reglas adicionales para el agente... Por ejemplo: 'Siempre sugerir la promocion del dia', 'No aceptar pedidos despues de las 9pm'"
        />
      </section>
    </div>
  );
}
