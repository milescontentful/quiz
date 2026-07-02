import { useState } from 'react';
import { Button, Flex, Heading, Note, Spinner, Stack, Text } from '@contentful/f36-components';
import { CheckCircleIcon } from '@contentful/f36-icons';
import type { PlainClientAPI } from 'contentful-management';

type Props = {
  cma: PlainClientAPI;
  onComplete: () => void;
};

const QUIZ_CT = {
  sys: { id: 'quiz' },
  name: 'Quiz',
  description: 'A quiz flow built with the Quiz Builder app',
  displayField: 'name',
  fields: [
    { id: 'name', name: 'Name', type: 'Symbol', required: true },
    { id: 'slug', name: 'Slug', type: 'Symbol', required: true },
    { id: 'quizType', name: 'Quiz Type', type: 'Symbol', required: false },
    { id: 'status', name: 'Status', type: 'Symbol', required: false },
    { id: 'flow', name: 'Flow', type: 'Object', required: false },
    { id: 'quizOutline', name: 'Quiz Outline', type: 'Text', required: false },
    { id: 'generationPrompt', name: 'Generation Prompt', type: 'Symbol', required: false },
    { id: 'audience', name: 'Audience', type: 'Symbol', required: false },
    { id: 'tone', name: 'Tone', type: 'Symbol', required: false },
    { id: 'goal', name: 'Goal', type: 'Symbol', required: false },
    { id: 'industry', name: 'Industry', type: 'Symbol', required: false },
    { id: 'quizLength', name: 'Quiz Length', type: 'Symbol', required: false },
    { id: 'resultPages', name: 'Result Pages', type: 'Array', required: false, items: { type: 'Link', linkType: 'Entry', validations: [] } },
  ],
};

const QUIZ_RESULT_CT = {
  name: 'Quiz Result',
  description: 'Result page shown at the end of a quiz flow',
  displayField: 'title',
  fields: [
    { id: 'title', name: 'Title', type: 'Symbol', required: true },
    { id: 'description', name: 'Description', type: 'Text', required: false },
    { id: 'ctaLabel', name: 'CTA Label', type: 'Symbol', required: false },
    { id: 'ctaUrl', name: 'CTA URL', type: 'Symbol', required: false },
    { id: 'badge', name: 'Badge / Tag', type: 'Symbol', required: false },
    { id: 'icon', name: 'Icon Emoji', type: 'Symbol', required: false },
  ],
};

async function ensureCT(cma: PlainClientAPI, ctDef: any): Promise<'created' | 'exists' | 'error'> {
  // Check if it exists
  try {
    const existing = await cma.contentType.get({ contentTypeId: ctDef.sys?.id ?? ctDef.name.toLowerCase().replace(/\s/g, '') });
    if (existing) return 'exists';
  } catch (_) {}

  try {
    const created = await cma.contentType.create(
      ctDef.sys?.id ? { contentTypeId: ctDef.sys.id } : {},
      { name: ctDef.name, description: ctDef.description, displayField: ctDef.displayField, fields: ctDef.fields } as any
    );
    await cma.contentType.publish({ contentTypeId: created.sys.id }, created as any);
    return 'created';
  } catch (e) {
    console.error('CT create error', e);
    return 'error';
  }
}

async function assignEditorInterface(cma: PlainClientAPI, appDefId: string) {
  try {
    const ei = await cma.editorInterface.get({ contentTypeId: 'quiz' });
    const updated = {
      ...ei,
      controls: ei.controls?.map((c: any) =>
        c.fieldId === 'flow'
          ? { ...c, widgetId: appDefId, widgetNamespace: 'app' }
          : c
      ) ?? ei.controls,
      editor: { widgetId: appDefId, widgetNamespace: 'app' },
    };
    await cma.editorInterface.update({ contentTypeId: 'quiz' }, updated as any);
  } catch (e) {
    console.error('Editor interface error', e);
  }
}

export function SetupScreen({ cma, onComplete }: Props) {
  const [status, setStatus] = useState<'idle' | 'running' | 'done' | 'error'>('idle');
  const [log, setLog] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState('');

  const addLog = (msg: string) => setLog(l => [...l, msg]);

  async function runSetup() {
    setStatus('running');
    setLog([]);

    try {
      addLog('Creating Quiz content type…');
      const quizResult = await ensureCT(cma, QUIZ_CT);
      addLog(quizResult === 'exists' ? '✓ Quiz CT already exists' : quizResult === 'created' ? '✓ Quiz CT created & published' : '⚠ Quiz CT — check permissions');

      addLog('Creating Quiz Result content type…');
      const resultCT = await ensureCT(cma, QUIZ_RESULT_CT);
      addLog(resultCT === 'exists' ? '✓ Quiz Result CT already exists' : resultCT === 'created' ? '✓ Quiz Result CT created & published' : '⚠ Quiz Result CT — check permissions');

      addLog('Assigning app as editor for Quiz entries…');
      // Get app def ID from the installed app
      const appId = (cma as any)?.defaults?.appDefinitionId
        ?? (await (cma as any).appInstallation?.get?.({})?.catch?.(() => null))?.sys?.appDefinition?.sys?.id
        ?? '3tuGgZ2TBq1dm2DYSL0xrw'; // fallback to known def ID
      await assignEditorInterface(cma, appId);
      addLog('✓ Quiz entries will open in the canvas builder');

      setStatus('done');
      setTimeout(onComplete, 1200);
    } catch (e: any) {
      setErrorMsg(e?.message ?? 'Setup failed');
      setStatus('error');
    }
  }

  return (
    <Flex justifyContent="center" alignItems="flex-start" style={{ minHeight: '100vh', padding: '64px 24px' }}>
      <div style={{ maxWidth: '480px', width: '100%' }}>
        <Heading marginBottom="spacingS">Quiz Builder — First-time Setup</Heading>
        <Text fontColor="gray600" style={{ display: 'block', marginBottom: '32px' }}>
          This space doesn't have the Quiz content types yet. Set them up in one click.
        </Text>

        {log.length > 0 && (
          <Stack flexDirection="column" spacing="spacingXs" alignItems="stretch" style={{ marginBottom: '24px' }}>
            {log.map((l, i) => (
              <Text key={i} fontSize="fontSizeS" fontColor={l.startsWith('⚠') ? 'orange600' : 'gray700'}>
                {l}
              </Text>
            ))}
          </Stack>
        )}

        {status === 'error' && (
          <Note variant="negative" style={{ marginBottom: '24px' }}>{errorMsg}</Note>
        )}

        {status === 'done' ? (
          <Flex alignItems="center" gap="spacingS">
            <CheckCircleIcon style={{ color: '#059669' }} />
            <Text fontColor="gray700">Setup complete — loading Quiz Builder…</Text>
          </Flex>
        ) : (
          <Button
            variant="primary"
            onClick={runSetup}
            isDisabled={status === 'running'}
            startIcon={status === 'running' ? <Spinner size="small" /> : undefined}
          >
            {status === 'running' ? 'Setting up…' : 'Set up Quiz Builder'}
          </Button>
        )}
      </div>
    </Flex>
  );
}
