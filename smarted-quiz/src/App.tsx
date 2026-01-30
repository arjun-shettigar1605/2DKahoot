import { useState } from "react";
import LobbySelection from "./components/LobbySelection";
import WaitingRoom from "./components/WaitingRoom";
import QuizGame from "./components/QuizGame";
import ResultBuffer from "./components/ResultBuffer";
import Leaderboard from "./components/Leaderboard";
import { useQuizEngine } from "./hooks/useQuizEngine";
import "./App.css";

type Screen =
  | "LOBBY_SELECTION"
  | "WAITING_ROOM"
  | "QUIZ"
  | "RESULT_BUFFER"
  | "LEADERBOARD";

function App() {
  const [setup, setSetup] = useState({
    subject: "",
    username: "",
    submitted: false,
  });

  const { gameState, toggleReady, submitAnswer, answerFeedback } = useQuizEngine(
    setup.submitted ? setup.subject : "",
    setup.submitted ? setup.username : "",
  );

  const handleJoinRoom = (subject: string, username: string) => {
    setSetup({ subject, username, submitted: true });
  };

  // Determine current screen based on game state
  const getCurrentScreen = (): Screen => {
    if (!setup.submitted) return "LOBBY_SELECTION";

    switch (gameState.status) {
      case "LOBBY":
      case "STARTING":
        return "WAITING_ROOM";
      case "IN_GAME":
        return "QUIZ";
      case "SHOWING_RESULTS":
        return "RESULT_BUFFER";
      case "RESULTS":
        return "LEADERBOARD";
      default:
        return "LOBBY_SELECTION";
    }
  };

  const currentScreen = getCurrentScreen();

  return (
    <div className="app-container">
      {currentScreen === "LOBBY_SELECTION" && (
        <LobbySelection onJoinRoom={handleJoinRoom} />
      )}

      {currentScreen === "WAITING_ROOM" && (
        <WaitingRoom
          subject={setup.subject}
          username={setup.username}
          players={gameState.players}
          onToggleReady={toggleReady}
          isStarting={gameState.status === "STARTING"}
        />
      )}

      {currentScreen === "QUIZ" && gameState.currentQuestion && (
        <QuizGame
          question={gameState.currentQuestion}
          onSubmitAnswer={submitAnswer}
          username={setup.username}
        />
      )}

      {currentScreen === "RESULT_BUFFER" && (
        <ResultBuffer
          players={gameState.players}
          currentUsername={setup.username}
          onToggleReady={toggleReady}
          currentQuestion={gameState.currentQuestion}
          answerFeedback={answerFeedback}
        />
      )}

      {currentScreen === "LEADERBOARD" && (
        <Leaderboard players={gameState.players} />
      )}
    </div>
  );
}

export default App;
