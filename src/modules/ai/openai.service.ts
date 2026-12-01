import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import type { Response as OpenAiResponse } from 'openai/resources/responses/responses';
import { AiGenerateInput, AiGenerateResult } from './ai-provider.types';

const endpoint = 'https://api.openai.com/v1';
const messages = {
  configuration: 'OpenAI API kaliti sozlanmagan.',
  authentication: 'OpenAI API kalitini tekshiring.',
  model: 'Sozlangan OpenAI modeliga kirish huquqini tekshiring.',
  parameters: 'OpenAI so‘rov parametrlarini qabul qilmadi.',
  billing: 'OpenAI hisobining to‘lov sozlamalari yoki kvotasini tekshiring.',
  rate_limit: 'OpenAI so‘rovlar limiti vaqtincha to‘ldi. Birozdan so‘ng qayta urining.',
  timeout: 'OpenAI javobi uchun ajratilgan vaqt tugadi. Qayta urining.',
  cancelled: 'AI so‘rovi bekor qilindi.',
  dns: 'OpenAI manzilini aniqlashda tarmoq xatosi yuz berdi.',
  tls: 'OpenAI bilan xavfsiz ulanishda xatolik yuz berdi.',
  network: 'OpenAI bilan tarmoq ulanishida xatolik yuz berdi.',
  upstream: 'OpenAI xizmati vaqtincha javob bermayapti. Qayta urining.',
  empty: 'OpenAI bo‘sh javob qaytardi. Qayta urining.',
  incomplete: 'OpenAI javobni yakunlay olmadi. Qayta urining.',
  refusal: 'AI ushbu so‘rovga javob bera olmadi. Savolni qayta ifodalang.',
} as const;
type Failure = keyof typeof messages;

@Injectable()
export class OpenAiService {
  private readonly logger = new Logger(OpenAiService.name);
  private readonly client?: OpenAI;
  private readonly model: string;
  private readonly timeoutMs: number;
  private activeRequests = 0;

  constructor(config: ConfigService) {
    const apiKey = config.get('openai.apiKey', '').trim();
    this.model = config.get('openai.model', 'gpt-6-luna').trim();
    this.timeoutMs = config.get('openai.timeoutMs', 75_000);
    if (apiKey) {
      this.client = new OpenAI({ apiKey, baseURL: endpoint, maxRetries: 0, logLevel: 'off' });
    }
  }

  getSettingsOverview() {
    return {
      model: this.model,
      configured: Boolean(this.client),
      baseUrl: endpoint,
      timeoutMs: this.timeoutMs,
    };
  }

  private classify(error: unknown): Failure {
    if (
      error instanceof OpenAI.APIUserAbortError ||
      (error instanceof Error && error.name === 'AbortError')
    )
      return 'cancelled';
    if (error instanceof OpenAI.APIConnectionTimeoutError) return 'timeout';
    if (error instanceof OpenAI.APIConnectionError) {
      const cause = error.cause as { code?: string; cause?: { code?: string } } | undefined;
      const code = cause?.cause?.code ?? cause?.code ?? '';
      if (['ENOTFOUND', 'EAI_AGAIN'].includes(code)) return 'dns';
      if (/TLS|SSL|CERT/.test(code)) return 'tls';
      return 'network';
    }
    if (error instanceof OpenAI.APIError) {
      if (error.status === 401) return 'authentication';
      if (
        error.code === 'insufficient_quota' ||
        error.code === 'billing_hard_limit_reached' ||
        error.status === 402
      )
        return 'billing';
      if (error.code === 'model_not_found' || error.status === 403 || error.status === 404)
        return 'model';
      if (error.status === 429) return 'rate_limit';
      if (error.status === 408) return 'timeout';
      if (error.status === 409 || (error.status ?? 0) >= 500) return 'upstream';
      if ((error.status ?? 0) >= 400) return 'parameters';
    }
    return 'upstream';
  }

  async generateText(input: AiGenerateInput): Promise<AiGenerateResult> {
    const client = this.client;
    if (!client) throw new ServiceUnavailableException(messages.configuration);
    if (this.activeRequests >= 8) {
      throw new ServiceUnavailableException('AI xizmati band. Birozdan so‘ng qayta urining.');
    }
    this.activeRequests++;
    try {
      return await this.request(client, input);
    } finally {
      this.activeRequests--;
    }
  }

  private async request(client: OpenAI, input: AiGenerateInput): Promise<AiGenerateResult> {
    const timeout = input.timeoutMs ?? this.timeoutMs;
    const deadline = Date.now() + timeout;
    const timedOut = AbortSignal.timeout(timeout);
    const signal = input.signal ? AbortSignal.any([input.signal, timedOut]) : timedOut;
    const maxRetries = Math.min(2, Math.max(0, input.maxRetries ?? 1));
    const correlationId = randomUUID();
    const context = `operation=${input.operation ?? 'generation'} model=${this.model} correlationId=${correlationId}`;
    const request: OpenAI.Responses.ResponseCreateParamsNonStreaming = {
      model: this.model,
      instructions: input.systemInstruction,
      input: [...input.history, { role: 'user', content: input.message }],
      store: false,
      max_output_tokens: input.maxTokens ?? 3000,
      // Luna defaults to medium reasoning. Use none for a small probe and low for educational generation.
      ...(/^gpt-6-luna(?:-|$)/.test(this.model)
        ? { reasoning: { effort: input.operation === 'settings.test' ? 'none' : 'low' } }
        : {}),
      ...(input.schema
        ? {
            text: {
              format: {
                type: 'json_schema',
                name: input.schema.name,
                schema: input.schema.definition,
                strict: true,
              },
            },
          }
        : {}),
    };

    for (let attempt = 0; ; attempt++) {
      const started = Date.now();
      let result: { data: OpenAiResponse; response: Response; request_id: string | null };
      try {
        if (input.signal?.aborted) throw new ServiceUnavailableException(messages.cancelled);
        result = await client.responses
          .create(request, {
            timeout: Math.max(1, deadline - started),
            signal,
            headers: { 'X-Client-Request-Id': correlationId },
          })
          .withResponse();
      } catch (error) {
        const category = input.signal?.aborted
          ? 'cancelled'
          : timedOut.aborted
            ? 'timeout'
            : this.classify(error);
        const status = error instanceof OpenAI.APIError ? error.status : undefined;
        const requestId = error instanceof OpenAI.APIError ? error.requestID : undefined;
        this.logger.warn(
          `${context} category=${category} status=${status ?? '-'} requestId=${requestId ?? '-'} durationMs=${Date.now() - started}`,
        );
        const retryAfter =
          error instanceof OpenAI.APIError ? error.headers?.get('retry-after') : null;
        const backoff = retryAfter
          ? Math.max(
              250,
              /^\d+(\.\d+)?$/.test(retryAfter)
                ? Number(retryAfter) * 1000
                : Date.parse(retryAfter) - Date.now() || 0,
            )
          : 350 * 2 ** attempt + Math.floor(Math.random() * 150);
        if (
          attempt >= maxRetries ||
          Date.now() + backoff >= deadline ||
          !(['network', 'dns', 'rate_limit', 'upstream'] as Failure[]).includes(category)
        ) {
          throw new ServiceUnavailableException(messages[category]);
        }
        try {
          await delay(backoff, undefined, { signal });
        } catch {
          throw new ServiceUnavailableException(
            input.signal?.aborted ? messages.cancelled : messages.timeout,
          );
        }
        continue;
      }

      const { data, response, request_id: requestId } = result;
      const refused = data.output?.some(
        (item) => item.type === 'message' && item.content.some((part) => part.type === 'refusal'),
      );
      const text = data.output_text?.trim();
      const reason = data.incomplete_details?.reason;
      const safeReason =
        reason === 'max_output_tokens' || reason === 'content_filter' ? reason : '-';
      const failure =
        refused || reason === 'content_filter'
          ? 'refusal'
          : data.status === 'failed'
            ? 'upstream'
            : data.status === 'cancelled'
              ? 'cancelled'
              : data.status !== 'completed'
                ? 'incomplete'
                : !text
                  ? 'empty'
                  : undefined;
      const usage = {
        promptTokens: data.usage?.input_tokens ?? 0,
        candidateTokens: data.usage?.output_tokens ?? 0,
        totalTokens: data.usage?.total_tokens ?? 0,
      };
      const diagnostics = `${context} status=${response.status} requestId=${requestId ?? '-'} responseStatus=${data.status ?? '-'} reason=${safeReason} durationMs=${Date.now() - started} inputTokens=${usage.promptTokens} outputTokens=${usage.candidateTokens} totalTokens=${usage.totalTokens}`;
      if (failure) {
        this.logger.warn(`${diagnostics} category=${failure}`);
        throw new ServiceUnavailableException(messages[failure]);
      }
      this.logger.log(diagnostics);
      return { text: text!, model: data.model || this.model, usage };
    }
  }
}
