import { N8nConnections } from "../types";

interface AgentDefinition {
  agentName: string;
  modelName: string;
}

export function buildConnections(
  routerName: string,
  agents: AgentDefinition[],
  routerModelName: string
): N8nConnections {
  const connections: N8nConnections = {};

  // Chat trigger → router (main)
  connections["When chat message received"] = {
    main: [[{ node: routerName, type: "main", index: 0 }]],
  };

  // Router's OpenAI model → router (ai_languageModel)
  connections[routerModelName] = {
    ai_languageModel: [
      [{ node: routerName, type: "ai_languageModel", index: 0 }],
    ],
  };

  // Memory → router (ai_memory)
  connections["Simple Memory"] = {
    ai_memory: [[{ node: routerName, type: "ai_memory", index: 0 }]],
  };

  // Each subagent → router (ai_tool)
  for (const agent of agents) {
    connections[agent.agentName] = {
      ai_tool: [[{ node: routerName, type: "ai_tool", index: 0 }]],
    };

    // Each subagent's model → subagent (ai_languageModel)
    connections[agent.modelName] = {
      ai_languageModel: [
        [{ node: agent.agentName, type: "ai_languageModel", index: 0 }],
      ],
    };
  }

  return connections;
}
