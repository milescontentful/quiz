import { useState, useEffect, useCallback } from 'react';
import {
  Button, FormControl, Option, Select, Stack, Text, Textarea, TextInput, IconButton,
} from '@contentful/f36-components';
import { StarIcon, CloseIcon } from '@contentful/f36-icons';

const QUIZ_TYPES = [
  { value: 'ai-suggestion', label: '✦ AI Suggestion', description: 'Claude picks the best type from your inputs' },
  { value: 'product-finder', label: 'Product Finder', description: 'Help users find the right product or plan' },
  { value: 'onboarding', label: 'Onboarding', description: 'Learn about a new user and personalise their experience' },
  { value: 'lead-gen', label: 'Lead Gen', description: 'Qualify prospects and route to the right team' },
  { value: 'assessment', label: 'Assessment', description: 'Score or grade knowledge, readiness, or maturity' },
  { value: 'calculator', label: 'Calculator', description: 'Estimate cost, ROI, or sizing based on inputs' },
  { value: 'preference', label: 'Preference', description: 'Surface recommendations based on personal taste' },
  { value: 'diagnostic', label: 'Diagnostic', description: 'Identify a problem and suggest a solution' },
];

const TONES = [
  { value: 'professional', label: 'Professional' },
  { value: 'casual', label: 'Casual' },
  { value: 'educational', label: 'Educational' },
  { value: 'playful', label: 'Playful' },
];

// Guided mode fields — build a prompt from structured inputs
const INDUSTRIES = ['SaaS / Tech', 'E-commerce / Retail', 'Finance', 'Healthcare', 'Real Estate', 'Education', 'Media / Entertainment', 'Travel', 'Other'];
const GOALS = ['Generate leads', 'Qualify prospects', 'Onboard users', 'Drive product discovery', 'Educate users', 'Personalise recommendations', 'Estimate / calculate'];
const LENGTHS = [
  { value: '3', label: '3 questions (quick)' },
  { value: '5', label: '5 questions (standard)' },
  { value: '7', label: '7 questions (in-depth)' },
];

type Mode = 'guided' | 'prompt';

type Props = {
  defaultPrompt?: string;
  defaultAudience?: string;
  defaultTone?: string;
  defaultQuizType?: string;
  defaultGoal?: string;
  defaultIndustry?: string;
  defaultLength?: string;
  isGenerating: boolean;
  onGenerate: (opts: { prompt: string; audience: string; tone: string; quizType: string; goal?: string; industry?: string; quizLength?: string }) => void;
  onDismiss?: () => void;
};

export function GeneratePanel({
  defaultPrompt = '',
  defaultAudience = '',
  defaultTone = 'professional',
  defaultQuizType = '',
  defaultGoal = '',
  defaultIndustry = '',
  defaultLength = '5',
  isGenerating,
  onGenerate,
  onDismiss,
}: Props) {
  const [mode, setMode] = useState<Mode>('guided');

  // Guided fields
  const [quizType, setQuizType] = useState(defaultQuizType || 'ai-suggestion');
  const [industry, setIndustry] = useState(defaultIndustry);
  const [goal, setGoal] = useState(defaultGoal);
  const [audience, setAudience] = useState(defaultAudience);
  const [tone, setTone] = useState(defaultTone || 'professional');
  const [length, setLength] = useState(defaultLength || '5');
  const [extra, setExtra] = useState('');

  // Free prompt field
  const [freePrompt, setFreePrompt] = useState(defaultPrompt);

  const selectedType = QUIZ_TYPES.find((t) => t.value === quizType);

  // Build a structured prompt from guided fields
  const buildGuidedPrompt = () => {
    const parts = [
      goal && `Goal: ${goal}`,
      industry && `Industry: ${industry}`,
      audience && `Audience: ${audience}`,
      `Length: ~${length} questions`,
      extra && `Additional notes: ${extra}`,
    ].filter(Boolean);
    return parts.join('\n');
  };

  const canSubmit = mode === 'prompt'
    ? freePrompt.trim().length > 0
    : (goal || industry || extra).length > 0;

  const submit = useCallback(() => {
    if (!canSubmit || isGenerating) return;
    const prompt = mode === 'prompt' ? freePrompt : buildGuidedPrompt();
    onGenerate({ prompt, audience, tone, quizType,
      ...(mode === 'guided' ? { goal, industry, quizLength: length } : {}),
    });
  }, [canSubmit, isGenerating, mode, freePrompt, audience, tone, quizType]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [submit]);

  return (
    <div style={{
      position: 'absolute', inset: 0, zIndex: 10,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      pointerEvents: 'none',
      background: onDismiss ? 'rgba(0,0,0,0.15)' : 'transparent',
    }}>
      <div style={{
        background: 'white', borderRadius: '10px', padding: '28px 32px',
        boxShadow: '0 8px 32px rgba(0,0,0,0.14)', pointerEvents: 'all',
        width: '480px', position: 'relative',
      }}>
        {onDismiss && (
          <div style={{ position: 'absolute', top: '12px', right: '12px' }}>
            <IconButton variant="transparent" icon={<CloseIcon />} aria-label="Close" size="small" onClick={onDismiss} />
          </div>
        )}

        <Stack flexDirection="column" spacing="spacingM" alignItems="stretch">
          {/* Header + mode toggle */}
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <div>
              <Text fontSize="fontSizeL" fontWeight="fontWeightDemiBold" style={{ display: 'block', marginBottom: '4px' }}>
                Generate quiz with AI
              </Text>
              <Text fontSize="fontSizeS" fontColor="gray600">
                Claude suggests a structure for you to review before building.
              </Text>
            </div>
            <div style={{ display: 'flex', border: '1px solid #E5E7EB', borderRadius: '6px', overflow: 'hidden', flexShrink: 0, marginLeft: '16px' }}>
              {(['guided', 'prompt'] as Mode[]).map((m) => (
                <button key={m} onClick={() => setMode(m)} style={{
                  padding: '4px 12px', fontSize: '12px', fontWeight: 500, border: 'none', cursor: 'pointer',
                  background: mode === m ? '#0059C8' : 'white',
                  color: mode === m ? 'white' : '#6B7280',
                }}>
                  {m === 'guided' ? 'Guided' : 'Prompt'}
                </button>
              ))}
            </div>
          </div>

          {/* Quiz type — shown in both modes */}
          <FormControl marginBottom="none">
            <FormControl.Label>Quiz type</FormControl.Label>
            <Select value={quizType} onChange={(e) => setQuizType(e.target.value)} size="small">
              {QUIZ_TYPES.map((t) => (
                <Option key={t.value} value={t.value}>{t.label}</Option>
              ))}
            </Select>
            {selectedType && (
              <FormControl.HelpText>{selectedType.description}</FormControl.HelpText>
            )}
          </FormControl>

          {mode === 'guided' ? (
            <>
              <Stack flexDirection="row" spacing="spacingM" alignItems="flex-start">
                <FormControl marginBottom="none" style={{ flex: 1 }}>
                  <FormControl.Label>Goal</FormControl.Label>
                  <Select value={goal} onChange={(e) => setGoal(e.target.value)} size="small">
                    <Option value="">Select…</Option>
                    {GOALS.map((g) => <Option key={g} value={g}>{g}</Option>)}
                  </Select>
                </FormControl>
                <FormControl marginBottom="none" style={{ flex: 1 }}>
                  <FormControl.Label>Industry</FormControl.Label>
                  <Select value={industry} onChange={(e) => setIndustry(e.target.value)} size="small">
                    <Option value="">Select…</Option>
                    {INDUSTRIES.map((i) => <Option key={i} value={i}>{i}</Option>)}
                  </Select>
                </FormControl>
              </Stack>

              <Stack flexDirection="row" spacing="spacingM" alignItems="flex-start">
                <FormControl marginBottom="none" style={{ flex: 1 }}>
                  <FormControl.Label>
                    Audience <Text fontColor="gray500" fontSize="fontSizeS">(optional)</Text>
                  </FormControl.Label>
                  <TextInput
                    value={audience}
                    onChange={(e) => setAudience(e.target.value)}
                    placeholder="e.g. First-time homeowners…"
                    size="small"
                  />
                </FormControl>
                <FormControl marginBottom="none" style={{ flex: 1 }}>
                  <FormControl.Label>Tone</FormControl.Label>
                  <Select value={tone} onChange={(e) => setTone(e.target.value)} size="small">
                    {TONES.map((t) => <Option key={t.value} value={t.value}>{t.label}</Option>)}
                  </Select>
                </FormControl>
              </Stack>

              <Stack flexDirection="row" spacing="spacingM" alignItems="flex-start">
                <FormControl marginBottom="none" style={{ flex: 1 }}>
                  <FormControl.Label>Length</FormControl.Label>
                  <Select value={length} onChange={(e) => setLength(e.target.value)} size="small">
                    {LENGTHS.map((l) => <Option key={l.value} value={l.value}>{l.label}</Option>)}
                  </Select>
                </FormControl>
                <FormControl marginBottom="none" style={{ flex: 1 }}>
                  <FormControl.Label>
                    Extra notes <Text fontColor="gray500" fontSize="fontSizeS">(optional)</Text>
                  </FormControl.Label>
                  <TextInput
                    value={extra}
                    onChange={(e) => setExtra(e.target.value)}
                    placeholder="Any special requirements…"
                    size="small"
                  />
                </FormControl>
              </Stack>
            </>
          ) : (
            <>
              <FormControl marginBottom="none">
                <FormControl.Label>Prompt</FormControl.Label>
                <Textarea
                  value={freePrompt}
                  onChange={(e) => setFreePrompt(e.target.value)}
                  placeholder="Describe the quiz in your own words — topic, audience, goals, tone, anything…"
                  rows={5}
                />
              </FormControl>
            </>
          )}

          <Button
            variant="primary"
            startIcon={<StarIcon />}
            isDisabled={!canSubmit}
            isLoading={isGenerating}
            onClick={submit}
            style={{ width: '100%' }}
          >
            {isGenerating ? 'Generating outline…' : 'Suggest outline'}
          </Button>
          <Text fontSize="fontSizeS" fontColor="gray400" style={{ textAlign: 'center', marginTop: '-8px' }}>
            Press ⌘↵ to generate
          </Text>
        </Stack>
      </div>
    </div>
  );
}
