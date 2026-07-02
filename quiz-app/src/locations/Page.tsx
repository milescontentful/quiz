import { useState, useEffect } from 'react';
import { Spinner, Flex } from '@contentful/f36-components';
import { useSDK } from '@contentful/react-apps-toolkit';
import type { PageAppSDK } from '@contentful/app-sdk';
import { QuizList } from '../components/QuizList';
import { QuizCanvas } from '../components/QuizCanvas';
import { SetupScreen } from '../components/SetupScreen';
import type { QuizEntry } from '../types';

type View = { type: 'list' } | { type: 'canvas'; entry: QuizEntry };

function isUnknownContentType(err: any) {
  return err?.details?.errors?.some((e: any) => e.name === 'unknownContentType')
    || err?.message?.includes('unknownContentType')
    || err?.message?.includes('DOESNOTEXIST');
}

const Page = () => {
  const sdk = useSDK<PageAppSDK>();
  const [view, setView] = useState<View>({ type: 'list' });
  const [loading, setLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const entryId = params.get('entryId');

    if (entryId) {
      sdk.cma.entry.get({ entryId })
        .then((entry) => setView({ type: 'canvas', entry: entry as unknown as QuizEntry }))
        .catch(() => {})
        .finally(() => setLoading(false));
      return;
    }

    // Probe for the quiz CT — if it doesn't exist, show setup
    sdk.cma.entry.getMany({ query: { content_type: 'quiz', limit: 1 } })
      .then(() => setLoading(false))
      .catch((err) => {
        if (isUnknownContentType(err)) setNeedsSetup(true);
        setLoading(false);
      });
  }, [sdk.cma]);

  if (loading) {
    return (
      <Flex justifyContent="center" alignItems="center" style={{ height: '100vh' }}>
        <Spinner />
      </Flex>
    );
  }

  if (needsSetup) {
    return (
      <SetupScreen
        cma={sdk.cma}
        onComplete={() => setNeedsSetup(false)}
      />
    );
  }

  if (view.type === 'canvas') {
    return (
      <QuizCanvas
        entry={view.entry}
        onBack={() => setView({ type: 'list' })}
      />
    );
  }

  return (
    <QuizList onOpenQuiz={(entry) => setView({ type: 'canvas', entry })} />
  );
};

export default Page;
