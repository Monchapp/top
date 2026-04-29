"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { useTheme } from "next-themes";
import { useSync } from "@/lib/sync/useSync";

interface Restaurant {
  id: string;
  name: string;
  slug: string;
}

interface SidebarProps {
  userName: string;
  restaurants: Restaurant[];
}

// ── Core nav items (daily use) ────────────────────────────────────────────────
const CORE_NAV = [
  {
    label: "Resumen",
    path: "",
    icon: (
      <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
      </svg>
    ),
  },
  {
    label: "POS / Órdenes",
    path: "/pos",
    icon: (
      <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
      </svg>
    ),
  },
  {
    label: "Compras",
    path: "/compras",
    icon: (
      <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
      </svg>
    ),
  },
  {
    label: "Ventas",
    path: "/ventas",
    icon: (
      <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
  {
    label: "Traslados",
    path: "/traslados",
    icon: (
      <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
      </svg>
    ),
  },
  {
    label: "Inventario",
    path: "/inventario",
    icon: (
      <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
      </svg>
    ),
  },
  {
    label: "Informes",
    path: "/informes",
    icon: (
      <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    ),
  },
  {
    label: "Caja",
    path: "/caja",
    icon: (
      <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
      </svg>
    ),
  },
];

// ── Personal (RRHH) nav items ─────────────────────────────────────────────────
const PERSONAL_NAV = [
  {
    label: "Personal",
    path: "/rrhh/empleados",
    icon: (
      <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
      </svg>
    ),
  },
  {
    label: "Horarios",
    path: "/rrhh/horarios",
    icon: (
      <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    ),
  },
  {
    label: "Fichaje",
    path: "/rrhh/fichaje",
    icon: (
      <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
  {
    label: "Nómina",
    path: "/rrhh/nomina",
    icon: (
      <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
      </svg>
    ),
  },
];

// ── Config nav items (less frequent) ─────────────────────────────────────────
const CONFIG_NAV = [
  { label: "Menú", path: "/menu" },
  { label: "Tienda Online", path: "/tienda" },
  { label: "Extras", path: "/extras" },
  { label: "Mesas / Salones", path: "/tables" },
  { label: "Departamentos", path: "/departamentos" },
  { label: "Proveedores", path: "/proveedores" },
  { label: "Fichas Técnicas", path: "/fichas-tecnicas" },
  { label: "Agente IA", path: "/agent" },
  { label: "Pagos", path: "/payments" },
  { label: "Workflow", path: "/workflow" },
  { label: "Configuración", path: "/settings" },
];

const SYNC_ICONS: Record<string, string> = {
  idle: "○",
  syncing: "↻",
  synced: "●",
  offline: "⚡",
  error: "⚠",
};

const SYNC_COLORS: Record<string, string> = {
  idle: "text-foreground-subtle",
  syncing: "text-warning animate-spin",
  synced: "text-success",
  offline: "text-primary",
  error: "text-destructive",
};

const SYNC_LABELS: Record<string, string> = {
  idle: "",
  syncing: "Sincronizando...",
  synced: "Sincronizado",
  offline: "Sin conexión",
  error: "Error de sync",
};

// ── Restaurant sidebar ────────────────────────────────────────────────────────
function RestaurantSidebar({
  restaurant,
  pathname,
}: {
  restaurant: Restaurant;
  pathname: string;
}) {
  const basePath = `/restaurant/${restaurant.id}`;
  const { status } = useSync(restaurant.id);
  const [configOpen, setConfigOpen] = useState(() =>
    CONFIG_NAV.some((item) => pathname.startsWith(`${basePath}${item.path}`))
  );
  const [personalOpen, setPersonalOpen] = useState(() =>
    PERSONAL_NAV.some((item) => pathname.startsWith(`${basePath}${item.path}`))
  );

  const isActive = (path: string) =>
    path === ""
      ? pathname === basePath
      : pathname.startsWith(`${basePath}${path}`);

  return (
    <>
      {/* Restaurant header */}
      <div className="px-4 py-3 border-b border-border flex-shrink-0">
        <Link href="/" className="flex items-center gap-1.5 text-foreground-subtle hover:text-foreground-muted text-xs mb-2 transition-colors">
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Mis restaurantes
        </Link>
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-foreground truncate">{restaurant.name}</span>
          <span
            className={`text-xs ${SYNC_COLORS[status]} flex-shrink-0 ml-2`}
            title={SYNC_LABELS[status] || "Sincronizado"}
          >
            {SYNC_ICONS[status]}
          </span>
        </div>
      </div>

      {/* Core nav */}
      <nav className="flex-1 flex flex-col py-2 overflow-y-auto">
        <div className="px-3 space-y-0.5">
          {CORE_NAV.map((item) => (
            <Link
              key={item.path}
              href={`${basePath}${item.path}`}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs transition-colors ${
                isActive(item.path)
                  ? "bg-primary/10 text-primary border border-primary/20"
                  : "text-foreground-muted hover:text-foreground hover:bg-surface-raised"
              }`}
            >
              {item.icon}
              {item.label}
            </Link>
          ))}
        </div>

        {/* Personal / RRHH section */}
        <div className="mt-3 px-3">
          <button
            onClick={() => setPersonalOpen((o) => !o)}
            className="flex items-center justify-between w-full px-3 py-1.5 text-[10px] font-semibold text-foreground-subtle uppercase tracking-widest hover:text-foreground-muted transition-colors"
          >
            Personal
            <svg
              className={`w-3 h-3 transition-transform ${personalOpen ? "rotate-180" : ""}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          {personalOpen && (
            <div className="space-y-0.5 mt-0.5">
              {PERSONAL_NAV.map((item) => (
                <Link
                  key={item.path}
                  href={`${basePath}${item.path}`}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs transition-colors ${
                    isActive(item.path)
                      ? "bg-primary/10 text-primary border border-primary/20"
                      : "text-foreground-muted hover:text-foreground hover:bg-surface-raised"
                  }`}
                >
                  {item.icon}
                  {item.label}
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Config section */}
        <div className="mt-3 px-3">
          <button
            onClick={() => setConfigOpen((o) => !o)}
            className="flex items-center justify-between w-full px-3 py-1.5 text-[10px] font-semibold text-foreground-subtle uppercase tracking-widest hover:text-foreground-muted transition-colors"
          >
            Configuración
            <svg
              className={`w-3 h-3 transition-transform ${configOpen ? "rotate-180" : ""}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          {configOpen && (
            <div className="space-y-0.5 mt-0.5">
              {CONFIG_NAV.map((item) => (
                <Link
                  key={item.path}
                  href={`${basePath}${item.path}`}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-colors ${
                    isActive(item.path)
                      ? "bg-primary/10 text-primary border border-primary/20"
                      : "text-foreground-subtle hover:text-foreground-muted hover:bg-surface-raised"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </div>
          )}
        </div>
      </nav>
    </>
  );
}

// ── New restaurant inline ─────────────────────────────────────────────────────
function NewRestaurantInline() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);

  const handleCreate = async () => {
    if (!name.trim()) return;
    setLoading(true);
    try {
      const res = await fetch("/api/restaurants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = (await res.json()) as { id: string };
      router.push(`/restaurant/${data.id}`);
      router.refresh();
    } finally {
      setLoading(false);
      setOpen(false);
      setName("");
    }
  };

  if (open) {
    return (
      <div className="px-3 pb-2 space-y-2">
        <input
          autoFocus
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleCreate();
            if (e.key === "Escape") setOpen(false);
          }}
          placeholder="Nombre del restaurante..."
          className="w-full px-2.5 py-1.5 rounded-lg bg-surface-overlay border border-border-strong text-foreground text-xs placeholder:text-foreground-subtle outline-none focus:border-primary transition-colors"
        />
        <div className="flex gap-1.5">
          <button
            onClick={handleCreate}
            disabled={loading || !name.trim()}
            className="flex-1 py-1.5 rounded-lg bg-primary hover:bg-primary/90 disabled:opacity-50 text-primary-fg text-xs font-medium transition-colors"
          >
            {loading ? "..." : "Crear"}
          </button>
          <button
            onClick={() => { setOpen(false); setName(""); }}
            className="px-2.5 py-1.5 rounded-lg bg-surface-overlay hover:bg-surface-subtle text-foreground-muted text-xs transition-colors"
          >
            ✕
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      onClick={() => setOpen(true)}
      className="mx-3 mb-2 flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-border-strong hover:border-primary/50 hover:bg-primary/5 text-foreground-subtle hover:text-primary text-xs transition-all w-[calc(100%-1.5rem)]"
    >
      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
      </svg>
      Nuevo restaurante
    </button>
  );
}

function RestaurantItem({ restaurant, isActive }: { restaurant: Restaurant; isActive: boolean }) {
  return (
    <Link
      href={`/restaurant/${restaurant.id}`}
      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg transition-colors ${
        isActive
          ? "bg-surface-overlay text-foreground"
          : "text-foreground-muted hover:text-foreground hover:bg-surface-raised"
      }`}
    >
      <div className="w-1.5 h-1.5 rounded-full flex-shrink-0 bg-success" />
      <span className="truncate text-xs">{restaurant.name}</span>
    </Link>
  );
}

// ── Main Sidebar ──────────────────────────────────────────────────────────────
export default function Sidebar({ userName, restaurants }: SidebarProps) {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const restaurantMatch = pathname.match(/\/restaurant\/([^/]+)/);
  const activeRestaurantId = restaurantMatch?.[1];
  const activeRestaurant = restaurants.find((r) => r.id === activeRestaurantId);

  const handleLogout = async () => {
    const { createSupabaseBrowser } = await import("@/lib/auth/supabase-browser");
    const supabase = createSupabaseBrowser();
    await supabase.auth.signOut();
    window.location.href = "/login";
  };

  return (
    <aside className="w-56 flex-shrink-0 bg-surface border-r border-border flex flex-col min-h-screen sticky top-0 h-screen">
      {/* Brand */}
      <div className="px-4 py-4 border-b border-border flex-shrink-0">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0">
            <svg className="w-3.5 h-3.5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <span className="text-sm font-semibold text-foreground leading-tight">RestroAgent</span>
        </Link>
      </div>

      {/* Context-aware navigation */}
      {activeRestaurant ? (
        <RestaurantSidebar restaurant={activeRestaurant} pathname={pathname} />
      ) : (
        <nav className="flex-1 flex flex-col py-3 overflow-hidden">
          <div className="px-3 space-y-0.5 mb-2">
            <Link
              href="/"
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
                pathname === "/"
                  ? "bg-surface-overlay text-foreground"
                  : "text-foreground-muted hover:text-foreground hover:bg-surface-raised"
              }`}
            >
              <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
              Dashboard
            </Link>
          </div>

          <div className="border-t border-border/60 mx-3 mb-2" />

          <p className="px-6 pb-1 text-[10px] font-semibold text-foreground-subtle uppercase tracking-widest">
            Restaurantes
          </p>

          <div className="flex-1 overflow-y-auto px-3 space-y-0.5 mb-2">
            {restaurants.length === 0 ? (
              <p className="px-3 py-2 text-xs text-foreground-subtle">Sin restaurantes aun</p>
            ) : (
              restaurants.map((r) => (
                <RestaurantItem
                  key={r.id}
                  restaurant={r}
                  isActive={pathname.startsWith(`/restaurant/${r.id}`)}
                />
              ))
            )}
          </div>

          <NewRestaurantInline />

          <div className="border-t border-border/60 mx-3 mt-1 mb-2" />
          <div className="px-3">
            <Link
              href="/settings"
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
                pathname === "/settings"
                  ? "bg-surface-overlay text-foreground"
                  : "text-foreground-muted hover:text-foreground hover:bg-surface-raised"
              }`}
            >
              <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Configuracion
            </Link>
          </div>
        </nav>
      )}

      {/* Footer */}
      <div className="flex-shrink-0 p-3 border-t border-border">
        <div className="px-3 py-2.5 rounded-lg bg-surface-raised border border-border space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-success flex-shrink-0" />
            <p className="text-xs text-foreground-muted truncate font-medium flex-1">{userName}</p>
            {mounted && (
              <button
                onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
                title={resolvedTheme === "dark" ? "Modo claro" : "Modo oscuro"}
                className="flex-shrink-0 text-foreground-subtle hover:text-foreground-muted transition-colors"
              >
                {resolvedTheme === "dark" ? (
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707M17.657 17.657l-.707-.707M6.343 6.343l-.707-.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                ) : (
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                  </svg>
                )}
              </button>
            )}
          </div>
          <button
            onClick={handleLogout}
            className="text-[11px] text-destructive/60 hover:text-destructive transition-colors"
          >
            Cerrar sesion
          </button>
        </div>
      </div>
    </aside>
  );
}
