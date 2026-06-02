import {
  HttpException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { AxiosError } from 'axios';
import { GoogleAuth } from 'google-auth-library';
import { lastValueFrom, timeout } from 'rxjs';
import { AiGenerateInput, AiGenerateResult } from './ai-provider.types';

export type GeminiGenerateInput = AiGenerateInput;
export type GeminiGenerateResult = AiGenerateResult;

type ProviderKind = 'direct' | 'vertex';
type ProviderMode = ProviderKind | 'auto';

interface RemoteErrorPayload {
  error?: {
    message?: string;
    status?: string;
  };
}

interface GenerateResponsePayload {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
    finishReason?: string;
  }>;
  promptFeedback?: {
    blockReason?: string;
  };
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  };
}

@Injectable()
export class GeminiService {
  private readonly logger = new Logger(GeminiService.name);
  private readonly googleAuth = new GoogleAuth({
    scopes: ['https://www.googleapis.com/auth/cloud-platform'],
  });
  private cachedVertexAccessToken:
    | {
        expiresAt: number;
        token: string;
      }
    | null = null;
  private vertexAccessTokenPromise: Promise<string> | null = null;

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  private getProviderMode(): ProviderMode {
    return this.configService.get<ProviderMode>('gemini.provider', 'auto');
  }

  private getModel() {
    return this.configService.get<string>('gemini.model', 'gemini-2.5-flash');
  }

  private getTimeoutMs(input?: GeminiGenerateInput) {
    return Math.max(
      input?.timeoutMs ?? 0,
      this.configService.get<number>('gemini.timeoutMs', 20000),
    );
  }

  private getDirectSettings() {
    const apiKey = this.configService.get<string>('gemini.apiKey', '');
    const baseUrl = this.configService
      .get<string>('gemini.baseUrl', 'https://generativelanguage.googleapis.com/v1beta')
      .replace(/\/$/, '');

    return {
      apiKey,
      baseUrl,
      configured: Boolean(apiKey),
      model: this.getModel(),
    };
  }

  private getVertexSettings() {
    const projectId = this.configService.get<string>('gemini.vertexProjectId', '');
    const location = this.configService.get<string>('gemini.vertexLocation', 'us-central1');
    const configuredBaseUrl =
      this.configService.get<string>('gemini.vertexBaseUrl', '').trim();

    return {
      baseUrl: (configuredBaseUrl || 'https://aiplatform.googleapis.com/v1').replace(/\/$/, ''),
      configured: Boolean(projectId),
      location,
      model: this.getModel(),
      projectId,
    };
  }

  private resolveProviderOrder(): ProviderKind[] {
    const mode = this.getProviderMode();
    const direct = this.getDirectSettings();
    const vertex = this.getVertexSettings();

    if (mode === 'direct') {
      return direct.configured ? ['direct'] : [];
    }

    if (mode === 'vertex') {
      return vertex.configured ? ['vertex'] : [];
    }

    if (direct.configured && vertex.configured) {
      return ['direct', 'vertex'];
    }

    if (direct.configured) {
      return ['direct'];
    }

    if (vertex.configured) {
      return ['vertex'];
    }

    return [];
  }

  getSettingsOverview() {
    const direct = this.getDirectSettings();
    const vertex = this.getVertexSettings();

    return {
      provider: this.getProviderMode(),
      model: this.getModel(),
      baseUrl: direct.baseUrl,
      vertexBaseUrl: vertex.baseUrl,
      timeoutMs: this.configService.get<number>('gemini.timeoutMs', 20000),
      configured: this.resolveProviderOrder().length > 0,
      directConfigured: direct.configured,
      vertexConfigured: vertex.configured,
      vertexLocation: vertex.location,
      vertexProjectId: vertex.projectId || undefined,
    };
  }

  async testConnection(prompt = 'InkluSteam.uz AI ulanishini tekshir.') {
    return this.generateText({
      systemInstruction: 'Qisqa va aniq javob bering.',
      history: [],
      message: prompt,
    });
  }

  private async waitBeforeRetry(delayMs: number) {
    await new Promise((resolve) => {
      setTimeout(resolve, delayMs);
    });
  }

  private isRetryableError(error: unknown): boolean {
    if (error instanceof HttpException) {
      return false;
    }

    const axiosError = error as AxiosError<RemoteErrorPayload>;
    const statusCode = axiosError.response?.status ?? 0;

    return (
      error instanceof ServiceUnavailableException ||
      axiosError.code === 'ECONNABORTED' ||
      (error instanceof Error && error.name === 'TimeoutError') ||
      statusCode === 408 ||
      statusCode === 429 ||
      statusCode >= 500
    );
  }

  private isLocationUnsupportedError(error: unknown): boolean {
    const axiosError = error as AxiosError<RemoteErrorPayload>;
    const remoteMessage = axiosError.response?.data?.error?.message?.toLowerCase() ?? '';
    const remoteStatus = axiosError.response?.data?.error?.status ?? '';

    return (
      remoteStatus === 'FAILED_PRECONDITION' &&
      remoteMessage.includes('location') &&
      remoteMessage.includes('not supported')
    );
  }

  private buildRequestBody(input: GeminiGenerateInput) {
    return {
      systemInstruction: {
        parts: [{ text: input.systemInstruction }],
      },
      contents: [
        ...input.history.map((item) => ({
          role: item.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: item.content }],
        })),
        {
          role: 'user',
          parts: [{ text: input.message }],
        },
      ],
    };
  }

  private extractResult(data: GenerateResponsePayload, model: string): GeminiGenerateResult {
    if (data.promptFeedback?.blockReason) {
      throw new ServiceUnavailableException(
        `Gemini blocked the prompt: ${data.promptFeedback.blockReason}`,
      );
    }

    const text =
      data.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? '')
        .join('\n')
        .trim() ?? '';

    if (!text) {
      this.logger.warn(
        `Gemini returned empty content. finishReason=${data.candidates?.[0]?.finishReason ?? 'unknown'}`,
      );
      throw new ServiceUnavailableException('Gemini returned an empty response');
    }

    return {
      text,
      model,
      usage: {
        promptTokens: data.usageMetadata?.promptTokenCount ?? 0,
        candidateTokens: data.usageMetadata?.candidatesTokenCount ?? 0,
        totalTokens: data.usageMetadata?.totalTokenCount ?? 0,
      },
    };
  }

  private buildProviderErrorMessage(error: unknown, provider: ProviderKind): string {
    const axiosError = error as AxiosError<RemoteErrorPayload>;
    const remoteMessage = axiosError.response?.data?.error?.message;

    if (this.isLocationUnsupportedError(error)) {
      if (provider === 'direct') {
        return 'AI xizmati backend serverining Gemini API chiqish hududi Google tomonidan qo‘llab-quvvatlanmayotgani uchun ishlamayapti. So‘rovlar foydalanuvchi brauzeridan emas, server runtime muhitidan yuboriladi. Vertex AI fallback ni yoqing.';
      }

      return 'Vertex AI Gemini so‘rovi bajarilmadi. Google Cloud loyiha, region va Application Default Credentials sozlamalarini tekshiring.';
    }

    if (axiosError.response?.status === 429) {
      return 'AI xizmati vaqtincha band. Bir ozdan so‘ng qayta urinib ko‘ring.';
    }

    return (
      remoteMessage ??
      (provider === 'vertex'
        ? 'Vertex AI Gemini so‘rovi bajarilmadi.'
        : 'Gemini so‘rovi bajarilmadi.')
    );
  }

  private async executeGenerateRequest(
    provider: ProviderKind,
    model: string,
    input: GeminiGenerateInput,
    requester: () => Promise<GenerateResponsePayload>,
  ): Promise<GeminiGenerateResult> {
    const maxRetries = Math.max(0, input.maxRetries ?? 1);

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      try {
        const response = await requester();
        return this.extractResult(response, model);
      } catch (error) {
        if (error instanceof HttpException && !(error instanceof ServiceUnavailableException)) {
          throw error;
        }

        const axiosError = error as AxiosError<RemoteErrorPayload>;
        const remoteMessage = axiosError.response?.data?.error?.message;
        const remoteStatus = axiosError.response?.data?.error?.status;
        const canRetry = attempt < maxRetries && this.isRetryableError(error);

        this.logger.error(
          `Gemini request failed provider=${provider} model=${model} attempt=${attempt + 1}/${maxRetries + 1} status=${axiosError.response?.status ?? 'n/a'} reason=${remoteStatus ?? (error instanceof Error ? error.name : 'unknown')} message=${remoteMessage ?? axiosError.message}`,
        );

        if (canRetry) {
          await this.waitBeforeRetry(Math.min(1500 * (attempt + 1), 5000));
          continue;
        }

        if (error instanceof HttpException) {
          throw error;
        }

        throw new ServiceUnavailableException(
          this.buildProviderErrorMessage(error, provider),
        );
      }
    }

    throw new ServiceUnavailableException(
      provider === 'vertex'
        ? 'Vertex AI Gemini so‘rovi bajarilmadi.'
        : 'Gemini so‘rovi bajarilmadi.',
    );
  }

  private async getVertexAccessToken(): Promise<string> {
    if (this.cachedVertexAccessToken && this.cachedVertexAccessToken.expiresAt > Date.now()) {
      return this.cachedVertexAccessToken.token;
    }

    if (!this.vertexAccessTokenPromise) {
      this.vertexAccessTokenPromise = (async () => {
        const token = await this.googleAuth.getAccessToken();

        if (!token) {
          throw new ServiceUnavailableException(
            'Vertex AI uchun Google Cloud Application Default Credentials topilmadi.',
          );
        }

        this.cachedVertexAccessToken = {
          token,
          expiresAt: Date.now() + 50 * 60_000,
        };

        return token;
      })().finally(() => {
        this.vertexAccessTokenPromise = null;
      });
    }

    return this.vertexAccessTokenPromise;
  }

  private async requestDirect(input: GeminiGenerateInput): Promise<GeminiGenerateResult> {
    const settings = this.getDirectSettings();

    if (!settings.configured) {
      throw new ServiceUnavailableException('Gemini API key is not configured');
    }

    const timeoutMs = this.getTimeoutMs(input);
    const url = `${settings.baseUrl}/models/${settings.model}:generateContent?key=${settings.apiKey}`;

    return this.executeGenerateRequest('direct', settings.model, input, async () => {
      const response = await lastValueFrom(
        this.httpService.post(url, this.buildRequestBody(input)).pipe(timeout(timeoutMs)),
      );

      return response.data as GenerateResponsePayload;
    });
  }

  private async requestVertex(input: GeminiGenerateInput): Promise<GeminiGenerateResult> {
    const settings = this.getVertexSettings();

    if (!settings.configured) {
      throw new ServiceUnavailableException(
        'Vertex AI Gemini loyiha sozlamalari topilmadi.',
      );
    }

    const timeoutMs = this.getTimeoutMs(input);
    const accessToken = await this.getVertexAccessToken();
    const modelPath = `projects/${settings.projectId}/locations/${settings.location}/publishers/google/models/${settings.model}`;
    const url = `${settings.baseUrl}/${modelPath}:generateContent`;

    return this.executeGenerateRequest('vertex', settings.model, input, async () => {
      const response = await lastValueFrom(
        this.httpService
          .post(url, this.buildRequestBody(input), {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          })
          .pipe(timeout(timeoutMs)),
      );

      return response.data as GenerateResponsePayload;
    });
  }

  async generateText(input: GeminiGenerateInput): Promise<GeminiGenerateResult> {
    const providerOrder = this.resolveProviderOrder();

    if (!providerOrder.length) {
      throw new ServiceUnavailableException(
        'AI provider sozlanmagan. GEMINI_API_KEY yoki Vertex AI uchun loyiha va ADC sozlamalarini kiriting.',
      );
    }

    let lastError: unknown = null;

    for (const provider of providerOrder) {
      try {
        if (provider === 'vertex') {
          return await this.requestVertex(input);
        }

        return await this.requestDirect(input);
      } catch (error) {
        lastError = error;

        const canFallbackToVertex =
          provider === 'direct' &&
          providerOrder.includes('vertex') &&
          this.isLocationUnsupportedError(error);

        if (canFallbackToVertex) {
          this.logger.warn(
            'Direct Gemini API request failed because the server runtime location is unsupported. Falling back to Vertex AI.',
          );
          continue;
        }

        throw error;
      }
    }

    if (lastError instanceof HttpException) {
      throw lastError;
    }

    throw new ServiceUnavailableException('AI xizmati vaqtincha ishlamayapti.');
  }
}
