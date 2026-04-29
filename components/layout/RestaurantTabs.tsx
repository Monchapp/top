"use client";

import { usePathname } from "next/navigation";

// Map path segments to readable section labels
const SECTION_LABELS: Record<string, string> = {
  pos: "POS / Órdenes",
  compras: "Compras",
  ventas: "Ventas",
  traslados: "Traslados",
  inventario: "Inventario",
  informes: "Informes",
  menu: "Menú",
  extras: "Extras",
  tables: "Mesas",
  departamentos: "Departamentos",
  proveedores: "Proveedores",
  caja: "Caja",
  "fichas-tecnicas": "Fichas Técnicas",
  tienda: "Tienda Online",
  agent: "Agente IA",
  payments: "Pagos",
  workflow: "Workflow",
  settings: "Configuración",
};

const SUB_LABELS: Record<string, string> = {
  nueva: "Nueva",
  nuevo: "Nuevo",
  historial: "Historial",
  editar: "Editar",
  ticket: "Ticket",
  apertura: "Apertura",
  cierre: "Cierre",
};

interface RestaurantTabsProps {
  restaurantId: string;
  restaurantName: string;
}

export default function RestaurantTabs({ restaurantId, restaurantName }: RestaurantTabsProps) {
  const pathname = usePathname();
  const basePath = `/restaurant/${restaurantId}`;

  // Build breadcrumb segments from pathname
  const relative = pathname.slice(basePath.length).replace(/^\//, "");
  const segments = relative ? relative.split("/") : [];

  const crumbs: string[] = [];
  if (segments[0]) {
    const section = SECTION_LABELS[segments[0]];
    if (section) crumbs.push(section);
    if (segments[1]) {
      const sub = SUB_LABELS[segments[1]];
      if (sub) crumbs.push(sub);
    }
  }

  return (
    <div className="border-b border-border bg-surface/80 backdrop-blur-sm sticky top-0 z-10">
      <div className="px-6 py-2.5 flex items-center gap-2 text-sm">
        <span className="text-foreground-subtle">{restaurantName}</span>
        {crumbs.map((crumb, i) => (
          <span key={i} className="flex items-center gap-2">
            <span className="text-border-strong">/</span>
            <span className={i === crumbs.length - 1 ? "text-foreground-muted" : "text-foreground-subtle"}>
              {crumb}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
