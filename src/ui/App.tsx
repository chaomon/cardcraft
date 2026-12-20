import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { SoundEngine } from "../audio/soundEngine";
import {
  createGame,
  devMutateCard,
  playSwapModifier,
  playValueOrSuitModifier,
  useSpecialRedraw,
  useSpecialSnip,
} from "../engine/gameEngine";
import { getDailySeedLabel } from "../engine/rng";
import type { GameMode, GameState, MovePreview } from "../engine/types";
import {
  TabletopDirector,
  type InteractionMode,
  type ScreenCallout,
  type SelectionSnapshot,
} from "../scene/TabletopDirector";
import {
  getBestScoreForMode,
  loadActiveRun,
  loadPersistedMeta,
  mergeRunIntoMeta,
  saveActiveRun,
  savePersistedMeta,
  type PersistedMeta,
} from "../state/persistence";
import { FloatingCallouts } from "./FloatingCallouts";
import { HudOverlay } from "./HudOverlay";
import { ChangelogModal, GameOverModal, HowToPlayModal, StatsModal } from "./Modals";
import { WelcomeOverlay } from "./WelcomeOverlay";

type ModalKind = "stats" | "help" | "changelog" | null;

const EMPTY_SELECTION: SelectionSnapshot = {
  selectedModifierIndex: null,
  swapFirstIndex: null,
  isDragging: false,
  interactionMode: "normal",
};

export const App = () => {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const directorRef = useRef<TabletopDirector | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  const stateRef = useRef<GameState | null>(null);
  const metaRef = useRef<PersistedMeta>(loadPersistedMeta());
  const isAnimatingRef = useRef(false);

  const [meta, setMeta] = useState<PersistedMeta>(() => metaRef.current);
  const [savedRun, setSavedRun] = useState<GameState | null>(() => loadActiveRun());
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [scene, setScene] = useState<"welcome" | "game">("welcome");
  const [displayScore, setDisplayScore] = useState(0);
  const [displayGauge, setDisplayGauge] = useState(0);
  const [activeWave, setActiveWave] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const [selection, setSelection] = useState<SelectionSnapshot>(EMPTY_SELECTION);
  const [hoverPreview, setHoverPreview] = useState<MovePreview | null>(null);
  const [callouts, setCallouts] = useState<ScreenCallout[]>([]);
  const [activeModal, setActiveModal] = useState<ModalKind>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [isDevMode] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get("dev") === "true";
    } catch {
      return false;
    }
  });

  const commitAction = useCallback(async (actionFn: (curr: GameState) => ReturnType<typeof playValueOrSuitModifier>) => {
    const curr = stateRef.current;
    const director = directorRef.current;
    if (!curr || !director || isAnimatingRef.current) return;

    const result = actionFn(curr);
    if (result.events.length === 0) return;

    const deltaCleared = result.state.runCardsCleared - curr.runCardsCleared;
    const deltaHands = result.state.runHandsMatched - curr.runHandsMatched;

    stateRef.current = result.state;
    const nextMeta = mergeRunIntoMeta(metaRef.current, result.state, deltaCleared, deltaHands, false);
    metaRef.current = nextMeta;
    setMeta(nextMeta);
    savePersistedMeta(nextMeta);

    if (result.state.isGameOver) {
      saveActiveRun(null);
      setSavedRun(null);
    } else {
      saveActiveRun(result.state);
      setSavedRun(result.state);
    }

    await director.playEvents(result.events, result.state);

    setGameState(result.state);
    setDisplayScore(result.state.score);
    setDisplayGauge(result.state.specialGauge);
    setActiveWave(0);
  }, []);

  // Initialize SoundEngine & Three.js TabletopDirector once
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const sound = new SoundEngine(metaRef.current.muted);
    soundRef.current = sound;

    const director = new TabletopDirector(host, sound, {
      onApplyModifier: (modIdx, boardIdx) => {
        commitAction((curr) => playValueOrSuitModifier(curr, modIdx, boardIdx));
      },
      onApplySwap: (modIdx, firstIdx, secondIdx) => {
        commitAction((curr) => playSwapModifier(curr, modIdx, firstIdx, secondIdx));
      },
      onSnipCard: (boardIdx) => {
        commitAction((curr) => useSpecialSnip(curr, boardIdx));
      },
      onDevMutateCard: (boardIdx, prop, delta) => {
        const curr = stateRef.current;
        if (!curr || isAnimatingRef.current) return;
        const res = devMutateCard(curr, boardIdx, prop, delta);
        stateRef.current = res.state;
        setGameState(res.state);
        saveActiveRun(res.state);
        director.syncStateImmediate(res.state);
      },
      onSelectionChange: (sel) => setSelection(sel),
      onHoverPreview: (preview) => setHoverPreview(preview),
      onAnimationChange: (animating) => {
        isAnimatingRef.current = animating;
        setIsAnimating(animating);
      },
      onWaveProgress: (score, gauge, wave) => {
        setDisplayScore(score);
        setDisplayGauge(gauge);
        setActiveWave(wave);
      },
      onCallout: (callout) => {
        setCallouts((prev) => [...prev, callout]);
        window.setTimeout(() => {
          setCallouts((prev) => prev.filter((c) => c.id !== callout.id));
        }, 1250);
      },
    });
    director.setDevMode(isDevMode);
    directorRef.current = director;

    // Show a lively background tabletop on the Welcome screen
    const showcase = loadActiveRun() ?? createGame("normal", "welcome-showcase");
    director.setWelcomeIdle(true);
    director.syncStateImmediate(showcase);

    return () => {
      director.dispose();
      sound.dispose();
      directorRef.current = null;
      soundRef.current = null;
    };
  }, [commitAction, isDevMode]);

  // Escape key closes modals or cancels selection/snip
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (activeModal) {
          setActiveModal(null);
        } else if (historyOpen) {
          setHistoryOpen(false);
        } else {
          directorRef.current?.clearSelection();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeModal, historyOpen]);

  const handleStartMode = useCallback((mode: GameMode) => {
    soundRef.current?.unlock();
    soundRef.current?.playSelect();
    const seed = mode === "daily" ? getDailySeedLabel() : undefined;
    const fresh = createGame(mode, seed);
    stateRef.current = fresh;
    setGameState(fresh);
    setDisplayScore(0);
    setDisplayGauge(0);
    setActiveWave(0);
    setHistoryOpen(false);
    setActiveModal(null);
    setScene("game");

    const nextMeta = mergeRunIntoMeta(metaRef.current, fresh, 0, 0, true);
    metaRef.current = nextMeta;
    setMeta(nextMeta);
    savePersistedMeta(nextMeta);
    saveActiveRun(fresh);
    setSavedRun(fresh);

    directorRef.current?.setWelcomeIdle(false);
    directorRef.current?.syncStateImmediate(fresh);
  }, []);

  const handleResume = useCallback(() => {
    soundRef.current?.unlock();
    soundRef.current?.playSelect();
    const existing = loadActiveRun();
    if (!existing) return;
    stateRef.current = existing;
    setGameState(existing);
    setDisplayScore(existing.score);
    setDisplayGauge(existing.specialGauge);
    setActiveWave(0);
    setHistoryOpen(false);
    setActiveModal(null);
    setScene("game");
    directorRef.current?.setWelcomeIdle(false);
    directorRef.current?.syncStateImmediate(existing);
  }, []);

  const handleQuitToMenu = useCallback(() => {
    if (isAnimatingRef.current) return;
    soundRef.current?.playCancel();
    setScene("welcome");
    setHistoryOpen(false);
    setHoverPreview(null);
    setSelection(EMPTY_SELECTION);
    setSavedRun(loadActiveRun());
    directorRef.current?.setWelcomeIdle(true);
  }, []);

  const handleToggleMute = useCallback(() => {
    const nextMuted = !metaRef.current.muted;
    soundRef.current?.setMuted(nextMuted);
    if (!nextMuted) soundRef.current?.playSelect();
    const nextMeta = { ...metaRef.current, muted: nextMuted };
    metaRef.current = nextMeta;
    setMeta(nextMeta);
    savePersistedMeta(nextMeta);
  }, []);

  const handleSetInteractionMode = useCallback((mode: InteractionMode) => {
    soundRef.current?.unlock();
    if (mode === "snip") soundRef.current?.playSelect();
    else soundRef.current?.playCancel();
    directorRef.current?.setInteractionMode(mode);
  }, []);

  const handleTriggerRedraw = useCallback(() => {
    soundRef.current?.unlock();
    commitAction((curr) => useSpecialRedraw(curr));
  }, [commitAction]);

  const bestScore = gameState
    ? getBestScoreForMode(meta, gameState.mode, gameState.seedLabel)
    : 0;
  const isNewBest = Boolean(
    gameState && gameState.isGameOver && gameState.score > 0 && gameState.score >= bestScore,
  );

  return (
    <div className="app-shell">
      <div ref={canvasHostRef} className="tabletop-canvas-host" />

      {scene === "welcome" && (
        <WelcomeOverlay
          meta={meta}
          savedRun={savedRun}
          muted={meta.muted}
          onStartMode={handleStartMode}
          onResume={handleResume}
          onToggleMute={handleToggleMute}
          onOpenModal={(m) => setActiveModal(m)}
        />
      )}

      {scene === "game" && gameState && (
        <>
          <HudOverlay
            state={gameState}
            displayScore={displayScore}
            displayGauge={displayGauge}
            bestScore={bestScore}
            activeWave={activeWave}
            isAnimating={isAnimating}
            isDevMode={isDevMode}
            muted={meta.muted}
            selection={selection}
            hoverPreview={hoverPreview}
            historyOpen={historyOpen}
            onToggleHistory={() => setHistoryOpen((o) => !o)}
            onToggleMute={handleToggleMute}
            onOpenModal={(m) => setActiveModal(m)}
            onQuitToMenu={handleQuitToMenu}
            onSetInteractionMode={handleSetInteractionMode}
            onCancelSelection={() => directorRef.current?.clearSelection()}
            onTriggerRedraw={handleTriggerRedraw}
          />
          <FloatingCallouts callouts={callouts} />
          {gameState.isGameOver && !isAnimating && (
            <GameOverModal
              state={gameState}
              isNewBest={isNewBest}
              onPlayAgain={() => handleStartMode(gameState.mode)}
              onMainMenu={handleQuitToMenu}
            />
          )}
        </>
      )}

      {activeModal === "help" && (
        <HowToPlayModal mode={gameState?.mode ?? "normal"} onClose={() => setActiveModal(null)} />
      )}
      {activeModal === "stats" && (
        <StatsModal meta={meta} onClose={() => setActiveModal(null)} />
      )}
      {activeModal === "changelog" && (
        <ChangelogModal onClose={() => setActiveModal(null)} />
      )}
    </div>
  );
};
