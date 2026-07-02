import { QuizPlayer } from './QuizPlayer';

export default function App() {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        fontFamily: "'Inter', system-ui, sans-serif",
        background: '#05070d',
      }}
    >
      <QuizPlayer />
    </div>
  );
}
