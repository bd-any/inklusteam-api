import {
  HttpException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
  ForbiddenException,
  HttpStatus,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { AxiosError } from 'axios';
import { lastValueFrom, timeout } from 'rxjs';
import { AiGenerateInput, AiGenerateResult } from './ai-provider.types';

interface OpenRouterChoice {
  message?: {
    content?: string;
  };
}

interface OpenRouterResponsePayload {
  choices?: OpenRouterChoice[];
  model?: string;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
}

interface OpenRouterErrorPayload {
  error?: {
    message?: string;
    code?: number | string;
  };
}

@Injectable()
export class OpenRouterService {
  private readonly logger = new Logger(OpenRouterService.name);
  private readonly defaultSystemInstruction =
    'You are an inclusive STEAM physics assistant for InkluSteam.uz. Answer clearly in Uzbek Latin, never assign final grades, and keep teacher/expert approval required for final conclusions.';

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  private getSettings() {
    return {
      apiKey: this.configService.get<string>('openRouter.apiKey', ''),
      model: this.configService.get<string>('openRouter.model', 'openai/gpt-oss-120b:free'),
      baseUrl: this.configService
        .get<string>('openRouter.baseUrl', 'https://openrouter.ai/api/v1')
        .replace(/\/$/, ''),
      httpReferer: this.configService.get<string>('openRouter.httpReferer', ''),
      appTitle: this.configService.get<string>('openRouter.appTitle', 'InkluSteam.uz'),
      timeoutMs: this.configService.get<number>('openRouter.timeoutMs', 90000),
    };
  }

  getSettingsOverview() {
    const settings = this.getSettings();

    return {
      provider: 'openrouter',
      model: settings.model,
      baseUrl: settings.baseUrl,
      configured: Boolean(settings.apiKey),
      httpReferer: settings.httpReferer || undefined,
      appTitle: settings.appTitle || undefined,
    };
  }

  async testConnection(prompt = 'Salom. Faqat bitta qisqa javob ber.') {
    return this.generateText({
      systemInstruction: '',
      history: [],
      message: prompt,
      maxTokens: 50,
      temperature: 0.2,
    });
  }

  private buildMessages(input: AiGenerateInput) {
    const systemInstruction = [this.defaultSystemInstruction, input.systemInstruction]
      .map((item) => item.trim())
      .filter(Boolean)
      .join('\n');

    return [
      {
        role: 'system',
        content: systemInstruction,
      },
      ...input.history.map((item) => ({
        role: item.role,
        content: item.content,
      })),
      {
        role: 'user',
        content: input.message,
      },
    ];
  }

  private extractResult(data: OpenRouterResponsePayload, fallbackModel: string): AiGenerateResult {
    const text = data.choices?.[0]?.message?.content?.trim() ?? '';

    if (!text) {
      this.logger.warn('OpenRouter returned an empty choices[0].message.content value');
      throw new ServiceUnavailableException('AI provider bo‘sh javob qaytardi. Qayta urinib ko‘ring.');
    }

    return {
      text,
      model: data.model || fallbackModel,
      usage: {
        promptTokens: data.usage?.prompt_tokens ?? 0,
        candidateTokens: data.usage?.completion_tokens ?? 0,
        totalTokens: data.usage?.total_tokens ?? 0,
      },
    };
  }

  private buildProviderException(error: unknown): HttpException {
    const axiosError = error as AxiosError<OpenRouterErrorPayload>;
    const status = axiosError.response?.status;

    if (this.isTimeoutError(error)) {
      return new ServiceUnavailableException(
        'OpenRouter javob berishi uzoq davom etdi. Timeout vaqtini oshiring yoki keyinroq qayta urinib ko‘ring.',
      );
    }

    if (status === 401) {
      return new UnauthorizedException(
        'OpenRouter API kaliti noto‘g‘ri yoki sozlanmagan. Backend .env sozlamasini tekshiring.',
      );
    }

    if (status === 402 || status === 403) {
      return new ForbiddenException(
        'OpenRouter hisobingizda ushbu model yoki provider uchun ruxsat mavjud emas.',
      );
    }

    if (status === 429) {
      return new HttpException(
        'OpenRouter limitiga yoki bepul model kvotasiga yetildi. Bir ozdan so‘ng qayta urinib ko‘ring.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    if (status && status >= 500) {
      return new ServiceUnavailableException(
        'OpenRouter provider vaqtincha ishlamayapti. Keyinroq qayta urinib ko‘ring.',
      );
    }

    return new ServiceUnavailableException(
      'OpenRouter so‘rovi bajarilmadi. AI sozlamalarini tekshiring.',
    );
  }

  private isTimeoutError(error: unknown) {
    const candidate = error as { code?: string; name?: string; message?: string };
    const message = candidate.message?.toLowerCase() ?? '';

    return (
      candidate.code === 'ECONNABORTED' ||
      candidate.name === 'TimeoutError' ||
      candidate.name === 'AbortError' ||
      message.includes('timeout')
    );
  }

  private isRetriableError(error: unknown) {
    const axiosError = error as AxiosError<OpenRouterErrorPayload>;
    const status = axiosError.response?.status;

    return this.isTimeoutError(error) || Boolean(status && status >= 500);
  }

  private async wait(ms: number) {
    await new Promise((resolve) => {
      setTimeout(resolve, ms);
    });
  }

  async generateText(input: AiGenerateInput): Promise<AiGenerateResult> {
    const settings = this.getSettings();

    if (!settings.apiKey) {
      throw new ServiceUnavailableException(
        'OpenRouter API kaliti sozlanmagan. OPENROUTER_API_KEY qiymatini backend .env faylida kiriting.',
      );
    }

    const headers: Record<string, string> = {
      Authorization: `Bearer ${settings.apiKey}`,
      'Content-Type': 'application/json',
    };

    if (settings.httpReferer) {
      headers['HTTP-Referer'] = settings.httpReferer;
    }

    if (settings.appTitle) {
      headers['X-OpenRouter-Title'] = settings.appTitle;
    }

    const timeoutMs = Math.max(input.timeoutMs ?? 0, settings.timeoutMs);
    const maxTokens = input.maxTokens ?? 1500;
    const temperature = input.temperature ?? 0.7;
    const url = `${settings.baseUrl}/chat/completions`;
    const maxAttempts = 2;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const startedAt = Date.now();

      try {
        this.logger.log(
          `OpenRouter request provider=openrouter model=${settings.model} baseUrl=${settings.baseUrl} timeoutMs=${timeoutMs} max_tokens=${maxTokens} attempt=${attempt}/${maxAttempts}`,
        );

        const response = await lastValueFrom(
          this.httpService
            .post(
              url,
              {
                model: settings.model,
                messages: this.buildMessages(input),
                temperature,
                max_tokens: maxTokens,
              },
              { headers, timeout: timeoutMs },
            )
            .pipe(timeout(timeoutMs)),
        );

        const responseTimeMs = Date.now() - startedAt;
        this.logger.log(
          `OpenRouter response provider=openrouter model=${settings.model} status=${response.status} responseTimeMs=${responseTimeMs}`,
        );

        return this.extractResult(response.data as OpenRouterResponsePayload, settings.model);
      } catch (error) {
        if (error instanceof HttpException) {
          throw error;
        }

        const axiosError = error as AxiosError<OpenRouterErrorPayload>;
        const providerMessage = axiosError.response?.data?.error?.message;
        const responseTimeMs = Date.now() - startedAt;
        const retriable = this.isRetriableError(error);
        this.logger.error(
          `OpenRouter request failed provider=openrouter model=${settings.model} baseUrl=${settings.baseUrl} timeoutMs=${timeoutMs} max_tokens=${maxTokens} attempt=${attempt}/${maxAttempts} status=${axiosError.response?.status ?? 'n/a'} code=${axiosError.code ?? 'n/a'} responseTimeMs=${responseTimeMs} message=${providerMessage ?? axiosError.message}`,
        );

        if (retriable && attempt < maxAttempts) {
          await this.wait(1000);
          continue;
        }

        throw this.buildProviderException(error);
      }
    }

    throw new ServiceUnavailableException('OpenRouter xizmati vaqtincha ishlamayapti.');
  }
}
