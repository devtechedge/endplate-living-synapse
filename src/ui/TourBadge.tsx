import { STAGES } from "../state/timeline";
import { useEndplate } from "../state/store";

export function TourBadge() {
  const tour = useEndplate((s) => s.tour);
  const tourStep = useEndplate((s) => s.tourStep);
  const pauseTour = useEndplate((s) => s.pauseTour);
  if (tour !== "running") return null;
  const stage = STAGES[tourStep] ?? STAGES[0];
  return (
    <div className="tour-badge" role="status" aria-live="polite">
      <span className="tour-badge__eyebrow">
        GUIDED TOUR · {String(tourStep + 1).padStart(2, "0")} / {String(STAGES.length).padStart(2, "0")}
      </span>
      <strong>{stage.name}</strong>
      <span className="tour-badge__hint">Click, scroll or press any key to take control.</span>
      <button type="button" className="btn btn--ghost btn--small" onClick={pauseTour}>
        Take control
      </button>
    </div>
  );
}
