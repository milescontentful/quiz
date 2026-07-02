import { useState, useEffect, useRef } from 'react';
import { Checkbox, IconButton, Spinner, Stack, Text, TextInput } from '@contentful/f36-components';
import { PlusIcon } from '@contentful/f36-icons';
import type { PlainClientAPI } from 'contentful-management';

export type SpaceTag = { id: string; name: string };

type Props = {
  cma: PlainClientAPI;
  selectedIds: string[];
  onChange: (ids: string[]) => void;
};

export function TagPicker({ cma, selectedIds, onChange }: Props) {
  const [tags, setTags] = useState<SpaceTag[]>([]);
  const [loading, setLoading] = useState(true);
  const [newTagName, setNewTagName] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    cma.tag.getMany({}).then((res) => {
      setTags((res.items as any[]).map((t) => ({ id: t.sys.id, name: t.name })));
    }).catch(() => {}).finally(() => setLoading(false));
  }, [cma]);

  const toggle = (id: string) => {
    onChange(selectedIds.includes(id) ? selectedIds.filter((t) => t !== id) : [...selectedIds, id]);
  };

  const createTag = async () => {
    const name = newTagName.trim();
    if (!name) return;
    // slugify the name into a valid tag ID
    const id = name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    if (tags.find((t) => t.id === id)) {
      // already exists — just select it
      if (!selectedIds.includes(id)) onChange([...selectedIds, id]);
      setNewTagName('');
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      await (cma.tag as any).createWithId({ tagId: id }, { name, sys: { visibility: 'public' } });
      const newTag = { id, name };
      setTags((prev) => [...prev, newTag].sort((a, b) => a.name.localeCompare(b.name)));
      onChange([...selectedIds, id]);
      setNewTagName('');
    } catch (err: any) {
      setCreateError(err?.message ?? 'Failed to create tag');
    } finally {
      setCreating(false);
    }
  };

  if (loading) return <Spinner size="small" />;

  return (
    <Stack flexDirection="column" spacing="spacingXs" alignItems="stretch">
      {/* Existing tags */}
      {tags.length > 0 ? (
        <div style={{
          border: '1px solid #CFD9E0', borderRadius: '6px',
          padding: '8px 12px', maxHeight: '140px', overflowY: 'auto',
          display: 'flex', flexWrap: 'wrap', gap: '8px',
        }}>
          {tags.map((tag) => (
            <Checkbox
              key={tag.id}
              isChecked={selectedIds.includes(tag.id)}
              onChange={() => toggle(tag.id)}
            >
              {tag.name}
            </Checkbox>
          ))}
        </div>
      ) : (
        <Text fontSize="fontSizeS" fontColor="gray500">
          No tags yet — create one below.
        </Text>
      )}

      {/* Inline create */}
      <Stack flexDirection="row" spacing="spacingXs" alignItems="center">
        <TextInput
          ref={inputRef}
          value={newTagName}
          onChange={(e) => setNewTagName(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); createTag(); } }}
          placeholder="Create new tag…"
          size="small"
          style={{ flex: 1 }}
        />
        <IconButton
          variant="secondary"
          icon={creating ? <Spinner size="small" /> : <PlusIcon />}
          aria-label="Create tag"
          size="small"
          isDisabled={!newTagName.trim() || creating}
          onClick={createTag}
        />
      </Stack>
      {createError && <Text fontSize="fontSizeS" fontColor="red500">{createError}</Text>}
      <Text fontSize="fontSizeS" fontColor="gray400">
        Manage all tags in <strong>Settings → Tags</strong>
      </Text>
    </Stack>
  );
}
