import { z } from 'zod';

export const AnswerSchema = z.object({
  id: z.string(),
  label: z.string(),
  nextNodeId: z.string(),
});

const PositionSchema = z.object({ x: z.number(), y: z.number() });

export const StartNodeSchema = z.object({
  id: z.string(),
  type: z.literal('start'),
  nextNodeId: z.string().nullable(),
  position: PositionSchema,
});

export const QuestionNodeSchema = z.object({
  id: z.string(),
  type: z.literal('question'),
  questionText: z.string(),
  fieldType: z.enum(['single-choice', 'multi-choice']),
  answers: z.array(AnswerSchema),
  position: PositionSchema,
});

export const ResultNodeSchema = z.object({
  id: z.string(),
  type: z.literal('result'),
  label: z.string(),
  resultEntry: z
    .object({ sys: z.object({ id: z.string(), linkType: z.literal('Entry'), type: z.literal('Link') }) })
    .nullable(),
  position: PositionSchema,
});

export const FlowNodeSchema = z.discriminatedUnion('type', [
  StartNodeSchema,
  QuestionNodeSchema,
  ResultNodeSchema,
]);

export const FlowSchema = z.object({
  version: z.literal(1),
  startNodeId: z.string(),
  nodes: z.array(FlowNodeSchema),
});
