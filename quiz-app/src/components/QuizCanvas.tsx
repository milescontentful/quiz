import '@xyflow/react/dist/style.css';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  MarkerType,
  type Node,
  type Edge,
  type Connection,
} from '@xyflow/react';
import { useCallback, useRef, useState, useEffect } from 'react';
import { useSDK } from '@contentful/react-apps-toolkit';
import type { PageAppSDK } from '@contentful/app-sdk';
import { ZodError } from 'zod';
import { nanoid } from 'nanoid';
import { StartNode } from './nodes/StartNode';
import { QuestionNode } from './nodes/QuestionNode';
import { ResultNode } from './nodes/ResultNode';
import { Toolbar } from './Toolbar';
import { flowToCanvas } from '../lib/flowToCanvas';
import { canvasToFlow } from '../lib/canvasToFlow';
import { FlowSchema } from '../lib/flowSchema';
import { saveQuizFlow, saveQuizOutline } from '../lib/cma';
import { suggestQuizOutline, buildQuizFromOutline, detectQuizType } from '../lib/generateQuiz';
import type { QuizEntry, QuizType } from '../types';
import type { AppInstallationParameters } from '../locations/ConfigScreen';
import { GeneratePanel } from './GeneratePanel';
import { ProcessingOverlay } from './ProcessingOverlay';
import { OutlineReview } from './OutlineReview';
import { TagStrip } from './TagStrip';

const nodeTypes = {
  start: StartNode,
  question: QuestionNode,
  result: ResultNode,
};

type Props = {
  entry: QuizEntry;
  onBack: () => void;
  context?: 'page' | 'entry-editor';
};

function getInitialGraph(entry: QuizEntry) {
  const rawFlow = entry.fields.flow?.['en-US'];
  if (rawFlow) {
    const parsed = FlowSchema.safeParse(rawFlow);
    if (parsed.success) return flowToCanvas(parsed.data);
  }
  const startId = nanoid();
  const startNode: Node = {
    id: startId,
    type: 'start',
    position: { x: 300, y: 80 },
    data: { nextNodeId: null },
  };
  return { nodes: [startNode], edges: [] as Edge[] };
}

export function QuizCanvas({ entry, onBack, context = 'page' }: Props) {
  const sdk = useSDK<PageAppSDK>();
  const { nodes: initNodes, edges: initEdges } = getInitialGraph(entry);
  const [nodes, setNodes, onNodesChange] = useNodesState(initNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initEdges);
  const [isSaving, setIsSaving] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [isPublished, setIsPublished] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [showPanel, setShowPanel] = useState(false);
  const [processingMessage, setProcessingMessage] = useState<string | null>(null);
  const [pendingOutline, setPendingOutline] = useState<{ outline: string; prompt: string; audience: string; tone: string; quizType: string; goal?: string; industry?: string; quizLength?: string } | null>(null);
  const entryRef = useRef<QuizEntry>(entry);

  // Auto-show panel on blank canvas
  const isBlank = nodes.length <= 1;
  useEffect(() => { if (isBlank) setShowPanel(true); }, [isBlank]);

  const markDirty = useCallback(() => setIsDirty(true), []);

  const onConnect = useCallback(
    (connection: Connection) => {
      setEdges((eds) =>
        addEdge({ ...connection, markerEnd: { type: MarkerType.ArrowClosed } }, eds)
      );
      markDirty();
    },
    [setEdges, markDirty]
  );

  const handleNodesChange = useCallback(
    (changes: Parameters<typeof onNodesChange>[0]) => {
      onNodesChange(changes);
      if (changes.some((c) => c.type !== 'select')) markDirty();
    },
    [onNodesChange, markDirty]
  );

  const handleEdgesChange = useCallback(
    (changes: Parameters<typeof onEdgesChange>[0]) => {
      onEdgesChange(changes);
      markDirty();
    },
    [onEdgesChange, markDirty]
  );

  const handleAddQuestion = useCallback(() => {
    const id = nanoid();
    setNodes((nds) => [
      ...nds,
      {
        id,
        type: 'question',
        position: { x: 100 + Math.random() * 300, y: 250 + Math.random() * 200 },
        data: { questionText: '', fieldType: 'single-choice', answers: [] },
      },
    ]);
    markDirty();
  }, [setNodes, markDirty]);

  const handleAddResult = useCallback(() => {
    const id = nanoid();
    setNodes((nds) => [
      ...nds,
      {
        id,
        type: 'result',
        position: { x: 200 + Math.random() * 300, y: 500 + Math.random() * 200 },
        data: { label: '', resultEntry: null },
      },
    ]);
    markDirty();
  }, [setNodes, markDirty]);

  const handleSave = useCallback(async () => {
    setIsSaving(true);
    setValidationError(null);
    try {
      const flow = canvasToFlow(nodes, edges);
      const updated = await saveQuizFlow(sdk.cma, entryRef.current, flow);
      entryRef.current = updated;
      setIsDirty(false);
    } catch (err) {
      if (err instanceof ZodError) {
        setValidationError(err.issues[0]?.message ?? 'Invalid quiz structure');
      } else if (err instanceof Error) {
        setValidationError(err.message);
      } else {
        setValidationError('Save failed');
      }
    } finally {
      setIsSaving(false);
    }
  }, [nodes, edges, sdk.cma]);

  const handlePublish = useCallback(async () => {
    setIsPublishing(true);
    setValidationError(null);
    try {
      await sdk.cma.entry.publish(
        { entryId: entryRef.current.sys.id },
        { sys: { version: entryRef.current.sys.version } } as any
      );
      setIsPublished(true);
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : 'Publish failed');
    } finally {
      setIsPublishing(false);
    }
  }, [sdk.cma]);

  const handleDelete = useCallback(async () => {
    const confirmed = await sdk.dialogs.openConfirm({
      title: 'Delete quiz',
      message: `Are you sure you want to delete "${entryRef.current.fields.name?.['en-US'] ?? 'this quiz'}"? This cannot be undone.`,
      intent: 'negative',
      confirmLabel: 'Delete',
      cancelLabel: 'Cancel',
    });
    if (!confirmed) return;
    try {
      // Unpublish first if published, then delete
      try { await sdk.cma.entry.unpublish({ entryId: entryRef.current.sys.id }); } catch (_) {}
      await sdk.cma.entry.delete({ entryId: entryRef.current.sys.id });
      onBack();
    } catch (err: any) {
      setValidationError(err?.message?.includes('403') ? 'You don\'t have permission to delete entries' : (err?.message ?? 'Delete failed'));
    }
  }, [sdk, onBack]);

  const handleBack = useCallback(async () => {
    if (!isDirty) { onBack(); return; }
    const confirmed = await sdk.dialogs.openConfirm({
      title: 'Unsaved changes',
      message: 'You have unsaved changes. Leave without saving?',
      intent: 'negative',
      confirmLabel: 'Leave',
      cancelLabel: 'Stay',
    });
    if (confirmed) onBack();
  }, [isDirty, onBack, sdk.dialogs]);

  const handleGenerate = useCallback(async (opts?: { prompt: string; audience: string; tone: string; quizType: string }) => {
    const params = sdk.parameters.installation as AppInstallationParameters;
    const apiKey = params?.anthropicApiKey;
    if (!apiKey) {
      setValidationError('Add your Anthropic API key in App Config first');
      return;
    }

    if (!opts) { setShowPanel(true); return; }

    const { prompt, audience, tone, quizType, goal, industry, quizLength } = opts as any;

    setIsGenerating(true);
    setShowPanel(false);
    setValidationError(null);

    try {
      // Detect type first if user chose AI Suggestion
      let resolvedType = quizType;
      if (quizType === 'ai-suggestion' || !quizType) {
        setProcessingMessage('Detecting best quiz type…');
        resolvedType = await detectQuizType(apiKey, prompt);
        setProcessingMessage(`Detected type: ${resolvedType.replace(/-/g, ' ')} — generating outline…`);
      } else {
        setProcessingMessage('Claude is thinking up your quiz outline…');
      }

      const outline = await suggestQuizOutline(apiKey, {
        prompt: `[${resolvedType}] ${prompt}`,
        audience: audience || undefined,
        tone: tone || undefined,
      });
      entryRef.current = await saveQuizOutline(sdk.cma, entryRef.current, outline);
      setProcessingMessage(null);
      setIsGenerating(false);

      // Show formatted outline review — wait for user confirmation via state
      // Store resolvedType (after AI detection) so handleBuildFromOutline can use it
      setPendingOutline({ outline, prompt, audience, tone, quizType: resolvedType, goal, industry, quizLength });
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : 'Generation failed');
      setProcessingMessage(null);
      setIsGenerating(false);
    }
  }, [sdk, setNodes, setEdges]);

  const handleBuildFromOutline = useCallback(async (editedOutline?: string) => {
    if (!pendingOutline) return;
    const params = sdk.parameters.installation as AppInstallationParameters;
    const apiKey = params?.anthropicApiKey!;
    const { prompt, audience, tone, quizType } = pendingOutline;
    const outline = editedOutline ?? pendingOutline.outline;

    setPendingOutline(null);

    // Merge vs replace
    const hasContent = nodes.some((n) => n.type !== 'start');
    let shouldReplace = true;
    if (hasContent) {
      const confirmed = await sdk.dialogs.openConfirm({
        title: 'Add to canvas',
        message: 'Replace the current canvas or merge the new quiz alongside it?',
        intent: 'positive',
        confirmLabel: 'Replace everything',
        cancelLabel: 'Merge with existing',
      });
      shouldReplace = confirmed === true;
    }

    setIsGenerating(true);
    setProcessingMessage('Building your quiz canvas…');

    try {
      // Persist edited outline if it changed
      if (outline !== pendingOutline.outline) {
        entryRef.current = await saveQuizOutline(sdk.cma, entryRef.current, outline);
      }

      const flow = await buildQuizFromOutline(apiKey, outline);
      const { nodes: newNodes, edges: newEdges } = flowToCanvas(flow);

      if (shouldReplace) {
        setNodes(newNodes);
        setEdges(newEdges);
      } else {
        const maxX = nodes.reduce((max, n) => Math.max(max, n.position.x + 350), 0);
        const offsetNodes = newNodes.map((n) => ({
          ...n,
          position: { x: n.position.x + maxX + 100, y: n.position.y },
        }));
        setNodes((nds) => [...nds, ...offsetNodes]);
        setEdges((eds) => [...eds, ...newEdges]);
      }
      setIsDirty(true);

      const { goal, industry, quizLength } = pendingOutline as any;
      const updatedEntry = {
        ...entryRef.current,
        fields: {
          ...entryRef.current.fields,
          generationPrompt: { 'en-US': prompt },
          ...(quizType && quizType !== 'ai-suggestion' ? { quizType: { 'en-US': quizType as QuizType } } : {}),
          ...(audience ? { audience: { 'en-US': audience } } : {}),
          ...(tone ? { tone: { 'en-US': tone as any } } : {}),
          ...(goal ? { goal: { 'en-US': goal } } : {}),
          ...(industry ? { industry: { 'en-US': industry } } : {}),
          ...(quizLength ? { quizLength: { 'en-US': quizLength as '3' | '5' | '7' } } : {}),
        },
      };
      entryRef.current = await sdk.cma.entry.update({ entryId: entryRef.current.sys.id }, updatedEntry as any) as any;
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : 'Build failed');
    } finally {
      setIsGenerating(false);
      setProcessingMessage(null);
    }
  }, [pendingOutline, nodes, sdk, setNodes, setEdges]);

  const quizName = entryRef.current.fields.name?.['en-US'] ?? '';
  const entryUrl = `https://app.contentful.com/spaces/${sdk.ids.space}/environments/${sdk.ids.environment}/entries/${entryRef.current.sys.id}`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: '100vh', overflow: 'hidden' }}>
      <Toolbar
        quizName={quizName}
        isDirty={isDirty}
        isPublished={isPublished}
        entryUrl={entryUrl}
        context={context}
        onAddQuestion={handleAddQuestion}
        onAddResult={handleAddResult}
        onSave={handleSave}
        onPublish={handlePublish}
        onGenerate={handleGenerate}
        onBack={handleBack}
        onDelete={handleDelete}
        isSaving={isSaving}
        isPublishing={isPublishing}
        isGenerating={isGenerating}
        validationError={validationError}
      />
      <TagStrip
        cma={sdk.cma}
        entryId={entryRef.current.sys.id}
        initialTagIds={((entryRef.current as any).metadata?.tags ?? []).map((t: any) => t.sys.id)}
        onTagsChange={() => {}}
      />
      <div style={{ flex: 1, position: 'relative', background: '#F7F9FC' }}>
        {processingMessage && (
          <ProcessingOverlay
            message={processingMessage}
            subMessage="This usually takes 5–10 seconds"
          />
        )}
        {pendingOutline && (
          <OutlineReview
            outline={pendingOutline.outline}
            onConfirm={handleBuildFromOutline}
            onCancel={() => setPendingOutline(null)}
          />
        )}
        {showPanel && !processingMessage && !pendingOutline && (
          <GeneratePanel
            defaultPrompt={entryRef.current.fields.generationPrompt?.['en-US'] ?? ''}
            defaultAudience={entryRef.current.fields.audience?.['en-US'] ?? ''}
            defaultTone={entryRef.current.fields.tone?.['en-US'] ?? 'professional'}
            defaultQuizType={entryRef.current.fields.quizType?.['en-US'] ?? ''}
            defaultGoal={entryRef.current.fields.goal?.['en-US'] ?? ''}
            defaultIndustry={entryRef.current.fields.industry?.['en-US'] ?? ''}
            defaultLength={entryRef.current.fields.quizLength?.['en-US'] ?? '5'}
            isGenerating={isGenerating}
            onGenerate={handleGenerate}
            onDismiss={isBlank ? handleBack : () => setShowPanel(false)}
          />
        )}
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodesChange={handleNodesChange}
          onEdgesChange={handleEdgesChange}
          onConnect={onConnect}
          fitView
          fitViewOptions={{ maxZoom: 0.65, padding: 0.15 }}
        >
          <Background />
          <Controls />
          <MiniMap />
          <style>{`
            .react-flow__handle {
              width: 10px;
              height: 10px;
              background: #6B7280;
              border: 2px solid white;
              border-radius: 50%;
              opacity: 0;
              transition: opacity 0.15s;
            }
            .react-flow__node:hover .react-flow__handle,
            .react-flow__handle.connectingfrom,
            .react-flow__handle.connectingto,
            .react-flow__handle-connecting {
              opacity: 1;
            }
          `}</style>
        </ReactFlow>
      </div>
    </div>
  );
}
