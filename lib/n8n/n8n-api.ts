import { N8nWorkflow } from "./types";

export class N8nApiClient {
  private baseUrl: string;
  private apiKey: string;

  constructor(baseUrl: string, apiKey: string) {
    // Remove trailing slash
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.apiKey = apiKey;
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown
  ): Promise<T> {
    const res = await fetch(`${this.baseUrl}/api/v1${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        "X-N8N-API-KEY": this.apiKey,
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`n8n API error ${res.status}: ${text}`);
    }

    return res.json() as Promise<T>;
  }

  async testConnection(): Promise<boolean> {
    try {
      await this.request("GET", "/workflows?limit=1");
      return true;
    } catch {
      return false;
    }
  }

  async createWorkflow(
    workflow: N8nWorkflow
  ): Promise<{ id: string }> {
    return this.request("POST", "/workflows", workflow);
  }

  async updateWorkflow(
    id: string,
    workflow: N8nWorkflow
  ): Promise<void> {
    await this.request("PUT", `/workflows/${id}`, workflow);
  }

  async activateWorkflow(id: string): Promise<void> {
    await this.request("POST", `/workflows/${id}/activate`);
  }

  async deactivateWorkflow(id: string): Promise<void> {
    await this.request("POST", `/workflows/${id}/deactivate`);
  }

  async getWorkflow(id: string): Promise<N8nWorkflow & { id: string }> {
    return this.request("GET", `/workflows/${id}`);
  }
}
