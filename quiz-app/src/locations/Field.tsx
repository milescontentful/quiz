import { FieldAppSDK } from '@contentful/app-sdk';
import { useSDK } from '@contentful/react-apps-toolkit';
import { Badge, Button, Flex, Stack, Text } from '@contentful/f36-components';
import { EditIcon } from '@contentful/f36-icons';
import { FlowSchema } from '../lib/flowSchema';
import { css } from 'emotion';
import { gray300, colorWhite } from '@contentful/f36-tokens';

const cardStyle = css({
  border: `1px solid ${gray300}`,
  borderRadius: '8px',
  background: colorWhite,
  padding: '14px 16px',
});

const Field = () => {
  const sdk = useSDK<FieldAppSDK>();
  const raw = sdk.field.getValue();
  const parsed = raw ? FlowSchema.safeParse(raw) : null;

  const entryId = sdk.entry.getSys().id;
  const spaceId = sdk.ids.space;
  const envId = sdk.ids.environment;

  // Deep-link into the page app with this entry pre-selected
  const canvasUrl = `https://app.contentful.com/spaces/${spaceId}/environments/${envId}/apps/page/?entryId=${entryId}`;

  if (!parsed || !parsed.success) {
    return (
      <div className={cardStyle}>
        <Flex justifyContent="space-between" alignItems="center">
          <Text fontColor="gray500" fontSize="fontSizeS">No quiz flow built yet.</Text>
          <Button
            variant="primary"
            size="small"
            startIcon={<EditIcon />}
            as="a"
            href={canvasUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Build canvas
          </Button>
        </Flex>
      </div>
    );
  }

  const flow = parsed.data;
  const questions = flow.nodes.filter(n => n.type === 'question');
  const results = flow.nodes.filter(n => n.type === 'result');
  const totalAnswers = questions.reduce((sum, n) => sum + (n.type === 'question' ? n.answers.length : 0), 0);

  return (
    <div className={cardStyle}>
      <Flex justifyContent="space-between" alignItems="center">
        <Stack flexDirection="row" spacing="spacingS" alignItems="center">
          <Badge variant="positive" size="small">v{flow.version}</Badge>
          <Text fontSize="fontSizeS" fontColor="gray700">
            <strong>{questions.length}</strong> question{questions.length !== 1 ? 's' : ''}
          </Text>
          <Text fontSize="fontSizeS" fontColor="gray400">·</Text>
          <Text fontSize="fontSizeS" fontColor="gray700">
            <strong>{totalAnswers}</strong> answer{totalAnswers !== 1 ? 's' : ''}
          </Text>
          <Text fontSize="fontSizeS" fontColor="gray400">·</Text>
          <Text fontSize="fontSizeS" fontColor="gray700">
            <strong>{results.length}</strong> result{results.length !== 1 ? 's' : ''}
          </Text>
        </Stack>
        <Button
          variant="secondary"
          size="small"
          startIcon={<EditIcon />}
          as="a"
          href={canvasUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          Edit canvas
        </Button>
      </Flex>
    </div>
  );
};

export default Field;
