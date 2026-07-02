import { useEffect, useState } from 'react';
import { QuizPlayer } from './QuizPlayer';

const SPACE = 'qytp95jwpg2e';
const ENV = 'master';
const CDA_TOKEN = 'HxJNOiyAdxPPGWx5V5mxW-UXjTHGcfgEBWkbVKiJbiU';

type QuizSummary = {
  id: string;
  name: string;
  slug: string;
  quizType: string;
  tag?: string;
};

type QuizDetail = {
  flow: any;
  name: string;
  quizType: string;
};

async function fetchQuizzes(): Promise<QuizSummary[]> {
  const url = `https://cdn.contentful.com/spaces/${SPACE}/environments/${ENV}/entries?content_type=quiz&limit=50`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${CDA_TOKEN}` } });
  if (!res.ok) throw new Error('Failed to load quizzes');
  const data = await res.json();
  return data.items
    .filter((e: any) => e.fields.flow)
    .map((e: any) => ({
      id: e.sys.id,
      name: e.fields.name ?? '',
      slug: e.fields.slug ?? '',
      quizType: e.fields.quizType ?? '',
      tag: e.metadata?.tags?.[0]?.sys?.id,
    }));
}

async function fetchQuizById(entryId: string): Promise<any> {
  const url = `https://cdn.contentful.com/spaces/${SPACE}/environments/${ENV}/entries/${entryId}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${CDA_TOKEN}` } });
  if (!res.ok) throw new Error('Quiz not found');
  return res.json();
}

export function QuizApp() {
  const params = new URLSearchParams(window.location.search);
  const quizId = params.get('id');

  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [selected, setSelected] = useState<QuizDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (quizId) {
      fetchQuizById(quizId)
        .then(e => setSelected({ flow: e.fields.flow, name: e.fields.name ?? '', quizType: e.fields.quizType ?? '' }))
        .catch(e => setError(e.message))
        .finally(() => setLoading(false));
    } else {
      fetchQuizzes()
        .then(setQuizzes)
        .catch(e => setError(e.message))
        .finally(() => setLoading(false));
    }
  }, [quizId]);

  if (loading) return <div className="center-message">Loading…</div>;
  if (error) return <div className="center-message">{error}</div>;

  // Single quiz mode
  if (selected) {
    return (
      <div className="quiz-wrap">
        <QuizPlayer
          flow={selected.flow}
          name={selected.name}
          quizType={selected.quizType}
          onBack={() => { window.location.search = ''; }}
        />
      </div>
    );
  }

  // Gallery / selector mode
  return (
    <div className="selector-wrap">
      <h1 className="selector-title">Energy Quizzes</h1>
      <p className="selector-sub">Pick a quiz to try it out.</p>
      <div className="selector-grid">
        {quizzes.map(q => (
          <button
            key={q.id}
            className="selector-card"
            onClick={() => {
              const url = new URL(window.location.href);
              url.searchParams.set('id', q.id);
              window.history.pushState({}, '', url);
              setLoading(true);
              fetchQuizById(q.id).then(e => {
                setSelected({ flow: e.fields.flow, name: e.fields.name ?? '', quizType: e.fields.quizType ?? '' });
                setLoading(false);
              });
            }}
          >
            <div className="selector-type">{q.quizType.replace(/-/g, ' ')}</div>
            <div className="selector-name">{q.name}</div>
            {q.tag && <div className="selector-tag">#{q.tag}</div>}
          </button>
        ))}
      </div>
    </div>
  );
}
