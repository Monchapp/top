import { randomUUID } from "crypto";
import { N8nNode } from "../types";

export function createChatTriggerNode(
  welcomeMessage: string,
  position: [number, number] = [-432, -48]
): N8nNode {
  return {
    parameters: {
      public: true,
      initialMessages: welcomeMessage,
      options: {},
    },
    type: "@n8n/n8n-nodes-langchain.chatTrigger",
    typeVersion: 1.3,
    position,
    id: randomUUID(),
    name: "When chat message received",
    webhookId: randomUUID(),
  };
}

export function createOpenAIModelNode(
  name: string,
  model: string,
  position: [number, number],
  credentialId?: string,
  credentialName?: string
): N8nNode {
  const node: N8nNode = {
    parameters: {
      model: {
        __rl: true,
        mode: "list",
        value: model,
      },
      options: {},
    },
    type: "@n8n/n8n-nodes-langchain.lmChatOpenAi",
    typeVersion: 1.2,
    position,
    id: randomUUID(),
    name,
  };

  if (credentialId && credentialName) {
    node.credentials = {
      openAiApi: { id: credentialId, name: credentialName },
    };
  }

  return node;
}

export function createMemoryNode(
  windowSize: number = 10,
  position: [number, number] = [-16, 160]
): N8nNode {
  return {
    parameters: {
      contextWindowLength: windowSize,
    },
    type: "@n8n/n8n-nodes-langchain.memoryBufferWindow",
    typeVersion: 1.3,
    position,
    id: randomUUID(),
    name: "Simple Memory",
  };
}

export function createRouterAgentNode(
  name: string,
  systemMessage: string,
  position: [number, number] = [-16, -48]
): N8nNode {
  return {
    parameters: {
      options: {
        systemMessage,
      },
    },
    type: "@n8n/n8n-nodes-langchain.agent",
    typeVersion: 2.2,
    position,
    id: randomUUID(),
    name,
  };
}

export function createAgentToolNode(
  name: string,
  systemMessage: string,
  position: [number, number]
): N8nNode {
  return {
    parameters: {
      text: "={{ /*n8n-auto-generated-fromAI-override*/ $fromAI('Prompt__User_Message_', ``, 'string') }}",
      options: {
        systemMessage,
      },
    },
    type: "@n8n/n8n-nodes-langchain.agentTool",
    typeVersion: 2.2,
    position,
    id: randomUUID(),
    name,
  };
}
