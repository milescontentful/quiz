import { useState, useEffect } from 'react';
import { Badge, IconButton, Spinner, Text, TextInput } from '@contentful/f36-components';
import { CloseIcon, PlusIcon } from '@contentful/f36-icons';
import { gray300, colorWhite } from '@contentful/f36-tokens';
import type { PlainClientAPI } from 'contentful-management';

type SpaceTag = { id: string; name: string };

type Props = {
  cma: PlainClientAPI;
  entryId: string;
  initialTagIds: string[];
  onTagsChange: (ids: string[]) => void;
};

export function TagStrip({ cma, entryId, initialTagIds, onTagsChange }: Props) {
  const [tagIds, setTagIds] = useState<string[]>(initialTagIds);
  const [allTags, setAllTags] = useState<SpaceTag[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [newTagName, setNewTagName] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    cma.tag.getMany({}).then((res) => {
      setAllTags((res.items as any[]).map((t) => ({ id: t.sys.id, name: t.name })));
    }).catch(() => {}).finally(() => setLoading(false));
  }, [cma]);

  const tagName = (id: string) => allTags.find((t) => t.id === id)?.name ?? id;

  const applyChange = async (next: string[]) => {
    setTagIds(next);
    onTagsChange(next);
    // Persist to entry metadata immediately
    try {
      const entry = await cma.entry.get({ entryId });
      const updated = {
        ...entry,
        metadata: { tags: next.map((id) => ({ sys: { type: 'Link', linkType: 'Tag', id } })) },
      };
      await cma.entry.update({ entryId }, updated as any);
    } catch (_) {}
  };

  const removeTag = (id: string) => applyChange(tagIds.filter((t) => t !== id));

  const addTag = async (id: string) => {
    if (tagIds.includes(id)) { setShowAdd(false); return; }
    await applyChange([...tagIds, id]);
    setShowAdd(false);
  };

  const createAndAdd = async () => {
    const name = newTagName.trim();
    if (!name) return;
    const id = name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    setCreating(true);
    try {
      if (!allTags.find((t) => t.id === id)) {
        await (cma.tag as any).createWithId({ tagId: id }, { name, sys: { visibility: 'public' } });
        setAllTags((prev) => [...prev, { id, name }].sort((a, b) => a.name.localeCompare(b.name)));
      }
      await addTag(id);
      setNewTagName('');
    } catch (_) {} finally { setCreating(false); }
  };

  const unselected = allTags.filter((t) => !tagIds.includes(t.id));

  return (
    <div style={{
      borderBottom: `1px solid ${gray300}`,
      background: colorWhite,
      padding: '6px 20px',
      display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', minHeight: '36px',
    }}>
      <Text fontSize="fontSizeS" fontColor="gray500" style={{ marginRight: '4px', flexShrink: 0 }}>Tags:</Text>

      {loading && <Spinner size="small" />}

      {!loading && tagIds.map((id) => (
        <span key={id} style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
          <Badge variant="secondary" size="small">{tagName(id)}</Badge>
          <IconButton
            variant="transparent"
            icon={<CloseIcon />}
            aria-label={`Remove tag ${id}`}
            size="small"
            style={{ width: '16px', height: '16px', minHeight: 'unset', padding: 0 }}
            onClick={() => removeTag(id)}
          />
        </span>
      ))}

      {!loading && !showAdd && (
        <IconButton
          variant="transparent"
          icon={<PlusIcon />}
          aria-label="Add tag"
          size="small"
          style={{ width: '20px', height: '20px', minHeight: 'unset' }}
          onClick={() => setShowAdd(true)}
        />
      )}

      {showAdd && (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          {/* Existing unselected tags as quick-add pills */}
          {unselected.map((t) => (
            <button key={t.id} onClick={() => addTag(t.id)} style={{
              background: '#F3F4F6', border: '1px dashed #9CA3AF', borderRadius: '20px',
              padding: '2px 10px', fontSize: '12px', cursor: 'pointer', color: '#374151',
            }}>
              + {t.name}
            </button>
          ))}
          <TextInput
            autoFocus
            value={newTagName}
            onChange={(e) => setNewTagName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.stopPropagation(); createAndAdd(); }
              if (e.key === 'Escape') { setShowAdd(false); setNewTagName(''); }
            }}
            placeholder="New tag…"
            size="small"
            style={{ width: '120px' }}
          />
          <IconButton
            variant="secondary"
            icon={creating ? <Spinner size="small" /> : <PlusIcon />}
            aria-label="Create tag"
            size="small"
            isDisabled={!newTagName.trim() || creating}
            onClick={createAndAdd}
          />
          <IconButton
            variant="transparent"
            icon={<CloseIcon />}
            aria-label="Cancel"
            size="small"
            onClick={() => { setShowAdd(false); setNewTagName(''); }}
          />
        </span>
      )}
    </div>
  );
}
