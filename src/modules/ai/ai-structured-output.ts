import * as Joi from 'joi';
import { AiGenerateInput } from './ai-provider.types';

const keys = ['A', 'B', 'C', 'D'] as const;
type AnswerKey = (typeof keys)[number];

export interface PlannedTopic {
  title: string;
  description: string;
  keyConcepts: string[];
}

export interface GeneratedTest {
  title: string;
  description?: string;
  questions: Array<{
    prompt: string;
    options: Array<{ key: AnswerKey; text: string }>;
    correctOption: AnswerKey;
    explanation?: string;
  }>;
}

export interface GeneratedTopic extends PlannedTopic {
  content: string;
  homework: string;
  warnings?: string[];
  test: GeneratedTest | null;
}

const string = { type: 'string' };
const optionalString = { type: ['string', 'null'] };
const array = (items: Record<string, unknown>) => ({ type: 'array', items });
const object = (properties: Record<string, unknown>) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const answerKey = { type: 'string', enum: keys };
const plannedTopic = { title: string, description: string, keyConcepts: array(string) };
const testDefinition = object({
  title: string,
  description: optionalString,
  questions: array(
    object({
      prompt: string,
      options: array(object({ key: answerKey, text: string })),
      correctOption: answerKey,
      explanation: optionalString,
    }),
  ),
});
const text = () => Joi.string().trim().min(1).required();
const optionalText = () => Joi.string().trim().empty('').allow(null);
const distinct = (value: string) => value.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ');
const exact = (item: Joi.Schema, count: number) => Joi.array().items(item).length(count).required();
const topicFields = {
  title: text().max(150),
  description: text(),
  keyConcepts: Joi.array().items(text()).max(8).required(),
};
const testValidator = (count: number) =>
  Joi.object({
    title: text().min(3),
    description: optionalText(),
    questions: exact(
      Joi.object({
        prompt: text().min(3),
        options: exact(
          Joi.object({
            key: Joi.string()
              .valid(...keys)
              .required(),
            text: text(),
          }),
          4,
        )
          .unique('key')
          .unique((a, b) => distinct(a.text) === distinct(b.text)),
        correctOption: Joi.string()
          .valid(...keys)
          .required(),
        explanation: optionalText(),
      }),
      count,
    ).unique((a, b) => distinct(a.prompt) === distinct(b.prompt)),
  }).required();

export interface StructuredOutput<T> {
  schema: NonNullable<AiGenerateInput['schema']>;
  validate: (value: unknown) => T;
}

function output<T>(
  name: string,
  definition: Record<string, unknown>,
  validator: Joi.Schema,
): StructuredOutput<T> {
  return {
    schema: { name, definition },
    validate: (value) => {
      const validated = validator.validate(value);
      if (validated.error) throw validated.error;
      return validated.value as T;
    },
  };
}

export const coursePlanOutput = (count: number) =>
  output<{
    courseTitle: string;
    subject: string | null;
    difficultyLevel: string | null;
    topics: PlannedTopic[];
  }>(
    'course_plan',
    object({
      courseTitle: string,
      subject: optionalString,
      difficultyLevel: optionalString,
      topics: array(object(plannedTopic)),
    }),
    Joi.object({
      courseTitle: text().max(150),
      subject: optionalText().max(120),
      difficultyLevel: optionalText().max(80),
      topics: exact(Joi.object(topicFields), count).unique(
        (a, b) => distinct(a.title) === distinct(b.title),
      ),
    }).required(),
  );

export const courseTopicOutput = (includeTest: boolean, count: number) =>
  output<{
    topic: GeneratedTopic;
  }>(
    'course_topic',
    object({
      topic: object({
        ...plannedTopic,
        content: string,
        homework: string,
        test: includeTest ? testDefinition : { type: 'null' },
      }),
    }),
    Joi.object({
      topic: Joi.object({
        ...topicFields,
        content: text(),
        homework: text(),
        test: includeTest ? testValidator(count) : Joi.valid(null).required(),
      }).required(),
    }).required(),
  );

export const teacherTestOutput = (count: number) =>
  output<{ test: GeneratedTest }>(
    'teacher_test',
    object({ test: testDefinition }),
    Joi.object({ test: testValidator(count) }).required(),
  );

export const scenarioOutput = output<{ setup: string; steps: string[]; recommendations: string[] }>(
  'lesson_scenario',
  object({ setup: string, steps: array(string), recommendations: array(string) }),
  Joi.object({
    setup: text(),
    steps: Joi.array().items(text()).min(1).required(),
    recommendations: Joi.array().items(text()).min(1).required(),
  }).required(),
);

export function normalizeTest(test: GeneratedTest): GeneratedTest {
  return {
    ...test,
    description: test.description ?? undefined,
    questions: test.questions.map((question) => ({
      ...question,
      options: [...question.options].sort((a, b) => a.key.localeCompare(b.key)),
      explanation: question.explanation ?? undefined,
    })),
  };
}

export function validateSavedTopics(
  value: unknown,
  includeTest: boolean,
  count: number,
): GeneratedTopic[] {
  const validator = Joi.array()
    .min(1)
    .max(20)
    .items(
      Joi.object({
        ...topicFields,
        keyConcepts: topicFields.keyConcepts.optional().default([]),
        content: text(),
        homework: text(),
        warnings: Joi.array().items(text()).optional(),
        generationError: Joi.string().valid('').optional(),
        test: includeTest ? testValidator(count) : Joi.valid(null).optional(),
      }),
    )
    .unique((a, b) => distinct(a.title) === distinct(b.title))
    .required();
  const { error, value: topics } = validator.validate(value);
  if (error) throw error;
  return (topics as GeneratedTopic[]).map((topic) => ({
    ...topic,
    test: topic.test ? normalizeTest(topic.test) : null,
  }));
}
