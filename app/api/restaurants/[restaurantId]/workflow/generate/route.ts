import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { generateWorkflow } from "@/lib/n8n/workflow-generator";
import { RestaurantWorkflowData } from "@/lib/n8n/types";

type Params = { params: Promise<{ restaurantId: string }> };

export async function POST(_request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    // Fetch all restaurant data
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      include: {
        categories: {
          orderBy: { sortOrder: "asc" },
          include: {
            items: { orderBy: { sortOrder: "asc" } },
            extras: { orderBy: { sortOrder: "asc" } },
          },
        },
        agentConfig: true,
        paymentMethods: true,
      },
    });

    if (!restaurant) {
      return NextResponse.json(
        { error: "Restaurante no encontrado" },
        { status: 404 }
      );
    }

    if (!restaurant.agentConfig) {
      return NextResponse.json(
        { error: "Configura el agente antes de generar el workflow" },
        { status: 400 }
      );
    }

    if (restaurant.categories.length === 0) {
      return NextResponse.json(
        { error: "Agrega al menos una categoría al menú" },
        { status: 400 }
      );
    }

    // Build RestaurantWorkflowData
    const workflowData: RestaurantWorkflowData = {
      restaurant: {
        name: restaurant.name,
        phone: restaurant.phone,
        address: restaurant.address,
        currency: restaurant.currency,
        welcomeMessage: restaurant.welcomeMessage,
        menuLink: restaurant.menuLink,
      },
      categories: restaurant.categories.map((cat: { name: string; items: { name: string; price: number | string; description: string | null }[]; extras: { name: string; price: number | string }[] }) => ({
        name: cat.name,
        items: cat.items.map((item: { name: string; price: number | string; description: string | null }) => ({
          name: item.name,
          price: item.price.toString(),
          description: item.description,
        })),
        extras: cat.extras.map((extra: { name: string; price: number | string }) => ({
          name: extra.name,
          price: extra.price.toString(),
        })),
      })),
      agentConfig: {
        agentName: restaurant.agentConfig.agentName,
        tone: restaurant.agentConfig.tone,
        deliveryMode: restaurant.agentConfig.deliveryMode,
        coverageZone: restaurant.agentConfig.coverageZone,
        pickupAddress: restaurant.agentConfig.pickupAddress,
        businessHours: restaurant.agentConfig.businessHours as Record<
          string,
          { open: string; close: string; closed: boolean }
        > | null,
        sinpePhone: restaurant.agentConfig.sinpePhone,
        sinpeOwnerName: restaurant.agentConfig.sinpeOwnerName,
        aiModel: restaurant.agentConfig.aiModel,
        customRules: restaurant.agentConfig.customRules,
        welcomeMessage: restaurant.agentConfig.welcomeMessage,
      },
      paymentMethods: restaurant.paymentMethods.map((pm: { type: string; isActive: boolean; instructions: string | null }) => ({
        type: pm.type,
        isActive: pm.isActive,
        instructions: pm.instructions,
      })),
    };

    // Generate workflow JSON
    const workflow = generateWorkflow(workflowData);

    // Save to DB
    const saved = await prisma.generatedWorkflow.create({
      data: {
        restaurantId,
        workflowJson: JSON.parse(JSON.stringify(workflow)),
        version:
          (await prisma.generatedWorkflow.count({
            where: { restaurantId },
          })) + 1,
      },
    });

    return NextResponse.json({
      id: saved.id,
      version: saved.version,
      workflow,
    });
  } catch (error) {
    console.error("Error generating workflow:", error);
    return NextResponse.json(
      { error: "Error al generar workflow" },
      { status: 500 }
    );
  }
}
