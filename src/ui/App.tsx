import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { SoundEngine } from "../audio/soundEngine";
import {
  craftHandModifiers,
  createGame,
  devMutateCard,
  playCloneModifier,
  playSwapModifier,
  playValueOrSuitModifier,
  playWildModifier,
  useSpecialRedraw,
  useSpecialSnip,
} from "../engine/gameEngine";
import { getDailySeedLabel } from "../engine/rng";
import type { GameMode, GameState, MovePreview } from "../engine/types";
import {
  TabletopDirector,
  type CraftPreviewSnapshot,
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
import { AudioPopover } from "./AudioPopover";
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
  const [craftPreview, setCraftPreview] = useState<CraftPreviewSnapshot | null>(null);
  const [callouts, setCallouts] = useState<ScreenCallout[]>([]);
  const [activeModal, setActiveModal] = useState<ModalKind>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [audioOpen, setAudioOpen] = useState(false);
  const [isDevMode] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get("dev") === "true";
    } catch {
      return false;
    }
  });

  const updateMeta = useCallback((patch: Partial<PersistedMeta>) => {
    const nextMeta = { ...metaRef.current, ...patch };
    nextMeta.muted = nextMeta.musicMuted && nextMeta.sfxMuted;
    metaRef.current = nextMeta;
    setMeta(nextMeta);
    savePersistedMeta(nextMeta);
  }, []);

  const commitAction = useCallback(async (actionFn: (curr: GameState) => ReturnType<typeof playValueOrSuitModifier>) => {
    const curr = stateRef.current;
    const director = directorRef.current;
    if (!curr || !director || isAnimatingRef.current) return;

    const result = actionFn(curr);
    if (result.events.length === 0) return;

    const deltaCleared = result.state.runCardsCleared - curr.runCardsCleared;
    const deltaHands = result.state.runHandsMatched - curr.runHandsMatched;
    const deltaOrders = result.state.runOrdersCompleted - curr.runOrdersCompleted;

    stateRef.current = result.state;
    const nextMeta = mergeRunIntoMeta(
      metaRef.current,
      result.state,
      deltaCleared,
      deltaHands,
      false,
      deltaOrders,
    );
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

  // Re-measure HUD safe-area rects whenever scene changes (Welcome ↔ Game)
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      directorRef.current?.refreshFraming();
    });
    return () => cancelAnimationFrame(raf);
  }, [scene]);

  // Initialize SoundEngine & Three.js TabletopDirector once
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const initialMeta = metaRef.current;
    const sound = new SoundEngine({
      musicMuted: initialMeta.musicMuted,
      sfxMuted: initialMeta.sfxMuted,
      musicVolume: initialMeta.musicVolume,
      sfxVolume: initialMeta.sfxVolume,
    });
    soundRef.current = sound;

    const director = new TabletopDirector(host, sound, {
      onApplyModifier: (modIdx, boardIdx) => {
        commitAction((curr) => playValueOrSuitModifier(curr, modIdx, boardIdx));
      },
      onApplySwap: (modIdx, firstIdx, secondIdx) => {
        commitAction((curr) => playSwapModifier(curr, modIdx, firstIdx, secondIdx));
      },
      onApplyWild: (modIdx, boardIdx) => {
        commitAction((curr) => playWildModifier(curr, modIdx, boardIdx));
      },
      onApplyClone: (modIdx, sourceIdx, targetIdx) => {
        commitAction((curr) => playCloneModifier(curr, modIdx, sourceIdx, targetIdx));
      },
      onCraftTickets: (firstIdx, secondIdx) => {
        commitAction((curr) => craftHandModifiers(curr, firstIdx, secondIdx));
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
      onCraftHoverPreview: (craft) => setCraftPreview(craft),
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

  // Escape key closes modals, audio popover, history, or cancels active selection
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (audioOpen) {
          setAudioOpen(false);
        } else if (activeModal) {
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
  }, [activeModal, historyOpen, audioOpen]);

  const handleStartMode = useCallback((mode: GameMode) => {
    soundRef.current?.unlock();
    soundRef.current?.setGameMode(mode);
    soundRef.current?.playButtonClick();
    const seed = mode === "daily" ? getDailySeedLabel() : undefined;
    const fresh = createGame(mode, seed);
    stateRef.current = fresh;
    setGameState(fresh);
    setDisplayScore(0);
    setDisplayGauge(0);
    setActiveWave(0);
    setHistoryOpen(false);
    setActiveModal(null);
    setAudioOpen(false);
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
    const existing = loadActiveRun();
    if (!existing) return;
    soundRef.current?.unlock();
    soundRef.current?.setGameMode(existing.mode);
    soundRef.current?.playButtonClick();
    stateRef.current = existing;
    setGameState(existing);
    setDisplayScore(existing.score);
    setDisplayGauge(existing.specialGauge);
    setActiveWave(0);
    setHistoryOpen(false);
    setActiveModal(null);
    setAudioOpen(false);
    setScene("game");
    directorRef.current?.setWelcomeIdle(false);
    directorRef.current?.syncStateImmediate(existing);
  }, []);

  const handleQuitToMenu = useCallback(() => {
    if (isAnimatingRef.current) return;
    soundRef.current?.playCancel();
    soundRef.current?.setGameMode("normal");
    setScene("welcome");
    setHistoryOpen(false);
    setAudioOpen(false);
    setHoverPreview(null);
    setSelection(EMPTY_SELECTION);
    setSavedRun(loadActiveRun());
    directorRef.current?.setWelcomeIdle(true);
  }, []);

  const handleToggleAudioPopover = useCallback(() => {
    soundRef.current?.unlock();
    soundRef.current?.playButtonClick();
    setAudioOpen((prev) => !prev);
  }, []);

  const handleToggleMusic = useCallback(() => {
    const nextMuted = !metaRef.current.musicMuted;
    soundRef.current?.unlock();
    soundRef.current?.setMusicMuted(nextMuted);
    if (!nextMuted && metaRef.current.musicVolume <= 0.01) {
      soundRef.current?.setMusicVolume(0.45);
      updateMeta({ musicMuted: false, musicVolume: 0.45 });
    } else {
      updateMeta({ musicMuted: nextMuted });
    }
    soundRef.current?.playButtonClick();
  }, [updateMeta]);

  const handleToggleSfx = useCallback(() => {
    const nextMuted = !metaRef.current.sfxMuted;
    soundRef.current?.setSfxMuted(nextMuted);
    if (!nextMuted) {
      soundRef.current?.unlock();
      if (metaRef.current.sfxVolume <= 0.01) {
        soundRef.current?.setSfxVolume(0.85);
        updateMeta({ sfxMuted: false, sfxVolume: 0.85 });
      } else {
        updateMeta({ sfxMuted: false });
      }
      soundRef.current?.playButtonClick();
    } else {
      updateMeta({ sfxMuted: true });
    }
  }, [updateMeta]);

  const handleMusicVolume = useCallback(
    (vol: number) => {
      soundRef.current?.unlock();
      soundRef.current?.setMusicVolume(vol);
      soundRef.current?.setMusicMuted(vol <= 0.001);
      updateMeta({ musicVolume: vol, musicMuted: vol <= 0.001 });
    },
    [updateMeta],
  );

  const handleSfxVolume = useCallback(
    (vol: number) => {
      soundRef.current?.setSfxVolume(vol);
      soundRef.current?.setSfxMuted(vol <= 0.001);
      updateMeta({ sfxVolume: vol, sfxMuted: vol <= 0.001 });
    },
    [updateMeta],
  );

  const handleOpenModal = useCallback((m: Exclude<ModalKind, null>) => {
    soundRef.current?.unlock();
    soundRef.current?.playButtonClick();
    setAudioOpen(false);
    setActiveModal(m);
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
  const allMuted = meta.musicMuted && meta.sfxMuted;

  return (
    <div className="app-shell">
      <div ref={canvasHostRef} className="tabletop-canvas-host" />

      {scene === "welcome" && (
        <WelcomeOverlay
          meta={meta}
          savedRun={savedRun}
          allMuted={allMuted}
          onStartMode={handleStartMode}
          onResume={handleResume}
          onToggleAudioPopover={handleToggleAudioPopover}
          onOpenModal={handleOpenModal}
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
            allMuted={allMuted}
            selection={selection}
            hoverPreview={hoverPreview}
            craftPreview={craftPreview}
            historyOpen={historyOpen}
            onToggleHistory={() => {
              soundRef.current?.unlock();
              soundRef.current?.playButtonClick();
              setHistoryOpen((o) => !o);
            }}
            onToggleAudioPopover={handleToggleAudioPopover}
            onOpenModal={handleOpenModal}
            onQuitToMenu={handleQuitToMenu}
            onSetInteractionMode={handleSetInteractionMode}
            onCancelSelection={() => directorRef.current?.clearSelection()}
            onTriggerRedraw={handleTriggerRedraw}
            onCraftTickets={(a, b) => {
              soundRef.current?.unlock();
              commitAction((curr) => craftHandModifiers(curr, a, b));
            }}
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

      {audioOpen && (
        <AudioPopover
          musicMuted={meta.musicMuted}
          sfxMuted={meta.sfxMuted}
          musicVolume={meta.musicVolume}
          sfxVolume={meta.sfxVolume}
          placement={scene === "welcome" ? "welcome" : "top-right"}
          onToggleMusic={handleToggleMusic}
          onToggleSfx={handleToggleSfx}
          onMusicVolume={handleMusicVolume}
          onSfxVolume={handleSfxVolume}
          onClose={() => setAudioOpen(false)}
        />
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
