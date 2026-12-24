import { useEndplate } from "../state/store";
import { ThemeToggle } from "./ThemeToggle";

export function TopBar() {
  const openAtlas = useEndplate((s) => s.openAtlas);
  return (
    <header className="topbar">
      <div className="brand" aria-label="ENDPLATE - The Living Synapse">
        <div className="brand__row">
          <span className="brand__mark">ENDPLATE</span>
          <span className="brand__tag">
            <span className="live-dot" aria-hidden="true" />
            LIVE
          </span>
        </div>
        <div className="brand__sub">
          <span>The Living Synapse</span>
          <span className="brand__sep" aria-hidden="true">
            /
          </span>
          <span className="brand__spec">Human neuromuscular junction · Specimen 01</span>
        </div>
      </div>
      <div className="topbar__actions">
        <span className="topbar__hint">One neuron · one fibre · one signal</span>
        <button type="button" className="btn btn--paper" onClick={openAtlas} aria-label="Open Atlas, plates and science notes">
          <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
            <path d="M3.2 4.2c2.3-.7 4.7-.4 6.8 1v10.4c-2.1-1.4-4.5-1.7-6.8-1V4.2Zm13.6 0c-2.3-.7-4.7-.4-6.8 1v10.4c2.1-1.4 4.5-1.7 6.8-1V4.2Z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
          </svg>
          Atlas
          <span className="btn__count">06 plates</span>
        </button>
        <ThemeToggle />
      </div>
    </header>
  );
}
