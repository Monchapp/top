import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string }> };

export type TipoMovimiento =
  | "COMPRA"
  | "VENTA"
  | "TRASLADO"
  | "PEDIDO"
  | "FICHA_TECNICA"
  | "PROVEEDOR"
  | "PRODUCTO";

export interface MovimientoEvent {
  id:          string;
  tipo:        TipoMovimiento;
  titulo:      string;
  descripcion: string;
  monto?:      number;
  fecha:       string; // ISO
  extra?:      Record<string, unknown>;
}

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const { searchParams } = new URL(request.url);

    // Rango de fechas (default: últimos 30 días)
    const hoy  = new Date();
    const hace30 = new Date(hoy); hace30.setDate(hoy.getDate() - 30);

    const desdeStr = searchParams.get("desde");
    const hastaStr = searchParams.get("hasta");
    const tipoFilter = searchParams.get("tipo") ?? "TODOS";

    const desde = desdeStr ? new Date(desdeStr + "T00:00:00") : hace30;
    const hasta = hastaStr ? new Date(hastaStr + "T23:59:59") : hoy;

    const eventos: MovimientoEvent[] = [];

    // ─── Compras ────────────────────────────────────────────────────────────────
    if (tipoFilter === "TODOS" || tipoFilter === "COMPRA") {
      const compras = await prisma.facturaCompra.findMany({
        where: { restaurantId, fecha: { gte: desde, lte: hasta }, deletedAt: null },
        include: { proveedor: { select: { nombre: true } } },
        orderBy: { fecha: "desc" },
        take: 200,
      });

      for (const c of compras) {
        eventos.push({
          id:          `compra-${c.id}`,
          tipo:        "COMPRA",
          titulo:      `Compra — ${c.proveedor.nombre}`,
          descripcion: [
            c.folio ? `Folio ${c.folio}` : null,
            c.estado,
            c.metodoPago ? `Pago: ${c.metodoPago}` : null,
          ].filter(Boolean).join(" · "),
          monto: c.total,
          fecha: c.fecha.toISOString(),
          extra: { proveedorId: c.proveedorId, estado: c.estado },
        });
      }
    }

    // ─── Ventas ─────────────────────────────────────────────────────────────────
    if (tipoFilter === "TODOS" || tipoFilter === "VENTA") {
      const ventas = await prisma.venta.findMany({
        where: { restaurantId, fecha: { gte: desde, lte: hasta }, deletedAt: null },
        include: { departamento: { select: { nombre: true } } },
        orderBy: { fecha: "desc" },
        take: 200,
      });

      for (const v of ventas) {
        const metodos = [
          v.totalEfectivo > 0 ? `Efectivo ₡${v.totalEfectivo.toLocaleString("es-CR", { maximumFractionDigits: 0 })}` : null,
          v.totalSinpe    > 0 ? `SINPE ₡${v.totalSinpe.toLocaleString("es-CR",    { maximumFractionDigits: 0 })}` : null,
          v.totalTarjeta  > 0 ? `Tarjeta ₡${v.totalTarjeta.toLocaleString("es-CR", { maximumFractionDigits: 0 })}` : null,
        ].filter(Boolean).join(" · ");

        eventos.push({
          id:          `venta-${v.id}`,
          tipo:        "VENTA",
          titulo:      `Venta${v.departamento ? ` — ${v.departamento.nombre}` : ""}`,
          descripcion: metodos || (v.turno ? `Turno ${v.turno}` : "Sin detalle"),
          monto:       v.total,
          fecha:       v.fecha.toISOString(),
        });
      }
    }

    // ─── Traslados ───────────────────────────────────────────────────────────────
    if (tipoFilter === "TODOS" || tipoFilter === "TRASLADO") {
      const traslados = await prisma.traslado.findMany({
        where: { restaurantId, fecha: { gte: desde, lte: hasta }, deletedAt: null },
        include: {
          origen:  { select: { nombre: true } },
          destino: { select: { nombre: true } },
          items:   { select: { id: true } },
        },
        orderBy: { fecha: "desc" },
        take: 200,
      });

      for (const t of traslados) {
        eventos.push({
          id:          `traslado-${t.id}`,
          tipo:        "TRASLADO",
          titulo:      `Traslado — ${t.origen.nombre} → ${t.destino.nombre}`,
          descripcion: `${t.items.length} producto${t.items.length !== 1 ? "s" : ""} · Estado: ${t.estado}`,
          fecha:       t.fecha.toISOString(),
          extra:       { estado: t.estado, items: t.items.length },
        });
      }
    }

    // ─── Pedidos ─────────────────────────────────────────────────────────────────
    if (tipoFilter === "TODOS" || tipoFilter === "PEDIDO") {
      const pedidos = await prisma.pedido.findMany({
        where: { restaurantId, createdAt: { gte: desde, lte: hasta } },
        include: { table: { select: { number: true } } },
        orderBy: { createdAt: "desc" },
        take: 200,
      });

      for (const p of pedidos) {
        eventos.push({
          id:          `pedido-${p.id}`,
          tipo:        "PEDIDO",
          titulo:      `Pedido #${p.folio}${p.table ? ` — Mesa ${p.table.number}` : ""} (${p.canal})`,
          descripcion: `Estado: ${p.estado}${p.metodoPago ? ` · ${p.metodoPago}` : ""}`,
          monto:       Number(p.total),
          fecha:       p.createdAt.toISOString(),
          extra:       { estado: p.estado, canal: p.canal },
        });
      }
    }

    // ─── Fichas técnicas (creadas y modificadas) ─────────────────────────────────
    if (tipoFilter === "TODOS" || tipoFilter === "FICHA_TECNICA") {
      const fichas = await prisma.fichaTecnica.findMany({
        where: {
          restaurantId,
          OR: [
            { createdAt: { gte: desde, lte: hasta } },
            { updatedAt: { gte: desde, lte: hasta } },
          ],
        },
        orderBy: { updatedAt: "desc" },
        take: 100,
      });

      for (const f of fichas) {
        // Determinar si fue creada o modificada en el rango
        const creadaEnRango    = f.createdAt >= desde && f.createdAt <= hasta;
        const modificadaEnRango = f.updatedAt >= desde && f.updatedAt <= hasta
          && (f.updatedAt.getTime() - f.createdAt.getTime()) > 60_000; // más de 1 min después de crear

        if (modificadaEnRango) {
          eventos.push({
            id:          `ficha-edit-${f.id}`,
            tipo:        "FICHA_TECNICA",
            titulo:      `Ficha técnica modificada — ${f.nombre}`,
            descripcion: [
              f.categoria ?? null,
              f.isActive ? null : "Pausada",
              `Costo/porción: ₡${f.costoPorcion.toLocaleString("es-CR", { maximumFractionDigits: 0 })}`,
            ].filter(Boolean).join(" · "),
            fecha: f.updatedAt.toISOString(),
            extra: { categoria: f.categoria, isActive: f.isActive },
          });
        }

        if (creadaEnRango) {
          eventos.push({
            id:          `ficha-new-${f.id}`,
            tipo:        "FICHA_TECNICA",
            titulo:      `Ficha técnica creada — ${f.nombre}`,
            descripcion: [
              f.categoria ?? null,
              `Costo total: ₡${f.costoTotal.toLocaleString("es-CR", { maximumFractionDigits: 0 })}`,
            ].filter(Boolean).join(" · "),
            fecha: f.createdAt.toISOString(),
            extra: { categoria: f.categoria },
          });
        }
      }
    }

    // ─── Proveedores (creados en rango) ──────────────────────────────────────────
    if (tipoFilter === "TODOS" || tipoFilter === "PROVEEDOR") {
      const proveedores = await prisma.proveedor.findMany({
        where: { restaurantId, createdAt: { gte: desde, lte: hasta }, deletedAt: null },
        orderBy: { createdAt: "desc" },
        take: 100,
      });

      for (const p of proveedores) {
        eventos.push({
          id:          `prov-${p.id}`,
          tipo:        "PROVEEDOR",
          titulo:      `Proveedor agregado — ${p.nombre}`,
          descripcion: [
            p.telefono ?? null,
            p.email    ?? null,
            p.diasCredito > 0 ? `${p.diasCredito} días crédito` : null,
          ].filter(Boolean).join(" · ") || "Sin contacto registrado",
          fecha: p.createdAt.toISOString(),
        });
      }
    }

    // ─── Productos (creados en rango) ─────────────────────────────────────────────
    if (tipoFilter === "TODOS" || tipoFilter === "PRODUCTO") {
      const productos = await prisma.producto.findMany({
        where: { restaurantId, createdAt: { gte: desde, lte: hasta }, deletedAt: null },
        orderBy: { createdAt: "desc" },
        take: 100,
      });

      for (const p of productos) {
        eventos.push({
          id:          `prod-${p.id}`,
          tipo:        "PRODUCTO",
          titulo:      `Producto registrado — ${p.nombre}`,
          descripcion: [
            p.categoria ?? null,
            p.tipo,
            p.costoUltimo != null ? `₡${p.costoUltimo.toLocaleString("es-CR", { maximumFractionDigits: 0 })}/${p.unidadCompra}` : null,
          ].filter(Boolean).join(" · "),
          fecha: p.createdAt.toISOString(),
        });
      }
    }

    // Ordenar por fecha descendente
    eventos.sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());

    return NextResponse.json({ eventos, total: eventos.length });
  } catch (error) {
    console.error("GET /informes/historial:", error);
    return NextResponse.json({ error: "Error al cargar historial" }, { status: 500 });
  }
}
