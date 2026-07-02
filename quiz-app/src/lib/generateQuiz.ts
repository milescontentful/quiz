import Anthropic from '@anthropic-ai/sdk';
import { nanoid } from 'nanoid';
import { FlowSchema } from './flowSchema';
import type { Flow } from '../types';

export type GenerateOptions = {
  prompt: string;
  audience?: string;
  tone?: string;
};

const SUGGEST_SYSTEM = `You are a quiz designer. Given a topic, return a plain-English outline of a quiz that will be built as an interactive flow.

Format your response as:
**Quiz title:** <title>

**Overview:** <1-2 sentences on what this quiz does>

**Questions (3-5):**
1. <question text> — Answers: <answer A>, <answer B>, <answer C or more>
2. ...

**Results (2-4):**
- <result label>: <who gets this result and why>
- ...

Keep it clear and concise. This outline will be reviewed before building.`;

const BUILD_SYSTEM = `You are a quiz flow builder. Given a plain-English outline, return a JSON object matching this exact schema:

{
  "version": 1,
  "startNodeId": "<id of the start node>",
  "nodes": [
    { "id": "...", "type": "start", "nextNodeId": "<id of first question>", "position": { "x": 300, "y": 50 } },
    {
      "id": "...", "type": "question",
      "questionText": "...",
      "fieldType": "single-choice",
      "answers": [
        { "id": "...", "label": "...", "nextNodeId": "<id of next question or result>" }
      ],
      "position": { "x": ..., "y": ... }
    },
    { "id": "...", "type": "result", "label": "...", "resultEntry": null, "position": { "x": ..., "y": ... } }
  ]
}

Rules:
- Every answer must have a nextNodeId pointing to an existing node id
- The start node nextNodeId must point to the first question
- Use short, clear IDs (e.g. "start-1", "q-1", "q-2", "r-good", "r-better")
- Layout nodes top-to-bottom: start at y=50, first question at y=280, each subsequent question 380px lower, results 420px below the last question
- Space nodes horizontally with at least 350px between sibling branches
- Question nodes are tall (300-400px) — account for this in vertical spacing
- Return ONLY valid JSON, no markdown, no explanation`;

function remapIds(parsed: any): Flow {
  const idMap = new Map<string, string>();
  const remap = (id: string) => {
    if (!idMap.has(id)) idMap.set(id, nanoid());
    return idMap.get(id)!;
  };

  const remappedNodes = parsed.nodes.map((node: any) => {
    const newId = remap(node.id);
    if (node.type === 'start') {
      return { ...node, id: newId, nextNodeId: node.nextNodeId ? remap(node.nextNodeId) : null };
    }
    if (node.type === 'question') {
      return {
        ...node,
        id: newId,
        answers: node.answers.map((a: any) => ({
          ...a,
          id: nanoid(),
          nextNodeId: a.nextNodeId ? remap(a.nextNodeId) : '',
        })),
      };
    }
    return { ...node, id: newId, resultEntry: null };
  });

  return FlowSchema.parse({
    version: 1,
    startNodeId: remap(parsed.startNodeId),
    nodes: remappedNodes,
  });
}

const QUIZ_TYPES = ['product-finder', 'onboarding', 'lead-gen', 'assessment', 'calculator', 'preference', 'diagnostic'] as const;
export type QuizTypeSlug = typeof QUIZ_TYPES[number];

export async function detectQuizType(apiKey: string, prompt: string): Promise<QuizTypeSlug> {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  const message = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 20,
    system: `You classify quiz intent. Given a description, reply with exactly one of: ${QUIZ_TYPES.join(', ')}. No other text.`,
    messages: [{ role: 'user', content: prompt }],
  });
  const raw = (message.content.find((b) => b.type === 'text')?.text ?? '').trim().toLowerCase() as QuizTypeSlug;
  return QUIZ_TYPES.includes(raw) ? raw : 'product-finder';
}

export async function suggestQuizOutline(apiKey: string, options: GenerateOptions): Promise<string> {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });

  const userMsg = [
    `Create a quiz about: ${options.prompt}`,
    options.audience ? `Target audience: ${options.audience}` : '',
    options.tone ? `Tone: ${options.tone}` : '',
  ].filter(Boolean).join('\n');

  const message = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 1024,
    system: SUGGEST_SYSTEM,
    messages: [{ role: 'user', content: userMsg }],
  });

  return message.content.find((b) => b.type === 'text')?.text ?? '';
}

export async function buildQuizFromOutline(apiKey: string, outline: string): Promise<Flow> {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });

  const message = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 2048,
    system: BUILD_SYSTEM,
    messages: [{ role: 'user', content: `Build this quiz:\n\n${outline}` }],
  });

  const text = message.content.find((b) => b.type === 'text')?.text ?? '';
  const json = text.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '').trim();
  return remapIds(JSON.parse(json));
}

// ponytail: kept for backwards compat with any direct callers
export async function generateQuizFlow(apiKey: string, options: GenerateOptions): Promise<Flow> {
  const outline = await suggestQuizOutline(apiKey, options);
  return buildQuizFromOutline(apiKey, outline);
}
