import type { ICreClient } from "./interfaces";
import type { CreTriggerParams, CreRunStatusResponse } from "./cre.types";

const creBaseUrl = process.env.CRE_BASE_URL;
const creApiKey = process.env.CRE_API_KEY;

export class CreClient implements ICreClient {
  private getBaseUrl(): string {
    if (!creBaseUrl) {
      throw new Error("CRE_BASE_URL is not set");
    }
    return creBaseUrl;
  }

  private getHeaders() {
    return {
      "Content-Type": "application/json",
      ...(creApiKey ? { Authorization: `Bearer ${creApiKey}` } : {}),
    };
  }

  async triggerWorkflow(params: CreTriggerParams): Promise<{ workflowRunId: string }> {
    const url = new URL("/workflows/trigger", this.getBaseUrl());

    const res = await fetch(url, {
      method: "POST",
      headers: this.getHeaders(),
      body: JSON.stringify(params),
    });

    if (!res.ok) {
      throw new Error(`CRE trigger failed: ${res.status} ${res.statusText}`);
    }

    const data = (await res.json()) as { workflowRunId: string };
    return { workflowRunId: data.workflowRunId };
  }

  async getRunStatus(params: {
    workflowRunId: string;
  }): Promise<CreRunStatusResponse> {
    const url = new URL(`/workflows/${params.workflowRunId}/status`, this.getBaseUrl());

    const res = await fetch(url, {
      headers: this.getHeaders(),
    });

    if (!res.ok) {
      throw new Error(`CRE getRunStatus failed: ${res.status} ${res.statusText}`);
    }

    const data = (await res.json()) as CreRunStatusResponse;
    return data;
  }
}

