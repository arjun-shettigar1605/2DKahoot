export interface Player {
  id: string;
  username: string;
  isReady: boolean;
  score: number;
}

export interface QuizState {
  roomID: string | null;
  status: "LOBBY" | "STARTING" | "IN_GAME" | "SHOWING_RESULTS" | "RESULTS";
  players: Player[];
  currentQuestion?: {
    question: string;
    options: string[];
    currentIndex: number;
    timer: number;
    totalQuestions: number;
  };
}
