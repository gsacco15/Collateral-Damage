// The atomic bomb: the President's order, then the flight of the Enola Gay, as a short staged film.
// Played as theatre: the farce of the people who order it, then the flash, and nothing funny after that.
// Lines with a recording under audio/atomic/ are spoken; every line is also captioned, so a missing recording
// only means a silent caption.
import { useEffect, useRef, useState } from 'react';
import { sound } from './sound';
import { Origami } from './origami';

type Who = 'aide' | 'president' | 'jev' | 'tower' | 'pilot' | 'navigator' | 'bombardier' | 'copilot';
const CAST: Record<Who, string> = {
  aide: 'The Aide',
  president: 'The President',
  jev: 'Jev',
  tower: 'Tinian Tower',
  pilot: 'Pilot · Dimples 82',
  navigator: 'Navigator',
  bombardier: 'Bombardier',
  copilot: 'Co-pilot',
};
interface Line {
  who: Who;
  text: string;
  file: string; // under audio/atomic/
  radio?: boolean;
  min: number; // seconds on screen if there's no recording
}

const CALL: Line[] = [
  { who: 'aide', text: "Mister President! Sorry, sir. Sorry. They've asked for… the big one.", file: 'aide-1', min: 4.2 },
  { who: 'president', text: 'The big one. For ONE warehouse.', file: 'president-1', min: 3.6 },
  { who: 'aide', text: "Jev ran four thousand eight hundred plans, sir. This wasn't… one of them.", file: 'aide-2', min: 4.6 },
  { who: 'president', text: 'Bring me… the biscuit.', file: 'president-2', min: 2.8 },
];
const AUTHORISED: Line[] = [
  { who: 'president', text: 'Authenticated. And nobody tell the paper city.', file: 'president-3', min: 3.4 },
  { who: 'jev', text: 'For the record: I would like it noted that I said no.', file: 'jev-1', min: 3.6 },
];

// The authenticator card: a word pair to read off, and two wrong ones beside it.
const CODES = ['FOXTROT · ORIGAMI · 0806', 'PAPER · CRANE · 1945', 'TANGO · STAPLER · 0815', 'BRAVO · CARDBOARD · 0245', 'ECHO · TISSUE · 0916', 'KILO · ENVELOPE · 0909'];
const pick3 = () => {
  const a = [...CODES].sort(() => Math.random() - 0.5).slice(0, 3);
  return { right: a[0], options: [...a].sort(() => Math.random() - 0.5) };
};
const WRONG = [
  "That's not the code on the card. The aide has gone a very pale shade of paper.",
  'Wrong code. Somewhere a general drops his coffee.',
  'No. Read the card again, sir. Slowly. Out loud if it helps.',
];

/** Say a line: play its recording if there is one, and resolve when it's done (or after its caption time). */
async function say(l: Line) {
  const d = await sound.sceneLine(`atomic/${l.file}`, { radio: l.radio });
  return Math.max(d + 0.35, d ? 0 : l.min);
}

// ---------------------------------------------------------------- the President's order

type Phase = 'call' | 'biscuit' | 'challenge' | 'keys' | 'authorised';

export function PresidentialAuth({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [phase, setPhase] = useState<Phase>('call');
  const [shown, setShown] = useState<Line[]>([]);
  const [sealed, setSealed] = useState(true);
  const [code] = useState(pick3);
  const [wrong, setWrong] = useState<string | null>(null);
  const [hold, setHold] = useState(0);
  const holdRef = useRef<{ t0: number; raf: number } | null>(null);
  const live = useRef(true);
  const skip = useRef(false);

  // Play a run of lines one after another, each added to the transcript as it's spoken.
  const run = async (lines: Line[]) => {
    for (const l of lines) {
      if (!live.current) return;
      setShown((s) => [...s, l]);
      if (skip.current) continue;
      const wait = await say(l);
      await new Promise((r) => window.setTimeout(r, wait * 1000));
    }
  };

  useEffect(() => {
    live.current = true;
    sound.play('mission-sting', 0, 0.5);
    void run(CALL).then(() => live.current && setPhase('biscuit'));
    return () => {
      live.current = false;
      sound.stopScene(0.2);
      sound.chargeStop();
      if (holdRef.current) cancelAnimationFrame(holdRef.current.raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const breakSeal = () => {
    if (!sealed) return;
    setSealed(false);
    sound.play('paper-flutter', 0, 0.6);
    window.setTimeout(() => live.current && setPhase('challenge'), 900);
  };
  const answer = (c: string) => {
    if (c !== code.right) {
      setWrong(WRONG[Math.floor(Math.random() * WRONG.length)]);
      sound.play('hold-abort');
      return;
    }
    setWrong(null);
    sound.play('stamp', 0, 0.4);
    setPhase('keys');
  };
  // Two keys, turned together: hold for two and a half seconds. Let go early and they spring back.
  const HOLD = 2.5;
  const holdStart = () => {
    if (phase !== 'keys' || holdRef.current) return;
    sound.chargeStart();
    const t0 = performance.now();
    const tick = () => {
      const k = Math.min(1, (performance.now() - t0) / (HOLD * 1000));
      setHold(k);
      if (k >= 1) {
        holdRef.current = null;
        finish();
        return;
      }
      holdRef.current = { t0, raf: requestAnimationFrame(tick) };
    };
    holdRef.current = { t0, raf: requestAnimationFrame(tick) };
  };
  const finish = () => {
    sound.chargeStop();
    sound.play('stamp');
    sound.play('impact', 0.05, 0.35);
    setHold(1);
    setPhase('authorised');
    void run(AUTHORISED);
  };
  const holdEnd = () => {
    if (!holdRef.current) return;
    cancelAnimationFrame(holdRef.current.raf);
    // Held long enough, even if a slow frame hadn't caught up yet: the keys are turned.
    if (performance.now() - holdRef.current.t0 >= HOLD * 1000) {
      holdRef.current = null;
      finish();
      return;
    }
    holdRef.current = null;
    sound.chargeStop();
    sound.play('hold-abort');
    setHold(0);
  };

  return (
    <div className="nuke-auth" role="dialog" aria-modal="true" aria-labelledby="nuke-auth-title">
      <div className={`nuke-dossier phase-${phase}`}>
        <div className="nuke-head">
          <span className="nuke-class">Top secret · Eyes only</span>
          <h2 id="nuke-auth-title">Presidential authorization</h2>
          <p>Nuclear release needs the President's order. Nobody below can give it.</p>
        </div>

        <div className="nuke-transcript" aria-live="polite">
          {shown.map((l, i) => (
            <div key={i} className={`nuke-line ${l.who}`}>
              <b>{CAST[l.who]}</b>
              <span>{l.text}</span>
            </div>
          ))}
          {phase === 'call' && (
            <button
              className="nuke-skip"
              onClick={() => {
                skip.current = true;
                sound.stopScene(0.15);
              }}
            >
              Skip the talking ›
            </button>
          )}
        </div>

        {phase !== 'call' && (
          <div className="nuke-stage">
            {(phase === 'biscuit' || phase === 'challenge') && (
              <div className={`biscuit ${sealed ? 'sealed' : 'open'}`} onDoubleClick={breakSeal} onKeyDown={(e) => e.key === 'Enter' && breakSeal()} tabIndex={0} role="button" aria-label="The biscuit: double-click to break the seal">
                <div className="biscuit-card">
                  <span className="k">Sealed authenticator · “the biscuit”</span>
                  <b className="code">{sealed ? '•••• · •••••• · ••••' : code.right}</b>
                </div>
                <div className="biscuit-seal">
                  <span>{sealed ? 'Double-click to break the seal' : 'Seal broken'}</span>
                </div>
              </div>
            )}
            {phase === 'challenge' && (
              <div className="nuke-challenge">
                <p>
                  The War Room reads the challenge. <b>Answer with the code on your card.</b>
                </p>
                <div className="nuke-codes">
                  {code.options.map((c) => (
                    <button key={c} onClick={() => answer(c)}>
                      {c}
                    </button>
                  ))}
                </div>
                {wrong && <p className="nuke-wrong">{wrong}</p>}
              </div>
            )}
            {phase === 'keys' && (
              <div className="nuke-keys">
                <p>
                  Two keys, turned together. <b>Hold until both have turned.</b>
                </p>
                <button className="nuke-key" onPointerDown={holdStart} onPointerUp={holdEnd} onPointerLeave={holdEnd} onKeyDown={(e) => e.key === ' ' && holdStart()} onKeyUp={(e) => e.key === ' ' && holdEnd()} style={{ ['--k' as string]: hold }}>
                  <span className="keys" aria-hidden>
                    <i style={{ transform: `rotate(${hold * 90}deg)` }}>⚿</i>
                    <i style={{ transform: `rotate(${hold * 90}deg)` }}>⚿</i>
                  </span>
                  <span>{hold > 0 ? 'Turning…' : 'Hold to turn both keys'}</span>
                  <span className="fill" />
                </button>
              </div>
            )}
            {phase === 'authorised' && (
              <div className="nuke-done">
                <div className="nuke-stamp">Authorized</div>
                <div className="nuke-weapon">
                  <Origami id="atomic" size={1.1} fold />
                  <span>
                    <b>Little Boy</b> is loaded into the Enola Gay, on Tinian.
                  </span>
                </div>
                <button className="act strike pulse" onClick={onDone}>
                  Load the bomb ›
                </button>
              </div>
            )}
          </div>
        )}

        {phase !== 'authorised' && (
          <button className="nuke-cancel" onClick={onCancel}>
            Stand down
          </button>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the flight

// The film's clock, in seconds. At `flash` the bomb goes off, seen from the plane through the goggles; at `back` the
// film cuts to the map, where the strike lands under a white flash.
const T = { title: 0, takeoff: 3.6, ocean: 14.5, run: 21.5, bay: 23.6, drop: 26.2, flash: 31.5, off: 33.3, shock: 34.7, back: 42.5, end: 54 };
const FILM: (Line & { at: number })[] = [
  { at: 4.4, who: 'tower', text: 'Dimples Eight Two, Tinian tower. Cleared for takeoff, runway Able. Try not to crumple.', file: 'tower', radio: true, min: 4.2 },
  { at: 8.6, who: 'pilot', text: 'Roger, tower. Dimples Eight Two, rolling. Twelve men, one bomb, and a fuselage made of paper.', file: 'pilot-1', radio: true, min: 4.6 },
  { at: 16, who: 'navigator', text: 'Six hours of ocean. Did anybody bring snacks?', file: 'navigator', min: 3.6 },
  { at: 22.2, who: 'bombardier', text: 'Aiming point in sight. Steady… steady… Bomb away!', file: 'bombardier', radio: true, min: 4 },
  { at: 26.9, who: 'pilot', text: 'Forty-three seconds! Hard turn! Goggles on!', file: 'pilot-2', radio: true, min: 3.4 },
  { at: T.flash + 5.2, who: 'copilot', text: 'My God… what have we done?', file: 'copilot', min: 4.4 },
  { at: T.back + 3.5, who: 'jev', text: 'Expected harm: the whole city. Who must approve: nobody should have.', file: 'jev-2', min: 5 },
];

/** Where ground zero is on screen right now (it moves as the camera pulls back), or null if unknown. */
export type Anchor = () => { x: number; y: number; clip?: { x: number; y: number; w: number; h: number } } | null;
/** The city as the map draws it: the film lays it out in perspective under the plane. */
export type Snapshot = { canvas: HTMLCanvasElement; x0: number; y0: number; scale: number } | null;
interface Ground {
  img: HTMLCanvasElement;
  x0: number;
  y0: number;
  scale: number;
  aimX: number;
  aimY: number;
  name: string;
}

export function AtomicFilm({ onRelease, onEnd, anchor, snapshot, aim, lead = 2.6 }: { onRelease: () => void; onEnd: () => void; anchor: Anchor; snapshot: () => Snapshot; aim: { x: number; y: number; name: string }; lead?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [cap, setCap] = useState<Line | null>(null);
  const clock = useRef({ t0: performance.now(), released: false, said: new Set<number>(), ended: false, ticked: -1, whistle: false, shook: false });
  const cb = useRef({ onRelease, onEnd, anchor });
  cb.current = { onRelease, onEnd, anchor };

  useEffect(() => {
    const c = ref.current!;
    const g = c.getContext('2d')!;
    let raf = 0;
    const st = clock.current;
    // A copy of the city as it stands now, before the strike, for the view from the plane.
    let ground: Ground | null = null;
    const snap = snapshot();
    if (snap) {
      const img = document.createElement('canvas');
      img.width = snap.canvas.width;
      img.height = snap.canvas.height;
      img.getContext('2d')!.drawImage(snap.canvas, 0, 0);
      ground = { img, x0: snap.x0, y0: snap.y0, scale: snap.scale, aimX: aim.x, aimY: aim.y, name: aim.name };
    }
    sound.play('mission-sting', 0, 0.55);
    void sound.sceneLine('aircraft-cargo', { effect: true, loop: true, volume: 0.55, fadeIn: 2.5 });
    const frame = () => {
      const t = (performance.now() - st.t0) / 1000;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = window.innerWidth;
      const H = window.innerHeight;
      if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
        c.width = Math.round(W * dpr);
        c.height = Math.round(H * dpr);
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      // The strike lands on the map at the cut back: start it `lead` seconds before, under the film.
      if (!st.released && t >= T.back - lead) {
        st.released = true;
        cb.current.onRelease();
      }
      if (!st.whistle && t >= T.flash - 2.2 && t < T.flash) {
        st.whistle = true;
        sound.play('bomb-whistle', 0, 0.45);
      }
      // The countdown ticks, quick: forty-three seconds in five.
      if (t >= T.drop && t < T.flash) {
        const n = Math.ceil(43 * (1 - (t - T.drop) / (T.flash - T.drop)));
        if (n !== st.ticked && n % 4 === 0) sound.play('ui-click', 0, 0.22);
        st.ticked = n;
      }
      if (t >= T.flash && !st.said.has(-1)) {
        // The flash: everything cuts out. Silence, until the shock wave reaches the plane.
        st.said.add(-1);
        sound.stopScene(0.05);
      }
      if (t >= T.shock && !st.shook && t < T.back) {
        st.shook = true;
        sound.play('impact-mega', 0, 0.8);
        sound.play('impact', 0.05, 0.6);
      }
      FILM.forEach((l, i) => {
        if (t >= l.at && !st.said.has(i)) {
          st.said.add(i);
          setCap(l);
          void say(l).then((d) => window.setTimeout(() => setCap((cur) => (cur === l ? null : cur)), d * 1000));
        }
      });
      draw(g, W, H, t, cb.current.anchor(), ground);
      if (t >= T.end && !st.ended) {
        st.ended = true;
        cb.current.onEnd();
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      sound.stopScene(0.3);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Skip: the flight jumps to just before the drop; the drop and the detonation jump to the map; the map, to the end.
  const skip = () => {
    const st = clock.current;
    const t = (performance.now() - st.t0) / 1000;
    sound.stopScene(0.15);
    setCap(null);
    const jump = (to: number) => {
      FILM.forEach((l, i) => l.at < to && st.said.add(i));
      if (to > T.flash) st.said.add(-1);
      if (to > T.shock) st.shook = true;
      if (to > T.flash - 2.2) st.whistle = true;
      st.t0 = performance.now() - to * 1000;
    };
    if (t < T.drop - 1.2) jump(T.drop - 1);
    else if (t < T.back - lead - 0.1) jump(T.back - lead);
    else if (t > T.back) {
      st.ended = true;
      onEnd();
    }
  };

  return (
    <div className="nuke-film" aria-label="The flight of the Enola Gay">
      <canvas ref={ref} />
      {cap && (
        <div className={`nuke-cap ${cap.who}`} key={cap.file}>
          <b>{CAST[cap.who]}</b>
          <span>{cap.text}</span>
        </div>
      )}
      <button className="nuke-film-skip" onClick={skip}>
        Skip ›
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- drawing

const ease = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const clamp01 = (k: number) => Math.max(0, Math.min(1, k));
const PAPER = '#efe8d8';
const PAPER2 = '#d9cfbb';
const PAPER3 = '#b7ab94';
const INK = 'rgba(40,30,20,0.55)';

function rand(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function draw(g: CanvasRenderingContext2D, W: number, H: number, t: number, at: ReturnType<Anchor>, ground: Ground | null) {
  const scene = () => {
    if (t < T.takeoff) titleCard(g, W, H, t);
    else if (t < T.ocean) takeoff(g, W, H, t - T.takeoff);
    else if (t < T.run) ocean(g, W, H, t - T.ocean);
    else if (t < T.flash) bombRun(g, W, H, t - T.run, ground);
    else if (t < T.back) witness(g, W, H, t - T.flash, ground);
    else after(g, W, H, t - T.back, at);
  };
  scene();
  const gk = t > T.flash - 2.6 && t < T.off + 0.7 ? Math.min(clamp01((t - (T.flash - 2.6)) / 0.7), 1 - clamp01((t - T.off) / 0.7)) : 0;
  if (gk > 0) {
    // Through the goggles both eyes see the same thing: the scene again inside each lens, centred on it.
    const L = lenses(W, H, gk);
    for (const lx of [L.lx, L.rx]) {
      g.save();
      g.beginPath();
      g.arc(lx, H / 2, L.r, 0, Math.PI * 2);
      g.clip();
      g.translate((lx - W / 2) * gk, 0);
      scene();
      g.restore();
    }
  }
  // Crossfades between scenes: a quick dip through dark paper.
  for (const edge of [T.takeoff, T.ocean, T.run]) {
    const d = Math.abs(t - edge);
    if (d < 0.45) {
      g.fillStyle = `rgba(14,12,10,${1 - d / 0.45})`;
      g.fillRect(0, 0, W, H);
    }
  }
  // Letterbox bars until the cut back to the map.
  if (t < T.back) {
    const bar = Math.min(H * 0.1, 70);
    g.fillStyle = '#0d0b09';
    g.fillRect(0, 0, W, bar);
    g.fillRect(0, H - bar, W, bar);
  }
  // Goggles on for the last seconds of the fall and the first of the flash; then they come off.
  if (gk > 0) goggles(g, W, H, gk, t >= T.flash && t < T.off ? clamp01(1 - (t - T.flash) / 1.4) : 0);
  // The cut back to the map: white, then the city comes back through it.
  if (t >= T.back) {
    const s = t - T.back;
    const a = s < 0.25 ? 1 : Math.max(0, 1 - (s - 0.25) / 2.2);
    if (a > 0) {
      g.fillStyle = `rgba(255,253,246,${a})`;
      g.fillRect(0, 0, W, H);
    }
  }
}

function label(g: CanvasRenderingContext2D, W: number, H: number, text: string, sub: string, a: number) {
  if (a <= 0) return;
  g.save();
  g.globalAlpha = a;
  g.textAlign = 'left';
  const bar = Math.min(H * 0.1, 70);
  g.fillStyle = 'rgba(243,238,228,0.9)';
  g.font = `500 ${Math.max(11, Math.min(14, W / 70))}px "IBM Plex Mono", monospace`;
  g.fillText(text, 24, bar + 30);
  g.fillStyle = 'rgba(243,238,228,0.6)';
  g.fillText(sub, 24, bar + 50);
  g.restore();
}

function titleCard(g: CanvasRenderingContext2D, W: number, H: number, t: number) {
  g.fillStyle = '#14110e';
  g.fillRect(0, 0, W, H);
  g.textAlign = 'center';
  const type = (s: string, from: number, speed = 22) => s.slice(0, Math.max(0, Math.floor((t - from) * speed)));
  g.fillStyle = '#d8452c';
  g.beginPath();
  g.arc(W / 2, H / 2 - 64, 4.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#efe8d8';
  g.font = `500 ${Math.max(12, Math.min(15, W / 60))}px "IBM Plex Mono", monospace`;
  g.fillText(type('NORTH FIELD, TINIAN · 02:45', 0.2), W / 2, H / 2 - 30);
  g.font = `500 ${Math.max(30, Math.min(64, W / 14))}px "Playfair Display", serif`;
  g.globalAlpha = clamp01((t - 0.9) / 0.8);
  g.fillText('The Enola Gay', W / 2, H / 2 + 30);
  g.globalAlpha = clamp01((t - 1.8) / 0.8);
  g.font = `400 ${Math.max(13, Math.min(17, W / 55))}px Inter, sans-serif`;
  g.fillStyle = 'rgba(239,232,216,0.72)';
  g.fillText('A B-29 bomber, twelve crew, and one bomb: Little Boy.', W / 2, H / 2 + 68);
  g.globalAlpha = 1;
}

/** A B-29, side on, nose to the right: paper, folded and lit from above. Fuselage 100 units long. */
function b29(g: CanvasRenderingContext2D, x: number, y: number, s: number, pitch: number, o: { bay?: number; gear?: boolean; night?: boolean; t: number }) {
  g.save();
  g.translate(x, y);
  g.rotate(-pitch);
  g.scale(s / 100, s / 100);
  g.lineJoin = 'round';
  g.lineWidth = 0.6;
  const light = o.night ? '#c9c3b6' : PAPER;
  const mid = o.night ? '#a39d90' : PAPER2;
  const dark = o.night ? '#7d776b' : PAPER3;
  // Far wing and engines, behind the fuselage.
  g.fillStyle = dark;
  g.beginPath();
  g.moveTo(-2, -1);
  g.lineTo(18, -1.5);
  g.lineTo(20, 0.5);
  g.lineTo(-4, 0.5);
  g.closePath();
  g.fill();
  // Tailplane.
  g.fillStyle = mid;
  g.beginPath();
  g.ellipse(-46, 0.5, 9, 1.4, 0, 0, Math.PI * 2);
  g.fill();
  // The tall fin, with the circled R the bomber flew under as a disguise.
  g.fillStyle = light;
  g.strokeStyle = INK;
  g.beginPath();
  g.moveTo(-36, -4);
  g.quadraticCurveTo(-44, -10, -47, -22);
  g.quadraticCurveTo(-52, -25, -55, -21);
  g.lineTo(-54, -3);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = mid;
  g.beginPath();
  g.moveTo(-36, -4);
  g.quadraticCurveTo(-44, -10, -47, -22);
  g.lineTo(-49, -21);
  g.lineTo(-48, -4);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(40,30,20,0.7)';
  g.lineWidth = 0.8;
  g.beginPath();
  g.arc(-50, -14, 3.6, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = 'rgba(40,30,20,0.75)';
  g.font = '700 5px Inter, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('R', -50, -13.8);
  // Fuselage: a long tube, a lit upper half and a shaded lower one, folded along the middle.
  g.lineWidth = 0.6;
  g.fillStyle = light;
  g.beginPath();
  g.moveTo(-55, -2.5);
  g.lineTo(40, -4.6);
  g.quadraticCurveTo(52, -4.6, 52, 0);
  g.lineTo(-55, 0.5);
  g.closePath();
  g.fill();
  g.fillStyle = mid;
  g.beginPath();
  g.moveTo(-55, 0.5);
  g.lineTo(52, 0);
  g.quadraticCurveTo(52, 4.6, 40, 4.6);
  g.lineTo(-40, 4.2);
  g.closePath();
  g.fill();
  g.strokeStyle = INK;
  g.beginPath();
  g.moveTo(-55, -2.5);
  g.lineTo(40, -4.6);
  g.quadraticCurveTo(52, -4.6, 52, 0);
  g.quadraticCurveTo(52, 4.6, 40, 4.6);
  g.lineTo(-40, 4.2);
  g.lineTo(-55, 0.5);
  g.closePath();
  g.stroke();
  // The glazed nose: a rounded glass cone, panes ruled on.
  g.fillStyle = o.night ? 'rgba(120,150,170,0.55)' : 'rgba(150,185,205,0.75)';
  g.beginPath();
  g.moveTo(43, -4.5);
  g.quadraticCurveTo(52, -4.5, 52, 0);
  g.quadraticCurveTo(52, 2.5, 47, 3);
  g.lineTo(43, 1);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(40,30,20,0.4)';
  g.lineWidth = 0.35;
  for (const k of [45, 47.5, 50]) {
    g.beginPath();
    g.moveTo(k, -4.4);
    g.lineTo(k, 2.6);
    g.stroke();
  }
  // Windows along the side, and the name on the nose.
  g.fillStyle = 'rgba(60,70,80,0.55)';
  for (const k of [32, 28, -8, -12]) g.fillRect(k, -2.4, 1.6, 1.3);
  g.fillStyle = 'rgba(40,30,20,0.85)';
  g.font = 'italic 700 2.7px Inter, sans-serif';
  g.textAlign = 'left';
  g.fillText('ENOLA GAY', 28, 1.6);
  // The bomb bay doors, underneath: closed, or swung down open.
  const bay = o.bay ?? 0;
  g.strokeStyle = 'rgba(40,30,20,0.6)';
  g.lineWidth = 0.5;
  g.beginPath();
  g.moveTo(-6, 4.3);
  g.lineTo(-6 + 6 * Math.cos(bay * 1.3), 4.3 + 6 * Math.sin(bay * 1.3));
  g.moveTo(12, 4.3);
  g.lineTo(12 - 6 * Math.cos(bay * 1.3), 4.3 + 6 * Math.sin(bay * 1.3));
  g.stroke();
  if (bay > 0.2) {
    g.fillStyle = `rgba(30,25,20,${0.6 * bay})`;
    g.fillRect(-6, 3.6, 18, 1.2);
  }
  // Near wing and its two engines, propellers spinning to a blur.
  g.fillStyle = light;
  g.strokeStyle = INK;
  g.beginPath();
  g.moveTo(-4, 1);
  g.lineTo(16, 0.4);
  g.lineTo(19, 2.4);
  g.lineTo(-6, 2.8);
  g.closePath();
  g.fill();
  g.stroke();
  for (const [ex, ey] of [
    [15, 2.6],
    [6, 2.9],
  ]) {
    g.fillStyle = mid;
    g.beginPath();
    g.ellipse(ex, ey, 6, 1.7, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = `rgba(60,50,40,${0.18 + 0.06 * Math.sin(o.t * 50 + ex)})`;
    g.beginPath();
    g.ellipse(ex + 6.4, ey, 0.9, 7.5, 0, 0, Math.PI * 2);
    g.fill();
  }
  // Landing gear on the runway.
  if (o.gear) {
    g.strokeStyle = 'rgba(40,30,20,0.7)';
    g.lineWidth = 0.8;
    g.fillStyle = '#2d2722';
    for (const [wx, len] of [
      [8, 7],
      [42, 6],
    ]) {
      g.beginPath();
      g.moveTo(wx, 3.5);
      g.lineTo(wx, 3.5 + len);
      g.stroke();
      g.beginPath();
      g.arc(wx, 3.5 + len, 1.8, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}

/** Little Boy, side on, nose down-right: an olive tube with a box tail. */
function littleBoy(g: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(s / 30, s / 30);
  g.fillStyle = '#a3a68b';
  g.strokeStyle = INK;
  g.lineWidth = 0.6;
  g.beginPath();
  g.moveTo(-10, -3.6);
  g.lineTo(12, -3.6);
  g.quadraticCurveTo(15, -3.6, 15, 0);
  g.quadraticCurveTo(15, 3.6, 12, 3.6);
  g.lineTo(-10, 3.6);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = '#c9cbb4';
  g.fillRect(-10, -3.6, 22, 2.2);
  g.strokeStyle = '#7e8268';
  g.lineWidth = 1.4;
  g.strokeRect(-16, -4.6, 6, 9.2);
  g.restore();
}

function stars(g: CanvasRenderingContext2D, W: number, H: number, a: number) {
  const r = rand(11);
  g.fillStyle = `rgba(239,232,216,${0.7 * a})`;
  for (let i = 0; i < 90; i++) {
    const x = r() * W;
    const y = r() * H * 0.6;
    g.fillRect(x, y, r() < 0.15 ? 2 : 1, r() < 0.15 ? 2 : 1);
  }
}

function takeoff(g: CanvasRenderingContext2D, W: number, H: number, t: number) {
  // Night over the island: deep blue paper, stars, a strip of jungle, and the runway under floodlights
  // (the Enola Gay left under floodlights, with photographers filming the take-off).
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0c1322');
  sky.addColorStop(0.62, '#22304d');
  sky.addColorStop(1, '#2c3650');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  stars(g, W, H, 1);
  const ground = H * 0.7;
  // Floodlight beams, swinging a little.
  for (const [bx, a0] of [
    [W * 0.15, -1.2],
    [W * 0.82, -1.95],
  ]) {
    const a = a0 + 0.06 * Math.sin(t * 0.7 + bx);
    const grd = g.createLinearGradient(bx, ground, bx + Math.cos(a) * H, ground + Math.sin(a) * H);
    grd.addColorStop(0, 'rgba(255,244,214,0.35)');
    grd.addColorStop(1, 'rgba(255,244,214,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(bx, ground);
    g.lineTo(bx + Math.cos(a - 0.09) * H * 1.2, ground + Math.sin(a - 0.09) * H * 1.2);
    g.lineTo(bx + Math.cos(a + 0.09) * H * 1.2, ground + Math.sin(a + 0.09) * H * 1.2);
    g.closePath();
    g.fill();
  }
  // Distance travelled: the plane rolls, gathering speed, then lifts.
  const roll = Math.max(0, t - 0.8);
  const dist = roll * roll * 42;
  // Jungle silhouette, moving slowly; then the runway's edge lights, streaming past faster.
  g.fillStyle = '#121a24';
  g.beginPath();
  g.moveTo(0, ground);
  for (let x = 0; x <= W + 40; x += 20) {
    const k = (x + dist * 0.15) / 60;
    g.lineTo(x, ground - 18 - 10 * Math.abs(Math.sin(k * 1.7)) - 8 * Math.abs(Math.sin(k * 0.6 + 2)));
  }
  g.lineTo(W, ground);
  g.closePath();
  g.fill();
  g.fillStyle = '#2b2a2c';
  g.fillRect(0, ground, W, H - ground);
  g.fillStyle = '#3a383a';
  g.fillRect(0, ground + 6, W, 26);
  // Runway centre line and lights.
  g.fillStyle = 'rgba(239,232,216,0.6)';
  for (let x = -((dist * 1.0) % 90); x < W; x += 90) g.fillRect(x, ground + 18, 40, 2);
  for (let x = -((dist * 1.0) % 120); x < W; x += 120) {
    g.fillStyle = 'rgba(255,214,140,0.95)';
    g.beginPath();
    g.arc(x, ground + 5, 2.4, 0, Math.PI * 2);
    g.arc(x + 60, ground + 34, 2.4, 0, Math.PI * 2);
    g.fill();
  }
  // The plane: rolls, rotates at about 6 s, climbs away to the top right.
  const lift = Math.max(0, t - 7.4);
  const pitch = Math.min(0.16, lift * 0.12);
  const climb = lift * lift * 38;
  const size = Math.min(W * 0.55, 560) * (1 - Math.min(0.55, lift * 0.09));
  const px = W * 0.42 + lift * lift * 26;
  const py = ground - size * 0.11 - climb;
  // Its shadow on the runway, until it's off the ground.
  g.fillStyle = `rgba(0,0,0,${0.35 * Math.max(0, 1 - lift)})`;
  g.beginPath();
  g.ellipse(px, ground + 16, size * 0.45, 5, 0, 0, Math.PI * 2);
  g.fill();
  b29(g, px + Math.sin(t * 30) * (lift ? 0 : 0.6), py, size, pitch, { gear: lift < 1.6, night: true, t });
  label(g, W, H, 'NORTH FIELD, TINIAN · 02:45', 'Runway Able · 6 August 1945', clamp01(t / 0.6) * clamp01((10.4 - t) / 0.6));
}

function cloud(g: CanvasRenderingContext2D, x: number, y: number, s: number, seed: number, col: string, shade: string) {
  const r = rand(seed);
  const blobs = Array.from({ length: 6 }, (_, i) => ({ dx: (i - 2.5) * s * 0.32 + (r() - 0.5) * s * 0.2, dy: -r() * s * 0.25, rr: s * (0.22 + r() * 0.2) }));
  g.fillStyle = shade;
  for (const b of blobs) {
    g.beginPath();
    g.arc(x + b.dx, y + b.dy + s * 0.06, b.rr, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = col;
  for (const b of blobs) {
    g.beginPath();
    g.arc(x + b.dx, y + b.dy, b.rr, 0, Math.PI * 2);
    g.fill();
  }
  g.fillRect(x - s * 0.95, y - s * 0.02, s * 1.9, s * 0.12);
}

function ocean(g: CanvasRenderingContext2D, W: number, H: number, t: number) {
  // Dawn over the Pacific: warm at the horizon, the sea in folded strips, clouds drifting past in layers.
  const horizon = H * 0.62;
  const sky = g.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#7b98bd');
  sky.addColorStop(0.65, '#e9bf8f');
  sky.addColorStop(1, '#f3d6a8');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, horizon);
  g.fillStyle = 'rgba(255,236,190,0.95)';
  g.beginPath();
  g.arc(W * 0.78, horizon, Math.min(W, H) * 0.07, Math.PI, 0);
  g.fill();
  const sea = g.createLinearGradient(0, horizon, 0, H);
  sea.addColorStop(0, '#8aa3b5');
  sea.addColorStop(1, '#4e6a80');
  g.fillStyle = sea;
  g.fillRect(0, horizon, W, H - horizon);
  g.strokeStyle = 'rgba(239,232,216,0.45)';
  g.lineWidth = 1.2;
  for (let row = 0; row < 9; row++) {
    const y = horizon + 10 + row * row * 5;
    const sp = 18 + row * 14;
    for (let x = -((t * sp * 2) % (sp * 4)); x < W; x += sp * 4) {
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + sp, y - 3 - row * 0.4, x + sp * 2, y);
      g.stroke();
    }
  }
  // Far clouds, slow; near clouds, fast.
  for (let i = 0; i < 5; i++) {
    const x = ((i * 330 - t * 30) % (W + 400)) + (i * 330 - t * 30 < 0 ? W + 400 : 0) - 200;
    cloud(g, x, H * 0.3 + (i % 2) * 40, 70 + (i % 3) * 18, 20 + i, '#f4e9d6', '#d9c6aa');
  }
  const size = Math.min(W * 0.5, 520);
  b29(g, W * 0.45, H * 0.42 + Math.sin(t * 1.3) * 6, size, 0.01 * Math.sin(t * 0.9), { t });
  for (let i = 0; i < 3; i++) {
    const x = ((i * 640 - t * 160) % (W + 700)) + (i * 640 - t * 160 < 0 ? W + 700 : 0) - 300;
    cloud(g, x, H * 0.75 + (i % 2) * 30, 150, 40 + i, 'rgba(246,238,224,0.96)', 'rgba(214,198,170,0.95)');
  }
  label(g, W, H, '08:09 · 31,060 FEET', 'Six hours over the Pacific', clamp01((t - 0.4) / 0.6));
}

// ---- the city seen from the plane: the map itself, laid out in perspective, row by row

interface Cam {
  x: number; // world metres: the camera's east-west position
  y: number; // ... and how far south of the city it stands, looking north
  h: number; // height above the ground
  f: number; // focal length, px
  hz: number; // the horizon's screen row
}
/** A camera that puts the aim point a little below the middle of the ground, `dist` metres ahead. */
function camFor(W: number, H: number, aimX: number, aimY: number, dist: number, hzK = 0.4, at = 0.36): Cam {
  const hz = H * hzK;
  const f = Math.max(W, H * 0.9) * 0.85;
  const h = (dist * at * (H - hz)) / f;
  return { x: aimX, y: aimY + dist, h, f, hz };
}
function project(c: Cam, W: number, wx: number, wy: number, wz = 0) {
  const d = Math.max(1, c.y - wy);
  return { x: W / 2 + ((wx - c.x) * c.f) / d, y: c.hz + ((c.h - wz) * c.f) / d, k: c.f / d };
}

function sky(g: CanvasRenderingContext2D, W: number, hz: number, top: string, low: string) {
  const s = g.createLinearGradient(0, 0, 0, hz);
  s.addColorStop(0, top);
  s.addColorStop(1, low);
  g.fillStyle = s;
  g.fillRect(0, 0, W, hz + 2);
}

/** The ground: each screen row below the horizon is one strip of the map, further away the higher it is. */
function cityBelow(g: CanvasRenderingContext2D, W: number, H: number, c: Cam, gr: Ground | null, haze: string) {
  g.fillStyle = '#d6cab2'; // the desert, wherever the map runs out
  g.fillRect(0, c.hz, W, H - c.hz);
  if (gr) {
    g.imageSmoothingEnabled = true;
    const step = 2;
    for (let y = c.hz + 1; y < H; y += step) {
      const d = (c.h * c.f) / (y - c.hz);
      const d2 = (c.h * c.f) / (y + step - c.hz);
      const hw = ((W / 2) * d) / c.f;
      const sx = (c.x - hw - gr.x0) * gr.scale;
      const sy = (c.y - d - gr.y0) * gr.scale;
      const sw = 2 * hw * gr.scale;
      const sh = Math.max(1, (d - d2) * gr.scale);
      if (sy + sh < 0 || sy > gr.img.height) continue;
      // Clip the source to the image, and the row with it, so a strip off the edge of the city is just desert.
      const x0 = Math.max(0, sx);
      const x1 = Math.min(gr.img.width, sx + sw);
      if (x1 <= x0) continue;
      const dx0 = ((x0 - sx) / sw) * W;
      const dx1 = ((x1 - sx) / sw) * W;
      g.drawImage(gr.img, x0, Math.max(0, sy), x1 - x0, sh, dx0, y, dx1 - dx0, step + 0.6);
    }
  }
  // Two layers of low paper hills along the horizon, far beyond the city.
  const edge = gr ? Math.min(H, c.hz + (c.h * c.f) / Math.max(1, c.y - gr.y0)) : c.hz + 12;
  for (const [k, col, amp] of [
    [0, 'rgba(176,160,134,0.9)', 16],
    [1, 'rgba(196,182,156,0.97)', Math.max(10, (edge - c.hz) * 0.9)],
  ] as const) {
    const base = k ? edge + 2 : c.hz + 3;
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, base + 20);
    for (let x = 0; x <= W + 24; x += 24) {
      const u = (x + c.x * (0.2 + k * 0.2)) / 90 + k * 3;
      g.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin(u) * Math.sin(u * 0.37 + 1)));
    }
    g.lineTo(W, base + 20);
    g.closePath();
    g.fill();
  }
  // Haze towards the horizon.
  const hz = g.createLinearGradient(0, c.hz, 0, c.hz + (H - c.hz) * 0.45);
  hz.addColorStop(0, haze);
  hz.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = hz;
  g.fillRect(0, c.hz, W, (H - c.hz) * 0.45);
}

function bombRun(g: CanvasRenderingContext2D, W: number, H: number, t: number, gr: Ground | null) {
  // Bright morning, the real city far below, sliding past. The doors open, the bomb falls onto the aim point, the plane turns hard away.
  const drop = T.drop - T.run;
  const aimX = gr?.aimX ?? 500;
  const aimY = gr?.aimY ?? 450;
  const c = camFor(W, H, aimX, aimY, 620);
  c.x = aimX - 40 + (t - drop) * 38;
  sky(g, W, c.hz, '#6f94c2', '#cfd8d6');
  cityBelow(g, W, H, c, gr, 'rgba(214,222,214,0.95)');
  if (!gr) {
    g.fillStyle = '#cfc4ad';
    g.fillRect(0, c.hz, W, H - c.hz);
  }
  const gz = project(c, W, aimX, aimY);
  // The bombardier's sight on the aim point, until the bomb is away.
  const sight = 1 - clamp01((t - drop - 0.4) / 0.8);
  if (sight > 0) {
    const r = 14 + 3 * Math.sin(t * 6);
    g.save();
    g.globalAlpha = sight;
    g.strokeStyle = '#c8372b';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(gz.x, gz.y, r * 1.6, r * 0.8, 0, 0, Math.PI * 2);
    g.moveTo(gz.x - r * 2.6, gz.y);
    g.lineTo(gz.x - r * 0.6, gz.y);
    g.moveTo(gz.x + r * 0.6, gz.y);
    g.lineTo(gz.x + r * 2.6, gz.y);
    g.moveTo(gz.x, gz.y - r * 1.4);
    g.lineTo(gz.x, gz.y - r * 0.3);
    g.stroke();
    g.font = '600 11px "IBM Plex Mono", monospace';
    g.textAlign = 'left';
    const lbl = `AIMING POINT · ${gr?.name.toUpperCase() ?? 'THE WAREHOUSE'}`;
    const tw = g.measureText(lbl).width;
    g.fillStyle = 'rgba(251,250,246,0.9)';
    g.fillRect(gz.x + r * 1.9, gz.y - r * 1.6 - 15, tw + 12, 20);
    g.fillStyle = '#c8372b';
    g.fillText(lbl, gz.x + r * 1.9 + 6, gz.y - r * 1.6);
    g.restore();
  }
  // The plane: steady, then a hard climbing turn away the moment the bomb goes.
  const size = Math.min(W * 0.46, 480);
  const after = Math.max(0, t - drop - 0.3);
  const bay = clamp01((t - (T.bay - T.run)) / 0.9);
  const px = W * 0.4 + after * after * 70;
  const py = c.hz * 0.55 - after * after * 14;
  const bank = Math.min(0.55, after * 0.35);
  const shrink = 1 - Math.min(0.6, after * 0.14);
  // The bomb: out of the bay, nose dropping, falling all the way down onto the aim point, smaller and smaller.
  if (t >= drop) {
    const f = clamp01((t - drop) / (T.flash - T.drop));
    const bx0 = W * 0.4 + size * 0.02;
    const by0 = c.hz * 0.55 + size * 0.06;
    const bx = bx0 + (gz.x - bx0) * f;
    const by = by0 + (gz.y - by0) * f * f;
    littleBoy(g, bx, by, size * 0.2 * (1 - 0.9 * f), Math.min(1.4, 0.1 + f * 2));
  }
  b29(g, px, py, size * shrink, bank * 0.6, { bay: after > 1.2 ? Math.max(0, 1 - (after - 1.2)) : bay, t });
  // The countdown.
  if (t >= drop) {
    const n = Math.max(0, Math.ceil(43 * (1 - (t - drop) / (T.flash - T.drop))));
    const bar = Math.min(H * 0.1, 70);
    g.textAlign = 'left';
    g.fillStyle = 'rgba(20,17,14,0.85)';
    g.font = `600 ${Math.max(38, Math.min(84, W / 11))}px "IBM Plex Mono", monospace`;
    g.fillText(String(n).padStart(2, '0'), 26, bar + Math.max(48, Math.min(92, W / 10)));
    g.font = `500 ${Math.max(10, Math.min(12, W / 90))}px "IBM Plex Mono", monospace`;
    g.fillText('SECONDS TO DETONATION', 30, bar + Math.max(70, Math.min(116, W / 8)));
  }
  label(g, W, H, '08:15 · OVER THE CITY', `Aiming point: ${gr?.name ?? 'the warehouse'}`, clamp01(t / 0.6) * clamp01((drop - t) / 0.4));
}

/**
 * The detonation, from the plane: the fireball over the city, seen first through the goggles, then without them;
 * the shock wave crossing the ground and hitting the plane; the cloud climbing over everything.
 */
function witness(g: CanvasRenderingContext2D, W: number, H: number, s: number, gr: Ground | null) {
  const aimX = gr?.aimX ?? 500;
  const aimY = gr?.aimY ?? 450;
  // The plane is getting away: the city recedes a little, and the view drifts as it turns.
  const c = camFor(W, H, aimX, aimY, 600, 0.44, 0.34);
  // Centred on the fireball while the goggles are on; then the view drifts as the plane turns away.
  c.x = aimX + 150 * ease(clamp01((s - (T.off - T.flash)) / 3)) - s * 4;
  const shake = s > T.shock - T.flash ? Math.max(0, 1 - (s - (T.shock - T.flash)) / 1.6) : 0;
  g.save();
  if (shake > 0) g.translate((Math.random() - 0.5) * 26 * shake, (Math.random() - 0.5) * 18 * shake);
  // The sky dirties as the cloud spreads.
  const dirty = clamp01(s / 8);
  sky(g, W, c.hz, mix('#6f94c2', '#8d8478', dirty), mix('#cfd8d6', '#d9b48a', dirty));
  cityBelow(g, W, H, c, gr, `rgba(${Math.round(214 + 20 * dirty)},${Math.round(222 - 30 * dirty)},${Math.round(214 - 60 * dirty)},0.95)`);
  const gz = project(c, W, aimX, aimY);
  // The flash lights everything: the ground burns white, then a warm glow over the city that slowly dims.
  const white = Math.max(0, 1 - s / 1.2);
  if (white > 0) {
    g.fillStyle = `rgba(255,252,240,${0.85 * white})`;
    g.fillRect(0, c.hz, W, H - c.hz);
  }
  const glowR = Math.min(W, H) * (0.35 + 0.2 * clamp01(s / 4));
  const glow = g.createRadialGradient(gz.x, gz.y, 0, gz.x, gz.y, glowR);
  glow.addColorStop(0, `rgba(255,170,80,${0.75 * Math.max(0.35, 1 - s / 9)})`);
  glow.addColorStop(0.5, `rgba(230,100,40,${0.35 * Math.max(0.3, 1 - s / 9)})`);
  glow.addColorStop(1, 'rgba(200,60,20,0)');
  g.fillStyle = glow;
  g.fillRect(0, c.hz, W, H - c.hz);
  // Fires breaking out across the city, sparkling small flames everywhere within the blast.
  const r = rand(9);
  for (let i = 0; i < 160; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 700;
    const born = 0.6 + (d / 700) * 2.5 + r() * 1.5;
    if (s < born) continue;
    const p = project(c, W, aimX + Math.cos(a) * d, aimY + Math.sin(a) * d * 0.9);
    if (p.y < c.hz + 2 || p.y > H) continue;
    const fl = (2 + r() * 4) * Math.min(1.6, p.k * 0.9) * (0.7 + 0.3 * Math.sin(s * 9 + i));
    g.fillStyle = `rgba(255,${120 + Math.round(r() * 80)},40,0.9)`;
    g.beginPath();
    g.moveTo(p.x - fl * 0.6, p.y);
    g.quadraticCurveTo(p.x, p.y - fl * 2.6, p.x + fl * 0.6, p.y);
    g.fill();
  }
  // The shock wave: a pale ring racing out across the ground at the speed of sound.
  const ring = s * 340;
  if (ring < 1600) {
    g.strokeStyle = `rgba(250,246,236,${0.8 * (1 - ring / 1600)})`;
    g.lineWidth = 3 + 10 * (1 - ring / 1600);
    g.beginPath();
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      const p = project(c, W, aimX + Math.cos(a) * ring, aimY + Math.sin(a) * ring);
      if (p.y < c.hz) continue;
      if (i === 0) g.moveTo(p.x, p.y);
      else g.lineTo(p.x, p.y);
    }
    g.stroke();
  }
  // The fireball: a sun opening up over the city, then rising into the cloud.
  const fb = Math.min(W, H) * (0.05 + 0.11 * ease(clamp01(s / 1.4)));
  const lift = fb * 0.9 + Math.min(W, H) * 0.12 * clamp01((s - 1) / 3);
  const fy = gz.y - lift;
  const fade = Math.max(0, 1 - s / 6);
  if (fade > 0) {
    const ball = g.createRadialGradient(gz.x, fy, 0, gz.x, fy, fb * 1.8);
    ball.addColorStop(0, `rgba(255,255,245,${fade})`);
    ball.addColorStop(0.35, `rgba(255,226,140,${fade})`);
    ball.addColorStop(0.7, `rgba(245,140,60,${0.8 * fade})`);
    ball.addColorStop(1, 'rgba(220,80,30,0)');
    g.fillStyle = ball;
    g.beginPath();
    g.arc(gz.x, fy, fb * 1.8, 0, Math.PI * 2);
    g.fill();
  }
  // The cloud climbs out of it: stem, rolling cap, the dust surge along the ground.
  if (s > 0.6) mushroom(g, { x: 0, y: Math.min(H * 0.1, 70), w: W, h: H - Math.min(H * 0.1, 70) * 2 }, gz.x, gz.y, (s - 0.6) * 0.85, 1, 0.13);
  g.restore();
  if (s < 1.9) label(g, W, H, '08:15:17 · DETONATION', '580 metres above the city', clamp01((s - 0.4) / 0.4));
  else label(g, W, H, '08:16 · LOOKING BACK', 'From the tail of the Enola Gay', clamp01((s - 2.2) / 0.6) * clamp01((10.4 - s) / 0.6));
}

const mix = (a: string, b: string, k: number) => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',')})`;
};

function lenses(W: number, H: number, k: number) {
  const r = Math.min(W * 0.22, H * 0.34) * (1 + (1 - k) * 0.6);
  return { r, lx: W / 2 - r * 1.05, rx: W / 2 + r * 1.05 };
}

function goggles(g: CanvasRenderingContext2D, W: number, H: number, k: number, white = 0) {
  // Everything outside two round lenses goes black, and the lenses themselves go dark green; the flash still burns through.
  if (k <= 0) return;
  const { r, lx, rx } = lenses(W, H, k);
  g.save();
  g.fillStyle = `rgba(6,8,6,${0.97 * k})`;
  g.beginPath();
  g.rect(0, 0, W, H);
  g.arc(lx, H / 2, r, 0, Math.PI * 2, true);
  g.moveTo(rx + r, H / 2);
  g.arc(rx, H / 2, r, 0, Math.PI * 2, true);
  g.fill('evenodd');
  g.fillStyle = `rgba(20,40,22,${0.72 * k})`;
  g.beginPath();
  g.arc(lx, H / 2, r, 0, Math.PI * 2);
  g.arc(rx, H / 2, r, 0, Math.PI * 2);
  g.fill();
  if (white > 0) {
    // Even through the darkest glass, the first instant is blinding: the lenses fill with green-white light.
    g.globalCompositeOperation = 'screen';
    g.fillStyle = `rgba(215,255,215,${white * k})`;
    g.beginPath();
    g.arc(lx, H / 2, r, 0, Math.PI * 2);
    g.arc(rx, H / 2, r, 0, Math.PI * 2);
    g.fill();
    g.globalCompositeOperation = 'source-over';
  }
  g.strokeStyle = `rgba(60,60,55,${k})`;
  g.lineWidth = 10;
  g.beginPath();
  g.arc(lx, H / 2, r, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(rx, H / 2, r, 0, Math.PI * 2);
  g.stroke();
  g.restore();
}

/** Back on the map: the cloud over ground zero, already tall, thinning away as the city comes into view. */
function after(g: CanvasRenderingContext2D, W: number, H: number, s: number, at: ReturnType<Anchor>) {
  const x = at?.x ?? W / 2;
  const y = at?.y ?? H * 0.62;
  const fade = Math.max(0, 1 - s / 3.2);
  if (fade <= 0) return;
  // Kept inside the map: the cloud stands over the city, not over the desk around it.
  const c = at?.clip ?? { x: 0, y: 0, w: W, h: H };
  g.save();
  g.beginPath();
  g.rect(c.x, c.y, c.w, c.h);
  g.clip();
  mushroom(g, c, x, y, 5 + s * 0.5, fade * 0.7);
  g.restore();
}

function mushroom(g: CanvasRenderingContext2D, c: { x: number; y: number; w: number; h: number }, x: number, y: number, s: number, fade: number, flat = 0.36) {
  const W = c.w;
  const H = c.h;
  if (fade <= 0) return;
  g.save();
  g.globalAlpha = fade;
  const r = rand(77);
  const capR = Math.min(W, H) * (0.07 + 0.15 * ease(clamp01(s / 6)));
  // The cap climbs fast, then slows; it never leaves the top of the map.
  const top = Math.max(c.y + capR * 0.6 + 8, y - H * 0.72);
  const capY = y - (y - top) * (1 - Math.exp(-s / 2.2));
  const lean = capR * 0.18 * clamp01(s / 8); // drifting a little downwind
  // The base surge: a low ring of dust rolling out along the ground.
  const base = Math.min(W, H) * (0.08 + 0.26 * ease(clamp01(s / 5)));
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2 + r() * 0.2;
    puff(g, x + Math.cos(a) * base * (0.85 + r() * 0.2), y + Math.sin(a) * base * flat, base * (0.1 + r() * 0.08) * (flat < 0.3 ? 0.75 : 1), 0.8, 0.2);
  }
  // The stem: a rising column, lumpy, narrowing upward, leaning with the wind.
  const steps = 34;
  for (let i = 0; i <= steps; i++) {
    const k = i / steps;
    const sy = y - (y - capY) * k;
    const sw = capR * (0.3 - 0.11 * k) * (0.75 + r() * 0.5);
    puff(g, x + lean * k + (r() - 0.5) * sw * 0.9, sy, sw, 0.95, 0.35);
    if (i % 2) puff(g, x + lean * k + (r() < 0.5 ? -1 : 1) * sw * (0.5 + r() * 0.3), sy + sw * 0.3, sw * (0.45 + r() * 0.2), 0.95, 0.25);
  }
  // A ring of condensation round the stem, in the first seconds.
  if (s < 4) {
    const ry = y - (y - capY) * 0.45;
    g.strokeStyle = `rgba(250,246,236,${0.75 * (1 - s / 4)})`;
    g.lineWidth = capR * 0.08;
    g.beginPath();
    g.ellipse(x + lean * 0.45, ry, capR * (0.55 + s * 0.12), capR * 0.12, 0, 0, Math.PI * 2);
    g.stroke();
  }
  // The cap: the back of the rolling ring, the dome, then the front of the ring and its dark underside.
  const glow = Math.max(0, 1 - s / 7);
  const cx = x + lean;
  const roll = s * 0.3;
  const ring = (front: boolean) => {
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + roll;
      if (Math.sin(a) > 0 !== front) continue;
      puff(g, cx + Math.cos(a) * capR * 0.92, capY + capR * 0.12 + Math.sin(a) * capR * 0.3, capR * (0.3 + 0.07 * Math.sin(i * 2.3)), 1, front ? 0.55 : 0.75);
    }
  };
  ring(false);
  for (let i = 0; i < 16; i++) {
    const a = r() * Math.PI;
    const d = Math.sqrt(r());
    puff(g, cx + Math.cos(a) * capR * 0.7 * d * (r() < 0.5 ? -1 : 1), capY - Math.sin(a) * capR * 0.45 * d, capR * (0.28 + r() * 0.14), 1, 0.3);
  }
  if (glow > 0) {
    const grd = g.createRadialGradient(cx, capY, 0, cx, capY, capR * 1.4);
    grd.addColorStop(0, `rgba(255,206,120,${0.75 * glow})`);
    grd.addColorStop(0.55, `rgba(232,112,52,${0.45 * glow})`);
    grd.addColorStop(1, 'rgba(200,70,30,0)');
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = grd;
    g.beginPath();
    g.arc(cx, capY, capR * 1.4, 0, Math.PI * 2);
    g.fill();
    g.globalCompositeOperation = 'source-over';
  }
  ring(true);
  g.restore();
}

/** One puff of paper smoke: a lit disc with a darker underside, like a torn paper circle. */
function puff(g: CanvasRenderingContext2D, x: number, y: number, r: number, a: number, shade = 0.4) {
  // A cut paper disc: its shadowed underside, then the flat lit face, offset up a little, with a pencil edge.
  g.fillStyle = `rgba(${Math.round(196 - 70 * shade)},${Math.round(184 - 70 * shade)},${Math.round(162 - 66 * shade)},${0.96 * a})`;
  g.beginPath();
  g.arc(x, y + r * 0.13, r, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = `rgba(${Math.round(241 - 14 * shade)},${Math.round(234 - 14 * shade)},${Math.round(219 - 14 * shade)},${0.97 * a})`;
  g.beginPath();
  g.arc(x, y - r * 0.03, r * 0.9, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = `rgba(110,92,72,${0.22 * a})`;
  g.lineWidth = 0.8;
  g.beginPath();
  g.arc(x, y - r * 0.03, r * 0.9, Math.PI * 1.05, Math.PI * 1.95);
  g.stroke();
}
