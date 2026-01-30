import { useState, useEffect } from "react";
import type { Player } from "../types/quiz";

interface WaitingRoomProps {
  subject: string;
  username: string;
  players: Player[];
  onToggleReady: () => void;
  isStarting: boolean;
}

export default function WaitingRoom({
  subject,
  username,
  players,
  onToggleReady,
  isStarting,
}: WaitingRoomProps) {
  const [countdown, setCountdown] = useState(3);
  const currentPlayer = players.find((p) => p.username === username);
  const isCurrentPlayerReady = currentPlayer?.isReady || false;

  useEffect(() => {
    if (isStarting) {
      setCountdown(3);
      const interval = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(interval);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [isStarting]);

  return (
    <div className="waiting-room">
      <div className="waiting-header">
        <h1 className="room-title">{subject} Room</h1>
      </div>

      {isStarting ? (
        <div className="starting-countdown">
          <div className="countdown-text">Game Starting In</div>
          <div className="countdown-number">{countdown}</div>
        </div>
      ) : (
        <div className="waiting-status">
          <div className="status-text">Waiting for players to get ready...</div>
          <div className="waiting-message">
            {players.filter((p) => p.isReady).length}/{players.length} players
            ready
          </div>
        </div>
      )}

      <h3 className="players-section-title">
        <span>👥</span>
        <span>Connected Students</span>
      </h3>

      <div className="player-list">
        {players.map((player) => (
          <div
            key={player.id}
            className={`player-card ${player.isReady ? "ready" : ""}`}
          >
            <div className="player-info-wrapper">
              <div className="player-avatar">
                {player.username.charAt(0).toUpperCase()}
              </div>
              <div className="player-name">{player.username}</div>
            </div>
            <div
              className={`player-status ${player.isReady ? "ready" : "waiting"}`}
            >
              {player.isReady ? (
                <>
                  <span>✓</span>
                  <span>Ready</span>
                </>
              ) : (
                <>
                  <span>⏳</span>
                  <span>Waiting</span>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      <button
        className={`ready-toggle-btn ${isCurrentPlayerReady ? "ready" : ""}`}
        onClick={onToggleReady}
        disabled={isStarting}
      >
        {isCurrentPlayerReady
          ? "✓ Ready - Waiting for others..."
          : "I am Ready!"}
      </button>
    </div>
  );
}
