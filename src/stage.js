import { Game } from "./game.js";
import { Welcome } from "./welcome.js";
import { useGameState } from "./gameStore.js";

const sceneComponents = {
  initial: Welcome,
  game: Game,
};

export const Stage = () => {
  const gameState = useGameState();
  const SceneComponent = sceneComponents[gameState.scene];
  return <SceneComponent />;
};
