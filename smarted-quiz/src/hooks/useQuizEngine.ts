import { useEffect, useState } from "react";
import { io, Socket } from "socket.io-client";
import type { QuizState } from "../types/quiz";

const SOCKET_URL = "http://192.168.0.103:5000";

export const useQuizEngine = (subject: string, username: string) => {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [gameState, setGameState] = useState<QuizState>({
    roomID: subject,
    status: "LOBBY",
    players: [],
  });
  const [answerFeedback, setAnswerFeedback] = useState<{
    isCorrect: boolean;
    correctAnswerIndex: number;
    selectedAnswerIndex: number;
    points: number;
  } | null>(null);


  useEffect(() => {
    if (!subject || !username) return;

    console.log("Connecting to socket at:", SOCKET_URL);
    const newSocket = io(SOCKET_URL);
    setSocket(newSocket);

    newSocket.on("connect", () => {
      console.log("Socket connected:", newSocket.id);
      setConnected(true);
    });

    newSocket.on("connect_error", (error) => {
      console.error("Connection error:", error);
      setConnected(false);
    });

    newSocket.on("disconnect", () => {
      console.log("Socket disconnected");
      setConnected(false);
    });

    newSocket.emit("join_room", { subject, username });
    console.log("Emitted join_room with:", { subject, username });

    newSocket.on("state_update", (newState: QuizState) => {
      console.log("Received state_update:", newState);
      setGameState(newState);
    });

    newSocket.on("lobby_update", (stats: Record<string, number>) => {
      console.log("Received lobby_update:", stats);
    });

    newSocket.on(
      "answer_feedback",
      (feedback: {
        isCorrect: boolean;
        correctAnswerIndex: number;
        selectedAnswerIndex: number;
        points: number;
      }) => {
        console.log("Received answer feedback:", feedback);
        // Store this feedback to use in ResultBuffer
        setAnswerFeedback(feedback);
      },
    );


    return () => {
      console.log("Cleaning up socket");
      newSocket.close();
    };
  }, [subject, username]);

  const toggleReady = () => {
    socket?.emit("toggle_ready", { subject });
  };

  const submitAnswer = (answerIndex: number) => {
    socket?.emit("submit_answer", { subject, answerIndex });
  };

  return { gameState, toggleReady, submitAnswer, answerFeedback };
};
