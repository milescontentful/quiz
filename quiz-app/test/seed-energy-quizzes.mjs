/**
 * Seeds 6 energy-themed demo quizzes — one per quiz type.
 * Run: node test/seed-energy-quizzes.mjs
 */
import Anthropic from '@anthropic-ai/sdk';

const ANTHROPIC_KEY = process.env.ANTHROPIC_KEY;
const CMA_TOKEN = process.env.CMA_TOKEN;
const SPACE_ID = 'qytp95jwpg2e';
const ENV_ID = 'master';
const BASE = `https://api.contentful.com/spaces/${SPACE_ID}/environments/${ENV_ID}`;
const HEADERS = { Authorization: `Bearer ${CMA_TOKEN}`, 'Content-Type': 'application/json' };

if (!ANTHROPIC_KEY || !CMA_TOKEN) {
  console.error('Set ANTHROPIC_KEY and CMA_TOKEN env vars');
  process.exit(1);
}

const ai = new Anthropic({ apiKey: ANTHROPIC_KEY });

const QUIZZES = [
  {
    type: 'product-finder',
    name: 'Find Your Solar Solution',
    slug: 'find-your-solar-solution',
    tag: 'solar',
    tagLabel: 'Solar',
    tone: 'professional',
    prompt: 'Help homeowners find the right solar panel package (basic, standard, premium) based on home size, energy usage, and budget',
  },
  {
    type: 'onboarding',
    name: 'Welcome to CleanGrid',
    slug: 'welcome-to-cleangrid',
    tag: 'onboarding',
    tagLabel: 'Onboarding',
    tone: 'casual',
    prompt: 'Onboard a new smart home energy customer — learn their habits, home size, EV ownership, and set up their energy profile',
  },
  {
    type: 'lead-gen',
    name: 'Is Your Business Ready for Net Zero?',
    slug: 'business-net-zero-readiness',
    tag: 'enterprise',
    tagLabel: 'Enterprise',
    tone: 'professional',
    prompt: 'Qualify B2B leads for an enterprise energy management platform — identify industry, facility size, current energy spend, and decision timeline',
  },
  {
    type: 'assessment',
    name: 'Home Energy Efficiency Audit',
    slug: 'home-energy-efficiency-audit',
    tag: 'efficiency',
    tagLabel: 'Efficiency',
    tone: 'educational',
    prompt: 'Score a homeowner\'s energy efficiency across insulation, appliances, heating/cooling, and lighting — give them a grade and top 3 improvements',
  },
  {
    type: 'calculator',
    name: 'EV Charging Cost Estimator',
    slug: 'ev-charging-cost-estimator',
    tag: 'ev',
    tagLabel: 'EV',
    tone: 'professional',
    prompt: 'Estimate the monthly cost of charging an EV at home based on vehicle type, daily mileage, and charging preference',
  },
  {
    type: 'preference',
    name: 'Your Renewable Energy Personality',
    slug: 'renewable-energy-personality',
    tag: 'lifestyle',
    tagLabel: 'Lifestyle',
    tone: 'playful',
    prompt: 'Match users to their renewable energy personality (Solar Dreamer, Wind Warrior, Grid Guardian, Efficiency Nerd) based on lifestyle and values',
  },
];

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
- ONLY 2-4 questions maximum
- Every answer nextNodeId must point to an existing node id
- The start node nextNodeId must point to the first question
- Use short readable IDs like "start-1", "q-1", "q-2", "r-basic", "r-premium"
- Layout: start y=50, q1 y=300, q2 y=680, q3 y=1060, results below last question with 400px gap
- Space result nodes horizontally: 300px apart minimum
- Return ONLY valid JSON, no markdown, no explanation`;

async function generate(quiz) {
  console.log(`\n⚡ [${quiz.type}] ${quiz.name}`);

  const outlineResp = await ai.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 1024,
    system: `You are a quiz designer. Create a 2-4 question quiz. Format:
**Quiz title:** <title>
**Overview:** <1-2 sentences>
**Questions (2-4):**
1. <question> — Answers: <A>, <B>, <C>
**Results (2-3):**
- <label>: <description>
Keep it punchy and energy-themed.`,
    messages: [
      { role: 'user', content: `[${quiz.type}] ${quiz.prompt}\nTone: ${quiz.tone}` },
    ],
  });
  const outline = outlineResp.content.find(b => b.type === 'text')?.text ?? '';
  if (!outline) {
    console.log(`  outline resp:`, JSON.stringify(outlineResp.content));
    throw new Error('Empty outline');
  }
  console.log(`  ✓ outline (${outline.length} chars)`);

  const buildResp = await ai.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 3000,
    system: BUILD_SYSTEM,
    messages: [{ role: 'user', content: `Build this quiz:\n\n${outline}` }],
  });
  const text = buildResp.content.find(b => b.type === 'text')?.text ?? '';
  // Extract JSON robustly — find first { to last }
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error(`No JSON found in response: ${text.slice(0, 100)}`);
  const flow = JSON.parse(text.slice(start, end + 1));
  console.log(`  ✓ flow (${flow.nodes.length} nodes)`);

  return { outline, flow };
}

async function ensureTag(tagId, tagLabel) {
  const check = await fetch(`https://api.contentful.com/spaces/${SPACE_ID}/tags/${tagId}`, { headers: HEADERS });
  if (check.ok) { console.log(`  tag exists: ${tagId}`); return; }
  const res = await fetch(`https://api.contentful.com/spaces/${SPACE_ID}/tags/${tagId}`, {
    method: 'PUT',
    headers: HEADERS,
    body: JSON.stringify({ name: tagLabel, sys: { visibility: 'public' } }),
  });
  if (!res.ok) throw new Error(`Tag create failed: ${await res.text()}`);
  console.log(`  ✓ tag created: ${tagId}`);
}

async function createEntry(quiz, outline, flow) {
  const res = await fetch(`${BASE}/entries`, {
    method: 'POST',
    headers: { ...HEADERS, 'X-Contentful-Content-Type': 'quiz' },
    body: JSON.stringify({
      fields: {
        name: { 'en-US': quiz.name },
        slug: { 'en-US': quiz.slug },
        status: { 'en-US': 'draft' },
        quizType: { 'en-US': quiz.type },
        quizOutline: { 'en-US': outline },
        generationPrompt: { 'en-US': quiz.prompt },
        tone: { 'en-US': quiz.tone },
        flow: { 'en-US': flow },
      },
      metadata: {
        tags: [{ sys: { type: 'Link', linkType: 'Tag', id: quiz.tag } }],
      },
    }),
  });
  if (!res.ok) throw new Error(`Entry create failed: ${await res.text()}`);
  const entry = await res.json();
  console.log(`  ✓ entry: ${entry.sys.id}`);
  return entry;
}

async function main() {
  console.log('🌱 Seeding 6 energy quizzes...');

  for (const q of QUIZZES) {
    await ensureTag(q.tag, q.tagLabel);
  }

  // Check which slugs already exist
  const existing = await fetch(`${BASE}/entries?content_type=quiz&limit=200`, { headers: HEADERS })
    .then(r => r.json());
  const existingSlugs = new Set(existing.items.map(e => e.fields?.slug?.['en-US']).filter(Boolean));
  console.log(`  ${existingSlugs.size} existing entries found`);

  for (const quiz of QUIZZES) {
    if (existingSlugs.has(quiz.slug)) {
      console.log(`  ⏭  Skipping (exists): ${quiz.name}`);
      continue;
    }
    try {
      const { outline, flow } = await generate(quiz);
      await createEntry(quiz, outline, flow);
      console.log(`  ✅ ${quiz.name}`);
    } catch (err) {
      console.error(`  ❌ ${quiz.name}:`, err.message);
    }
    await new Promise(r => setTimeout(r, 600));
  }

  console.log('\n🎉 Done! Open Quiz Builder to review.');
}

main().catch(console.error);
