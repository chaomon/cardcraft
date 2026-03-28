import "./style";
import { GameStoreProvider } from "./gameStore";
import { Stage } from "./stage";

export default () => (
  <GameStoreProvider>
    <Stage />
  </GameStoreProvider>
);
