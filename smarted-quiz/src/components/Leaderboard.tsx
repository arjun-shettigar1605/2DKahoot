import type { Player } from "../types/quiz";

interface LeaderboardProps {
  players: Player[];
}

export default function Leaderboard({ players }: LeaderboardProps) {
  // Sort players by score
  const sortedPlayers = [...players].sort((a, b) => b.score - a.score);

  // Top 3 for podium
  const topThree = sortedPlayers.slice(0, 3);
  const others = sortedPlayers.slice(3);

  const getRankClass = (index: number) => {
    if (index === 0) return "first";
    if (index === 1) return "second";
    if (index === 2) return "third";
    return "";
  };

  const getRankBadgeClass = (index: number) => {
    if (index === 1) return "silver";
    if (index === 2) return "bronze";
    return "";
  };

  return (
    <div className="leaderboard-screen">
      <div className="leaderboard-header">
        <h1 className="leaderboard-title">🏆 Leaderboard</h1>
        <p className="leaderboard-subtitle">
          You are doing better than 50% of players!
        </p>
      </div>

      {topThree.length > 0 && (
        <div className="podium-section">
          {topThree.map((player, index) => (
            <div key={player.id} className="podium-place">
              <div className="podium-avatar-wrapper">
                <div
                  className={`podium-rank-badge ${getRankBadgeClass(index)}`}
                >
                  #{index + 1}
                </div>
                <div className={`podium-avatar ${getRankClass(index)}`}>
                  {player.username.charAt(0).toUpperCase()}
                </div>
              </div>
              <div className="podium-name">{player.username}</div>
              <div className="podium-score">{player.score} pts</div>
              <div className={`podium-stand ${getRankClass(index)}`} />
            </div>
          ))}
        </div>
      )}

      {others.length > 0 && (
        <div className="other-players-list">
          {others.map((player, index) => (
            <div
              key={player.id}
              className="leaderboard-player-card"
              style={{ animationDelay: `${index * 0.1}s` }}
            >
              <div className="player-rank">#{index + 4}</div>
              <div className="leaderboard-player-avatar">
                {player.username.charAt(0).toUpperCase()}
              </div>
              <div className="leaderboard-player-info">
                <div className="leaderboard-player-name">{player.username}</div>
              </div>
              <div className="leaderboard-player-score">{player.score} pts</div>
            </div>
          ))}
        </div>
      )}

      <button
        className="play-again-btn"
        onClick={() => window.location.reload()}
      >
        Play Again
      </button>
    </div>
  );
}
