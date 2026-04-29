import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string }> };

const ESTADOS_ACTIVOS  = ["RECIBIDO", "EN_COCINA", "LISTO_BARRA", "EN_CAMINO", "SERVIDO", "CUENTA_PEDIDA"];
const ESTADOS_CERRADOS = ["PAGADO", "ENTREGADO", "CANCELADO"];

// ─── GET — lista de pedidos ───────────────────────────────────────────────────

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const { searchParams } = new URL(request.url);
    const activos     = searchParams.get("activos")     === "true";
    const historial   = searchParams.get("historial")   === "true";
    const canal       = searchParams.get("canal");
    const tableId     = searchParams.get("tableId");
    const metodoPago  = searchParams.get("metodoPago");   // filtro historial
    const desde       = searchParams.get("desde");         // filtro historial
    const hasta       = searchParams.get("hasta");         // filtro historial

    // Rango de fechas: desde/hasta son strings "YYYY-MM-DD"
    const desdeDate = desde ? new Date(`${desde}T00:00:00`) : undefined;
    const hastaDate = hasta ? new Date(`${hasta}T23:59:59`) : undefined;

    const pedidos = await prisma.pedido.findMany({
      where: {
        restaurantId,
        ...(activos   ? { estado: { in: ESTADOS_ACTIVOS  as never[] } } : {}),
        ...(historial ? { estado: { in: ["PAGADO", "ENTREGADO"] as never[] } } : {}),
        // Si no es activos ni historial, devuelve todos (sin filtro de estado)
        ...(!activos && !historial && { estado: { notIn: ESTADOS_CERRADOS as never[] } }),
        ...(canal       ? { canal: canal as never } : {}),
        ...(tableId     ? { tableId } : {}),
        ...(metodoPago  ? { metodoPago: metodoPago as never } : {}),
        ...(desdeDate   ? { createdAt: { gte: desdeDate, ...(hastaDate ? { lte: hastaDate } : {}) } } : {}),
        ...(!desdeDate && hastaDate ? { createdAt: { lte: hastaDate } } : {}),
      },
      include: {
        table:      { select: { id: true, number: true, zone: true } },
        cliente:    { select: { id: true, nombre: true, telefono: true } },
        repartidor: { select: { id: true, nombre: true } },
        zona:       { select: { id: true, nombre: true, costoEnvio: true } },
        items: {
          include: { extras: true },
          orderBy: { id: "asc" },
        },
      },
      orderBy: historial ? { createdAt: "desc" } : { folio: "desc" },
      ...(historial ? { take: 500 } : {}),
    });

    return NextResponse.json(pedidos);
  } catch (error) {
    console.error("GET /pedidos:", error);
    return NextResponse.json({ error: "Error al cargar pedidos" }, { status: 500 });
  }
}

// ─── POST — crear pedido ──────────────────────────────────────────────────────

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const {
      canal,           // "MESA" | "DELIVERY" | "TOGO"
      tableId,         // MESA
      clienteId,       // cliente existente
      clienteNombre,   // nuevo cliente o sin cuenta
      clienteTelefono,
      clienteDireccion,
      zonaId,
      horaRecogida,
      notas,
    } = body;

    if (!canal) {
      return NextResponse.json({ error: "El canal es obligatorio" }, { status: 400 });
    }

    // Auto-generar folio (MAX + 1 para este restaurante)
    const last = await prisma.pedido.findFirst({
      where:   { restaurantId },
      orderBy: { folio: "desc" },
      select:  { folio: true },
    });
    const folio = (last?.folio ?? 0) + 1;

    // Si viene nombre+teléfono sin clienteId, upsert Cliente
    let resolvedClienteId = clienteId ?? null;
    if (!resolvedClienteId && clienteNombre && clienteTelefono) {
      const cliente = await prisma.cliente.upsert({
        where:  { restaurantId_telefono: { restaurantId, telefono: clienteTelefono } },
        update: { nombre: clienteNombre, ...(clienteDireccion ? { direccion: clienteDireccion } : {}) },
        create: { restaurantId, nombre: clienteNombre, telefono: clienteTelefono, direccion: clienteDireccion ?? null },
      });
      resolvedClienteId = cliente.id;
    }

    // Snapshot del costo de envío desde la zona
    let costoEnvio: number | null = null;
    if (zonaId) {
      const zona = await prisma.zonaDelivery.findUnique({ where: { id: zonaId }, select: { costoEnvio: true } });
      costoEnvio = zona ? Number(zona.costoEnvio) : null;
    }

    const pedido = await prisma.pedido.create({
      data: {
        restaurantId,
        folio,
        canal,
        estado:      "RECIBIDO",
        tableId:     tableId ?? null,
        clienteId:   resolvedClienteId,
        zonaId:      zonaId ?? null,
        costoEnvio:  costoEnvio ?? null,
        horaRecogida: horaRecogida ? new Date(horaRecogida) : null,
        notas:       notas ?? null,
        subtotal:    0,
        descuento:   0,
        impuesto:    0,
        total:       0,
      },
      include: {
        table:   { select: { id: true, number: true, zone: true } },
        cliente: { select: { id: true, nombre: true, telefono: true } },
        zona:    { select: { id: true, nombre: true, costoEnvio: true } },
        items:   { include: { extras: true } },
      },
    });

    // Log inicial del estado RECIBIDO
    await prisma.pedidoEstadoLog.create({
      data: { pedidoId: pedido.id, estado: "RECIBIDO" },
    });

    return NextResponse.json(pedido, { status: 201 });
  } catch (error) {
    console.error("POST /pedidos:", error);
    return NextResponse.json({ error: "Error al crear pedido" }, { status: 500 });
  }
}
