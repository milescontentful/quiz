import { Handle, Position, useReactFlow } from '@xyflow/react';
import type { NodeProps } from '@xyflow/react';
import {
  Card,
  Stack,
  TextInput,
  Select,
  Option,
  IconButton,
  Button,
  Text,
} from '@contentful/f36-components';
import { DeleteIcon, PlusIcon } from '@contentful/f36-icons';
import { blue500, blue100, colorWhite } from '@contentful/f36-tokens';
import { css } from 'emotion';
import { nanoid } from 'nanoid';
import { useRef, useEffect, useState } from 'react';
import type { Answer } from '../../types';

const cardStyle = css({
  minWidth: '280px',
  padding: 0,
  overflow: 'visible',
  pointerEvents: 'all',
  border: `1px solid ${blue500}`,
  boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
});

const headerStyle = css({
  background: blue100,
  borderBottom: `1px solid ${blue500}`,
  padding: '8px 12px',
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
});

const dotStyle = css({
  width: '8px',
  height: '8px',
  borderRadius: '50%',
  background: blue500,
  flexShrink: 0,
});

const bodyStyle = css({
  padding: '10px 12px',
  background: colorWhite,
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
});

type QuestionData = {
  questionText: string;
  fieldType: 'single-choice' | 'multi-choice';
  answers: Answer[];
};

export function QuestionNode({ id, data }: NodeProps) {
  const { updateNodeData, setEdges } = useReactFlow();
  const { questionText, fieldType, answers } = data as QuestionData;
  const cardRef = useRef<HTMLDivElement>(null);
  const answerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [handleTops, setHandleTops] = useState<number[]>([]);

  useEffect(() => {
    if (!cardRef.current) return;
    const cardTop = cardRef.current.getBoundingClientRect().top;
    const tops = answerRefs.current.map((el) => {
      if (!el) return 0;
      const r = el.getBoundingClientRect();
      return r.top - cardTop + r.height / 2;
    });
    setHandleTops(tops);
  }, [answers.length, questionText, fieldType]);

  const addAnswer = () => {
    updateNodeData(id, { answers: [...answers, { id: nanoid(), label: '', nextNodeId: '' }] });
  };

  const updateAnswer = (answerId: string, label: string) => {
    updateNodeData(id, { answers: answers.map((a) => (a.id === answerId ? { ...a, label } : a)) });
  };

  const deleteAnswer = (answerId: string) => {
    updateNodeData(id, { answers: answers.filter((a) => a.id !== answerId) });
    setEdges((eds) => eds.filter((e) => e.sourceHandle !== answerId));
  };

  return (
    <Card className={cardStyle} padding="none" ref={cardRef}>
      <Handle type="target" position={Position.Top} id="in" />

      <div className={headerStyle}>
        <div className={dotStyle} />
        <Text fontSize="fontSizeS" fontWeight="fontWeightDemiBold" fontColor="blue700">
          Question
        </Text>
      </div>

      <div className={bodyStyle}>
        <TextInput
          value={questionText}
          onChange={(e) => updateNodeData(id, { questionText: e.target.value })}
          placeholder="Ask your question..."
          size="small"
        />

        <Select
          value={fieldType}
          onChange={(e) => updateNodeData(id, { fieldType: e.target.value as 'single-choice' | 'multi-choice' })}
          size="small"
        >
          <Option value="single-choice">Single choice</Option>
          <Option value="multi-choice">Multi choice</Option>
        </Select>

        {answers.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <Text fontSize="fontSizeS" fontColor="gray600" fontWeight="fontWeightDemiBold">Answers</Text>
            {answers.map((answer, index) => (
              <div
                key={answer.id}
                ref={(el) => { answerRefs.current[index] = el; }}
                style={{ position: 'relative' }}
              >
                <Stack flexDirection="row" spacing="spacingXs" alignItems="center">
                  <TextInput
                    value={answer.label}
                    onChange={(e) => updateAnswer(answer.id, e.target.value)}
                    placeholder={`Answer ${index + 1}`}
                    size="small"
                  />
                  <IconButton
                    variant="transparent"
                    icon={<DeleteIcon />}
                    aria-label="Remove answer"
                    size="small"
                    onClick={() => deleteAnswer(answer.id)}
                  />
                </Stack>
                <Handle
                  type="source"
                  position={Position.Right}
                  id={answer.id}
                  style={{ top: handleTops[index] ?? '50%', right: -12, position: 'absolute' }}
                />
              </div>
            ))}
          </div>
        )}

        <Button variant="secondary" size="small" startIcon={<PlusIcon />} onClick={addAnswer}>
          Add answer
        </Button>
      </div>
    </Card>
  );
}
