import { useState, useEffect, useRef } from 'react';
import {
  motion,
  AnimatePresence,
  useReducedMotion,
  useMotionValue,
  useSpring,
  useTransform,
  useMotionTemplate,
} from 'framer-motion';
import confetti from 'canvas-confetti';
import { toPng } from 'html-to-image';

const SPACE = import.meta.env.VITE_CTF_SPACE_ID;
const ENV = import.meta.env.VITE_CTF_ENVIRONMENT;
const CDA_TOKEN = import.meta.env.VITE_CTF_CDA_TOKEN;
const QUIZ_ENTRY_ID = import.meta.env.VITE_QUIZ_ENTRY_ID;

type Answer = { id: string; label: string; nextNodeId: string };
type FlowNode =
  | { id: string; type: 'start'; nextNodeId: string; position: unknown }
  | { id: string; type: 'question'; questionText: string; fieldType: string; answers: Answer[]; position: unknown }
  | { id: string; type: 'result'; label: string; position: unknown };

type Flow = { version: number; startNodeId: string; nodes: FlowNode[] };

type Persona = {
  title: string;
  emoji: string;
  description: string;
  colors: [string, string, string];
  accent: string;
};

type LeanKind = 'solar' | 'wind' | 'efficiency' | 'grid';

// Result label → persona display copy + cinematic palette
const PERSONA_COPY: Record<string, Persona> = {
  'solar-dreamer': {
    emoji: '☀️',
    title: "You're a Solar Dreamer",
    description:
      "You're drawn to the power of the sun. PGE's solar programs are made for you — from rooftop panels to community solar subscriptions.",
    colors: ['#FF9D2E', '#FF5E62', '#7A2E8F'],
    accent: '#FFB627',
  },
  'wind-warrior': {
    emoji: '💨',
    title: "You're a Wind Warrior",
    description:
      "Bold, climate-forward, and ready to push for change. Explore PGE's clean wind energy options and green power programs.",
    colors: ['#00D2FF', '#00B4D8', '#0A3D62'],
    accent: '#38E1FF',
  },
  'efficiency-nerd': {
    emoji: '🧠',
    title: "You're an Efficiency Nerd",
    description:
      "You optimize everything. PGE's home efficiency rebates, smart thermostats, and energy audits were built for someone like you.",
    colors: ['#34D399', '#10B981', '#065F46'],
    accent: '#4ADE80',
  },
  'grid-guardian': {
    emoji: '🔌',
    title: "You're a Grid Guardian",
    description: 'Community and reliability come first. Check out PGE\'s demand response and grid-resilience programs.',
    colors: ['#60A5FA', '#6366F1', '#312E81'],
    accent: '#818CF8',
  },
};

const LEAN_TO_PERSONA: Record<LeanKind, string> = {
  solar: 'solar-dreamer',
  wind: 'wind-warrior',
  efficiency: 'efficiency-nerd',
  grid: 'grid-guardian',
};

const LEAN_ORDER: LeanKind[] = ['solar', 'wind', 'efficiency', 'grid'];

// Display metadata for each captured zero-party signal.
const LEAN_META: Record<LeanKind, { emoji: string; label: string; color: string }> = {
  solar: { emoji: '☀️', label: 'Solar', color: '#FFB627' },
  wind: { emoji: '🌬️', label: 'Wind', color: '#38E1FF' },
  efficiency: { emoji: '⚡', label: 'Efficiency', color: '#4ADE80' },
  grid: { emoji: '🔌', label: 'Grid', color: '#818CF8' },
};

type Signal = { q: string; a: string; trait: LeanKind };

// Map an answer to an energy lean by keyword, falling back to its position.
function detectLean(label: string, index: number): LeanKind {
  const l = label.toLowerCase();
  if (/sun|solar/.test(l)) return 'solar';
  if (/wind|climate|change|disrupt|bold/.test(l)) return 'wind';
  if (/effic|optim|watt|waste|cut|audit/.test(l)) return 'efficiency';
  if (/grid|communit|reliab|stable|stability|connect|resilien/.test(l)) return 'grid';
  return LEAN_ORDER[index % LEAN_ORDER.length];
}

const ACCENT = '#00B8C4'; // PGE teal (brightened for dark bg)

// Evolving teal-family palettes used while answering (index by questions completed)
const QUESTION_PALETTES: [string, string, string][] = [
  ['#0A2E36', '#0E4D5C', '#00363F'],
  ['#0A3540', '#0F5F6E', '#083B44'],
  ['#0C3F4A', '#12707E', '#0A4650'],
  ['#0D4A54', '#149AA6', '#0C525C'],
];

export function QuizPlayer() {
  const [flow, setFlow] = useState<Flow | null>(null);
  const [error, setError] = useState('');
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [signals, setSignals] = useState<Signal[]>([]);
  const [xray, setXray] = useState(false);
  const [revealed, setRevealed] = useState(false); // result: analyzing -> revealed
  const [sharing, setSharing] = useState(false);
  const reduceMotion = useReducedMotion() ?? false;
  const revealTimer = useRef<number | null>(null);
  const shareCardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch(
      `https://cdn.contentful.com/spaces/${SPACE}/environments/${ENV}/entries/${QUIZ_ENTRY_ID}?access_token=${CDA_TOKEN}`,
    )
      .then((r) => r.json())
      .then((data) => {
        if (data.sys?.type === 'Error') throw new Error(data.message);
        const f: Flow = data.fields.flow;
        setFlow(f);
        const start = f.nodes.find((n) => n.id === f.startNodeId);
        setCurrentId(start?.type === 'start' ? start.nextNodeId : null);
      })
      .catch((e) => setError(e.message ?? 'Failed to load quiz'));
  }, []);

  const nodeMap = new Map<string, FlowNode>((flow?.nodes ?? []).map((n) => [n.id, n]));
  const current = currentId ? nodeMap.get(currentId) : null;
  const questionNodes = (flow?.nodes ?? []).filter((n) => n.type === 'question');
  const doneQ = history.filter((id) => nodeMap.get(id)?.type === 'question').length;
  const totalQ = questionNodes.length || 1;
  const isResult = current?.type === 'result';
  const progress = isResult ? 100 : Math.round((doneQ / totalQ) * 100);
  const stepNum = doneQ + (current?.type === 'question' ? 1 : 0);

  const resultLabel = isResult ? (current as { label: string }).label : '';
  const persona = isResult ? PERSONA_COPY[resultLabel] ?? null : null;
  const palette: [string, string, string] = persona
    ? persona.colors
    : QUESTION_PALETTES[Math.min(doneQ, QUESTION_PALETTES.length - 1)];
  const activeAccent = persona?.accent ?? ACCENT;

  // Persona-match affinity from how consistently answers leaned toward the result.
  const matchCount = signals.filter((s) => LEAN_TO_PERSONA[s.trait] === resultLabel).length;
  const matchScore = signals.length ? Math.round(62 + 38 * (matchCount / signals.length)) : 96;

  // Drive the result reveal + confetti + p13n handoff drama
  useEffect(() => {
    if (revealTimer.current) window.clearTimeout(revealTimer.current);
    if (isResult && persona) {
      setRevealed(false);
      revealTimer.current = window.setTimeout(
        () => {
          setRevealed(true);
          fireConfetti(persona, reduceMotion);
        },
        reduceMotion ? 200 : 950,
      );
    }
    return () => {
      if (revealTimer.current) window.clearTimeout(revealTimer.current);
    };
  }, [currentId, isResult, persona, reduceMotion]);

  function advance(nextId: string) {
    if (currentId) setHistory((h) => [...h, currentId]);
    setCurrentId(nextId);
    setSelected(null);
  }

  function handleAnswer(a: Answer, index: number) {
    if (selected) return;
    setSelected(a.id);
    const q = current && current.type === 'question' ? current.questionText : '';
    const next = [...signals, { q, a: a.label, trait: detectLean(a.label, index) }];
    setSignals(next);
    // Stream the captured zero-party signal to the parent (rbe.com) so the
    // Zero-Party Data HUD can show it live. Nothing is persisted here.
    window.parent.postMessage({ type: 'quiz-progress', step: next.length, total: totalQ, profile: next }, '*');
    window.setTimeout(() => {
      // On completion, fire quiz-complete so colorful-preview activates the
      // Ninetailed audience + calls identify() — the CTFL + p13n handoff.
      if (nodeMap.get(a.nextNodeId)?.type === 'result') {
        const trait = (nodeMap.get(a.nextNodeId) as { label: string }).label;
        window.parent.postMessage({ type: 'quiz-complete', trait }, '*');
      }
      advance(a.nextNodeId);
    }, 420);
  }

  function goBack() {
    const prev = history[history.length - 1];
    const next = signals.slice(0, -1);
    setHistory((h) => h.slice(0, -1));
    setSignals(next);
    window.parent.postMessage({ type: 'quiz-progress', step: next.length, total: totalQ, profile: next }, '*');
    setCurrentId(prev);
    setSelected(null);
  }

  function restart() {
    const start = flow!.nodes.find((n) => n.id === flow!.startNodeId);
    setCurrentId(start?.type === 'start' ? start.nextNodeId : null);
    setHistory([]);
    setSignals([]);
    setSelected(null);
    setRevealed(false);
    window.parent.postMessage({ type: 'quiz-reset' }, '*');
  }

  async function shareResult() {
    const node = shareCardRef.current;
    if (!node || sharing) return;
    setSharing(true);
    try {
      const dataUrl = await toPng(node, { pixelRatio: 2, cacheBust: true });
      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], 'my-pge-energy-personality.png', { type: 'image/png' });
      const nav = navigator as Navigator & { canShare?: (data: { files: File[] }) => boolean };
      if (nav.canShare && nav.canShare({ files: [file] })) {
        await nav.share({ files: [file], title: persona?.title, text: 'My PGE energy personality' });
      } else {
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = 'my-pge-energy-personality.png';
        a.click();
      }
    } catch {
      // user cancelled share or capture failed — no-op
    } finally {
      setSharing(false);
    }
  }

  // Explicit per-element reveal (staggered by index) for the result screen.
  const reveal = (i: number) => ({
    initial: reduceMotion ? { opacity: 0 } : { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    transition: { delay: i * 0.1, type: 'spring' as const, stiffness: 260, damping: 22 },
  });

  return (
    <div style={styles.stage}>
      <Aurora palette={palette} reduceMotion={reduceMotion} />
      <div style={styles.vignette} />

      {/* X-ray: shows the zero-party data captured so far */}
      {flow && (
        <div style={styles.xrayWrap}>
          <button style={styles.xrayToggle} onClick={() => setXray((v) => !v)}>
            <span style={{ ...styles.xrayDot, background: xray ? '#4ADE80' : 'rgba(255,255,255,0.45)' }} />
            {xray ? 'Hide' : 'X-ray'} data
          </button>
          <AnimatePresence>
            {xray && (
              <motion.div
                style={styles.xrayPanel}
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
              >
                <div style={styles.xrayHead}>Zero-party data</div>
                <div style={styles.xraySub}>Declared by you · not inferred · not stored</div>
                <div style={styles.xrayList}>
                  {signals.length === 0 && <div style={styles.xrayEmpty}>No signals yet — pick an answer.</div>}
                  <AnimatePresence initial={false}>
                    {signals.map((s, i) => (
                      <motion.div
                        key={i}
                        style={styles.xrayItem}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0 }}
                      >
                        <span
                          style={{
                            ...styles.xrayChip,
                            color: LEAN_META[s.trait].color,
                            borderColor: `${LEAN_META[s.trait].color}66`,
                          }}
                        >
                          {LEAN_META[s.trait].emoji} {LEAN_META[s.trait].label}
                        </span>
                        <span style={styles.xrayQ}>{s.q}</span>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Top energy meter */}
      <div style={styles.meterWrap}>
        <div style={styles.meterTrack}>
          <motion.div
            style={{ ...styles.meterFill, boxShadow: `0 0 16px ${activeAccent}` }}
            animate={{
              width: `${progress}%`,
              background: `linear-gradient(90deg, ${activeAccent}, #ffffff)`,
            }}
            transition={{ type: 'spring', stiffness: 90, damping: 20 }}
          />
        </div>
        <div style={styles.meterLabel}>{isResult ? '⚡ 100%' : `⚡ ${stepNum} / ${totalQ}`}</div>
      </div>

      <div style={styles.content}>
        {error && (
          <div style={styles.glassCard}>
            <p style={{ color: '#fca5a5', margin: 0 }}>{error}</p>
          </div>
        )}

        {!error && !flow && (
          <motion.div
            style={styles.spinner}
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, ease: 'linear', duration: 0.8 }}
          />
        )}

        <AnimatePresence mode="wait">
          {current?.type === 'question' && (
            <motion.div
              key={current.id}
              style={styles.questionWrap}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 26, filter: 'blur(8px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -26, filter: 'blur(8px)' }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            >
              <motion.div
                style={{ ...styles.kicker, color: activeAccent }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.1 }}
              >
                Question {stepNum} of {totalQ}
              </motion.div>
              <motion.h2
                style={styles.questionText}
                initial={reduceMotion ? {} : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.06 }}
              >
                {current.questionText}
              </motion.h2>

              <motion.div
                style={styles.answers}
                variants={{ show: { transition: { staggerChildren: 0.07, delayChildren: 0.15 } } }}
                initial="hidden"
                animate="show"
              >
                {current.answers.map((a, i) => (
                  <AnswerCard
                    key={a.id}
                    answer={a}
                    index={i}
                    selected={selected}
                    accent={activeAccent}
                    reduceMotion={reduceMotion}
                    onSelect={handleAnswer}
                  />
                ))}

                {history.length > 0 && (
                  <button style={styles.backBtn} onClick={goBack}>
                    ← Back
                  </button>
                )}
              </motion.div>
            </motion.div>
          )}

          {isResult && persona && (
            <motion.div
              key="result"
              style={styles.resultWrap}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              {!revealed ? (
                <motion.div style={styles.analyzing} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <motion.div
                    style={styles.spinner}
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, ease: 'linear', duration: 0.8 }}
                  />
                  <div style={styles.analyzingText}>Reading your energy signals…</div>
                </motion.div>
              ) : (
                <div style={styles.resultInner}>
                  {/* Orb with rotating halo + float */}
                  <motion.div {...reveal(0)} style={styles.orbWrap}>
                    <motion.div
                      style={{
                        ...styles.halo,
                        background: `conic-gradient(from 0deg, ${persona.accent}, transparent 35%, ${persona.colors[1]} 60%, transparent 85%, ${persona.accent})`,
                      }}
                      animate={reduceMotion ? {} : { rotate: 360 }}
                      transition={{ repeat: Infinity, ease: 'linear', duration: 8 }}
                    />
                    <motion.div
                      style={{
                        ...styles.orb,
                        background: `radial-gradient(circle at 30% 30%, ${persona.accent}, ${persona.colors[2]})`,
                        boxShadow: `0 0 55px ${persona.accent}88, inset 0 0 30px rgba(255,255,255,0.25)`,
                      }}
                      animate={reduceMotion ? {} : { y: [0, -8, 0] }}
                      transition={{ repeat: Infinity, ease: 'easeInOut', duration: 3.2 }}
                    >
                      <motion.span
                        initial={reduceMotion ? {} : { scale: 0, rotate: -30 }}
                        animate={{ scale: 1, rotate: 0 }}
                        transition={{ type: 'spring', stiffness: 200, damping: 12, delay: 0.1 }}
                        style={{ fontSize: 54, lineHeight: 1 }}
                      >
                        {persona.emoji}
                      </motion.span>
                    </motion.div>
                  </motion.div>

                  <motion.div
                    {...reveal(1)}
                    style={{ ...styles.scoreChip, color: persona.accent, borderColor: `${persona.accent}66` }}
                  >
                    <span style={{ fontWeight: 800 }}>
                      <CountUp to={matchScore} reduce={reduceMotion} />%
                    </span>
                    <span style={{ opacity: 0.85 }}>persona match</span>
                  </motion.div>

                  <motion.h1 {...reveal(2)} style={styles.resultTitle}>
                    {persona.title}
                  </motion.h1>
                  <motion.p {...reveal(3)} style={styles.resultDesc}>
                    {persona.description}
                  </motion.p>

                  {/* The anti-Ceros moment: the quiz result is now personalizing the site */}
                  <motion.div {...reveal(4)} style={{ ...styles.p13nChip, borderColor: `${persona.accent}66` }}>
                    <motion.span
                      style={{ ...styles.liveDot, background: persona.accent }}
                      animate={reduceMotion ? {} : { opacity: [1, 0.3, 1], scale: [1, 1.4, 1] }}
                      transition={{ repeat: Infinity, duration: 1.4 }}
                    />
                    Personalizing rbe.com for you&nbsp;·&nbsp;audience&nbsp;
                    <code style={styles.code}>{resultLabel}</code>
                  </motion.div>

                  <motion.div {...reveal(5)} style={styles.resultActions}>
                    <motion.button
                      whileHover={{ scale: 1.04 }}
                      whileTap={{ scale: 0.97 }}
                      style={{
                        ...styles.ctaBtn,
                        background: `linear-gradient(90deg, ${persona.accent}, ${persona.colors[0]})`,
                        boxShadow: `0 10px 30px ${persona.accent}55`,
                      }}
                      onClick={() => window.parent.postMessage({ type: 'quiz-close' }, '*')}
                    >
                      See My Personalized Site →
                    </motion.button>
                    <div style={styles.secondaryRow}>
                      <button style={styles.shareBtn} onClick={shareResult} disabled={sharing}>
                        {sharing ? 'Preparing…' : '⤴ Share result'}
                      </button>
                      <button style={styles.restartBtn} onClick={restart}>
                        ↩ Try again
                      </button>
                    </div>
                  </motion.div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Off-screen card used to render the shareable PNG */}
      {persona && (
        <div
          ref={shareCardRef}
          style={{
            ...styles.shareCard,
            background: `linear-gradient(145deg, ${persona.colors[0]}, ${persona.colors[2]})`,
          }}
        >
          <div style={styles.shareBrand}>PGE · ENERGY PERSONALITY</div>
          <div style={styles.shareEmoji}>{persona.emoji}</div>
          <div style={styles.shareTitle}>{persona.title}</div>
          <div style={styles.shareDesc}>{persona.description}</div>
          <div style={styles.shareFoot}>Discover yours at rbe.com</div>
        </div>
      )}
    </div>
  );
}

// A single answer: line-draw icon + cursor spotlight + 3D tilt
function AnswerCard({
  answer,
  index,
  selected,
  accent,
  reduceMotion,
  onSelect,
}: {
  answer: Answer;
  index: number;
  selected: string | null;
  accent: string;
  reduceMotion: boolean;
  onSelect: (a: Answer, index: number) => void;
}) {
  const kind = detectLean(answer.label, index);
  const isSel = selected === answer.id;
  const mx = useMotionValue(50);
  const my = useMotionValue(50);
  const rotX = useSpring(useTransform(my, [0, 100], [7, -7]), { stiffness: 150, damping: 15 });
  const rotY = useSpring(useTransform(mx, [0, 100], [-7, 7]), { stiffness: 150, damping: 15 });
  const spotlight = useMotionTemplate`radial-gradient(220px circle at ${mx}% ${my}%, ${accent}26, transparent 60%)`;

  function move(e: React.MouseEvent<HTMLButtonElement>) {
    if (reduceMotion) return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set(((e.clientX - r.left) / r.width) * 100);
    my.set(((e.clientY - r.top) / r.height) * 100);
  }
  function leave() {
    mx.set(50);
    my.set(50);
  }

  return (
    <motion.div
      variants={{
        hidden: reduceMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.98 },
        show: { opacity: 1, y: 0, scale: 1 },
      }}
      transition={{ type: 'spring', stiffness: 320, damping: 24 }}
      style={{ perspective: 700 }}
    >
      <motion.button
        onClick={() => onSelect(answer, index)}
        onMouseMove={move}
        onMouseLeave={leave}
        whileHover={reduceMotion ? {} : { scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        style={{
          ...styles.answerBtn,
          rotateX: reduceMotion ? 0 : rotX,
          rotateY: reduceMotion ? 0 : rotY,
          transformStyle: 'preserve-3d',
          borderColor: isSel ? accent : 'rgba(255,255,255,0.14)',
          background: isSel
            ? `linear-gradient(90deg, ${accent}33, rgba(255,255,255,0.06))`
            : 'rgba(255,255,255,0.06)',
          boxShadow: isSel ? `0 0 0 1px ${accent}, 0 10px 30px ${accent}44` : 'none',
        }}
      >
        {!reduceMotion && <motion.span style={{ ...styles.spotlight, background: spotlight }} />}
        <span style={{ ...styles.iconWrap, color: isSel ? accent : 'rgba(255,255,255,0.6)' }}>
          <AnswerIcon kind={kind} reduceMotion={reduceMotion} />
        </span>
        <span style={{ position: 'relative', zIndex: 1, flex: 1 }}>{answer.label}</span>
        <span
          style={{
            ...styles.trailCheck,
            borderColor: isSel ? accent : 'rgba(255,255,255,0)',
            background: isSel ? accent : 'transparent',
            opacity: isSel ? 1 : 0,
          }}
        >
          <span style={styles.check}>✓</span>
        </span>
      </motion.button>
    </motion.div>
  );
}

function AnswerIcon({ kind, reduceMotion }: { kind: LeanKind; reduceMotion: boolean }) {
  const common = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  const draw = reduceMotion
    ? {}
    : {
        initial: { pathLength: 0, opacity: 0 },
        animate: { pathLength: 1, opacity: 1 },
        transition: { duration: 0.7, ease: 'easeInOut' as const, delay: 0.15 },
      };
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      {kind === 'solar' && (
        <>
          <motion.circle cx="12" cy="12" r="4" {...common} {...draw} />
          <motion.path
            d="M12 2v3 M12 19v3 M2 12h3 M19 12h3 M4.9 4.9l2 2 M17.1 17.1l2 2 M19.1 4.9l-2 2 M6.9 17.1l-2 2"
            {...common}
            {...draw}
          />
        </>
      )}
      {kind === 'wind' && (
        <motion.path d="M3 8h11a3 3 0 1 0-3-3 M3 14h14a3 3 0 1 1-3 3 M3 11h7" {...common} {...draw} />
      )}
      {kind === 'efficiency' && (
        <>
          <motion.path d="M4 16a8 8 0 0 1 16 0" {...common} {...draw} />
          <motion.path d="M12 16l4-3.5" {...common} {...draw} />
          <motion.circle cx="12" cy="16" r="1.4" {...common} {...draw} fill="currentColor" />
        </>
      )}
      {kind === 'grid' && (
        <motion.path d="M9 2.5v4 M15 2.5v4 M6.5 6.5h11v3a5.5 5.5 0 0 1-11 0z M12 15v6.5" {...common} {...draw} />
      )}
    </svg>
  );
}

function CountUp({ to, reduce }: { to: number; reduce: boolean }) {
  const [n, setN] = useState(reduce ? to : 0);
  useEffect(() => {
    if (reduce) {
      setN(to);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const dur = 1000;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / dur);
      setN(Math.round((1 - Math.pow(1 - p, 3)) * to));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, reduce]);
  return <>{n}</>;
}

function fireConfetti(persona: Persona, reduce: boolean) {
  if (reduce) return;
  const colors = [persona.accent, persona.colors[0], persona.colors[1], '#ffffff'];
  const end = Date.now() + 700;
  (function frame() {
    confetti({ particleCount: 4, angle: 60, spread: 60, origin: { x: 0 }, colors });
    confetti({ particleCount: 4, angle: 120, spread: 60, origin: { x: 1 }, colors });
    if (Date.now() < end) requestAnimationFrame(frame);
  })();
  confetti({ particleCount: 90, spread: 90, startVelocity: 42, origin: { y: 0.4 }, colors });
}

// Animated aurora blobs behind the content
function Aurora({ palette, reduceMotion }: { palette: [string, string, string]; reduceMotion: boolean }) {
  const blobs = [
    { base: { top: '-15%', left: '-10%' }, size: 520, move: { x: [0, 60, -20, 0], y: [0, 40, -30, 0] } },
    { base: { bottom: '-20%', right: '-15%' }, size: 620, move: { x: [0, -50, 30, 0], y: [0, -40, 20, 0] } },
    { base: { top: '25%', right: '10%' }, size: 420, move: { x: [0, 30, -40, 0], y: [0, 50, -20, 0] } },
  ];
  return (
    <div style={styles.aurora}>
      {blobs.map((b, i) => (
        <motion.div
          key={i}
          style={{
            position: 'absolute',
            ...b.base,
            width: b.size,
            height: b.size,
            borderRadius: '50%',
            filter: 'blur(70px)',
            opacity: 0.55,
          }}
          animate={{
            background: `radial-gradient(circle, ${palette[i % 3]}, transparent 70%)`,
            ...(reduceMotion ? {} : b.move),
          }}
          transition={{
            background: { duration: 1.2 },
            x: { repeat: Infinity, duration: 16 + i * 4, ease: 'easeInOut' },
            y: { repeat: Infinity, duration: 18 + i * 4, ease: 'easeInOut' },
          }}
        />
      ))}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  stage: {
    position: 'relative',
    width: '100%',
    height: '100%',
    minHeight: '100svh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    color: 'white',
    background: '#05070d',
  },
  aurora: { position: 'absolute', inset: 0, zIndex: 0 },
  xrayWrap: { position: 'fixed', top: 14, left: 14, zIndex: 6, display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start' },
  xrayToggle: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    padding: '6px 12px',
    borderRadius: 99,
    border: '1px solid rgba(255,255,255,0.2)',
    background: 'rgba(0,0,0,0.35)',
    backdropFilter: 'blur(8px)',
    color: '#fff',
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    cursor: 'pointer',
    fontFamily: 'inherit',
  },
  xrayDot: { width: 8, height: 8, borderRadius: '50%', flexShrink: 0 },
  xrayPanel: {
    width: 236,
    padding: 14,
    borderRadius: 14,
    border: '1px solid rgba(255,255,255,0.16)',
    background: 'rgba(6,10,18,0.82)',
    backdropFilter: 'blur(14px)',
    boxShadow: '0 12px 40px rgba(0,0,0,0.45)',
  },
  xrayHead: { fontSize: 13, fontWeight: 800, color: '#fff', letterSpacing: '-0.01em' },
  xraySub: { fontSize: 10.5, color: 'rgba(255,255,255,0.55)', marginTop: 2, marginBottom: 12 },
  xrayList: { display: 'flex', flexDirection: 'column', gap: 9 },
  xrayEmpty: { fontSize: 12, color: 'rgba(255,255,255,0.5)' },
  xrayItem: { display: 'flex', flexDirection: 'column', gap: 3 },
  xrayChip: {
    alignSelf: 'flex-start',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    padding: '2px 8px',
    borderRadius: 99,
    border: '1px solid',
    background: 'rgba(255,255,255,0.05)',
    fontSize: 11,
    fontWeight: 700,
  },
  xrayQ: { fontSize: 10.5, color: 'rgba(255,255,255,0.6)', lineHeight: 1.35 },
  vignette: {
    position: 'absolute',
    inset: 0,
    zIndex: 1,
    background: 'radial-gradient(ellipse at center, transparent 40%, rgba(0,0,0,0.55) 100%)',
    pointerEvents: 'none',
  },
  meterWrap: {
    position: 'absolute',
    top: 22,
    left: '50%',
    transform: 'translateX(-50%)',
    zIndex: 3,
    width: 'min(560px, 86vw)',
    display: 'flex',
    alignItems: 'center',
    gap: 12,
  },
  meterTrack: { flex: 1, height: 6, borderRadius: 99, background: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
  meterFill: { height: '100%', borderRadius: 99, width: '0%' },
  meterLabel: { fontSize: 12, fontWeight: 700, letterSpacing: '0.04em', opacity: 0.9, whiteSpace: 'nowrap' },
  content: {
    position: 'relative',
    zIndex: 2,
    width: 'min(560px, 88vw)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '0 8px',
  },
  glassCard: {
    background: 'rgba(255,255,255,0.06)',
    border: '1px solid rgba(255,255,255,0.14)',
    borderRadius: 18,
    padding: 24,
    backdropFilter: 'blur(14px)',
  },
  spinner: { width: 40, height: 40, borderRadius: '50%', border: '3px solid rgba(255,255,255,0.15)', borderTopColor: '#fff' },
  questionWrap: { width: '100%', textAlign: 'center' },
  kicker: { fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.14em', marginBottom: 14 },
  questionText: {
    fontSize: 30,
    fontWeight: 700,
    lineHeight: 1.25,
    margin: '0 0 28px',
    color: '#fff',
    letterSpacing: '-0.02em',
    textShadow: '0 2px 24px rgba(0,0,0,0.4)',
  },
  answers: { display: 'flex', flexDirection: 'column', gap: 12, textAlign: 'left' },
  answerBtn: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: 14,
    padding: '16px 18px',
    borderRadius: 14,
    border: '1.5px solid rgba(255,255,255,0.14)',
    color: '#fff',
    fontSize: 16,
    fontFamily: 'inherit',
    fontWeight: 500,
    cursor: 'pointer',
    width: '100%',
    textAlign: 'left',
    overflow: 'hidden',
    backdropFilter: 'blur(10px)',
    WebkitBackdropFilter: 'blur(10px)',
  },
  spotlight: { position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none' },
  iconWrap: { position: 'relative', zIndex: 1, display: 'flex', flexShrink: 0, transition: 'color 0.2s' },
  trailCheck: {
    position: 'relative',
    zIndex: 1,
    width: 20,
    height: 20,
    borderRadius: '50%',
    border: '2px solid transparent',
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'opacity 0.2s',
  },
  check: { color: '#05070d', fontSize: 11, fontWeight: 900 },
  backBtn: {
    background: 'none',
    border: 'none',
    color: 'rgba(255,255,255,0.55)',
    fontSize: 13,
    cursor: 'pointer',
    textAlign: 'center',
    padding: '8px 0 0',
    fontFamily: 'inherit',
  },
  resultWrap: {
    width: '100%',
    textAlign: 'center',
    minHeight: 420,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  analyzing: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 },
  analyzingText: { fontSize: 15, opacity: 0.8, letterSpacing: '0.02em' },
  resultInner: { display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' },
  orbWrap: {
    position: 'relative',
    width: 150,
    height: 150,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  halo: { position: 'absolute', width: 150, height: 150, borderRadius: '50%', filter: 'blur(9px)', opacity: 0.75, zIndex: 0 },
  orb: {
    position: 'relative',
    zIndex: 1,
    width: 118,
    height: 118,
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreChip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    padding: '6px 14px',
    borderRadius: 99,
    border: '1px solid rgba(255,255,255,0.2)',
    background: 'rgba(0,0,0,0.22)',
    fontSize: 13,
    marginBottom: 14,
  },
  resultTitle: {
    fontSize: 34,
    fontWeight: 800,
    color: '#fff',
    margin: '0 0 14px',
    letterSpacing: '-0.02em',
    textShadow: '0 2px 24px rgba(0,0,0,0.4)',
  },
  resultDesc: { fontSize: 16, lineHeight: 1.6, color: 'rgba(255,255,255,0.82)', maxWidth: 420, margin: '0 auto 22px' },
  p13nChip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 9,
    padding: '9px 16px',
    borderRadius: 99,
    border: '1px solid rgba(255,255,255,0.25)',
    background: 'rgba(0,0,0,0.25)',
    backdropFilter: 'blur(10px)',
    fontSize: 13,
    fontWeight: 500,
    marginBottom: 30,
  },
  liveDot: { width: 9, height: 9, borderRadius: '50%', flexShrink: 0 },
  code: { fontFamily: 'ui-monospace, monospace', fontSize: 12, padding: '2px 7px', borderRadius: 6, background: 'rgba(255,255,255,0.14)' },
  resultActions: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 },
  ctaBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    padding: '15px 30px',
    borderRadius: 12,
    color: '#fff',
    fontSize: 16,
    fontWeight: 700,
    border: 'none',
    cursor: 'pointer',
    fontFamily: 'inherit',
  },
  secondaryRow: { display: 'flex', alignItems: 'center', gap: 18 },
  shareBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '9px 18px',
    borderRadius: 10,
    border: '1.5px solid rgba(255,255,255,0.28)',
    background: 'rgba(255,255,255,0.06)',
    color: '#fff',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
    fontFamily: 'inherit',
  },
  restartBtn: {
    background: 'none',
    border: 'none',
    color: 'rgba(255,255,255,0.6)',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
    fontFamily: 'inherit',
  },
  shareCard: {
    position: 'fixed',
    left: -99999,
    top: 0,
    zIndex: -1,
    pointerEvents: 'none',
    width: 600,
    height: 600,
    padding: 60,
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center',
    color: '#fff',
    fontFamily: "'Inter', system-ui, sans-serif",
  },
  shareBrand: { fontSize: 18, fontWeight: 700, letterSpacing: '0.22em', opacity: 0.85, marginBottom: 28 },
  shareEmoji: { fontSize: 120, lineHeight: 1, marginBottom: 20, filter: 'drop-shadow(0 8px 24px rgba(0,0,0,0.35))' },
  shareTitle: { fontSize: 46, fontWeight: 800, letterSpacing: '-0.02em', marginBottom: 20, textShadow: '0 2px 20px rgba(0,0,0,0.35)' },
  shareDesc: { fontSize: 21, lineHeight: 1.5, opacity: 0.92, maxWidth: 460 },
  shareFoot: { position: 'absolute', bottom: 44, fontSize: 17, fontWeight: 600, letterSpacing: '0.04em', opacity: 0.85 },
};
