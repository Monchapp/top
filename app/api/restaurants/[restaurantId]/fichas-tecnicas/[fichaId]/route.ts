import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { costoIngrediente } from "@/lib/inventario/conversiones";

type Params = { params: Promise<{ restaurantId: string; fichaId: string }> };

// ─── GET — detalle de una ficha técnica ──────────────────────────────────────

export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, fichaId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const ficha = await prisma.fichaTecnica.findFirst({
      where: { id: fichaId, restaurantId },
      include: {
        departamento: { select: { id: true, nombre: true } },
        ingredientes: {
          include: {
            producto: {
              select: {
                id: true, nombre: true,
                unidadCompra: true, unidadReceta: true,
                factorConversion: true, costoUltimo: true,
                categoria: true,
              },
            },
          },
          orderBy: { id: "asc" },
        },
        subRecetas: {
          include: {
            subReceta: { select: { id: true, nombre: true, costoPorcion: true, unidadRendimiento: true, rendimiento: true } },
          },
        },
      },
    });

    if (!ficha) {
      return NextResponse.json({ error: "Ficha no encontrada" }, { status: 404 });
    }

    return NextResponse.json(ficha);
  } catch {
    return NextResponse.json({ error: "Error al cargar ficha" }, { status: 500 });
  }
}

// ─── PUT — actualizar ficha técnica ──────────────────────────────────────────

export async function PUT(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, fichaId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const {
      nombre, descripcion, categoria, departamentoId,
      rendimiento, unidadRendimiento, notas,
      isActive, esPreparacion,
      ingredientes,
      subRecetas,
    } = body;

    // Verificar que existe y pertenece al restaurante
    const existing = await prisma.fichaTecnica.findFirst({
      where: { id: fichaId, restaurantId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Ficha no encontrada" }, { status: 404 });
    }

    // Recalcular ingredientes si se enviaron
    let costoTotal   = existing.costoTotal;
    let costoPorcion = existing.costoPorcion;

    if (Array.isArray(ingredientes)) {
      const ingredientesConCosto = await Promise.all(
        ingredientes.map(async (ing: {
          productoId: string;
          cantidadReceta: number;
          unidadReceta?: string;
          factorReceta?: number;
          notas?: string;
        }) => {
          const producto = await prisma.producto.findUnique({
            where: { id: ing.productoId },
            select: { costoUltimo: true, costoPromedio: true, factorConversion: true, unidadReceta: true },
          });

          const factorEfectivo = ing.factorReceta ?? producto?.factorConversion ?? 1;
          // Usar costoPromedio (últimas 5 compras) si está disponible; si no, costoUltimo
          const costoBase = producto?.costoPromedio ?? producto?.costoUltimo ?? null;
          const costo = producto
            ? costoIngrediente(ing.cantidadReceta, costoBase, factorEfectivo)
            : 0;

          return {
            productoId:     ing.productoId,
            cantidadReceta: ing.cantidadReceta,
            unidadReceta:   ing.unidadReceta ?? producto?.unidadReceta ?? "gramo",
            factorReceta:   ing.factorReceta ?? null,
            costoCalculado: costo,
            notas:          ing.notas ?? null,
          };
        })
      );

      // Calcular costos de sub-recetas si se enviaron
      let costoSubRecetasTotal = 0;
      if (Array.isArray(subRecetas)) {
        const subRecetasConCosto = await Promise.all(
          (subRecetas as { subRecetaId: string; cantidadPorciones: number; notas?: string }[]).map(async (sr) => {
            const sub = await prisma.fichaTecnica.findUnique({
              where: { id: sr.subRecetaId },
              select: { costoPorcion: true },
            });
            return {
              subRecetaId:       sr.subRecetaId,
              cantidadPorciones: sr.cantidadPorciones,
              costoCalculado:    sub ? sr.cantidadPorciones * sub.costoPorcion : 0,
              notas:             sr.notas ?? null,
            };
          })
        );
        costoSubRecetasTotal = subRecetasConCosto.reduce((s, i) => s + i.costoCalculado, 0);
        await prisma.fichaTecnicaSubReceta.deleteMany({ where: { fichaTecnicaId: fichaId } });
        await prisma.fichaTecnicaSubReceta.createMany({
          data: subRecetasConCosto.map((i) => ({ ...i, fichaTecnicaId: fichaId })),
        });
      } else {
        // Mantener sub-recetas existentes y su costo
        const existingSubRecetas = await prisma.fichaTecnicaSubReceta.findMany({ where: { fichaTecnicaId: fichaId } });
        costoSubRecetasTotal = existingSubRecetas.reduce((s, i) => s + i.costoCalculado, 0);
      }

      costoTotal = ingredientesConCosto.reduce((s, i) => s + i.costoCalculado, 0) + costoSubRecetasTotal;
      const rend = rendimiento ?? existing.rendimiento;
      costoPorcion = rend > 0 ? costoTotal / rend : 0;

      // Reemplazar ingredientes: borrar existentes + crear nuevos
      await prisma.fichaTecnicaIngrediente.deleteMany({ where: { fichaTecnicaId: fichaId } });
      await prisma.fichaTecnicaIngrediente.createMany({
        data: ingredientesConCosto.map((i) => ({ ...i, fichaTecnicaId: fichaId })),
      });
    } else if (Array.isArray(subRecetas)) {
      // Solo se enviaron sub-recetas sin ingredientes
      const subRecetasConCosto = await Promise.all(
        (subRecetas as { subRecetaId: string; cantidadPorciones: number; notas?: string }[]).map(async (sr) => {
          const sub = await prisma.fichaTecnica.findUnique({
            where: { id: sr.subRecetaId },
            select: { costoPorcion: true },
          });
          return {
            subRecetaId:       sr.subRecetaId,
            cantidadPorciones: sr.cantidadPorciones,
            costoCalculado:    sub ? sr.cantidadPorciones * sub.costoPorcion : 0,
            notas:             sr.notas ?? null,
          };
        })
      );
      const costoSubRecetasTotal = subRecetasConCosto.reduce((s, i) => s + i.costoCalculado, 0);
      const existingIngCosto     = existing.costoTotal;  // se recalcula con ingredientes existentes
      costoTotal   = existingIngCosto + costoSubRecetasTotal;
      const rend   = rendimiento ?? existing.rendimiento;
      costoPorcion = rend > 0 ? costoTotal / rend : 0;
      await prisma.fichaTecnicaSubReceta.deleteMany({ where: { fichaTecnicaId: fichaId } });
      await prisma.fichaTecnicaSubReceta.createMany({
        data: subRecetasConCosto.map((i) => ({ ...i, fichaTecnicaId: fichaId })),
      });
    }

    const rend = rendimiento ?? existing.rendimiento;

    const ficha = await prisma.fichaTecnica.update({
      where: { id: fichaId },
      data: {
        ...(nombre !== undefined              && { nombre }),
        ...(descripcion !== undefined         && { descripcion: descripcion || null }),
        ...(categoria !== undefined           && { categoria: categoria || null }),
        ...(departamentoId !== undefined      && { departamentoId: departamentoId || null }),
        ...(rendimiento !== undefined         && { rendimiento }),
        ...(unidadRendimiento !== undefined   && { unidadRendimiento }),
        ...(notas !== undefined               && { notas: notas || null }),
        ...(isActive !== undefined        && { isActive: Boolean(isActive) }),
        ...(esPreparacion !== undefined   && { esPreparacion: Boolean(esPreparacion) }),
        costoTotal,
        costoPorcion: rend > 0 ? costoTotal / rend : 0,
      },
      include: {
        departamento: { select: { id: true, nombre: true } },
        ingredientes: { include: { producto: true } },
        subRecetas: {
          include: {
            subReceta: { select: { id: true, nombre: true, costoPorcion: true, unidadRendimiento: true, rendimiento: true } },
          },
        },
      },
    });

    return NextResponse.json(ficha);
  } catch (error) {
    console.error("PUT /fichas-tecnicas/[fichaId]:", error);
    return NextResponse.json({ error: "Error al actualizar ficha" }, { status: 500 });
  }
}

// ─── DELETE — eliminar ficha técnica ─────────────────────────────────────────

export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId, fichaId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const existing = await prisma.fichaTecnica.findFirst({
      where: { id: fichaId, restaurantId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Ficha no encontrada" }, { status: 404 });
    }

    // Cascade: FichaTecnicaIngrediente se borra automáticamente por onDelete: Cascade
    await prisma.fichaTecnica.delete({ where: { id: fichaId } });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /fichas-tecnicas/[fichaId]:", error);
    return NextResponse.json({ error: "Error al eliminar ficha" }, { status: 500 });
  }
}
