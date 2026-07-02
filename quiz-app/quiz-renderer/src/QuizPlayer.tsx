import { useState, useEffect } from 'react';

const SPACE = 'qytp95jwpg2e';
const ENV = 'master';
const CDA_TOKEN = 'HxJNOiyAdxPPGWx5V5mxW-UXjTHGcfgEBWkbVKiJbiU';

type Answer = { id: string; label: string; nextNodeId: string };
type FlowNode =
  | { id: string; type: 'start'; nextNodeId: string | null; position: any }
  | { id: string; type: 'question'; questionText: string; fieldType: string; answers: Answer[]; position: any }
  | { id: string; type: 'result'; label: string; resultEntry: { sys: { id: string } } | null; position: any };

type Flow = { version: number; startNodeId: string; nodes: FlowNode[] };

type ResultContent = {
  title: string;
  description?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  badge?: string;
  icon?: string;
};

async function fetchResultEntry(entryId: string): Promise<ResultContent | null> {
  try {
    const res = await fetch(
      `https://cdn.contentful.com/spaces/${SPACE}/environments/${ENV}/entries/${entryId}`,
      { headers: { Authorization: `Bearer ${CDA_TOKEN}` } }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return {
      title: data.fields.title ?? '',
      description: data.fields.description,
      ctaLabel: data.fields.ctaLabel,
      ctaUrl: data.fields.ctaUrl,
      badge: data.fields.badge,
      icon: data.fields.icon,
    };
  } catch { return null; }
}

// Emoji per result label keyword — makes results feel alive
function resultEmoji(label: string): string {
  const l = label.toLowerCase();
  if (l.includes('solar') || l.includes('sun')) return '☀️';
  if (l.includes('wind')) return '🌬️';
  if (l.includes('grid') || l.includes('guard')) return '⚡';
  if (l.includes('efficient') || l.includes('nerd')) return '🔋';
  if (l.includes('basic') || l.includes('starter')) return '🌱';
  if (l.includes('standard') || l.includes('mid')) return '⚡';
  if (l.includes('premium') || l.includes('pro') || l.includes('max')) return '🚀';
  if (l.includes('good') || l.includes('great') || l.includes('excellent')) return '✨';
  if (l.includes('low') || l.includes('poor') || l.includes('improve')) return '📈';
  if (l.includes('high') || l.includes('top')) return '🏆';
  if (l.includes('ready') || l.includes('yes')) return '✅';
  if (l.includes('not') || l.includes('early')) return '🌱';
  return '🎯';
}

// Type-to-accent color
function typeColor(quizType?: string): string {
  const map: Record<string, string> = {
    'product-finder': '#0059C8',
    'onboarding': '#059669',
    'lead-gen': '#7C3AED',
    'assessment': '#D97706',
    'calculator': '#0891B2',
    'preference': '#DB2777',
  };
  return map[quizType ?? ''] ?? '#0059C8';
}

type Props = {
  flow: Flow;
  name?: string;
  quizType?: string;
  onBack?: () => void;
};

export function QuizPlayer({ flow, name, quizType, onBack }: Props) {
  const nodeMap = new Map<string, FlowNode>(flow.nodes.map(n => [n.id, n]));
  const startNode = nodeMap.get(flow.startNodeId);
  const firstNodeId = startNode?.type === 'start' ? startNode.nextNodeId : null;

  const [currentId, setCurrentId] = useState<string | null>(firstNodeId);
  const [history, setHistory] = useState<string[]>([]);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [transitioning, setTransitioning] = useState(false);
  const [resultContent, setResultContent] = useState<ResultContent | null>(null);

  // Fetch result entry content when landing on a result node
  useEffect(() => {
    const node = currentId ? nodeMap.get(currentId) : null;
    if (node?.type === 'result' && node.resultEntry?.sys?.id) {
      fetchResultEntry(node.resultEntry.sys.id).then(setResultContent);
    } else {
      setResultContent(null);
    }
  }, [currentId]);

  const current = currentId ? nodeMap.get(currentId) : null;

  // Count questions for progress
  const questionNodes = flow.nodes.filter(n => n.type === 'question');
  const totalQ = questionNodes.length;
  const doneQ = history.filter(id => nodeMap.get(id)?.type === 'question').length;
  const progress = current?.type === 'result' ? 100 : totalQ > 0 ? Math.round((doneQ / totalQ) * 100) : 0;
  const stepNum = doneQ + (current?.type === 'question' ? 1 : 0);

  const accent = typeColor(quizType);

  function advance(nextId: string) {
    if (transitioning) return;
    setTransitioning(true);
    setTimeout(() => {
      if (currentId) setHistory(h => [...h, currentId]);
      setCurrentId(nextId);
      setSelectedAnswer(null);
      setTransitioning(false);
    }, 220);
  }

  function handleAnswer(answer: Answer) {
    setSelectedAnswer(answer.id);
    setTimeout(() => advance(answer.nextNodeId), 350);
  }

  function restart() {
    setCurrentId(firstNodeId);
    setHistory([]);
    setSelectedAnswer(null);
  }

  function goBack() {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory(h => h.slice(0, -1));
    setCurrentId(prev);
    setSelectedAnswer(null);
  }

  if (!current) return null;

  return (
    <div className="quiz-card" style={{ opacity: transitioning ? 0 : 1, transition: 'opacity 0.2s ease' }}>
      {/* Progress bar */}
      <div className="quiz-progress">
        <div className="quiz-progress-fill" style={{ width: `${progress}%`, background: accent }} />
      </div>

      {current.type === 'question' && (
        <>
          <div className="quiz-header">
            <div className="quiz-step" style={{ color: accent }}>
              {name && <span style={{ marginRight: 8 }}>{name} · </span>}
              Question {stepNum} of {totalQ}
            </div>
            <div className="quiz-question">{current.questionText}</div>
          </div>
          <div className="quiz-answers">
            {current.answers.map((a) => (
              <button
                key={a.id}
                className={`quiz-answer${selectedAnswer === a.id ? ' selected' : ''}`}
                onClick={() => handleAnswer(a)}
                style={selectedAnswer === a.id ? { borderColor: accent, background: `${accent}0d`, color: accent } : {}}
              >
                <span className="quiz-answer-dot" style={selectedAnswer === a.id ? { borderColor: accent, background: accent } : {}} />
                {a.label}
              </button>
            ))}
            {history.length > 0 && (
              <button
                onClick={goBack}
                style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: '13px', cursor: 'pointer', textAlign: 'left', padding: '4px 0', marginTop: '4px', fontFamily: 'inherit' }}
              >
                ← Back
              </button>
            )}
          </div>
        </>
      )}

      {current.type === 'result' && (
        <div className="quiz-result">
          <div className="quiz-result-icon">
            {resultContent?.icon ?? resultEmoji(current.label)}
          </div>
          {resultContent?.badge && (
            <div className="quiz-result-badge" style={{ color: accent }}>{resultContent.badge}</div>
          )}
          <div className="quiz-result-label">
            {resultContent?.title ?? current.label}
          </div>
          <div className="quiz-result-desc">
            {resultContent?.description ?? 'Based on your answers, this is your match.'}
          </div>
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap', marginTop: '4px' }}>
            {resultContent?.ctaLabel && resultContent.ctaUrl && (
              <a
                href={resultContent.ctaUrl}
                className="quiz-cta"
                style={{ background: accent }}
              >
                {resultContent.ctaLabel} →
              </a>
            )}
            <button className="quiz-restart" onClick={restart}>↩ Try again</button>
            {onBack && (
              <button className="quiz-restart" onClick={onBack}>← All quizzes</button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
