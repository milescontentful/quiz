import { Spinner, Text, Stack } from '@contentful/f36-components';

type Props = {
  message: string;
  subMessage?: string;
};

export function ProcessingOverlay({ message, subMessage }: Props) {
  return (
    <div style={{
      position: 'absolute', inset: 0, zIndex: 20,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'rgba(247, 249, 252, 0.85)',
      backdropFilter: 'blur(2px)',
    }}>
      <Stack flexDirection="column" spacing="spacingM" alignItems="center">
        <Spinner size="large" />
        <Text fontSize="fontSizeL" fontWeight="fontWeightDemiBold" fontColor="gray800">
          {message}
        </Text>
        {subMessage && (
          <Text fontSize="fontSizeS" fontColor="gray600">{subMessage}</Text>
        )}
      </Stack>
    </div>
  );
}
