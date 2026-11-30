import type { Ref } from "react";
import "./officeLoading.css";

export function OfficeLoadingPage({ ref, leaving, progress, unavailable, staticSelected, onStatic }: {
  ref: Ref<HTMLElement>;
  leaving: boolean;
  progress: number;
  unavailable: boolean;
  staticSelected: boolean;
  onStatic: () => void;
}) {
  return <main ref={ref} className="office-loading-page" data-leaving={leaving} data-unavailable={unavailable}
    aria-hidden={leaving} inert={leaving}>
    <div className="office-loading-content">
      <p className="office-loading-status" role="status">{unavailable ? "3D is unavailable." : <>
        Loading<span className="office-loading-dots" aria-hidden="true"><span>.</span><span>.</span><span>.</span></span>
      </>}</p>
      <div className="office-loading-controls">
        <div className="office-loading-progress" role="progressbar" aria-label="Loading progress" aria-valuenow={progress} aria-hidden={unavailable}>
          <div className="office-loading-track"><span style={{ transform: `scaleX(${progress / 100})` }} /></div>
          <span className="office-loading-percent" aria-hidden="true">{progress}%</span>
        </div>
        <button type="button" className="office-loading-static" onClick={onStatic} disabled={staticSelected}>
          Continue in static mode
        </button>
      </div>
    </div>
  </main>;
}
