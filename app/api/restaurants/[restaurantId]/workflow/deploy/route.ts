import { NextRequest, NextResponse } from "next/server";
import { requireUser, requireRestaurantAccess } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { N8nApiClient } from "@/lib/n8n/n8n-api";
import { decrypt } from "@/lib/utils/crypto";
import { N8nWorkflow } from "@/lib/n8n/types";

type Params = { params: Promise<{ restaurantId: string }> };

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const user = await requireUser();
    const { restaurantId } = await params;
    await requireRestaurantAccess(user.id, restaurantId);

    const body = await request.json();
    const { workflowId } = body;

    // Get n8n connection
    const n8nConnection = await prisma.n8nConnection.findUnique({
      where: { restaurantId },
    });

    if (!n8nConnection) {
      return NextResponse.json(
        { error: "Configura la conexión a n8n primero" },
        { status: 400 }
      );
    }

    // Get the generated workflow
    const generatedWorkflow = await prisma.generatedWorkflow.findFirst({
      where: workflowId
        ? { id: workflowId, restaurantId }
        : { restaurantId },
      orderBy: { createdAt: "desc" },
    });

    if (!generatedWorkflow) {
      return NextResponse.json(
        { error: "No hay workflow generado. Genera uno primero." },
        { status: 400 }
      );
    }

    const apiKey = decrypt(n8nConnection.apiKey);
    const client = new N8nApiClient(n8nConnection.baseUrl, apiKey);

    const workflow = generatedWorkflow.workflowJson as unknown as N8nWorkflow;

    let n8nWorkflowId: string;

    if (n8nConnection.n8nWorkflowId) {
      // Update existing workflow
      await client.updateWorkflow(n8nConnection.n8nWorkflowId, workflow);
      n8nWorkflowId = n8nConnection.n8nWorkflowId;
    } else {
      // Create new workflow
      const result = await client.createWorkflow(workflow);
      n8nWorkflowId = result.id;

      // Save the n8n workflow ID
      await prisma.n8nConnection.update({
        where: { restaurantId },
        data: { n8nWorkflowId },
      });
    }

    // Mark as deployed
    await prisma.generatedWorkflow.update({
      where: { id: generatedWorkflow.id },
      data: { deployedAt: new Date() },
    });

    return NextResponse.json({
      success: true,
      n8nWorkflowId,
      message: "Workflow desplegado exitosamente",
    });
  } catch (error) {
    console.error("Error deploying workflow:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Error al desplegar",
      },
      { status: 500 }
    );
  }
}
