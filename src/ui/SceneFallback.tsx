import { PLATE_BASE } from "../data/static";

export function SceneFallback({ reason }: { reason?: string }) {
  return (
    <div className="scene-fallback" role="alert">
      <div className="scene-fallback__card paper">
        <span className="micro">SPECIMEN UNAVAILABLE</span>
        <h2>The live 3D specimen could not start.</h2>
        <p>
          {reason
            ? `The interactive scene reported: ${reason}`
            : "Your browser may not support WebGL 2, or a required asset could not be loaded."}
        </p>
        <p>
          The six Cycles plates and the science notes are still available in the Atlas. Reload to try the live
          specimen again.
        </p>
        <div className="scene-fallback__actions">
          <button type="button" className="btn btn--fire" onClick={() => window.location.reload()}>
            Reload specimen
          </button>
          <a className="btn btn--ghost" href={`${PLATE_BASE}/hero.webp`} target="_blank" rel="noreferrer">
            Open hero plate
          </a>
        </div>
        <div className="scene-fallback__plate">
          <img src={`${PLATE_BASE}/hero.webp`} alt="Static hero plate of the neuromuscular junction" width={1920} height={1080} />
        </div>
      </div>
    </div>
  );
}
