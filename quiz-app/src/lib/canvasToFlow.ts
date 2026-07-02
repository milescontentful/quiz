import type { Edge, Node } from '@xyflow/react';
import { FlowSchema } from './flowSchema';
import type { Flow, Answer } from '../types';

export function canvasToFlow(nodes: Node[], edges: Edge[]): Flow {
  const startFlowNode = nodes.find((n) => n.type === 'start');
  if (!startFlowNode) throw new Error('Canvas must have a Start node');

  const flowNodes: Flow['nodes'] = [];

  for (const node of nodes) {
    if (node.type === 'start') {
      const outEdge = edges.find((e) => e.source === node.id);
      flowNodes.push({
        id: node.id,
        type: 'start',
        nextNodeId: outEdge?.target ?? null,
        position: { x: node.position.x, y: node.position.y },
      });
    } else if (node.type === 'question') {
      const answers: Answer[] = (node.data.answers as Answer[])
        .filter((a) => a.label.trim() !== '') // drop blank answer rows
        .map((answer) => {
          const edge = edges.find((e) => e.source === node.id && e.sourceHandle === answer.id);
          return { ...answer, nextNodeId: edge?.target ?? '' };
        });
      flowNodes.push({
        id: node.id,
        type: 'question',
        questionText: (node.data.questionText as string) ?? '',
        fieldType: (node.data.fieldType as 'single-choice' | 'multi-choice') ?? 'single-choice',
        answers,
        position: { x: node.position.x, y: node.position.y },
      });
    } else if (node.type === 'result') {
      flowNodes.push({
        id: node.id,
        type: 'result',
        label: (node.data.label as string) ?? '',
        resultEntry: (node.data.resultEntry as Flow['nodes'][number] extends { resultEntry: infer R } ? R : null) ?? null,
        position: { x: node.position.x, y: node.position.y },
      });
    }
  }

  const flow: Flow = {
    version: 1,
    startNodeId: startFlowNode.id,
    nodes: flowNodes,
  };

  return FlowSchema.parse(flow);
}
