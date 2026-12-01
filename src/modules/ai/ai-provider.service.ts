import { Injectable } from '@nestjs/common';
import { AiGenerateInput, AiProviderName } from './ai-provider.types';
import { OpenAiService } from './openai.service';

@Injectable()
export class AiProviderService {
  constructor(private readonly openAiService: OpenAiService) {}

  getSettingsOverview() {
    const provider: AiProviderName = 'openai';
    const openAi = this.openAiService.getSettingsOverview();
    return {
      provider,
      activeProvider: provider,
      ...openAi,
      openAi,
      // Keep the retired settings keys available for existing consumers.
      openRouter: {
        provider: 'openrouter',
        configured: false,
        model: null,
        baseUrl: null,
        timeoutMs: null,
      },
      gemini: {
        provider: 'gemini',
        configured: false,
        model: null,
        baseUrl: null,
        timeoutMs: null,
        directConfigured: false,
        vertexConfigured: false,
      },
    };
  }

  testConnection(prompt?: string) {
    return this.generateText({
      operation: 'settings.test',
      systemInstruction: 'O‘zbek lotin yozuvida bir qisqa jumla bilan javob bering.',
      history: [],
      message: prompt?.trim() || 'AI ulanishi ishlayotganini tasdiqlang.',
      maxTokens: 256,
      maxRetries: 0,
    });
  }

  generateText(input: AiGenerateInput) {
    return this.openAiService.generateText(input);
  }
}
