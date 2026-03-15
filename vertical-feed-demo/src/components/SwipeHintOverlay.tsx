import { useEffect, useState } from 'react';
import { DotLottieReact } from '@lottiefiles/dotlottie-react';
import './SwipeHintOverlay.css';

interface Props {
  visible: boolean;
  onDone?: () => void;
}

export function SwipeHintOverlay({ visible, onDone }: Props) {
  const [fade, setFade] = useState(false);

  useEffect(() => {
    if (!visible) return;

    console.log('[SwipeHint] mounted');
    setFade(false);

    // Verify the asset is reachable
    fetch('/lottie/swipe-up.lottie')
      .then(r => console.log('[SwipeHint] asset fetch →', r.status, r.ok ? 'OK' : 'FAILED'))
      .catch(err => console.error('[SwipeHint] asset fetch error:', err));

    const t1 = setTimeout(() => setFade(true), 6800);
    const t2 = setTimeout(() => onDone?.(),    7000);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [visible, onDone]);

  if (!visible) return null;

  return (
    <div className={`swipeHint${fade ? ' swipeHint--fade' : ''}`} aria-hidden="true">
      <DotLottieReact
        src="/lottie/swipe-up.lottie"
        autoplay
        loop
        style={{ width: '220px', height: '220px', display: 'block' }}
      />
    </div>
  );
}
