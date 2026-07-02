import { useState, useEffect, useCallback } from 'react';
import {
  Button, FormControl, Heading, IconButton,
  Stack, Text, TextInput,
} from '@contentful/f36-components';
import { CloseIcon, PlusIcon } from '@contentful/f36-icons';
import type { PlainClientAPI } from 'contentful-management';
import { TagPicker } from './TagPicker';

type Props = {
  cma: PlainClientAPI;
  onConfirm: (opts: { name: string; tagIds: string[] }) => void;
  onCancel: () => void;
};

export function NewQuizModal({ cma, onConfirm, onCancel }: Props) {
  const [name, setName] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  const canSubmit = name.trim().length > 0;

  const submit = useCallback(() => {
    if (!canSubmit) return;
    onConfirm({ name: name.trim(), tagIds: selectedTags });
  }, [canSubmit, name, selectedTags, onConfirm]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit();
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [submit, onCancel]);

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 100,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'rgba(0,0,0,0.25)', backdropFilter: 'blur(2px)',
    }}>
      <div style={{
        background: 'white', borderRadius: '10px', width: '420px',
        boxShadow: '0 12px 48px rgba(0,0,0,0.18)', overflow: 'hidden',
      }}>
        <div style={{ padding: '20px 24px 16px', borderBottom: '1px solid #E5E7EB', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Heading element="h3" marginBottom="none">New quiz</Heading>
          <IconButton variant="transparent" icon={<CloseIcon />} aria-label="Close" size="small" onClick={onCancel} />
        </div>

        <div style={{ padding: '20px 24px' }}>
          <Stack flexDirection="column" spacing="spacingM" alignItems="stretch">
            <FormControl marginBottom="none" isRequired>
              <FormControl.Label>Quiz name</FormControl.Label>
              <TextInput
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Find your perfect mattress"
                size="small"
              />
            </FormControl>

            <FormControl marginBottom="none">
              <FormControl.Label>
                Tags <Text fontColor="gray500" fontSize="fontSizeS">(optional)</Text>
              </FormControl.Label>
              <TagPicker cma={cma} selectedIds={selectedTags} onChange={setSelectedTags} />
            </FormControl>
          </Stack>
        </div>

        <div style={{ padding: '16px 24px', borderTop: '1px solid #E5E7EB', display: 'flex', gap: '12px', justifyContent: 'flex-end', alignItems: 'center' }}>
          <Text fontSize="fontSizeS" fontColor="gray400" style={{ marginRight: 'auto' }}>⌘↵ to create</Text>
          <Button variant="secondary" onClick={onCancel} size="small">Cancel</Button>
          <Button variant="primary" startIcon={<PlusIcon />} isDisabled={!canSubmit} onClick={submit} size="small">
            Create quiz
          </Button>
        </div>
      </div>
    </div>
  );
}
