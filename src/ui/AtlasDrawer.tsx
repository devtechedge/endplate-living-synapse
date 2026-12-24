import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { DISCLAIMER, PLATES, REFERENCES, SCIENCE_FACTS, SHORTCUTS } from "../data/science";
import { FILM_URL, PLATE_BASE, POSTER_URL } from "../data/static";
import { useEndplate } from "../state/store";

export function AtlasDrawer() {
  const open = useEndplate((s) => s.atlasOpen);
  const closeAtlas = useEndplate((s) => s.closeAtlas);
  const closeRef = useRef<HTMLButtonElement>(null);
  const asideRef = useRef<HTMLElement>(null);
  const [filmAvailable, setFilmAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
      previous?.focus?.();
    };
  }, [open]);

  // Only surface the motion study when the film actually exists on the host.
  useEffect(() => {
    if (!open || filmAvailable !== null) return;
    let cancelled = false;
    fetch(FILM_URL, { method: "HEAD" })
      .then((res) => {
        if (!cancelled) setFilmAvailable(res.ok);
      })
      .catch(() => {
        if (!cancelled) setFilmAvailable(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, filmAvailable]);

  if (!open) return null;

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== "Tab") return;
    const root = asideRef.current;
    if (!root) return;
    const focusables = Array.from(
      root.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((el) => el.offsetParent !== null);
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="atlas-root">
      <div className="atlas-backdrop" onClick={closeAtlas} aria-hidden="true" />
      <aside
        className="atlas"
        role="dialog"
        aria-modal="true"
        aria-labelledby="atlas-title"
        ref={asideRef}
        onKeyDown={onKeyDown}
      >
        <header className="atlas__header">
          <div>
            <span className="micro">ATLAS · ENDPLATE · PLATES 01–06</span>
            <h2 id="atlas-title" className="atlas__title">
              The Living Synapse
            </h2>
            <p className="atlas__lede">
              One motor neuron, one muscle fibre, one signal. Six Blender plates, a twelve-second motion study
              and a live web specimen trace how an action potential becomes motion at the human neuromuscular
              junction.
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="icon-btn atlas__close"
            onClick={closeAtlas}
            aria-label="Close Atlas"
          >
            <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
              <path d="m4.5 4.5 11 11m0-11-11 11" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        <div className="atlas__body">
          <p className="atlas__disclaimer">
            <strong>Educational model.</strong> {DISCLAIMER}
          </p>

          <section className="atlas__section" aria-labelledby="atlas-plates">
            <div className="atlas__section-head">
              <h3 id="atlas-plates">Plates</h3>
              <span className="micro">CYCLES · PROCEDURAL · 2026</span>
            </div>
            <div className="atlas__plates">
              {PLATES.map((p, i) => (
                <figure key={p.id} className="atlas-plate" data-featured={i === 0}>
                  <div className="atlas-plate__frame">
                    <img
                      src={`${PLATE_BASE}/${p.file}`}
                      alt={p.alt}
                      loading="eager"
                      decoding="async"
                      width={i === 0 ? 1920 : 1600}
                      height={i === 0 ? 1080 : 1200}
                    />
                  </div>
                  <figcaption>
                    <span className="micro">{p.eyebrow}</span>
                    <strong>{p.title}</strong>
                    <p>{p.caption}</p>
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>

          {filmAvailable ? (
            <section className="atlas__section" aria-labelledby="atlas-film">
              <div className="atlas__section-head">
                <h3 id="atlas-film">Motion study</h3>
                <span className="micro">12 S · 288 FRAMES · 24 FPS</span>
              </div>
              <figure className="atlas-film">
                <div className="atlas-film__frame">
                  <video
                    data-testid="atlas-film"
                    controls
                    loop
                    muted
                    playsInline
                    preload="none"
                    poster={POSTER_URL}
                    width={1920}
                    height={1080}
                    onError={() => setFilmAvailable(false)}
                  >
                    <source src={FILM_URL} type="video/mp4" />
                    Your browser cannot play this MP4. <a href={FILM_URL}>Download the loop</a>.
                  </video>
                </div>
                <figcaption>
                  <span className="micro">Film · EEVEE · 1920×1080 · H.264</span>
                  <strong>One signal, twelve seconds</strong>
                  <p>
                    The full causal chain in slow motion: axon pulse, Ca²⁺ entry, vesicle fusion, ACh diffusion,
                    receptor activation, T-tubule and SR Ca²⁺ release, sarcomere shortening and AChE clearance.
                    Frame 288 returns to frame 0 so the film loops without a cut.
                  </p>
                  <a className="atlas-film__download" href={FILM_URL} download>
                    Download the loop (MP4)
                  </a>
                </figcaption>
              </figure>
            </section>
          ) : null}

          <section className="atlas__section" aria-labelledby="atlas-science">
            <div className="atlas__section-head">
              <h3 id="atlas-science">What you are seeing</h3>
              <span className="micro">14 NOTES</span>
            </div>
            <ol className="atlas__facts">
              {SCIENCE_FACTS.map((f) => (
                <li key={f.n}>
                  <span className="atlas__fact-num">{String(f.n).padStart(2, "0")}</span>
                  <div>
                    <strong>{f.title}</strong>
                    <p>{f.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="atlas__section" aria-labelledby="atlas-shortcuts">
            <div className="atlas__section-head">
              <h3 id="atlas-shortcuts">Controls & shortcuts</h3>
              <span className="micro">KEYBOARD</span>
            </div>
            <dl className="atlas__shortcuts">
              {SHORTCUTS.map((s) => (
                <div key={s.keys}>
                  <dt>
                    <kbd>{s.keys}</kbd>
                  </dt>
                  <dd>{s.label}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="atlas__section" aria-labelledby="atlas-refs">
            <div className="atlas__section-head">
              <h3 id="atlas-refs">References & further reading</h3>
              <span className="micro">SOURCES</span>
            </div>
            <ol className="atlas__refs">
              {REFERENCES.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ol>
          </section>

          <footer className="atlas__footer">
            <p>
              Procedural geometry, shaders, animation and renders were authored in Blender with Python. The live
              specimen uses React Three Fiber, custom GLSL and instanced particles. No downloaded models, textures
              or HDRIs are used.
            </p>
            <p className="micro">ENDPLATE · THE LIVING SYNAPSE · MIT LICENSED</p>
          </footer>
        </div>
      </aside>
    </div>
  );
}
