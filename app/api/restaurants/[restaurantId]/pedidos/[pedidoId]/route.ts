import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { descontarStockPorPedido } from "@/lib/inventario/stock";

type Params = { params: Promise<{ restaurantId: string; pedidoId: string }> };

// ─── Helper: recalcular totales del pedido ────────────────────────────────────

async function recalcPedido(pedidoId: string, descuento = 0) {
  const items = await prisma.pedidoItem.findMany({
    where: { pedidoId },
    include: { extras: { select: { precio: true } } },
  });

  const subtotal = items.reduce((sum, item) => {
    const extrasSum = item.extras.reduce((s, e) => s + Number(e.precio), 0);
    return sum + (Number(item.precio) + extrasSum) * item.cantidad;
  }, 0);

  const total = Math.max(0, subtotal - descuento);

  await prisma.pedido.update({
    where: { id: pedidoId },
    data:  { subtotal, total },
  });

  return { subtotal, total };
}

// ─── GET — detalle del pedido ─────────────────────────────────────────────────

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, pedidoId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const pedido = await prisma.pedido.findFirst({
      where: { id: pedidoId, restaurantId },
      include: {
        table:      { select: { id: true, number: true, zone: true } },
        cliente:    { select: { id: true, nombre: true, telefono: true, direccion: true } },
        repartidor: { select: { id: true, nombre: true, telefono: true } },
        zona:       { select: { id: true, nombre: true, costoEnvio: true } },
        items: {
          include: {
            extras: true,
            menuItem: { select: { id: true, name: true, imageUrl: true } },
          },
          orderBy: { id: "asc" },
        },
        estadoLog: { orderBy: { timestamp: "asc" } },
      },
    });

    if (!pedido) return NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 });
    return NextResponse.json(pedido);
  } catch {
    return NextResponse.json({ error: "Error al cargar pedido" }, { status: 500 });
  }
}

// ─── PATCH — actualizar estado / pago / notas ─────────────────────────────────

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, pedidoId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const {
      estado, notas, descuento, metodoPago, montoPagado,
      montoEfectivo, montoTarjeta, montoSinpe,
      comprobante, comprobanteTarjeta, comprobanteSinpe,
    } = body;

    const existing = await prisma.pedido.findFirst({
      where: { id: pedidoId, restaurantId },
      select: { subtotal: true, descuento: true },
    });
    if (!existing) return NextResponse.json({ error: "No encontrado" }, { status: 404 });

    // Recalcular total si cambia descuento
    const newDescuento = descuento !== undefined ? Number(descuento) : Number(existing.descuento);
    if (descuento !== undefined) {
      await recalcPedido(pedidoId, newDescuento);
    }

    // Calcular cambio si se paga en efectivo
    let cambio: number | null = null;
    if (estado === "PAGADO" && montoPagado !== undefined) {
      const pedidoActual = await prisma.pedido.findUnique({ where: { id: pedidoId }, select: { total: true } });
      cambio = Math.max(0, Number(montoPagado) - Number(pedidoActual?.total ?? 0));
    }

    // Timestamps de transición de estado
    const now = new Date();
    const statusTimestamps: Record<string, Date> = {};
    if (estado === "EN_COCINA")   statusTimestamps.cocinaEn    = now;
    if (estado === "LISTO_BARRA") statusTimestamps.empacandoEn = now;
    if (estado === "EN_CAMINO")   statusTimestamps.enCaminoEn  = now;
    if (estado === "SERVIDO" || estado === "ENTREGADO") statusTimestamps.entregadoEn = now;
    if (estado === "PAGADO")      statusTimestamps.pagadoEn    = now;

    const updated = await prisma.pedido.update({
      where: { id: pedidoId },
      data: {
        ...(estado      !== undefined && { estado }),
        ...(notas       !== undefined && { notas }),
        ...(descuento   !== undefined && { descuento: newDescuento }),
        ...(metodoPago    !== undefined && { metodoPago }),
        ...(montoPagado   !== undefined && { montoPagado: Number(montoPagado) }),
        ...(cambio        !== null && cambio !== undefined && { cambio }),
        ...(montoEfectivo      !== undefined && { montoEfectivo:      Number(montoEfectivo)      }),
        ...(montoTarjeta       !== undefined && { montoTarjeta:       Number(montoTarjeta)       }),
        ...(montoSinpe         !== undefined && { montoSinpe:         Number(montoSinpe)         }),
        ...(comprobante        !== undefined && { comprobante:        String(comprobante)        }),
        ...(comprobanteTarjeta !== undefined && { comprobanteTarjeta: String(comprobanteTarjeta) }),
        ...(comprobanteSinpe   !== undefined && { comprobanteSinpe:   String(comprobanteSinpe)   }),
        ...statusTimestamps,
      },
      include: {
        table:   { select: { id: true, number: true, zone: true } },
        cliente: { select: { id: true, nombre: true, telefono: true } },
        zona:    { select: { id: true, nombre: true, costoEnvio: true } },
        items:   { include: { extras: true } },
      },
    });

    // Log inmutable de la transición de estado
    if (estado !== undefined) {
      await prisma.pedidoEstadoLog.create({
        data: { pedidoId, estado },
      });
    }

    // Descontar ingredientes del inventario cuando la cocina produce la orden.
    // Trigger principal: LISTO_BARRA (cocina terminó).
    // Fallback: SERVIDO / ENTREGADO (si se saltó LISTO_BARRA), verificando
    //           que no exista ya un log de LISTO_BARRA para evitar doble descuento.
    const estadosTriggerStock = ["LISTO_BARRA", "SERVIDO", "ENTREGADO"];
    if (estado && estadosTriggerStock.includes(estado)) {
      try {
        let shouldDeduct = estado === "LISTO_BARRA";
        if (!shouldDeduct) {
          // Solo descontar en SERVIDO/ENTREGADO si la orden nunca pasó por LISTO_BARRA
          const yaDescontado = await prisma.pedidoEstadoLog.findFirst({
            where: { pedidoId, estado: "LISTO_BARRA" },
          });
          shouldDeduct = !yaDescontado;
        }
        if (shouldDeduct) {
          await descontarStockPorPedido(restaurantId, pedidoId);
        }
      } catch (stockErr) {
        console.error("Stock descuento error (pedido:", pedidoId, "):", stockErr);
      }
    }

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /pedidos/[id]:", error);
    return NextResponse.json({ error: "Error al actualizar" }, { status: 500 });
  }
}
