export interface AiGenerateInput {
  systemInstruction: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  message: string;
  timeoutMs?: number;
  maxRetries?: number;
  maxTokens?: number;
  temperature?: number;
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

export type AiProviderName = 'openrouter' | 'gemini' | 'auto';
