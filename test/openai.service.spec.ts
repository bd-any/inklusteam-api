import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import configuration from '../src/config/configuration';
import { envValidationSchema } from '../src/config/env.validation';
import { AiProviderService } from '../src/modules/ai/ai-provider.service';
import { OpenAiService } from '../src/modules/ai/openai.service';

const input = {
  systemInstruction: 'Fizika yordamchisi',
  history: [],
  message: 'Salom',
  maxRetries: 0,
};
const output = {
  object: 'response',
  status: 'completed',
  model: 'gpt-6-luna',
  output: [
    { type: 'reasoning', summary: [] },
    { type: 'message', content: [{ type: 'output_text', text: 'Salom!' }] },
  ],
  usage: { input_tokens: 12, output_tokens: 23, total_tokens: 35 },
};
const json = (body: unknown, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });

describe('OpenAI Responses provider', () => {
  let fetchMock: jest.SpyInstance;
  const config = { openai: { apiKey: 'test-only-key', model: 'gpt-6-luna', timeoutMs: 3000 } };

  beforeEach(() => {
    fetchMock = jest.spyOn(globalThis, 'fetch');
  });
  afterEach(() => fetchMock.mockRestore());

  it('loads the default model and rejects invalid quotas and legacy provider names', () => {
    expect(configuration().ai.provider).toBe('openai');
    const provider = envValidationSchema.extract('AI_PROVIDER');
    expect(provider.validate(undefined).value).toBe('openai');
    expect(provider.validate('gemini').error).toBeDefined();
    const limit = envValidationSchema.extract('AI_DAILY_LIMIT');
    expect(limit.validate(0).error).toBeUndefined();
    expect(limit.validate(-1).error).toBeDefined();
    expect(limit.validate(1.5).error).toBeDefined();
  });

  it('uses Nest DI for settings and the SDK for reasoning-first output and usage', async () => {
    const module = await Test.createTestingModule({
      providers: [
        OpenAiService,
        AiProviderService,
        { provide: ConfigService, useValue: new ConfigService(config) },
      ],
    }).compile();
    try {
      const provider = module.get(AiProviderService);
      fetchMock.mockResolvedValueOnce(json(output));
      await expect(provider.testConnection()).resolves.toEqual({
        text: 'Salom!',
        model: 'gpt-6-luna',
        usage: { promptTokens: 12, candidateTokens: 23, totalTokens: 35 },
      });
      expect(provider.getSettingsOverview()).toMatchObject({
        provider: 'openai',
        configured: true,
      });
      expect(JSON.stringify(provider.getSettingsOverview())).not.toContain(config.openai.apiKey);
      const [url, request] = fetchMock.mock.calls[0];
      expect(String(url)).toBe('https://api.openai.com/v1/responses');
      expect(request.method).toBe('POST');
      expect(new Headers(request.headers).get('authorization')).toBe('Bearer test-only-key');
      expect(JSON.parse(request.body)).toMatchObject({
        model: 'gpt-6-luna',
        max_output_tokens: 256,
        reasoning: { effort: 'none' },
        store: false,
      });
    } finally {
      await module.close();
    }
  });

  it.each([
    ['empty output', { ...output, output: [] }, 'bo‘sh javob'],
    [
      'incomplete',
      { ...output, status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' } },
      'yakunlay olmadi',
    ],
    [
      'refusal',
      {
        ...output,
        output: [{ type: 'message', content: [{ type: 'refusal', refusal: 'private' }] }],
      },
      'javob bera olmadi',
    ],
  ])('rejects %s even at HTTP 200', async (_name, body, expected) => {
    fetchMock.mockResolvedValueOnce(json(body));
    await expect(new OpenAiService(new ConfigService(config)).generateText(input)).rejects.toThrow(
      expected,
    );
  });

  it.each([
    [401, 'invalid_api_key', 'API kalitini'],
    [404, 'model_not_found', 'modeliga'],
    [400, 'unsupported_parameter', 'parametrlarini'],
    [429, 'insufficient_quota', 'to‘lov'],
    [429, 'rate_limit_exceeded', 'so‘rovlar limiti'],
  ])('maps upstream HTTP %s and code %s to a safe error', async (status, code, expected) => {
    fetchMock.mockResolvedValueOnce(
      json({ error: { code, message: 'private upstream detail' } }, status),
    );
    const maxRetries = code === 'rate_limit_exceeded' ? 0 : 2;
    await expect(
      new OpenAiService(new ConfigService(config)).generateText({ ...input, maxRetries }),
    ).rejects.toThrow(expected);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries a transient connection failure once and never forwards the old temperature', async () => {
    fetchMock
      .mockRejectedValueOnce(new TypeError('network failure'))
      .mockResolvedValueOnce(json(output));
    await expect(
      new OpenAiService(new ConfigService(config)).generateText({
        ...input,
        maxRetries: 1,
        temperature: 0.7,
        schema: { name: 'draft', definition: { type: 'object' } },
      }),
    ).resolves.toMatchObject({ text: 'Salom!' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const params = JSON.parse(fetchMock.mock.calls[1][1].body);
    expect(params.temperature).toBeUndefined();
    expect(params.text.format).toMatchObject({ type: 'json_schema', name: 'draft', strict: true });
  });

  it('returns an actionable failure with no credential or network request', async () => {
    const provider = new OpenAiService(new ConfigService({ openai: { model: 'gpt-6-luna' } }));
    await expect(provider.generateText(input)).rejects.toThrow('API kaliti sozlanmagan');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
