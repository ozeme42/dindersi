
import { getGameSettings } from "./actions";
import { GameSettingsClientPage } from "./client-page";

export default async function GameSettingsPage() {
  const gameSettings = await getGameSettings();
  return <GameSettingsClientPage initialSettings={gameSettings} />;
}
