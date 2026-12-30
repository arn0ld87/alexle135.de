// Pager-Leiste über dem Terminal (#397): Jede Nachricht tippt sich Zeile für Zeile ein,
// mit Schreibmaschinen-Klackern und Glöckchen am Ende (#412, abschaltbar), ältere stehen im
// aufklappbaren Verlauf. Bei
// `prefers-reduced-motion` steht der Text sofort. Screenreader bekommen den ganzen Text auf einmal.
// Links sitzt Alex' Figur (#402): je Nachricht eine Pose als eigenes WebP, geladen wird nur die
// gezeigte. Dekorativ (alt=""), den Text trägt die Sprechblase. Das Wippen beim Tippen kommt aus
// CSS (`pager-figur-spricht`, #422) und läuft nur ohne reduzierte Bewegung.
// Im Spielmodus von Staffel 2 (`spiel`, #170) ist der Pager eine flache Leiste mit Porträt, gekürzter
// Nachricht und Knopf „Verlauf“; der Verlauf liegt als Overlay darunter und schiebt nichts. In
// schmalen Fenstern steht der ganze Auftrag in einem kleinen Scrollbereich, der nach dem Tippen
// bei „Schritt n“ stehen bleibt: Gekürzt wäre dort nur der Anfang der Begrüßung zu lesen.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { fokusImTerminal } from '../../lib/missions/terminalFokus';
import {
  MS_PAUSE,
  MS_PAUSE_REDUZIERT,
  STANDARD_POSE,
  angezeigte,
  anschlaege,
  auftragAb,
  figurUrl,
  fortschrittFuer,
  naechsteWartende,
  sichtbareZeilen,
  tippDauer,
  type PagerNachricht,
} from '../../lib/missions/pager';

const TON_KEY = 'pager:ton';
// Selten neu zeichnen: Der Emulator teilt sich den Haupt-Thread mit dem Pager (#399).
const TICK_MS = 100;

function reducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

const BREIT_QUERY = '(min-width: 760px)';

const breiteListe = (): MediaQueryList | undefined =>
  typeof window.matchMedia === 'function' ? window.matchMedia(BREIT_QUERY) : undefined;

const breiteAbonnieren = (melden: () => void): (() => void) => {
  const liste = breiteListe();
  liste?.addEventListener?.('change', melden);
  return () => liste?.removeEventListener?.('change', melden);
};

/**
 * Folgt der Fensterbreite, etwa beim Drehen des Handys. Der Server kennt kein Fenster und rechnet
 * breit. Staffel 1 (`aktiv` false) wird serverseitig gerendert und fragt die Breite nie ab.
 */
function useSchmal(aktiv: boolean): boolean {
  return useSyncExternalStore(
    breiteAbonnieren,
    () => aktiv && breiteListe()?.matches === false,
    () => false
  );
}

function readTon(): boolean {
  try {
    return localStorage.getItem(TON_KEY) !== 'aus';
  } catch {
    return true;
  }
}

function writeTon(an: boolean) {
  try {
    localStorage.setItem(TON_KEY, an ? 'an' : 'aus');
  } catch {
    // gesperrt: Einstellung gilt nur für diese Sitzung
  }
}

// Schreibmaschine (#412): Klang wird per Web Audio erzeugt (keine Audiodatei, kein Netz). Ein
// gemeinsamer AudioContext, erst beim ersten Ton angelegt; ohne Audio-Unterstützung oder bei
// gesperrtem Autoplay bleibt es still.
let audio: AudioContext | null = null;
let rauschen: AudioBuffer | null = null;

function audioContext(): AudioContext | null {
  try {
    if (!audio) {
      const Ctx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      audio = new Ctx();
    }
    // Gesperrt (Autoplay): Freigabe anstoßen, diesen Ton aber verwerfen. Sonst sammeln sich
    // Quellen beim stehenden currentTime und knallen nach der Freigabe als Burst (Codex zu #412).
    if (audio.state !== 'running') {
      void audio.resume().catch(() => {});
      return null;
    }
    return audio;
  } catch {
    return null;
  }
}

/** Anschlag: kurzer, bandpassgefilterter Rauschimpuls mit leicht zufälliger Tonhöhe. */
function klack(versatzS: number) {
  const ctx = audioContext();
  if (!ctx) return;
  try {
    if (!rauschen) {
      rauschen = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.03), ctx.sampleRate);
      const d = rauschen.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
    }
    const t = ctx.currentTime + versatzS;
    const src = ctx.createBufferSource();
    src.buffer = rauschen;
    src.playbackRate.value = 0.85 + Math.random() * 0.3;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800 + Math.random() * 900;
    filter.Q.value = 0.9;
    const gain = ctx.createGain();
    gain.gain.value = 0.18 + Math.random() * 0.08;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t);
  } catch {
    // dann eben ohne Ton
  }
}

/** Glöckchen am Ende der Nachricht, wie beim Wagenrücklauf. */
function ding() {
  const ctx = audioContext();
  if (!ctx) return;
  try {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 2093;
    gain.gain.setValueAtTime(0.06, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.36);
  } catch {
    // dann eben ohne Ton
  }
}

export default function Pager({
  nachrichten,
  spiel = false,
  leerText = 'Noch keine Nachricht.',
}: {
  nachrichten: PagerNachricht[];
  /** Darstellung der Spieloberfläche von Staffel 2; ohne sie bleibt die Leiste von Staffel 1. */
  spiel?: boolean;
  /** Steht dort, solange keine Nachricht da ist, etwa während der Server vorbereitet wird. */
  leerText?: string;
}) {
  // Warteschlange (#410): Beim ersten Rendern steht die neueste Nachricht, danach kommt eine nach
  // der anderen, jeweils nach dem Eintippen und einer kurzen Pause. Sonst verdrängt die Szene die
  // Erledigt-Meldung, weil StaffelApp beides im selben Callback anhängt.
  const [zeigeId, setZeigeId] = useState(() => nachrichten.at(-1)?.id ?? 0);
  // ID der Nachricht, die fertig getippt und gelesen ist; erst dann darf die nächste kommen.
  const [freiFuer, setFreiFuer] = useState(() => nachrichten.at(-1)?.id ?? 0);
  const aktuell = angezeigte(nachrichten, zeigeId);
  const verlauf = aktuell ? nachrichten.filter((n) => n.id < aktuell.id) : [];
  const wartend = naechsteWartende(nachrichten, aktuell);
  const [ton, setTon] = useState(readTon);
  const [verlaufOffen, setVerlaufOffen] = useState(false);
  // Neue Nachricht seit dem letzten Öffnen des Verlaufs: nur dann pulst der Punkt am Knopf.
  const [ungelesen, setUngelesen] = useState(false);
  const wurzelRef = useRef<HTMLElement>(null);
  const verlaufKnopfRef = useRef<HTMLButtonElement>(null);
  // Fortschritt gehört zu einer Nachrichten-ID: Eine neue Nachricht beginnt schon beim ersten
  // Rendern bei 0, nicht erst nach dem Effekt (Codex-Finding zu #397).
  const [fortschritt, setFortschritt] = useState(() => ({
    id: aktuell?.id ?? 0,
    ms: aktuell ? tippDauer(aktuell.zeilen) : 0,
  }));
  const tonRef = useRef(ton);
  tonRef.current = ton;
  const aktuellRef = useRef(aktuell);
  aktuellRef.current = aktuell;
  // Beim ersten Rendern liegende Nachrichten (etwa nach dem Neuladen) klackern nicht.
  const gesehen = useRef(aktuell?.id ?? 0);

  useEffect(() => {
    if (aktuell && wartend && freiFuer === aktuell.id) setZeigeId(wartend.id);
  }, [aktuell, wartend, freiFuer]);

  const aktuellId = aktuell?.id;
  useEffect(() => {
    const nachricht = aktuellRef.current;
    if (!nachricht) return;
    const neu = nachricht.id > gesehen.current;
    gesehen.current = Math.max(gesehen.current, nachricht.id);
    if (neu) setUngelesen(true);
    const ende = tippDauer(nachricht.zeilen);
    const { id, zeilen } = nachricht;
    if (!neu) {
      setFortschritt({ id, ms: ende });
      setFreiFuer(id);
      return;
    }
    const reduziert = reducedMotion();
    let pause: number | undefined;
    // Ein Timeout für die Lesepause, kein weiteres Neuzeichnen im Takt.
    const gelesen = () => {
      pause = window.setTimeout(() => setFreiFuer(id), reduziert ? MS_PAUSE_REDUZIERT : MS_PAUSE);
    };
    if (reduziert) {
      setFortschritt({ id, ms: ende });
      gelesen();
      return () => window.clearTimeout(pause);
    }
    setFortschritt({ id, ms: 0 });
    const start = Date.now();
    let vorher = 0;
    const timer = window.setInterval(() => {
      const t = Date.now() - start;
      setFortschritt({ id, ms: t });
      if (tonRef.current) {
        const { klacks, fertig } = anschlaege(zeilen, vorher, t);
        for (let k = 0; k < klacks; k++) klack((k * TICK_MS) / 1000 / klacks);
        if (fertig) ding();
      }
      vorher = t;
      if (t >= ende) {
        window.clearInterval(timer);
        gelesen();
      }
    }, TICK_MS);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(pause);
    };
  }, [aktuellId]);

  // Der Verlauf schließt per Knopf, Klick daneben und Escape; Escape im Terminal gehört xterm.
  useEffect(() => {
    if (!spiel || !verlaufOffen) return;
    const aufTaste = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || fokusImTerminal()) return;
      const innen = wurzelRef.current?.contains(document.activeElement) ?? false;
      setVerlaufOffen(false);
      if (innen) verlaufKnopfRef.current?.focus();
    };
    const aufZeiger = (e: PointerEvent) => {
      if (!wurzelRef.current?.contains(e.target as Node)) setVerlaufOffen(false);
    };
    document.addEventListener('keydown', aufTaste);
    document.addEventListener('pointerdown', aufZeiger);
    return () => {
      document.removeEventListener('keydown', aufTaste);
      document.removeEventListener('pointerdown', aufZeiger);
    };
  }, [spiel, verlaufOffen]);

  function toggleVerlauf() {
    if (!verlaufOffen) setUngelesen(false);
    setVerlaufOffen((o) => !o);
  }

  function toggleTon() {
    const an = !ton;
    setTon(an);
    writeTon(an);
  }

  const ms = fortschrittFuer(fortschritt, aktuell, reducedMotion());
  const zeilen = aktuell ? sichtbareZeilen(aktuell.zeilen, ms) : [];
  // Die Leiste ist flach (#399): Beim Tippen bleibt die jüngste Zeile im Blick.
  const textRef = useRef<HTMLDivElement>(null);
  const fertig = aktuell ? ms >= tippDauer(aktuell.zeilen) : true;
  const schmal = useSchmal(spiel);
  // Steht unter dem sichtbaren Teil noch Text, läuft der untere Rand weich aus.
  const [textDarunter, setTextDarunter] = useState(false);
  const messeRest = () => {
    const el = textRef.current;
    if (el) setTextDarunter(el.scrollHeight - el.scrollTop - el.clientHeight > 4);
  };
  // Staffel 1: Steht über dem sichtbaren Teil noch Text, sagt das ein Hinweis am Rahmen. Beim
  // Tippen folgt die Blase der jüngsten Zeile nur, solange niemand hochgescrollt hat. `soll` ist die
  // zuletzt gesetzte Position: Bremst der Emulator, kommt das Scroll-Ereignis erst nach dem nächsten
  // Tipp-Takt an, deshalb vergleicht auch der Takt selbst. Liegt ein Finger auf, wartet er.
  const [textDarueber, setTextDarueber] = useState(false);
  const folgt = useRef({ id: 0, unten: true, soll: 0, finger: false });
  const pruefeFolgen = (el: HTMLElement) => {
    const f = folgt.current;
    const ende = el.scrollHeight - el.clientHeight;
    if (el.scrollTop >= ende - 4) {
      f.unten = true;
      f.soll = el.scrollTop;
    } else if (el.scrollTop < Math.min(f.soll, ende) - 4) f.unten = false;
    setTextDarueber(el.scrollTop > 4);
  };
  const beimScrollen = () => {
    if (textRef.current) pruefeFolgen(textRef.current);
  };
  const beimLoslassen = () => {
    folgt.current.finger = false;
    ausrichten();
  };
  const ausrichten = () => {
    const el = textRef.current;
    if (!el) return;
    const nachricht = aktuellRef.current;
    if (!spiel) {
      const f = folgt.current;
      const id = nachricht?.id ?? 0;
      if (f.id !== id) Object.assign(f, { id, unten: true, soll: 0 });
      pruefeFolgen(el);
      if (!f.unten || f.finger) return;
      el.scrollTop = el.scrollHeight;
      f.soll = el.scrollTop;
      setTextDarueber(el.scrollTop > 4);
      return;
    }
    const ziel =
      fertig && nachricht
        ? (el.children[auftragAb(nachricht.zeilen)] as HTMLElement | undefined)
        : undefined;
    el.scrollTop = ziel ? ziel.offsetTop : el.scrollHeight;
    messeRest();
  };
  const ausrichtenRef = useRef(ausrichten);
  useEffect(() => {
    ausrichtenRef.current = ausrichten;
  });
  useEffect(() => ausrichtenRef.current(), [ms, fertig, spiel, schmal]);
  // Drehen oder eine andere Fensterhöhe brechen den Text neu um: wieder zu „Schritt n“.
  useEffect(() => {
    const el = textRef.current;
    if (!el || !schmal || !fertig || typeof ResizeObserver !== 'function') return;
    const beobachter = new ResizeObserver(() => ausrichtenRef.current());
    beobachter.observe(el);
    return () => beobachter.disconnect();
  }, [schmal, fertig, aktuell?.id]);
  const pose = aktuell?.pose ?? (aktuell ? STANDARD_POSE[aktuell.art] : 'neutral');

  if (spiel) {
    const knopf =
      'inline-flex h-9 items-center gap-2 rounded-[var(--lk-r-sm)] border border-[color:var(--lk-line-strong)] px-3 text-sm text-[color:var(--lk-ink)] hover:bg-[rgba(255,255,255,0.05)]';
    return (
      <section
        ref={wurzelRef}
        aria-label="Pager"
        data-testid="pager"
        className="relative z-30 shrink-0"
      >
        <div className="relative flex min-h-[66px] items-stretch overflow-hidden rounded-[var(--lk-r)] border border-[color:var(--lk-line)] bg-[color:var(--lk-panel)] shadow-[var(--lk-shadow)] backdrop-blur-sm [@media(max-height:820px)]:min-h-[54px]">
          {/* Solange getippt wird, „spricht“ Alex: Die Figur wippt leicht (CSS, #422). */}
          <div className="w-[86px] shrink-0 bg-[#1d2733] max-[759px]:w-14 [@media(max-height:820px)]:w-[66px]">
            <img
              src={figurUrl(pose)}
              alt=""
              width={72}
              height={72}
              data-figur={pose}
              data-spricht={fertig ? undefined : ''}
              className="pager-figur block h-full w-full object-cover object-[50%_18%] max-[759px]:h-14"
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 px-[18px] py-2.5 max-[759px]:px-3 max-[759px]:pt-1 max-[759px]:pb-2 min-[760px]:[@media(max-height:820px)]:px-4 min-[760px]:[@media(max-height:820px)]:py-[7px]">
            <p className="font-mono text-[11.5px] tracking-[0.16em] whitespace-nowrap text-[color:var(--lk-muted)] uppercase max-[759px]:leading-9 max-[759px]:tracking-[0.06em]">
              Pager · Alex
            </p>
            {aktuell ? (
              <>
                <p className="sr-only" aria-live="polite">
                  {aktuell.zeilen.join(' ')}
                </p>
                {schmal ? (
                  // Höhe in ganzen Zeilen à 20 px, wie in Staffel 1 (#411). Vorlesen und Tastatur
                  // nutzen den Text darüber und den Verlauf, deshalb ohne Tab-Halt.
                  <div
                    ref={textRef}
                    aria-hidden="true"
                    data-testid="pager-text"
                    tabIndex={-1}
                    onScroll={messeRest}
                    className={`relative max-h-[120px] overflow-y-auto text-sm leading-5 text-[color:var(--lk-ink)] [@media(max-height:639px)]:max-h-20 ${
                      textDarunter
                        ? '[mask-image:linear-gradient(to_bottom,#000_calc(100%-20px),rgba(0,0,0,0.35))]'
                        : ''
                    }`}
                  >
                    {zeilen.map((z, i) => (
                      <p key={i} className="break-words">
                        {z}
                        {!fertig && i === zeilen.length - 1 && (
                          <span className="pager-cursor">▌</span>
                        )}
                      </p>
                    ))}
                  </div>
                ) : (
                  <p
                    aria-hidden="true"
                    data-testid="pager-text"
                    className="line-clamp-2 text-base leading-snug break-words text-[color:var(--lk-ink)] [@media(max-height:820px)]:line-clamp-1"
                  >
                    {/* Ein einziger Text: Im gekürzten Absatz schluckt der Browser Leerzeichen am Spanende. */}
                    {zeilen.join(' ')}
                    {!fertig && <span className="pager-cursor">▌</span>}
                  </p>
                )}
              </>
            ) : (
              <p className="text-base text-[color:var(--lk-muted)]">{leerText}</p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2 px-3.5 max-[759px]:absolute max-[759px]:top-1 max-[759px]:right-1 max-[759px]:gap-0 max-[759px]:px-0">
            <button
              type="button"
              onClick={toggleTon}
              aria-pressed={ton}
              className={`${knopf} border-transparent text-[color:var(--lk-muted)] max-[759px]:px-2`}
            >
              Ton {ton ? 'an' : 'aus'}
            </button>
            <button
              ref={verlaufKnopfRef}
              type="button"
              onClick={toggleVerlauf}
              aria-expanded={verlaufOffen}
              aria-controls="pager-verlauf"
              className={knopf}
            >
              Verlauf
              {ungelesen && !verlaufOffen && (
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full bg-[color:var(--lk-accent)] motion-safe:animate-[lk-pulse_2.4s_ease-in-out_3]"
                />
              )}
            </button>
          </div>
        </div>
        {/* Overlay unter dem Pager über der Arbeitsfläche: eigener Scroll, kein Einfluss aufs Layout. */}
        <div
          id="pager-verlauf"
          hidden={!verlaufOffen}
          className="absolute top-[calc(100%+8px)] right-0 max-h-[52vh] w-[min(560px,100%)] overflow-auto rounded-[var(--lk-r)] border border-[color:var(--lk-line-strong)] bg-[color:var(--lk-panel-solid)] p-1.5 shadow-[var(--lk-shadow)]"
        >
          <div className="flex items-center justify-between py-1.5 pr-1.5 pl-3">
            <h2 className="text-[15px] font-semibold text-[color:var(--lk-ink)]">Verlauf</h2>
            <button
              type="button"
              onClick={() => {
                setVerlaufOffen(false);
                verlaufKnopfRef.current?.focus();
              }}
              className={`${knopf} h-8 border-transparent text-[color:var(--lk-muted)]`}
            >
              Schließen
            </button>
          </div>
          {verlaufOffen && aktuell && (
            <p className="border-t border-[color:var(--lk-line)] bg-[color:var(--lk-accent-soft)] px-3 py-2.5 text-sm whitespace-pre-wrap text-[color:var(--lk-ink)]">
              {aktuell.zeilen.join('\n')}
            </p>
          )}
          {verlauf.length === 0 && (
            <p className="border-t border-[color:var(--lk-line)] px-3 py-2.5 text-sm text-[color:var(--lk-muted)]">
              Noch keine früheren Nachrichten.
            </p>
          )}
          <ol data-testid="pager-verlauf">
            {verlauf
              .slice()
              .reverse()
              .map((n) => (
                <li
                  key={n.id}
                  className="border-t border-[color:var(--lk-line)] px-3 py-2.5 text-sm whitespace-pre-wrap text-[color:var(--lk-muted)]"
                >
                  {n.zeilen.join('\n')}
                </li>
              ))}
          </ol>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Pager"
      data-testid="pager"
      className="grid grid-cols-[4.5rem_1fr] items-start gap-3 border border-[var(--terminal-border)] bg-[var(--terminal-bg)] p-3 font-mono text-sm text-[var(--terminal-fg)]"
    >
      {/* Solange getippt wird, „spricht“ Alex: Die Figur wippt leicht (CSS, nur ohne reduzierte
          Bewegung, #422). Kein Neuzeichnen im Takt, nur ein Attribut am Anfang und am Ende. */}
      <img
        src={figurUrl(pose)}
        alt=""
        width={72}
        height={72}
        data-figur={pose}
        data-spricht={fertig ? undefined : ''}
        className="pager-figur h-[4.5rem] w-[4.5rem] border border-[var(--terminal-border)] bg-[color-mix(in_srgb,var(--terminal-fg)_8%,var(--terminal-bg))] object-contain"
      />
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-xs tracking-wide text-[var(--terminal-fg-muted)] uppercase">
            Pager · Alex
          </span>
          <span className="flex gap-3">
            {verlauf.length > 0 && (
              <button
                type="button"
                onClick={() => setVerlaufOffen((o) => !o)}
                aria-expanded={verlaufOffen}
                aria-controls="pager-verlauf"
                className="text-xs text-[var(--terminal-fg-muted)] underline-offset-2 hover:underline"
              >
                Verlauf ({verlauf.length})
              </button>
            )}
            <button
              type="button"
              onClick={toggleTon}
              aria-pressed={ton}
              className="text-xs text-[var(--terminal-fg-muted)] underline-offset-2 hover:underline"
            >
              Ton {ton ? 'an' : 'aus'}
            </button>
          </span>
        </div>
        {aktuell ? (
          <>
            <p className="sr-only" aria-live="polite">
              {aktuell.zeilen.join(' ')}
            </p>
            {/* Rahmen und Abstand außen, innen genau vier Zeilen à 1,25rem ohne Lücken: Ans Ende
                gescrollt steht oben nie eine halbe Zeile (#411). */}
            <div
              data-sprechblase=""
              className="relative border border-[var(--terminal-border)] px-2 py-1"
            >
              {/* Sitzt auf dem Rahmen und verdeckt keine Zeile. */}
              {textDarueber && (
                <span
                  aria-hidden="true"
                  data-testid="pager-mehr-oben"
                  className="pointer-events-none absolute -top-1.5 right-2 bg-[var(--terminal-bg)] px-1 text-[11px] leading-3 text-[var(--terminal-fg)]"
                >
                  ↑ oben steht mehr
                </span>
              )}
              <div
                ref={textRef}
                aria-hidden="true"
                data-testid="pager-text"
                tabIndex={-1}
                onScroll={beimScrollen}
                onTouchStart={() => {
                  folgt.current.finger = true;
                }}
                onTouchEnd={beimLoslassen}
                onTouchCancel={beimLoslassen}
                className="h-20 [scrollbar-width:thin] overflow-y-auto leading-5"
              >
                {zeilen.map((z, i) => (
                  <p key={i} className="break-words whitespace-pre-wrap">
                    {z}
                    {!fertig && i === zeilen.length - 1 && <span className="pager-cursor">▌</span>}
                  </p>
                ))}
              </div>
            </div>
          </>
        ) : (
          <p className="text-[var(--terminal-fg-muted)]">{leerText}</p>
        )}
        {verlauf.length > 0 && (
          // Der Schalter sitzt in der Kopfzeile, damit der Pager keine eigene Zeile dafür braucht.
          <div
            id="pager-verlauf"
            hidden={!verlaufOffen}
            className="text-xs text-[var(--terminal-fg-muted)]"
          >
            <ol className="max-h-48 space-y-2 overflow-y-auto" data-testid="pager-verlauf">
              {verlauf
                .slice()
                .reverse()
                .map((n) => (
                  <li key={n.id} className="whitespace-pre-wrap">
                    {n.zeilen.join('\n')}
                  </li>
                ))}
            </ol>
          </div>
        )}
      </div>
    </section>
  );
}
