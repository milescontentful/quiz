import { z } from 'zod';
import {
  FlowSchema,
  StartNodeSchema,
  QuestionNodeSchema,
  ResultNodeSchema,
  FlowNodeSchema,
  AnswerSchema,
} from './lib/flowSchema';

export type Flow = z.infer<typeof FlowSchema>;
export type StartNode = z.infer<typeof StartNodeSchema>;
export type QuestionNode = z.infer<typeof QuestionNodeSchema>;
export type ResultNode = z.infer<typeof ResultNodeSchema>;
export type FlowNode = z.infer<typeof FlowNodeSchema>;
export type Answer = z.infer<typeof AnswerSchema>;

export type QuizStatus = 'draft' | 'in-review' | 'live';
export type QuizType = 'product-finder' | 'onboarding' | 'lead-gen' | 'calculator' | 'preference';

export type QuizEntry = {
  sys: { id: string; version: number };
  fields: {
    name?: { 'en-US': string };
    slug?: { 'en-US': string };
    quizType?: { 'en-US': QuizType };
    status?: { 'en-US': QuizStatus };
    generationPrompt?: { 'en-US': string };
    audience?: { 'en-US': string };
    tone?: { 'en-US': 'casual' | 'professional' | 'educational' | 'playful' };
    goal?: { 'en-US': string };
    industry?: { 'en-US': string };
    quizLength?: { 'en-US': '3' | '5' | '7' };
    quizOutline?: { 'en-US': string };
    flow?: { 'en-US': Flow };
    resultPages?: { 'en-US': Array<{ sys: { id: string; type: 'Link'; linkType: 'Entry' } }> };
  };
};
