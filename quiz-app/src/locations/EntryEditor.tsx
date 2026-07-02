import { EditorAppSDK } from '@contentful/app-sdk';
import { useSDK } from '@contentful/react-apps-toolkit';
import { QuizCanvas } from '../components/QuizCanvas';
import type { QuizEntry } from '../types';

// Entry-editor location: replaces the default field form for quiz entries.
// The canvas IS the editor — name/tags/save/publish all live in the toolbar.
const EntryEditor = () => {
  const sdk = useSDK<EditorAppSDK>();

  // Build a QuizEntry shape from the EditorAppSDK entry
  const entry: QuizEntry = {
    sys: sdk.entry.getSys() as any,
    fields: {
      name: { 'en-US': sdk.entry.fields.name?.getValue() ?? '' },
      slug: { 'en-US': sdk.entry.fields.slug?.getValue() ?? '' },
      quizType: { 'en-US': sdk.entry.fields.quizType?.getValue() },
      status: { 'en-US': sdk.entry.fields.status?.getValue() },
      flow: { 'en-US': sdk.entry.fields.flow?.getValue() },
      quizOutline: { 'en-US': sdk.entry.fields.quizOutline?.getValue() },
      generationPrompt: { 'en-US': sdk.entry.fields.generationPrompt?.getValue() },
      audience: { 'en-US': sdk.entry.fields.audience?.getValue() },
      tone: { 'en-US': sdk.entry.fields.tone?.getValue() },
      goal: { 'en-US': sdk.entry.fields.goal?.getValue() },
      industry: { 'en-US': sdk.entry.fields.industry?.getValue() },
      quizLength: { 'en-US': sdk.entry.fields.quizLength?.getValue() },
    },
  };

  // onBack from entry-editor: close the entry (navigate away)
  const handleBack = () => {
    // sdk.navigator.openPageExtension goes to the page app
    // sdk.close() closes the modal if opened as dialog
    // Best effort: go to the page app list
    const spaceId = sdk.ids.space;
    const envId = sdk.ids.environment;
    window.location.href = `https://app.contentful.com/spaces/${spaceId}/environments/${envId}/apps/page/`;
  };

  return <QuizCanvas entry={entry} onBack={handleBack} context="entry-editor" />;
};

export default EntryEditor;
