// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OfficeEntry from "./OfficeEntry";
import { useEffect } from "react";

const sceneState = vi.hoisted(() => ({
  failed: false, ready: true, present: null as (() => void) | null, progress: null as ((progress: number) => void) | null,
}));
vi.mock("./OfficeCanvas", () => ({ default: function MockOfficeCanvas({ floor, viewReset, onProgress, onPresented }: { floor: "home" | "resources"; viewReset: number; onProgress: (progress: number) => void; onPresented: (floor: "home" | "resources", reset: number) => void }) {
  useEffect(() => {
    sceneState.progress = onProgress;
    sceneState.present = () => onPresented(floor, viewReset);
    if (sceneState.ready) sceneState.present();
  }, [floor, viewReset, onProgress, onPresented]);
  if (sceneState.failed) throw new Error("Intentional scene failure");
  return <div data-testid="office-scene">{floor}</div>;
} }));
beforeEach(() => {
  sceneState.failed = false;
  sceneState.ready = true;
  sceneState.present = null;
  sceneState.progress = null;
  window.history.replaceState(null, "", "/#home");
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("office site shell", () => {
  it("renders the office without a rendering comparison control", async () => {
    render(<OfficeEntry />);
    await screen.findByTestId("office-scene");
    expect(screen.queryByRole("button", { name: /rendering/i })).not.toBeInTheDocument();
    expect(document.querySelector(".office-preview")).not.toHaveAttribute("data-optimized");
    expect(window.location.hash).toBe("#home");
  });
  it("selects a directly linked lower floor and offers About without activating tools", async () => {
    window.history.replaceState(null, "", "/#resources"); render(<OfficeEntry />);
    expect(await screen.findByTestId("office-scene")).toHaveTextContent("resources");
    expect(screen.getByRole("link", { name: "Resources" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "About" })).toHaveAttribute("href", "/#about");
    expect(screen.getByRole("link", { name: "About" })).not.toHaveAttribute("aria-current");
    expect(screen.queryByRole("link", { name: /Ithaca|Troy|Delphi/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: "Skip to office" }));
    expect(window.location.hash).toBe("#resources");
    expect(document.activeElement).toBe(document.getElementById("office-main"));
  });
  it("follows anchor state changes without tool activation", async () => {
    render(<OfficeEntry />); await screen.findByTestId("office-scene");
    act(() => { window.history.pushState(null, "", "#resources"); window.dispatchEvent(new HashChangeEvent("hashchange")); });
    await waitFor(() => expect(document.querySelector(".office-preview")).toHaveAttribute("data-traveling", "false"), { timeout: 2500 });
    expect(screen.getByTestId("office-scene")).toHaveTextContent("resources");
    act(() => { window.history.replaceState(null, "", "#home"); window.dispatchEvent(new HashChangeEvent("hashchange")); });
    await waitFor(() => expect(document.querySelector(".office-preview")).toHaveAttribute("data-traveling", "false"), { timeout: 2500 });
    expect(screen.getByTestId("office-scene")).toHaveTextContent("home");
  });
  it("ignores scrolling and wheel for floor selection, but changes pose from header links", async () => {
    render(<OfficeEntry />); await screen.findByTestId("office-scene");
    const main = document.getElementById("office-main")!;
    fireEvent.wheel(main, { deltaY: 2000 }); main.scrollTop = 800; fireEvent.scroll(main);
    expect(window.location.hash).toBe("#home");
    expect(screen.getByTestId("office-scene")).toHaveTextContent("home");
    fireEvent.click(screen.getByRole("link", { name: "Resources" }));
    await waitFor(() => expect(document.querySelector(".office-preview")).toHaveAttribute("data-traveling", "false"), { timeout: 2500 });
    expect(screen.getByRole("link", { name: "Resources" })).toHaveAttribute("aria-current", "page");
    expect(window.location.hash).toBe("#resources");
    expect(document.querySelector(".office-preview")).toHaveAttribute("data-traveling", "false");
    fireEvent.click(screen.getByText("About"));
    expect(window.location.hash).toBe("#about");
  });
  it("starts at the city, enters both floors without inspection controls and returns by the logo", async () => {
    window.history.replaceState(null, "", "/");
    render(<OfficeEntry />); await screen.findByTestId("office-scene");
    expect(screen.getByRole("heading", { name: "A Different Perspective" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Office floors" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Enter Capital Canvas" }));
    expect(window.location.hash).toBe("#home");
    expect(screen.queryByRole("button", { name: "View whole tower" })).not.toBeInTheDocument();
    expect(screen.queryByText("6 closed storeys between Home and Resources")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: "Resources" }));
    expect(screen.queryByRole("button", { name: "View whole tower" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: "Capital Canvas city" }));
    expect(window.location.hash).toBe("#city");
    expect(screen.getByRole("button", { name: "Enter Capital Canvas" })).toBeInTheDocument();
  });
  it("replaces loading with the 3D homepage after its first presented frame", async () => {
    sceneState.ready = false;
    window.history.replaceState(null, "", "/");
    render(<OfficeEntry />);
    expect(screen.getByRole("status")).toHaveTextContent(/^Loading\.\.\.$/);
    expect(screen.getByRole("button", { name: "Continue in static mode" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    await screen.findByTestId("office-scene");
    const progress = screen.getByRole("progressbar", { name: "Loading progress" });
    expect(progress).toHaveAttribute("aria-valuenow", "15");
    act(() => sceneState.progress?.(55));
    expect(progress).toHaveAttribute("aria-valuenow", "55");
    expect(progress).toHaveTextContent("55%");
    act(() => sceneState.progress?.(35));
    expect(progress).toHaveAttribute("aria-valuenow", "55");
    act(() => sceneState.present?.());
    expect(await screen.findByRole("heading", { name: "A Different Perspective" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Continue in static mode" })).not.toBeInTheDocument();
    expect(screen.queryByAltText(/Grounded District/)).not.toBeInTheDocument();
  });
  it("shows reduced motion only after the 3D scene loads and responds to preference changes", async () => {
    const media = Object.assign(new EventTarget(), { matches: true });
    vi.stubGlobal("matchMedia", () => media);
    sceneState.ready = false;
    window.history.replaceState(null, "", "/");
    render(<OfficeEntry />);
    await screen.findByTestId("office-scene");
    expect(screen.queryByText("Reduced motion enabled")).not.toBeInTheDocument();
    act(() => sceneState.present?.());
    expect(await screen.findByText("Reduced motion enabled")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Enter Capital Canvas" }));
    expect(screen.getByText("Reduced motion enabled")).toBeVisible();
    act(() => {
      media.matches = false;
      media.dispatchEvent(new Event("change"));
    });
    expect(screen.queryByText("Reduced motion enabled")).not.toBeInTheDocument();
  });
  it("waits for the static still and moves focus to the homepage after the visitor chooses it", async () => {
    const media = Object.assign(new EventTarget(), { matches: true });
    vi.stubGlobal("matchMedia", () => media);
    sceneState.ready = false;
    window.history.replaceState(null, "", "/");
    render(<OfficeEntry />);
    await screen.findByTestId("office-scene");
    act(() => sceneState.progress?.(35));
    fireEvent.click(screen.getByRole("button", { name: "Continue in static mode" }));
    const still = await screen.findByAltText(/Grounded District/);
    expect(screen.getByRole("status")).toHaveTextContent(/^Loading\.\.\.$/);
    act(() => sceneState.progress?.(55));
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "35");
    expect(screen.queryByRole("heading", { name: "A Different Perspective" })).not.toBeInTheDocument();
    expect(screen.queryByTestId("office-scene")).not.toBeInTheDocument();
    fireEvent.load(still);
    expect(await screen.findByRole("heading", { name: "A Different Perspective" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveFocus();
    expect(screen.getByText("Static view")).toBeInTheDocument();
    expect(screen.queryByText("Reduced motion enabled")).not.toBeInTheDocument();
  });
  it("offers static mode after a scene failure and keeps its destinations usable once selected", async () => {
    sceneState.failed = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    window.history.replaceState(null, "", "/#city");
    render(<OfficeEntry />);
    expect(await screen.findByText("3D is unavailable.")).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    expect(screen.queryByAltText(/Grounded District/)).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Continue in static mode" }));
    fireEvent.load(await screen.findByAltText(/Grounded District/));
    expect(document.querySelector(".office-preview")).toHaveAttribute("data-renderer", "static");
    fireEvent.click(screen.getByRole("button", { name: "Enter Capital Canvas" }));
    fireEvent.load(screen.getByRole("img", { name: /Home office above/ }));
    expect(screen.getByRole("main")).toHaveAttribute("aria-busy", "false");
    expect(screen.queryByRole("button", { name: "View whole tower" })).not.toBeInTheDocument();
    expect(document.getElementById("office-instructions")).not.toHaveTextContent("zoom");
    fireEvent.click(screen.getByRole("link", { name: "Resources" }));
    fireEvent.load(screen.getByRole("img", { name: /Resources office above/ }));
    expect(screen.getByRole("link", { name: "Resources" })).toHaveAttribute("aria-current", "page");
    expect(document.activeElement).toBe(screen.getByRole("main"));
    fireEvent.click(screen.getByRole("link", { name: "Capital Canvas city" }));
    fireEvent.load(screen.getByRole("img", { name: /Grounded District/ }));
    expect(window.location.hash).toBe("#city");
    expect(screen.getByRole("navigation", { name: "Office floors" })).toBeVisible();
  });
  it("shows the city-backed About note with one heading, contact and legal destinations", async () => {
    window.history.replaceState(null, "", "/#about");
    render(<OfficeEntry />); await screen.findByTestId("office-scene");
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { name: "About Capital Canvas" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "About" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "dymteam23@gmail.com" })).toHaveAttribute("href", "mailto:dymteam23@gmail.com");
    expect(screen.getByRole("link", { name: "Attributions" })).toHaveAttribute("href", "/notices");
    expect(screen.queryByRole("button", { name: "Enter Capital Canvas" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "View whole tower" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: "Capital Canvas city" }));
    expect(window.location.hash).toBe("#city");
    expect(screen.getByRole("heading", { name: "A Different Perspective" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Legal" })).not.toBeInTheDocument();
  });
  it("keeps About over the district still when WebGL fails", async () => {
    sceneState.failed = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    window.history.replaceState(null, "", "/#about");
    render(<OfficeEntry />);
    await screen.findByText("3D is unavailable.");
    fireEvent.click(screen.getByRole("button", { name: "Continue in static mode" }));
    fireEvent.load(await screen.findByAltText(/Grounded District/));
    expect(document.querySelector(".office-preview")).toHaveAttribute("data-renderer", "static");
    expect(screen.getByRole("heading", { name: "About Capital Canvas" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/privacy");
    fireEvent.click(screen.getByRole("link", { name: "Home" }));
    fireEvent.load(screen.getByRole("img", { name: /Home office above/ }));
    expect(screen.queryByRole("navigation", { name: "Legal" })).not.toBeInTheDocument();
  });
});

