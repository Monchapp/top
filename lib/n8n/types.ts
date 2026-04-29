export interface N8nNode {
  parameters: Record<string, unknown>;
  type: string;
  typeVersion: number;
  position: [number, number];
  id: string;
  name: string;
  credentials?: Record<string, { id: string; name: string }>;
  webhookId?: string;
}

export interface N8nConnectionTarget {
  node: string;
  type: string;
  index: number;
}

export interface N8nConnections {
  [sourceNodeName: string]: {
    [connectionType: string]: N8nConnectionTarget[][];
  };
}

export interface N8nWorkflow {
  name: string;
  nodes: N8nNode[];
  connections: N8nConnections;
  active: boolean;
  settings: {
    executionOrder: string;
  };
  versionId: string;
  tags: string[];
}

export interface RestaurantWorkflowData {
  restaurant: {
    name: string;
    phone: string | null;
    address: string | null;
    currency: string;
    welcomeMessage: string | null;
    menuLink: string | null;
  };
  categories: {
    name: string;
    items: { name: string; price: string; description: string | null }[];
    extras: { name: string; price: string }[];
  }[];
  agentConfig: {
    agentName: string;
    tone: string;
    deliveryMode: string;
    coverageZone: string | null;
    pickupAddress: string | null;
    businessHours: Record<string, { open: string; close: string; closed: boolean }> | null;
    sinpePhone: string | null;
    sinpeOwnerName: string | null;
    aiModel: string;
    customRules: string | null;
    welcomeMessage: string | null;
  };
  paymentMethods: { type: string; isActive: boolean; instructions: string | null }[];
}
