import { lazy, memo, Suspense, useCallback, useLayoutEffect, useRef, useState } from "react";
import { OfficeLoadingPage } from "./OfficeLoadingPage";
import { usePageVisible } from "./motion";

const OfficeSite = memo(lazy(() => import("./OfficeSite")));
const SHELL_PROGRESS = 15;

type EntryState = {
  renderer: "3d" | "unavailable" | "static";
  screen: "loading" | "leaving" | "complete";
  progress: number;
};

export default function OfficeEntry() {
  const [entry, setEntry] = useState<EntryState>({ renderer: "3d", screen: "loading", progress: 0 });
  const loadingPage = useRef<HTMLElement>(null);
  const transferFocus = useRef(false);
  const visible = usePageVisible();

  const reportProgress = useCallback((milestone: "shell" | number) => {
    const progress = milestone === "shell" ? SHELL_PROGRESS : milestone;
    setEntry(current => current.screen === "loading" && current.renderer !== "unavailable"
      && (milestone === "shell" || current.renderer === "3d") && progress > current.progress
      ? { ...current, progress } : current);
  }, []);

  const presented = useCallback((renderer: "3d" | "static") => {
    if (loadingPage.current?.contains(document.activeElement)) transferFocus.current = true;
    setEntry(current => current.screen === "loading" && current.renderer === renderer
      ? { ...current, screen: "leaving", progress: 100 } : current);
  }, []);

  const unavailable = useCallback(() => {
    setEntry(current => current.renderer === "3d"
      ? { renderer: "unavailable", screen: "loading", progress: SHELL_PROGRESS } : current);
  }, []);

  const chooseStatic = () => {
    transferFocus.current = true;
    setEntry(current => current.screen === "loading" ? { ...current, renderer: "static" } : current);
  };

  useLayoutEffect(() => {
    if (entry.screen === "complete" && transferFocus.current) {
      transferFocus.current = false;
      document.getElementById("office-main")?.focus({ preventScroll: true });
    }
    if (entry.screen !== "leaving") return;

    const finish = () => setEntry(current => current.screen === "leaving"
      ? { ...current, screen: "complete" } : current);
    const animations = visible ? loadingPage.current?.getAnimations?.() ?? [] : [];
    if (!animations.length) { finish(); return; }

    let active = true;
    void Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
      if (active) finish();
    });
    return () => { active = false; };
  }, [entry.screen, visible]);

  return <>
    <Suspense fallback={null}>
      <OfficeSite startup={entry.screen} renderer={entry.renderer} onProgress={reportProgress} onReady={presented} onUnavailable={unavailable} />
    </Suspense>
    {entry.screen !== "complete" && <OfficeLoadingPage ref={loadingPage} leaving={entry.screen === "leaving"} progress={entry.progress}
      unavailable={entry.renderer === "unavailable"} staticSelected={entry.renderer === "static"} onStatic={chooseStatic} />}
  </>;
}
