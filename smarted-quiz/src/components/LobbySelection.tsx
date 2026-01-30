import { useState, useEffect } from "react";
import { io } from "socket.io-client";

// IMPORTANT: Ensure this matches your backend URL
const SOCKET_URL = "http://192.168.0.103:5000";

interface LobbySelectionProps {
  onJoinRoom: (subject: string, username: string) => void;
}

const initialSubjects = [
  {
    id: "Biology",
    name: "Biology",
    description: "Challenge your knowledge of Life",
    icon: "🧬",
    color: "biology",
    players: 0, // Starts at 0, updates real-time
    maxPlayers: 20,
  },
  {
    id: "Chemistry",
    name: "Chemistry",
    description: "Challenge your knowledge of Matter",
    icon: "⚗️",
    color: "chemistry",
    players: 0,
    maxPlayers: 15,
  },
  {
    id: "Math",
    name: "Math",
    description: "Challenge your knowledge of Numbers",
    icon: "📐",
    color: "math",
    players: 0,
    maxPlayers: 25,
  },
];

export default function LobbySelection({ onJoinRoom }: LobbySelectionProps) {
  const [username, setUsername] = useState("");
  const [subjects, setSubjects] = useState(initialSubjects);

  // --- Real-time Lobby Stats Connection ---
  useEffect(() => {
    // 1. Connect to socket purely for lobby stats
    const socket = io(SOCKET_URL);

    // 2. Listen for 'lobby_update' from backend
    socket.on("lobby_update", (stats: Record<string, number>) => {
      setSubjects((prevSubjects) =>
        prevSubjects.map((sub) => ({
          ...sub,
          // If backend sends a count for this subject, use it, otherwise 0
          players: stats[sub.id] || 0,
        })),
      );
    });

    // 3. Cleanup on unmount
    return () => {
      socket.disconnect();
    };
  }, []);

  const handleJoinRoom = (
    subjectId: string,
    currentPlayers: number,
    maxPlayers: number,
  ) => {
    if (!username.trim()) return;

    if (currentPlayers >= maxPlayers) {
      alert("Room is full! Please try another one.");
      return;
    }

    onJoinRoom(subjectId, username.trim());
  };

  return (
    <div className="lobby-selection">
      <div className="lobby-header">
        <h1 className="lobby-title">VR Lounge</h1>
        <p className="lobby-subtitle">Jump into immersive learning games</p>
      </div>

      <div className="vr-campus-card">
        <div className="vr-icon">🎮</div>
        <h2 className="vr-campus-title">Virtual Campus Lobby</h2>
        <p className="vr-campus-subtitle">
          Choose a subject room and get ready to play!
        </p>
      </div>

      <div className="username-input-wrapper">
        <input
          type="text"
          className="username-input"
          placeholder="Enter your name"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          maxLength={20}
        />
      </div>

      <div className="subject-rooms-list">
        {subjects.map((subject) => (
          <div key={subject.id} className="subject-room-card">
            <div className={`subject-icon ${subject.color}`}>
              {subject.icon}
            </div>
            <div className="subject-info">
              <div className="subject-name">{subject.name}</div>
              {/* <div className="subject-subtitle">{subject.subtitle}</div> */}
              <div className="subject-description">{subject.description}</div>
            </div>
            <div className="subject-meta">
              <div className="player-count">
                <span>👥</span>
                <span>
                  {subject.players}/{subject.maxPlayers}
                </span>
              </div>
              <button
                className="join-btn"
                onClick={() =>
                  handleJoinRoom(
                    subject.id,
                    subject.players,
                    subject.maxPlayers,
                  )
                }
                disabled={
                  !username.trim() || subject.players >= subject.maxPlayers
                }
              >
                <span>▶</span>
                <span>Join</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
