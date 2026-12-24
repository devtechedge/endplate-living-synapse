import { useProgress } from "@react-three/drei";

export function LoadingOverlay({ visible }: { visible: boolean }) {
  const { progress, active } = useProgress();
  const shown = Math.min(100, Math.max(0, progress));
  return (
    <div
      className="loader"
      data-visible={visible}
      data-testid="loading-overlay"
      aria-hidden={!visible}
      role="status"
      aria-live="polite"
    >
      <div className="loader__inner">
        <span className="micro">HUMAN NMJ · MACRO SPECIMEN 01</span>
        <div className="loader__mark">ENDPLATE</div>
        <div className="loader__sub">The Living Synapse</div>
        <div className="loader__bar" aria-hidden="true">
          <span style={{ width: `${Math.max(6, shown)}%` }} />
        </div>
        <div className="loader__meta">
          <span>{active ? "Assembling specimen" : "Almost ready"}</span>
          <span>{Math.round(shown)}%</span>
        </div>
        <p className="loader__note">
          One motor neuron. One muscle fibre. One signal, slowed down to twelve seconds.
        </p>
      </div>
    </div>
  );
}
