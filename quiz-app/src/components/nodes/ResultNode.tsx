import { Handle, Position, useReactFlow } from '@xyflow/react';
import type { NodeProps } from '@xyflow/react';
import {
  Card,
  Stack,
  TextInput,
  Button,
  Text,
  IconButton,
  Spinner,
} from '@contentful/f36-components';
import { CloseIcon } from '@contentful/f36-icons';
import { orange400, orange100, colorWhite } from '@contentful/f36-tokens';
import { css } from 'emotion';
import { useSDK } from '@contentful/react-apps-toolkit';
import type { PageAppSDK } from '@contentful/app-sdk';
import { useEffect, useState } from 'react';

const cardStyle = css({
  minWidth: '240px',
  padding: 0,
  overflow: 'hidden',
  pointerEvents: 'all',
  border: `1px solid ${orange400}`,
  boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
});

const headerStyle = css({
  background: orange100,
  borderBottom: `1px solid ${orange400}`,
  padding: '8px 12px',
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
});

const dotStyle = css({
  width: '8px',
  height: '8px',
  borderRadius: '50%',
  background: orange400,
  flexShrink: 0,
});

const bodyStyle = css({
  padding: '10px 12px',
  background: colorWhite,
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
});

type ResultData = {
  label: string;
  resultEntry: { sys: { id: string; linkType: 'Entry'; type: 'Link' } } | null;
};

export function ResultNode({ id, data }: NodeProps) {
  const { updateNodeData } = useReactFlow();
  const sdk = useSDK<PageAppSDK>();
  const { label, resultEntry } = data as ResultData;
  const [entryTitle, setEntryTitle] = useState<string | null>(null);
  const [loadingTitle, setLoadingTitle] = useState(false);

  useEffect(() => {
    if (!resultEntry?.sys.id) { setEntryTitle(null); return; }
    setLoadingTitle(true);
    sdk.cma.entry.get({ entryId: resultEntry.sys.id })
      .then((entry) => {
        const fields = entry.fields as Record<string, Record<string, string>>;
        setEntryTitle(fields.name?.['en-US'] ?? fields.title?.['en-US'] ?? fields.headline?.['en-US'] ?? resultEntry.sys.id);
      })
      .catch(() => setEntryTitle(resultEntry.sys.id))
      .finally(() => setLoadingTitle(false));
  }, [resultEntry?.sys.id]);

  const pickEntry = async () => {
    const picked = await sdk.dialogs.selectSingleEntry<{ sys: { id: string } }>();
    if (picked) updateNodeData(id, { resultEntry: { sys: { id: picked.sys.id, linkType: 'Entry', type: 'Link' } } });
  };

  const clearEntry = () => {
    updateNodeData(id, { resultEntry: null });
    setEntryTitle(null);
  };

  return (
    <Card className={cardStyle} padding="none">
      <Handle type="target" position={Position.Top} id="in" />

      <div className={headerStyle}>
        <div className={dotStyle} />
        <Text fontSize="fontSizeS" fontWeight="fontWeightDemiBold" fontColor="orange600">
          Result
        </Text>
      </div>

      <div className={bodyStyle}>
        <TextInput
          value={label}
          onChange={(e) => updateNodeData(id, { label: e.target.value })}
          placeholder="Result label"
          size="small"
        />

        {resultEntry ? (
          <Stack flexDirection="row" spacing="spacingXs" alignItems="center">
            {loadingTitle ? (
              <Spinner size="small" />
            ) : (
              <Text fontSize="fontSizeS" fontColor="gray700" style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                ↗ {entryTitle}
              </Text>
            )}
            <IconButton variant="transparent" icon={<CloseIcon />} aria-label="Clear entry" size="small" onClick={clearEntry} />
          </Stack>
        ) : (
          <Button variant="secondary" size="small" onClick={pickEntry}>
            Link destination entry
          </Button>
        )}
      </div>
    </Card>
  );
}
