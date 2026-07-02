import { useCallback, useState, useEffect } from 'react';
import { ConfigAppSDK } from '@contentful/app-sdk';
import {
  Badge, Heading, Form, Note, Paragraph, Flex, FormControl,
  Spinner, Stack, Text, TextInput,
} from '@contentful/f36-components';
import { CheckCircleIcon } from '@contentful/f36-icons';
import { css } from 'emotion';
import { useSDK } from '@contentful/react-apps-toolkit';

export interface AppInstallationParameters {
  anthropicApiKey?: string;
  cmaToken?: string;
}

const REQUIRED_CTS = [
  {
    id: 'quiz',
    name: 'Quiz',
    displayField: 'name',
    fields: [
      { id: 'name', name: 'Name', type: 'Symbol', required: true },
      { id: 'slug', name: 'Slug', type: 'Symbol', required: false },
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
  },
  {
    id: 'quizResult',
    name: 'Quiz Result',
    displayField: 'title',
    fields: [
      { id: 'title', name: 'Title', type: 'Symbol', required: true },
      { id: 'description', name: 'Description', type: 'Text', required: false },
      { id: 'ctaLabel', name: 'CTA Label', type: 'Symbol', required: false },
      { id: 'ctaUrl', name: 'CTA URL', type: 'Symbol', required: false },
      { id: 'badge', name: 'Badge / Tag', type: 'Symbol', required: false },
      { id: 'icon', name: 'Icon Emoji', type: 'Symbol', required: false },
    ],
  },
];

const ConfigScreen = () => {
  const [parameters, setParameters] = useState<AppInstallationParameters>({});
  const [ctStatus, setCtStatus] = useState<Record<string, 'unknown' | 'exists' | 'missing'>>({});
  const [scaffolding, setScaffolding] = useState(false);
  const [scaffoldLog, setScaffoldLog] = useState<string[]>([]);
  const [scaffoldDone, setScaffoldDone] = useState(false);
  const sdk = useSDK<ConfigAppSDK>();

  const onConfigure = useCallback(async () => {
    const currentState = await sdk.app.getCurrentState();
    return { parameters, targetState: currentState };
  }, [parameters, sdk]);

  useEffect(() => {
    sdk.app.onConfigure(() => onConfigure());
  }, [sdk, onConfigure]);

  useEffect(() => {
    (async () => {
      const currentParameters: AppInstallationParameters | null = await sdk.app.getParameters();
      if (currentParameters) setParameters(currentParameters);

      // Check which CTs exist
      const spaceId = sdk.ids.space;
      const environmentId = sdk.ids.environment;
      const status: Record<string, 'exists' | 'missing'> = {};
      for (const ct of REQUIRED_CTS) {
        try {
          await sdk.cma.contentType.get({ spaceId, environmentId, contentTypeId: ct.id });
          status[ct.id] = 'exists';
        } catch (_) {
          status[ct.id] = 'missing';
        }
      }
      setCtStatus(status);
      sdk.app.setReady();
    })();
  }, [sdk]);

  async function scaffold() {
    const token = parameters.cmaToken?.trim();
    if (!token) {
      setScaffoldLog(['⚠ Add a CMA token above before running setup.']);
      return;
    }

    setScaffolding(true);
    setScaffoldLog([]);
    const log = (msg: string) => setScaffoldLog(l => [...l, msg]);

    const spaceId = sdk.ids.space;
    const envId = sdk.ids.environment;
    const base = `https://api.contentful.com/spaces/${spaceId}/environments/${envId}`;
    const h = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/vnd.contentful.management.v1+json' };

    for (const ct of REQUIRED_CTS) {
      if (ctStatus[ct.id] === 'exists') {
        log(`✓ ${ct.name} — already exists`);
        continue;
      }
      try {
        log(`Creating ${ct.name}…`);

        // Create
        const createRes = await fetch(`${base}/content_types/${ct.id}`, {
          method: 'PUT',
          headers: h,
          body: JSON.stringify({ name: ct.name, displayField: ct.displayField, fields: ct.fields }),
        });
        const created = await createRes.json();
        if (!createRes.ok) throw new Error(created.message ?? `HTTP ${createRes.status}`);

        // Publish
        const publishRes = await fetch(`${base}/content_types/${ct.id}/published`, {
          method: 'PUT',
          headers: { ...h, 'X-Contentful-Version': String(created.sys.version) },
        });
        if (!publishRes.ok) {
          const e = await publishRes.json();
          throw new Error(e.message ?? `Publish HTTP ${publishRes.status}`);
        }

        log(`✓ ${ct.name} created & published`);
        setCtStatus(s => ({ ...s, [ct.id]: 'exists' }));
      } catch (e: any) {
        log(`⚠ ${ct.name}: ${e?.message ?? 'unknown error'}`);
      }
    }

    // Assign app as editor + field widget for quiz CT
    try {
      const appDefId = '3tuGgZ2TBq1dm2DYSL0xrw';
      const eiRes = await fetch(`${base}/content_types/quiz/editor_interface`, { headers: h });
      const ei = await eiRes.json();
      const updatedEI = {
        controls: (ei.controls ?? []).map((c: any) =>
          c.fieldId === 'flow' ? { ...c, widgetId: appDefId, widgetNamespace: 'app' } : c
        ),
        editor: { widgetId: appDefId, widgetNamespace: 'app' },
      };
      await fetch(`${base}/content_types/quiz/editor_interface`, {
        method: 'PUT',
        headers: { ...h, 'X-Contentful-Version': String(ei.sys.version) },
        body: JSON.stringify(updatedEI),
      });
      log('✓ Quiz entries wired to canvas editor');
    } catch (e: any) {
      log(`⚠ Editor interface: ${e?.message ?? 'skipped'}`);
    }

    setScaffolding(false);
    setScaffoldDone(true);
  }

  const allExist = Object.values(ctStatus).length > 0 && Object.values(ctStatus).every(s => s === 'exists');
  const anyMissing = Object.values(ctStatus).some(s => s === 'missing');

  return (
    <Flex flexDirection="column" className={css({ margin: '80px', maxWidth: '600px' })}>
      <Form>
        <Heading>Quiz Builder</Heading>

        {/* Content type status */}
        <div style={{ marginBottom: '32px' }}>
          <Paragraph style={{ fontWeight: 600, marginBottom: '8px' }}>Content Types</Paragraph>
          <Stack flexDirection="column" spacing="spacingXs" alignItems="stretch" style={{ marginBottom: '12px' }}>
            {REQUIRED_CTS.map(ct => (
              <Flex key={ct.id} justifyContent="space-between" alignItems="center">
                <Text fontSize="fontSizeS">{ct.name}</Text>
                {ctStatus[ct.id] === 'exists' ? (
                  <Badge variant="positive" size="small">Ready</Badge>
                ) : ctStatus[ct.id] === 'missing' ? (
                  <Badge variant="warning" size="small">Missing</Badge>
                ) : (
                  <Spinner size="small" />
                )}
              </Flex>
            ))}
          </Stack>

          {anyMissing && !scaffoldDone && (
            <>
              <Note variant="warning" style={{ marginBottom: '12px' }}>
                One or more content types are missing. Click below to create them automatically.
              </Note>
              <button
                onClick={scaffold}
                disabled={scaffolding}
                style={{
                  background: '#0059C8', color: 'white', border: 'none',
                  borderRadius: '6px', padding: '8px 20px', fontSize: '14px',
                  fontWeight: 600, cursor: scaffolding ? 'not-allowed' : 'pointer',
                  opacity: scaffolding ? 0.7 : 1, fontFamily: 'inherit',
                }}
              >
                {scaffolding ? 'Setting up…' : 'Set up content types'}
              </button>
            </>
          )}

          {scaffoldLog.length > 0 && (
            <Stack flexDirection="column" spacing="spacingXs" alignItems="stretch" style={{ marginTop: '12px' }}>
              {scaffoldLog.map((l, i) => (
                <Text key={i} fontSize="fontSizeS" fontColor="gray600">{l}</Text>
              ))}
            </Stack>
          )}

          {(allExist || scaffoldDone) && (
            <Flex alignItems="center" gap="spacingXs" style={{ marginTop: '8px' }}>
              <CheckCircleIcon style={{ color: '#059669', width: 16 }} />
              <Text fontSize="fontSizeS" fontColor="gray700">All content types ready</Text>
            </Flex>
          )}
        </div>

        {/* CMA Token */}
        <Paragraph style={{ fontWeight: 600, marginBottom: '4px' }}>Contentful CMA Token</Paragraph>
        <Paragraph fontColor="gray600" style={{ marginBottom: '16px' }}>
          Required for the one-click content type setup above. Generate one in <strong>Settings → API keys → Content management tokens</strong>.
        </Paragraph>
        <FormControl>
          <FormControl.Label>CMA Token</FormControl.Label>
          <TextInput
            type="password"
            value={parameters.cmaToken ?? ''}
            onChange={(e) => setParameters({ ...parameters, cmaToken: e.target.value })}
            placeholder="CFPAT-..."
          />
          <FormControl.HelpText>
            Also used to create quiz entries programmatically. Stored as installation parameter.
          </FormControl.HelpText>
        </FormControl>

        {/* Anthropic API Key */}
        <Paragraph style={{ fontWeight: 600, marginBottom: '4px', marginTop: '24px' }}>AI Generation</Paragraph>
        <Paragraph fontColor="gray600" style={{ marginBottom: '16px' }}>
          Add your Anthropic API key to enable AI-powered quiz generation.
        </Paragraph>
        <FormControl>
          <FormControl.Label>Anthropic API Key</FormControl.Label>
          <TextInput
            type="password"
            value={parameters.anthropicApiKey ?? ''}
            onChange={(e) => setParameters({ ...parameters, anthropicApiKey: e.target.value })}
            placeholder="sk-ant-..."
          />
          <FormControl.HelpText>
            Stored as app installation parameters. Never committed to code.
          </FormControl.HelpText>
        </FormControl>
      </Form>
    </Flex>
  );
};

export default ConfigScreen;
