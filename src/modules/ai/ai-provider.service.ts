import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiGenerateInput, AiGenerateResult, AiProviderName } from './ai-provider.types';
import { GeminiService } from './gemini.service';
import { OpenRouterService } from './openrouter.service';

@Injectable()
export class AiProviderService {
  constructor(
    private readonly configService: ConfigService,
    private readonly openRouterService: OpenRouterService,
    private readonly geminiService: GeminiService,
  ) {}

  private getProvider(): AiProviderName {
    return this.configService.get<AiProviderName>('ai.provider', 'openrouter');
  }

  private getProviderOrder(): Array<'openrouter' | 'gemini'> {
    const provider = this.getProvider();

    if (provider === 'gemini') {
      return ['gemini'];
    }

    if (provider === 'auto') {
      const openRouterConfigured = this.openRouterService.getSettingsOverview().configured;
      return openRouterConfigured ? ['openrouter', 'gemini'] : ['gemini'];
    }

    return ['openrouter'];
  }

  getSettingsOverview() {
    const provider = this.getProvider();
    const openRouter = this.openRouterService.getSettingsOverview();
    const gemini = this.geminiService.getSettingsOverview();
    const activeProvider = provider === 'auto' ? this.getProviderOrder()[0] : provider;
    const active = activeProvider === 'gemini' ? gemini : openRouter;

    return {
      ...active,
      provider,
      activeProvider,
      openRouter,
      gemini,
      configured:
        provider === 'auto'
          ? this.getProviderOrder().some((item) =>
              item === 'openrouter' ? openRouter.configured : gemini.configured,
            )
          : active.configured,
    };
  }

  async testConnection(prompt?: string) {
    const provider = this.getProviderOrder()[0];

    if (provider === 'gemini') {
      return this.geminiService.testConnection(prompt);
    }

    return this.openRouterService.testConnection(prompt);
  }

  async generateText(input: AiGenerateInput): Promise<AiGenerateResult> {
    const providerOrder = this.getProviderOrder();

    if (!providerOrder.length) {
      throw new ServiceUnavailableException('AI provider sozlanmagan.');
    }

    let lastError: unknown = null;

    for (const provider of providerOrder) {
      try {
        if (provider === 'gemini') {
          return await this.geminiService.generateText(input);
        }

        return await this.openRouterService.generateText(input);
      } catch (error) {
        lastError = error;

        if (this.getProvider() === 'auto' && providerOrder.length > 1) {
          continue;
        }

        throw error;
      }
    }

    if (lastError) {
      throw lastError;
    }

    throw new ServiceUnavailableException('AI xizmati vaqtincha ishlamayapti.');
  }
}
