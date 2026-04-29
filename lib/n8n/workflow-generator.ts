import { randomUUID } from "crypto";
import { N8nNode, N8nWorkflow, RestaurantWorkflowData } from "./types";
import {
  createChatTriggerNode,
  createOpenAIModelNode,
  createMemoryNode,
  createRouterAgentNode,
  createAgentToolNode,
} from "./templates/agent-nodes";
import { buildConnections } from "./templates/connections";
import {
  buildRouterPrompt,
  buildMenuPrompt,
  buildOrderPrompt,
  buildModalityPrompt,
  buildCoveragePrompt,
  buildPaymentPrompt,
  buildSinpePrompt,
  buildLocationPrompt,
  buildPickupPrompt,
  buildOrderStatusPrompt,
  buildSupportPrompt,
} from "./templates/prompts";

interface SubAgentDef {
  key: string;
  buildPrompt: (data: RestaurantWorkflowData) => string;
  /** If true, only include when condition is met */
  condition?: (data: RestaurantWorkflowData) => boolean;
}

const SUB_AGENTS: SubAgentDef[] = [
  { key: "menu", buildPrompt: buildMenuPrompt },
  { key: "orden", buildPrompt: buildOrderPrompt },
  { key: "modalidad", buildPrompt: buildModalityPrompt },
  {
    key: "cobertura_express",
    buildPrompt: buildCoveragePrompt,
    condition: (d) =>
      d.agentConfig.deliveryMode === "BOTH" ||
      d.agentConfig.deliveryMode === "EXPRESS_ONLY",
  },
  { key: "pago", buildPrompt: buildPaymentPrompt },
  {
    key: "sinpe",
    buildPrompt: buildSinpePrompt,
    condition: (d) =>
      d.paymentMethods.some((p) => p.type === "SINPE" && p.isActive),
  },
  {
    key: "ubicacion",
    buildPrompt: buildLocationPrompt,
    condition: (d) =>
      d.agentConfig.deliveryMode === "BOTH" ||
      d.agentConfig.deliveryMode === "EXPRESS_ONLY",
  },
  {
    key: "retiro",
    buildPrompt: buildPickupPrompt,
    condition: (d) =>
      d.agentConfig.deliveryMode === "BOTH" ||
      d.agentConfig.deliveryMode === "PICKUP_ONLY",
  },
  { key: "estado_pedido", buildPrompt: buildOrderStatusPrompt },
  { key: "soporte", buildPrompt: buildSupportPrompt },
];

function sanitizeName(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function generateWorkflow(
  data: RestaurantWorkflowData,
  openAiCredentialId?: string,
  openAiCredentialName?: string
): N8nWorkflow {
  const prefix = sanitizeName(data.restaurant.name);
  const model = data.agentConfig.aiModel || "gpt-4.1-mini";
  const routerName = `${prefix}_router`;

  // Determine welcome message
  const welcomeMsg =
    data.agentConfig.welcomeMessage ||
    `Gracias por comunicarte con ${data.restaurant.name}. ¿Cómo podemos ayudarte?${data.restaurant.menuLink ? ` Aquí tienes nuestro menú: ${data.restaurant.menuLink}` : ""}`;

  // Filter active subagents based on conditions
  const activeAgents = SUB_AGENTS.filter(
    (a) => !a.condition || a.condition(data)
  );

  // --- Build nodes ---
  const nodes: N8nNode[] = [];

  // 1. Chat trigger
  nodes.push(createChatTriggerNode(welcomeMsg, [-432, -48]));

  // 2. Router's OpenAI model
  const routerModelName = "OpenAI Chat Model";
  nodes.push(
    createOpenAIModelNode(
      routerModelName,
      model,
      [-176, 160],
      openAiCredentialId,
      openAiCredentialName
    )
  );

  // 3. Memory
  nodes.push(createMemoryNode(10, [-16, 160]));

  // 4. Router agent
  const routerPrompt = buildRouterPrompt(data);
  nodes.push(createRouterAgentNode(routerName, routerPrompt, [-16, -48]));

  // 5. Subagents + their models
  const agentDefs: { agentName: string; modelName: string }[] = [];
  let xOffset = 320;
  const agentY = 368;
  const modelY = 576;
  const spacing = 352;

  for (let i = 0; i < activeAgents.length; i++) {
    const agent = activeAgents[i];
    const agentNodeName = `${prefix}_${agent.key}`;
    const modelNodeName = `OpenAI Chat Model${i + 2}`;
    const x = xOffset + i * spacing;

    // Agent system prompt
    const systemPrompt = agent.buildPrompt(data);
    nodes.push(createAgentToolNode(agentNodeName, systemPrompt, [x, agentY]));

    // Agent's model
    nodes.push(
      createOpenAIModelNode(
        modelNodeName,
        model,
        [x, modelY],
        openAiCredentialId,
        openAiCredentialName
      )
    );

    agentDefs.push({ agentName: agentNodeName, modelName: modelNodeName });
  }

  // --- Build connections ---
  const connections = buildConnections(routerName, agentDefs, routerModelName);

  return {
    name: `${data.restaurant.name} - WhatsApp Agent`,
    nodes,
    connections,
    active: false,
    settings: {
      executionOrder: "v1",
    },
    versionId: randomUUID(),
    tags: [],
  };
}
