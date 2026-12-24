import { STAGES } from "../state/timeline";
import { useEndplate } from "../state/store";

export function StageRail() {
  const stage = useEndplate((s) => s.stage);
  const jumpToStage = useEndplate((s) => s.jumpToStage);

  return (
    <aside className="stage-rail" aria-label="Signal stages">
      <div className="stage-rail__head">
        <span className="micro">SIGNAL PATH</span>
        <span className="micro micro--dim">6 STAGES</span>
      </div>
      <ol className="stage-rail__list">
        {STAGES.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              className="stage-rail__item"
              data-active={stage === s.index}
              data-passed={s.index < stage}
              aria-current={stage === s.index ? "step" : undefined}
              onClick={() => jumpToStage(s.index)}
            >
              <span className="stage-rail__num">{String(s.index + 1).padStart(2, "0")}</span>
              <span className="stage-rail__name">{s.name}</span>
              <span className="stage-rail__mark" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ol>
      <p className="stage-rail__note">
        A 12-second slow-motion replay. Use the timeline to scrub any moment.
      </p>
    </aside>
  );
}

export function MobileStageTabs() {
  const stage = useEndplate((s) => s.stage);
  const jumpToStage = useEndplate((s) => s.jumpToStage);
  return (
    <div className="stage-tabs" role="tablist" aria-label="Signal stages">
      {STAGES.map((s) => (
        <button
          key={s.id}
          type="button"
          role="tab"
          aria-selected={stage === s.index}
          className="stage-tab"
          data-active={stage === s.index}
          onClick={() => jumpToStage(s.index)}
        >
          <span>{String(s.index + 1).padStart(2, "0")}</span>
          {s.shortName}
        </button>
      ))}
    </div>
  );
}
