import type { PlainClientAPI } from 'contentful-management';
import type { Flow, QuizEntry, QuizType, QuizStatus } from '../types';

export async function listQuizzes(cma: PlainClientAPI): Promise<QuizEntry[]> {
  const response = await cma.entry.getMany({
    query: { content_type: 'quiz', limit: 200 },
  });
  return response.items as unknown as QuizEntry[];
}

export async function getQuizEntry(cma: PlainClientAPI, entryId: string): Promise<QuizEntry> {
  const entry = await cma.entry.get({ entryId });
  return entry as unknown as QuizEntry;
}

export async function saveQuizFlow(
  cma: PlainClientAPI,
  entry: QuizEntry,
  flow: Flow
): Promise<QuizEntry> {
  const updated = {
    ...entry,
    fields: {
      ...entry.fields,
      flow: { 'en-US': flow },
    },
  };
  const result = await cma.entry.update({ entryId: entry.sys.id }, updated as any);
  return result as unknown as QuizEntry;
}

export async function saveQuizOutline(
  cma: PlainClientAPI,
  entry: QuizEntry,
  outline: string
): Promise<QuizEntry> {
  const updated = { ...entry, fields: { ...entry.fields, quizOutline: { 'en-US': outline } } };
  const result = await cma.entry.update({ entryId: entry.sys.id }, updated as any);
  return result as unknown as QuizEntry;
}

export async function createQuiz(
  cma: PlainClientAPI,
  name: string,
  slug: string,
  tagIds: string[] = [],
  quizType?: string
): Promise<QuizEntry> {
  const entry = await cma.entry.create(
    { contentTypeId: 'quiz' },
    {
      fields: {
        name: { 'en-US': name },
        slug: { 'en-US': slug },
        status: { 'en-US': 'draft' as QuizStatus },
        ...(quizType ? { quizType: { 'en-US': quizType as QuizType } } : {}),
      },
      metadata: tagIds.length > 0 ? {
        tags: tagIds.map((id) => ({ sys: { type: 'Link', linkType: 'Tag', id } })),
      } : undefined,
    } as any
  );
  return entry as unknown as QuizEntry;
}
