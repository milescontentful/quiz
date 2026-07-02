import { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Flex,
  Heading,
  Note,
  Select,
  Option,
  Spinner,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Text,
  TextInput,
} from '@contentful/f36-components';
import { PlusIcon, SearchIcon, ExternalLinkIcon } from '@contentful/f36-icons';
import { useSDK } from '@contentful/react-apps-toolkit';
import type { PageAppSDK } from '@contentful/app-sdk';
import { listQuizzes, createQuiz } from '../lib/cma';
import type { QuizEntry, QuizStatus } from '../types';
import { spacingL } from '@contentful/f36-tokens';
import { css } from 'emotion';
import { NewQuizModal } from './NewQuizModal';

const containerStyle = css({
  padding: spacingL,
  maxWidth: '960px',
  margin: '0 auto',
});

const statusVariant = (status?: QuizStatus) => {
  if (status === 'live') return 'positive' as const;
  if (status === 'in-review') return 'warning' as const;
  return 'secondary' as const;
};

type SortKey = 'name-asc' | 'name-desc' | 'date-new' | 'date-old';

type Props = {
  onOpenQuiz: (entry: QuizEntry) => void;
};

export function QuizList({ onOpenQuiz }: Props) {
  const sdk = useSDK<PageAppSDK>();
  const [entries, setEntries] = useState<QuizEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortKey>('date-new');

  useEffect(() => {
    listQuizzes(sdk.cma)
      .then(setEntries)
      .catch((err) => {
        // Surface a cleaner message for missing CT — Page.tsx handles the setup flow
        const msg = err?.details?.errors?.some((e: any) => e.name === 'unknownContentType')
          ? 'Quiz content type not found. Please complete setup first.'
          : (err.message ?? 'Failed to load quizzes');
        setError(msg);
      })
      .finally(() => setIsLoading(false));
  }, [sdk.cma]);

  const handleCreate = async (opts: { name: string; tagIds: string[] }) => {
    setShowModal(false);
    const base = opts.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    const existingSlugs = new Set(entries.map((e) => e.fields.slug?.['en-US']).filter(Boolean));
    let slug = base;
    let i = 2;
    while (existingSlugs.has(slug)) slug = `${base}-${i++}`;
    try {
      const newEntry = await createQuiz(sdk.cma, opts.name, slug, opts.tagIds);
      onOpenQuiz(newEntry);
    } catch (err: any) {
      setError(err.message ?? 'Failed to create quiz');
    }
  };

  const allTags = Array.from(
    new Map(
      entries.flatMap((e) =>
        ((e as any).metadata?.tags ?? []).map((t: any) => [t.sys.id, t.sys.id])
      )
    ).keys()
  );

  const sorted = [...entries].sort((a, b) => {
    if (sort === 'name-asc') return (a.fields.name?.['en-US'] ?? '').localeCompare(b.fields.name?.['en-US'] ?? '');
    if (sort === 'name-desc') return (b.fields.name?.['en-US'] ?? '').localeCompare(a.fields.name?.['en-US'] ?? '');
    if (sort === 'date-old') return (a.sys as any).createdAt?.localeCompare((b.sys as any).createdAt ?? '') ?? 0;
    // date-new (default): newest first
    return ((b.sys as any).createdAt ?? '').localeCompare((a.sys as any).createdAt ?? '');
  });

  const filtered = sorted
    .filter((e) => !activeTag || ((e as any).metadata?.tags ?? []).some((t: any) => t.sys.id === activeTag))
    .filter((e) => !search || (e.fields.name?.['en-US'] ?? '').toLowerCase().includes(search.toLowerCase()));

  const spaceId = sdk.ids.space;
  const envId = sdk.ids.environment;
  const contentfulEntryUrl = (entryId: string) =>
    `https://app.contentful.com/spaces/${spaceId}/environments/${envId}/entries/${entryId}`;

  return (
    <div className={containerStyle}>
      {showModal && (
        <NewQuizModal
          cma={sdk.cma}
          onConfirm={handleCreate}
          onCancel={() => setShowModal(false)}
        />
      )}

      <Flex justifyContent="space-between" alignItems="center" marginBottom="spacingM">
        <Heading>Quizzes</Heading>
        <Button variant="primary" startIcon={<PlusIcon />} onClick={() => setShowModal(true)}>
          New quiz
        </Button>
      </Flex>

      {/* Tag filter */}
      {allTags.length > 0 && (
        <Flex flexWrap="wrap" gap="spacingXs" marginBottom="spacingM">
          <button
            onClick={() => setActiveTag(null)}
            style={{
              background: activeTag === null ? '#0059C8' : '#F3F4F6',
              color: activeTag === null ? 'white' : '#374151',
              border: 'none', borderRadius: '20px', padding: '4px 12px',
              fontSize: '13px', cursor: 'pointer', fontWeight: 500,
            }}
          >
            All
          </button>
          {allTags.map((tagId) => (
            <button
              key={tagId}
              onClick={() => setActiveTag(activeTag === tagId ? null : tagId)}
              style={{
                background: activeTag === tagId ? '#0059C8' : '#F3F4F6',
                color: activeTag === tagId ? 'white' : '#374151',
                border: 'none', borderRadius: '20px', padding: '4px 12px',
                fontSize: '13px', cursor: 'pointer', fontWeight: 500,
              }}
            >
              {tagId}
            </button>
          ))}
        </Flex>
      )}

      {/* Search + sort row */}
      <Flex gap="spacingS" marginBottom="spacingM" alignItems="center">
        <TextInput
          placeholder="Search by name…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          size="small"
          style={{ maxWidth: '260px' }}
        />
        <Select
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          size="small"
          style={{ maxWidth: '200px' }}
        >
          <Option value="date-new">Newest first</Option>
          <Option value="date-old">Oldest first</Option>
          <Option value="name-asc">Name A → Z</Option>
          <Option value="name-desc">Name Z → A</Option>
        </Select>
        {(search || activeTag) && (
          <Text fontSize="fontSizeS" fontColor="gray500">
            {filtered.length} of {entries.length}
          </Text>
        )}
      </Flex>

      {isLoading && (
        <Flex justifyContent="center" marginTop="spacingXl">
          <Spinner />
        </Flex>
      )}

      {error && <Note variant="negative">{error}</Note>}

      {!isLoading && !error && entries.length === 0 && (
        <Stack flexDirection="column" spacing="spacingM" alignItems="center" marginTop="spacingXl">
          <Text fontColor="gray600">No quizzes yet.</Text>
          <Button variant="primary" startIcon={<PlusIcon />} onClick={() => setShowModal(true)}>
            Create your first quiz
          </Button>
        </Stack>
      )}

      {!isLoading && filtered.length > 0 && (
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Tags</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filtered.map((entry) => {
              const status = entry.fields.status?.['en-US'];
              const tags: { sys: { id: string } }[] = (entry as any).metadata?.tags ?? [];
              return (
                <TableRow
                  key={entry.sys.id}
                  style={{ cursor: 'pointer' }}
                  onClick={() => onOpenQuiz(entry)}
                >
                  <TableCell>
                    <Text fontWeight="fontWeightDemiBold">{entry.fields.name?.['en-US'] ?? '—'}</Text>
                    <Text fontColor="gray500" fontSize="fontSizeS" style={{ display: 'block' }}>
                      {entry.fields.slug?.['en-US']}
                    </Text>
                  </TableCell>
                  <TableCell>
                    <Text fontColor="gray600" fontSize="fontSizeS">
                      {entry.fields.quizType?.['en-US']?.replace(/-/g, ' ') ?? '—'}
                    </Text>
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusVariant(status)}>{status ?? 'draft'}</Badge>
                  </TableCell>
                  <TableCell>
                    <Flex flexWrap="wrap" gap="spacingXs">
                      {tags.length === 0 ? (
                        <Text fontColor="gray400" fontSize="fontSizeS">—</Text>
                      ) : (
                        tags.map((t) => (
                          <Badge
                            key={t.sys.id}
                            variant="secondary"
                            size="small"
                            style={{ cursor: 'pointer' }}
                            onClick={(e: React.MouseEvent) => { e.stopPropagation(); setActiveTag(t.sys.id); }}
                          >
                            {t.sys.id}
                          </Badge>
                        ))
                      )}
                    </Flex>
                  </TableCell>
                  <TableCell>
                    <Flex gap="spacingXs" alignItems="center">
                      <Button
                        size="small"
                        variant="secondary"
                        onClick={(e) => { e.stopPropagation(); onOpenQuiz(entry); }}
                      >
                        Canvas
                      </Button>
                      <Button
                        size="small"
                        variant="transparent"
                        startIcon={<ExternalLinkIcon />}
                        as="a"
                        href={contentfulEntryUrl(entry.sys.id)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e: React.MouseEvent) => e.stopPropagation()}
                      >
                        Entry
                      </Button>
                    </Flex>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      {!isLoading && filtered.length === 0 && entries.length > 0 && (
        <Text fontColor="gray500" style={{ display: 'block', marginTop: '24px', textAlign: 'center' }}>
          No quizzes match your filters.
        </Text>
      )}
    </div>
  );
}
