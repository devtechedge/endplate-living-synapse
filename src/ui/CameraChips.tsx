import { useEndplate } from "../state/store";
import type { CameraId } from "../state/timeline";

const PRESETS: { id: CameraId; label: string; key: string }[] = [
  { id: "overview", label: "Overview", key: "1" },
  { id: "axon", label: "Axon", key: "2" },
  { id: "bouton", label: "Bouton", key: "3" },
  { id: "cleft", label: "Cleft", key: "4" },
  { id: "sarcomere", label: "Sarcomere", key: "5" },
];

export function CameraChips() {
  const camera = useEndplate((s) => s.camera);
  const setCamera = useEndplate((s) => s.setCamera);
  const resetView = useEndplate((s) => s.resetView);

  return (
    <nav className="camera-chips" aria-label="Camera presets">
      <span className="camera-chips__label">VIEW</span>
      <div className="camera-chips__scroll">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className="camera-chip"
            data-active={camera === p.id}
            aria-pressed={camera === p.id}
            onClick={() => setCamera(p.id)}
          >
            <span className="camera-chip__key">{p.key}</span>
            {p.label}
          </button>
        ))}
        <button
          type="button"
          className="camera-chip camera-chip--free"
          data-active={camera === "free"}
          aria-pressed={camera === "free"}
          onClick={resetView}
          title="Reset to Overview"
        >
          {camera === "free" ? "Free orbit · reset" : "Reset view"}
        </button>
      </div>
    </nav>
  );
}
