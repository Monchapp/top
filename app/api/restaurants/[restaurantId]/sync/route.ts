import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

type Params = { params: Promise<{ restaurantId: string }> };

type SyncEntity =
  | "departamentos"
  | "productos"
  | "proveedores"
  | "stockDepartamento"
  | "facturasCompra"
  | "ventas"
  | "traslados"
  // RRHH
  | "empleados"
  | "rolesEmpleado"
  | "tarifasPago"
  | "registrosTiempo";

const entityMap: Record<SyncEntity, keyof typeof prisma> = {
  departamentos: "departamento",
  productos: "producto",
  proveedores: "proveedor",
  stockDepartamento: "stockDepartamento",
  facturasCompra: "facturaCompra",
  ventas: "venta",
  traslados: "traslado",
  // RRHH
  empleados: "empleado",
  rolesEmpleado: "rolEmpleado",
  tarifasPago: "tarifaPago",
  registrosTiempo: "registroTiempo",
};

// GET: pull cambios del servidor desde una fecha
export async function GET(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const { searchParams } = new URL(request.url);
    const entity = searchParams.get("entity") as SyncEntity | null;
    const sinceParam = searchParams.get("since");
    const since = sinceParam ? new Date(parseInt(sinceParam)) : undefined;

    if (!entity || !entityMap[entity]) {
      return NextResponse.json({ error: "Entidad inválida" }, { status: 400 });
    }

    const model = prisma[entityMap[entity]] as {
      findMany: (args: unknown) => Promise<unknown[]>;
    };

    const records = await model.findMany({
      where: {
        restaurantId,
        ...(since && { updatedAt: { gte: since } }),
      },
    });

    return NextResponse.json({ records });
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}

// POST: push cambios locales al servidor
export async function POST(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const { entity, records } = body as { entity: SyncEntity; records: Record<string, unknown>[] };

    if (!entity || !entityMap[entity] || !Array.isArray(records)) {
      return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
    }

    const model = prisma[entityMap[entity]] as {
      upsert: (args: unknown) => Promise<unknown>;
    };

    const synced = [];
    for (const record of records) {
      if (!record.id) continue;

      // Sanitizar el record: quitar campos locales antes de enviar a DB
      const { syncedAt: _syncedAt, ...dbRecord } = record as Record<string, unknown>;

      try {
        await model.upsert({
          where: { id: record.id },
          update: { ...dbRecord, restaurantId },
          create: { ...dbRecord, restaurantId },
        });
        synced.push({ localId: record.id });
      } catch {
        // Si falla un record individual, continuar con los demás
      }
    }

    return NextResponse.json({ synced });
  } catch {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
}
