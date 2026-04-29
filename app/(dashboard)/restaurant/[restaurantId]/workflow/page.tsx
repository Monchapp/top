"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";

interface WorkflowVersion {
  id: string;
  version: number;
  createdAt: string;
  deployedAt: string | null;
}

interface N8nConnection {
  baseUrl: string;
  hasApiKey: boolean;
  n8nWorkflowId: string | null;
}

interface Prerequisite {
  label: string;
  ok: boolean;
}

export default function WorkflowPage() {
  const { restaurantId } = useParams<{ restaurantId: string }>();

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [deploying, setDeploying] = useState(false);
  const [testingConnection, setTestingConnection] = useState(false);

  const [prerequisites, setPrerequisites] = useState<Prerequisite[]>([]);
  const [allPrereqsMet, setAllPrereqsMet] = useState(false);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [generatedWorkflow, setGeneratedWorkflow] = useState<Record<string, any> | null>(null);
  const [versions, setVersions] = useState<WorkflowVersion[]>([]);

  const [n8nConnection, setN8nConnection] = useState<N8nConnection | null>(
    null
  );
  const [n8nUrl, setN8nUrl] = useState("");
  const [n8nApiKey, setN8nApiKey] = useState("");
  const [connectionStatus, setConnectionStatus] = useState<
    "idle" | "success" | "error"
  >("idle");
  const [savingConnection, setSavingConnection] = useState(false);

  const [deployMessage, setDeployMessage] = useState("");
  const [showJson, setShowJson] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [restRes, agentRes, n8nRes, versionsRes] = await Promise.all([
        fetch(`/api/restaurants/${restaurantId}`),
        fetch(`/api/restaurants/${restaurantId}/agent`),
        fetch(`/api/restaurants/${restaurantId}/n8n`),
        fetch(`/api/restaurants/${restaurantId}/menu/categories`),
      ]);

      const restaurant = await restRes.json();
      const agent = await agentRes.json();
      const n8n = await n8nRes.json();
      const categories = await versionsRes.json();

      // Check prerequisites
      const prereqs: Prerequisite[] = [
        {
          label: "Menu con al menos una categoria",
          ok: Array.isArray(categories) && categories.length > 0,
        },
        {
          label: "Al menos un producto en el menu",
          ok:
            Array.isArray(categories) &&
            categories.some(
              (c: { items?: unknown[] }) =>
                c.items && c.items.length > 0
            ),
        },
        {
          label: "Agente configurado",
          ok: !!agent && !!agent.agentName,
        },
        {
          label: "Nombre del restaurante",
          ok: !!restaurant.name,
        },
      ];

      setPrerequisites(prereqs);
      setAllPrereqsMet(prereqs.every((p) => p.ok));

      if (n8n) {
        setN8nConnection(n8n);
        setN8nUrl(n8n.baseUrl || "");
      }
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const res = await fetch(
        `/api/restaurants/${restaurantId}/workflow/generate`,
        { method: "POST" }
      );
      const data = await res.json();

      if (!res.ok) {
        alert(data.error || "Error al generar");
        return;
      }

      setGeneratedWorkflow(data.workflow);
      setVersions((prev) => [
        {
          id: data.id,
          version: data.version,
          createdAt: new Date().toISOString(),
          deployedAt: null,
        },
        ...prev,
      ]);
    } catch {
      alert("Error al generar workflow");
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = () => {
    if (!generatedWorkflow) return;
    const blob = new Blob([JSON.stringify(generatedWorkflow, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `workflow-${restaurantId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleTestConnection = async () => {
    setTestingConnection(true);
    setConnectionStatus("idle");
    try {
      const res = await fetch(`/api/restaurants/${restaurantId}/n8n`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl: n8nUrl, apiKey: n8nApiKey }),
      });
      const data = await res.json();
      setConnectionStatus(data.connected ? "success" : "error");
    } catch {
      setConnectionStatus("error");
    } finally {
      setTestingConnection(false);
    }
  };

  const handleSaveConnection = async () => {
    setSavingConnection(true);
    try {
      const res = await fetch(`/api/restaurants/${restaurantId}/n8n`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl: n8nUrl, apiKey: n8nApiKey }),
      });
      const data = await res.json();
      if (res.ok) {
        setN8nConnection(data);
        setN8nApiKey("");
        setConnectionStatus("idle");
      }
    } catch {
      alert("Error al guardar conexion");
    } finally {
      setSavingConnection(false);
    }
  };

  const handleDeploy = async () => {
    setDeploying(true);
    setDeployMessage("");
    try {
      const res = await fetch(
        `/api/restaurants/${restaurantId}/workflow/deploy`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        }
      );
      const data = await res.json();
      if (res.ok) {
        setDeployMessage(`Desplegado exitosamente (ID: ${data.n8nWorkflowId})`);
        fetchData();
      } else {
        setDeployMessage(data.error || "Error al desplegar");
      }
    } catch {
      setDeployMessage("Error de conexion");
    } finally {
      setDeploying(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6">
        <div className="skeleton-shimmer h-8 w-48 rounded-lg" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <h2 className="text-lg font-bold text-white">Workflow n8n</h2>

      {/* Prerequisites */}
      <section className="space-y-3 p-4 rounded-xl bg-gray-900 border border-gray-800">
        <h3 className="text-sm font-medium text-gray-300">
          Prerequisitos
        </h3>
        <div className="space-y-2">
          {prerequisites.map((p, i) => (
            <div key={i} className="flex items-center gap-2 text-sm">
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center text-xs ${
                  p.ok
                    ? "bg-green-500/20 text-green-400"
                    : "bg-red-500/20 text-red-400"
                }`}
              >
                {p.ok ? "\u2713" : "\u2717"}
              </span>
              <span className={p.ok ? "text-gray-300" : "text-gray-500"}>
                {p.label}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Generate */}
      <section className="space-y-3 p-4 rounded-xl bg-gray-900 border border-gray-800">
        <h3 className="text-sm font-medium text-gray-300">
          Generar workflow
        </h3>
        <p className="text-xs text-gray-500">
          Genera el JSON del workflow n8n con los datos actuales del
          restaurante, menu y configuracion del agente.
        </p>
        <div className="flex gap-2">
          <button
            onClick={handleGenerate}
            disabled={!allPrereqsMet || generating}
            className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors"
          >
            {generating ? "Generando..." : "Generar Workflow"}
          </button>
          {generatedWorkflow && (
            <>
              <button
                onClick={handleDownload}
                className="px-4 py-2 rounded-lg bg-gray-700 hover:bg-gray-600 text-white text-sm font-medium transition-colors"
              >
                Descargar JSON
              </button>
              <button
                onClick={() => setShowJson(!showJson)}
                className="px-4 py-2 rounded-lg bg-gray-700 hover:bg-gray-600 text-white text-sm font-medium transition-colors"
              >
                {showJson ? "Ocultar" : "Ver JSON"}
              </button>
            </>
          )}
        </div>

        {/* JSON Preview */}
        {showJson && generatedWorkflow && (
          <div className="mt-3 max-h-96 overflow-auto rounded-lg bg-gray-950 border border-gray-700 p-3">
            <pre className="text-xs text-gray-300 whitespace-pre-wrap">
              {JSON.stringify(generatedWorkflow, null, 2)}
            </pre>
          </div>
        )}
      </section>

      {/* n8n Connection */}
      <section className="space-y-3 p-4 rounded-xl bg-gray-900 border border-gray-800">
        <h3 className="text-sm font-medium text-gray-300">
          Conexion n8n
        </h3>
        {n8nConnection?.hasApiKey && (
          <div className="flex items-center gap-2 text-xs text-green-400">
            <span className="w-2 h-2 rounded-full bg-green-400" />
            Conexion configurada
            {n8nConnection.n8nWorkflowId && (
              <span className="text-gray-500">
                (Workflow ID: {n8nConnection.n8nWorkflowId})
              </span>
            )}
          </div>
        )}
        <div className="space-y-3">
          <div>
            <label className="block text-xs text-gray-400 mb-1">
              URL de n8n
            </label>
            <input
              type="url"
              value={n8nUrl}
              onChange={(e) => setN8nUrl(e.target.value)}
              placeholder="https://tu-n8n.example.com"
              className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm placeholder-gray-500 outline-none focus:border-orange-500"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">
              API Key
            </label>
            <input
              type="password"
              value={n8nApiKey}
              onChange={(e) => setN8nApiKey(e.target.value)}
              placeholder={
                n8nConnection?.hasApiKey
                  ? "••••••••• (ya configurada)"
                  : "n8n API key"
              }
              className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-white text-sm placeholder-gray-500 outline-none focus:border-orange-500"
            />
          </div>
          <div className="flex gap-2 items-center">
            <button
              onClick={handleTestConnection}
              disabled={!n8nUrl || !n8nApiKey || testingConnection}
              className="px-4 py-2 rounded-lg bg-gray-700 hover:bg-gray-600 disabled:opacity-50 text-white text-sm font-medium transition-colors"
            >
              {testingConnection ? "Probando..." : "Probar conexion"}
            </button>
            <button
              onClick={handleSaveConnection}
              disabled={!n8nUrl || !n8nApiKey || savingConnection}
              className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-white text-sm font-medium transition-colors"
            >
              {savingConnection ? "Guardando..." : "Guardar"}
            </button>
            {connectionStatus === "success" && (
              <span className="text-xs text-green-400">
                Conexion exitosa
              </span>
            )}
            {connectionStatus === "error" && (
              <span className="text-xs text-red-400">
                Error de conexion
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Deploy */}
      <section className="space-y-3 p-4 rounded-xl bg-gray-900 border border-gray-800">
        <h3 className="text-sm font-medium text-gray-300">
          Desplegar a n8n
        </h3>
        <p className="text-xs text-gray-500">
          Envia el workflow generado directamente a tu instancia de n8n.
        </p>
        <button
          onClick={handleDeploy}
          disabled={
            !generatedWorkflow || !n8nConnection?.hasApiKey || deploying
          }
          className="px-4 py-2 rounded-lg bg-green-600 hover:bg-green-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors"
        >
          {deploying ? "Desplegando..." : "Desplegar workflow"}
        </button>
        {deployMessage && (
          <p
            className={`text-xs ${
              deployMessage.includes("exitosamente")
                ? "text-green-400"
                : "text-red-400"
            }`}
          >
            {deployMessage}
          </p>
        )}
      </section>

      {/* Version history */}
      {versions.length > 0 && (
        <section className="space-y-3 p-4 rounded-xl bg-gray-900 border border-gray-800">
          <h3 className="text-sm font-medium text-gray-300">
            Historial de versiones
          </h3>
          <div className="space-y-2">
            {versions.map((v) => (
              <div
                key={v.id}
                className="flex items-center justify-between text-xs p-2 rounded-lg bg-gray-800"
              >
                <span className="text-gray-300">v{v.version}</span>
                <span className="text-gray-500">
                  {new Date(v.createdAt).toLocaleString()}
                </span>
                {v.deployedAt && (
                  <span className="text-green-400 text-xs">
                    Desplegado
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
