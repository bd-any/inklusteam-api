export interface AiGenerateInput {
  systemInstruction: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  message: string;
  timeoutMs?: number;
  maxRetries?: number;
  maxTokens?: number;
  temperature?: number;
  operation?: string;
  signal?: AbortSignal;
  schema?: { name: string; definition: Record<string, unknown> };
}

export interface AiGenerateResult {
  text: string;
  model: string;
  usage: {
    promptTokens: number;
    candidateTokens: number;
    totalTokens: number;
  };
}

export type AiProviderName = 'openai';
