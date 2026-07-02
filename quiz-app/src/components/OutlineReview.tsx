import { useEffect, useState } from 'react';
import { Button, Stack, Text, Textarea } from '@contentful/f36-components';
import { CheckCircleIcon, CloseIcon, EditIcon } from '@contentful/f36-icons';

type Props = {
  outline: string;
  onConfirm: (editedOutline: string) => void;
  onCancel: () => void;
};

function parseOutline(raw: string) {
  const lines = raw.split('\n').map((l) => l.trim()).filter(Boolean);
  const sections: { heading: string; items: string[] }[] = [];
  let current: { heading: string; items: string[] } | null = null;

  for (const line of lines) {
    // Bold heading like **Quiz title:** or **Questions (3-5):**
    const headingMatch = line.match(/^\*{1,2}(.+?)\*{1,2}:?\s*(.*)$/);
    if (headingMatch) {
      if (current) sections.push(current);
      const headingText = headingMatch[1].replace(/[*]/g, '').replace(/:$/, '').trim();
      const inline = headingMatch[2].trim();
      current = { heading: headingText, items: inline ? [inline] : [] };
      continue;
    }
    // Numbered item: "1. something"
    const numberedMatch = line.match(/^\d+\.\s+(.+)$/);
    if (numberedMatch) {
      if (!current) current = { heading: 'Details', items: [] };
      current.items.push(numberedMatch[1]);
      continue;
    }
    // Bullet: "- something"
    const bulletMatch = line.match(/^[-•]\s+(.+)$/);
    if (bulletMatch) {
      if (!current) current = { heading: 'Details', items: [] };
      current.items.push(bulletMatch[1]);
      continue;
    }
    // Plain text — attach to current section or start a new one
    if (current) {
      if (current.items.length === 0) {
        current.items.push(line);
      } else {
        current.items.push(line);
      }
    } else {
      current = { heading: '', items: [line] };
    }
  }
  if (current) sections.push(current);
  return sections;
}

const SECTION_COLORS: Record<string, string> = {
  'quiz title': '#0059C8',
  'overview': '#0091FF',
  'questions': '#2E7D32',
  'results': '#E65100',
};

function sectionColor(heading: string) {
  const key = heading.toLowerCase();
  for (const [k, v] of Object.entries(SECTION_COLORS)) {
    if (key.includes(k)) return v;
  }
  return '#6B7280';
}

export function OutlineReview({ outline, onConfirm, onCancel }: Props) {
  const [editMode, setEditMode] = useState(false);
  const [editedOutline, setEditedOutline] = useState(outline);
  const sections = parseOutline(editedOutline);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) onConfirm(editedOutline);
      if (e.key === 'Escape') { if (editMode) setEditMode(false); else onCancel(); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onConfirm, onCancel, editedOutline, editMode]);

  return (
    <div style={{
      position: 'absolute', inset: 0, zIndex: 20,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'rgba(0,0,0,0.2)',
      backdropFilter: 'blur(2px)',
    }}>
      <div style={{
        background: 'white', borderRadius: '12px',
        width: '560px', maxHeight: '80vh',
        boxShadow: '0 12px 48px rgba(0,0,0,0.18)',
        display: 'flex', flexDirection: 'column',
        overflow: 'hidden',
      }}>
        {/* Header */}
        <div style={{ padding: '20px 24px 16px', borderBottom: '1px solid #E5E7EB', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <div>
            <Text fontSize="fontSizeL" fontWeight="fontWeightDemiBold" style={{ display: 'block' }}>
              Review outline
            </Text>
            <Text fontSize="fontSizeS" fontColor="gray600">
              {editMode ? 'Edit the outline — changes feed directly into the quiz build.' : 'Confirm to build the quiz canvas, or edit first.'}
            </Text>
          </div>
          <Button
            variant="secondary"
            size="small"
            startIcon={<EditIcon />}
            onClick={() => setEditMode((v) => !v)}
            style={{ flexShrink: 0, marginLeft: '12px' }}
          >
            {editMode ? 'Preview' : 'Edit'}
          </Button>
        </div>

        {/* Outline body */}
        <div style={{ padding: '20px 24px', overflowY: 'auto', flex: 1 }}>
          {editMode ? (
            <Textarea
              value={editedOutline}
              onChange={(e) => setEditedOutline(e.target.value)}
              rows={14}
              style={{ fontFamily: 'monospace', fontSize: '13px', width: '100%' }}
            />
          ) : (
            <Stack flexDirection="column" spacing="spacingL" alignItems="stretch">
              {sections.map((section, i) => (
                <div key={i}>
                  {section.heading && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                      <div style={{
                        width: '3px', height: '16px', borderRadius: '2px',
                        background: sectionColor(section.heading), flexShrink: 0,
                      }} />
                      <Text
                        fontSize="fontSizeS"
                        fontWeight="fontWeightDemiBold"
                        style={{ color: sectionColor(section.heading), textTransform: 'uppercase', letterSpacing: '0.05em' }}
                      >
                        {section.heading}
                      </Text>
                    </div>
                  )}
                  <Stack flexDirection="column" spacing="spacingXs" alignItems="stretch">
                    {section.items.map((item, j) => (
                      <div key={j} style={{
                        background: '#F9FAFB', borderRadius: '6px',
                        padding: '8px 12px', borderLeft: `3px solid ${sectionColor(section.heading)}22`,
                      }}>
                        <Text fontSize="fontSizeS" fontColor="gray700">{item}</Text>
                      </div>
                    ))}
                  </Stack>
                </div>
              ))}
            </Stack>
          )}
        </div>

        {/* Actions */}
        <div style={{ padding: '16px 24px', borderTop: '1px solid #E5E7EB', display: 'flex', gap: '12px', justifyContent: 'flex-end', alignItems: 'center' }}>
          <Text fontSize="fontSizeS" fontColor="gray400" style={{ marginRight: 'auto' }}>⌘↵ to build · Esc to cancel</Text>
          <Button variant="secondary" startIcon={<CloseIcon />} onClick={onCancel} size="small">
            Cancel
          </Button>
          <Button variant="positive" startIcon={<CheckCircleIcon />} onClick={() => onConfirm(editedOutline)} size="small">
            Build quiz
          </Button>
        </div>
      </div>
    </div>
  );
}
