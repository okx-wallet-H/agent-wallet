interface AgentMetrics {
  totalRequests: number;
  totalTokensUsed: number;
  totalToolCalls: number;
  totalErrors: number;
  avgResponseMs: number;
}

class MetricsCollector {
  private metrics = new Map<string, AgentMetrics>();

  private getOrCreate(agentId: string): AgentMetrics {
    if (!this.metrics.has(agentId)) {
      this.metrics.set(agentId, {
        totalRequests: 0, totalTokensUsed: 0,
        totalToolCalls: 0, totalErrors: 0, avgResponseMs: 0,
      });
    }
    return this.metrics.get(agentId)!;
  }

  recordRequest(agentId: string, durationMs: number, toolCalls: number, tokens: number) {
    const m = this.getOrCreate(agentId);
    m.totalRequests++;
    m.totalTokensUsed += tokens;
    m.totalToolCalls += toolCalls;
    m.avgResponseMs = (m.avgResponseMs * (m.totalRequests - 1) + durationMs) / m.totalRequests;
  }

  recordError(agentId: string) {
    this.getOrCreate(agentId).totalErrors++;
  }

  getAll(): Record<string, AgentMetrics> {
    return Object.fromEntries(this.metrics);
  }

  getHealth() {
    return {
      agents: this.getAll(),
      uptime: process.uptime(),
      memory: process.memoryUsage(),
    };
  }
}

export const metrics = new MetricsCollector();
