import { Badge, Button, Flex, Heading, IconButton, Spinner, Stack, Tooltip } from '@contentful/f36-components';
import { ArrowBackwardIcon, PlusIcon, DoneIcon, StarIcon, CloudUploadIcon, CloseIcon, DeleteIcon, ExternalLinkIcon } from '@contentful/f36-icons';
import { gray300, spacingS, spacingM, colorWhite } from '@contentful/f36-tokens';
import { css } from 'emotion';

const toolbarStyle = css({
  borderBottom: `1px solid ${gray300}`,
  padding: `8px 16px`,
  background: colorWhite,
  flexShrink: 0,
  boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
});

type ToolbarProps = {
  quizName: string;
  isDirty: boolean;
  isPublished: boolean;
  entryUrl?: string;
  context?: 'page' | 'entry-editor';
  onAddQuestion: () => void;
  onAddResult: () => void;
  onSave: () => Promise<void>;
  onPublish: () => Promise<void>;
  onGenerate: () => void;
  onBack: () => void;
  onDelete?: () => void;
  isSaving: boolean;
  isPublishing: boolean;
  isGenerating: boolean;
  validationError: string | null;
};

export function Toolbar({
  quizName,
  isDirty,
  isPublished,
  entryUrl,
  context = 'page',
  onAddQuestion,
  onAddResult,
  onSave,
  onPublish,
  onGenerate,
  onBack,
  onDelete,
  isSaving,
  isPublishing,
  isGenerating,
  validationError,
}: ToolbarProps) {
  const isEntryEditor = context === 'entry-editor';

  return (
    <Flex justifyContent="space-between" alignItems="center" className={toolbarStyle}>
      {/* Back button + name — hidden in entry-editor (Contentful header already shows both) */}
      {!isEntryEditor ? (
        <Button
          variant="secondary"
          size="small"
          startIcon={<ArrowBackwardIcon />}
          onClick={onBack}
        >
          All quizzes
        </Button>
      ) : (
        <div />
      )}

      {!isEntryEditor ? (
        <Stack flexDirection="row" spacing="spacingXs" alignItems="center" style={{ minWidth: 0, flex: '0 1 auto', overflow: 'hidden' }}>
          <Heading element="h3" marginBottom="none" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '280px', fontSize: '16px' }}>
            {quizName || 'Untitled quiz'}
          </Heading>
          {isDirty && (
            <Badge variant="secondary" style={{ flexShrink: 0 }}>Unsaved</Badge>
          )}
        </Stack>
      ) : (
        /* In entry-editor show just the unsaved badge so state is still visible */
        isDirty ? <Badge variant="secondary">Unsaved</Badge> : <div />
      )}

      <Stack flexDirection="row" spacing="spacingS" alignItems="center">
        {/* Entry link only makes sense from the page app canvas, not inside the entry itself */}
        {entryUrl && !isEntryEditor && (
          <Tooltip content="Open entry in Contentful" placement="bottom">
            <Button
              variant="transparent"
              size="small"
              startIcon={<ExternalLinkIcon />}
              as="a"
              href={entryUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Entry
            </Button>
          </Tooltip>
        )}
        <Button
          variant="secondary"
          size="small"
          startIcon={isGenerating ? <Spinner size="small" /> : <StarIcon />}
          onClick={onGenerate}
          isDisabled={isGenerating || isSaving}
        >
          {isGenerating ? 'Generating…' : 'Generate with AI'}
        </Button>
        <Button
          variant="secondary"
          size="small"
          startIcon={<PlusIcon />}
          onClick={onAddQuestion}
          isDisabled={isGenerating}
        >
          Add question
        </Button>
        <Button
          variant="secondary"
          size="small"
          startIcon={<PlusIcon />}
          onClick={onAddResult}
          isDisabled={isGenerating}
        >
          Add result
        </Button>
        {validationError && (
          <Tooltip content={validationError} placement="bottom">
            <Badge variant="negative">Save error</Badge>
          </Tooltip>
        )}
        <Button
          variant="secondary"
          size="small"
          startIcon={isSaving ? <Spinner size="small" /> : <DoneIcon />}
          onClick={onSave}
          isDisabled={isSaving || isPublishing || isGenerating}
        >
          {isSaving ? 'Saving…' : 'Save'}
        </Button>
        {onDelete && (
          <Tooltip content="Delete this quiz" placement="bottom">
            <IconButton
              variant="transparent"
              icon={<DeleteIcon />}
              aria-label="Delete quiz"
              size="small"
              style={{ color: '#E53E3E' }}
              onClick={onDelete}
            />
          </Tooltip>
        )}
        <Tooltip content={isDirty ? 'Save first before publishing' : isPublished ? 'Already published' : 'Publish this quiz'} placement="bottom">
          <Button
            variant="primary"
            size="small"
            startIcon={isPublishing ? <Spinner size="small" /> : <CloudUploadIcon />}
            onClick={onPublish}
            isDisabled={isDirty || isSaving || isPublishing || isGenerating}
          >
            {isPublishing ? 'Publishing…' : isPublished ? 'Published' : 'Publish'}
          </Button>
        </Tooltip>
        {!isEntryEditor && (
          <IconButton
            variant="transparent"
            icon={<CloseIcon />}
            aria-label="Close builder"
            size="small"
            onClick={onBack}
          />
        )}
      </Stack>
    </Flex>
  );
}
