import { Handle, Position } from '@xyflow/react';
import { Card, Stack, Text } from '@contentful/f36-components';
import { green500, green100, colorWhite } from '@contentful/f36-tokens';
import { css } from 'emotion';

const cardStyle = css({
  minWidth: '220px',
  padding: 0,
  overflow: 'hidden',
  pointerEvents: 'all',
  border: `1px solid ${green500}`,
  boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
});

const headerStyle = css({
  background: green100,
  borderBottom: `1px solid ${green500}`,
  padding: '8px 12px',
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
});

const dotStyle = css({
  width: '8px',
  height: '8px',
  borderRadius: '50%',
  background: green500,
  flexShrink: 0,
});

export function StartNode() {
  return (
    <Card className={cardStyle} padding="none">
      <div className={headerStyle}>
        <div className={dotStyle} />
        <Text fontSize="fontSizeS" fontWeight="fontWeightDemiBold" fontColor="green700">
          Start
        </Text>
      </div>
      <Stack flexDirection="column" spacing="none" alignItems="flex-start" style={{ padding: '10px 12px', background: colorWhite }}>
        <Text fontSize="fontSizeS" fontColor="gray600">
          Quiz entry point
        </Text>
      </Stack>
      <Handle type="source" position={Position.Bottom} id="out" />
    </Card>
  );
}
