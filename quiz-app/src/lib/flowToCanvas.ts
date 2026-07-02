import { MarkerType, type Edge, type Node } from '@xyflow/react';
import type { Flow } from '../types';

export function flowToCanvas(flow: Flow): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = [];
  const edges: Edge[] = [];

  for (const flowNode of flow.nodes) {
    if (flowNode.type === 'start') {
      nodes.push({
        id: flowNode.id,
        type: 'start',
        position: flowNode.position,
        data: { nextNodeId: flowNode.nextNodeId },
      });
      if (flowNode.nextNodeId) {
        edges.push({
          id: `e-start-${flowNode.id}`,
          source: flowNode.id,
          target: flowNode.nextNodeId,
          sourceHandle: 'out',
          markerEnd: { type: MarkerType.ArrowClosed },
        });
      }
    } else if (flowNode.type === 'question') {
      nodes.push({
        id: flowNode.id,
        type: 'question',
        position: flowNode.position,
        data: {
          questionText: flowNode.questionText,
          fieldType: flowNode.fieldType,
          answers: flowNode.answers,
        },
      });
      for (const answer of flowNode.answers) {
        if (answer.nextNodeId) {
          edges.push({
            id: `e-${answer.id}`,
            source: flowNode.id,
            target: answer.nextNodeId,
            sourceHandle: answer.id,
            markerEnd: { type: MarkerType.ArrowClosed },
          });
        }
      }
    } else if (flowNode.type === 'result') {
      nodes.push({
        id: flowNode.id,
        type: 'result',
        position: flowNode.position,
        data: {
          label: flowNode.label,
          resultEntry: flowNode.resultEntry,
        },
      });
    }
  }

  return { nodes, edges };
}
