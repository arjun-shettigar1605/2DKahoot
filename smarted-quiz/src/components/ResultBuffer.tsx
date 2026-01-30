import { useState, useEffect } from "react";
import type { Player } from "../types/quiz";

interface ResultBufferProps {
  players: Player[];
  currentUsername: string;
  onToggleReady: () => void;
  currentQuestion?: {
    currentIndex: number;
  };
  answerFeedback?: {
    // NEW PROP
    isCorrect: boolean;
    correctAnswerIndex: number;
    selectedAnswerIndex: number;
    points: number;
  } | null;
}

export default function ResultBuffer({
  players,
  currentUsername,
  onToggleReady,
  currentQuestion,
  answerFeedback,
}: ResultBufferProps) {
  const currentPlayer = players.find((p) => p.username === currentUsername);
  const isReady = currentPlayer?.isReady || false;
  // Use the feedback directly if available, otherwise fall back to score tracking
  const wasCorrect = answerFeedback ? answerFeedback.isCorrect : false;

  // Sort players by score
  const sortedPlayers = [...players].sort((a, b) => b.score - a.score);
  
  return (
    <div className="result-buffer-screen">
      <div
        className={`result-feedback ${wasCorrect ? "correct" : "incorrect"}`}
      >
        <div className="result-title">
          {wasCorrect ? "Correct! ✅" : "Incorrect! ❌"}
        </div>
        <div className="result-subtitle">
          {wasCorrect ? "Great job!" : "Better luck next time"}
        </div>
        {wasCorrect && <div className="result-points">+100 pts</div>}
        {!wasCorrect && answerFeedback && (
          <div className="correct-answer-hint">
            Correct answer was option {answerFeedback.correctAnswerIndex + 1}
          </div>
        )}
      </div>

      {/* Rest of the component remains the same */}
      <div className="mini-leaderboard">
        <div className="mini-leaderboard-title">Current Standings</div>
        {sortedPlayers.map((player) => (
          <div
            key={player.id}
            className={`mini-player-item ${
              player.username === currentUsername ? "current-user" : ""
            }`}
          >
            <div className="mini-player-name">
              {player.username}
              {player.isReady && <span className="ready-indicator">✓</span>}
            </div>
            <div className="mini-player-score">{player.score} pts</div>
          </div>
        ))}
      </div>

      <button
        className="next-question-btn"
        onClick={onToggleReady}
        disabled={isReady}
      >
        {isReady ? "Waiting for others..." : "Next Question Ready?"}
      </button>
    </div>
  );
}
