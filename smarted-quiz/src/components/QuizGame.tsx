import { useState, useEffect } from "react";

interface QuizGameProps {
  question: {
    question: string;
    options: string[];
    currentIndex: number;
    timer: number;
    totalQuestions: number;
  };
  onSubmitAnswer: (answerIndex: number) => void;
  username: string;
}

export default function QuizGame({ question, onSubmitAnswer }: QuizGameProps) {
  const [localTimer, setLocalTimer] = useState(question.timer);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);

  // Reset state when question changes
  useEffect(() => {
    setLocalTimer(question.timer);
    setSelectedOption(null);
  }, [question.currentIndex]);

  // Countdown timer
  useEffect(() => {
    if (localTimer > 0) {
      const interval = setInterval(() => {
        setLocalTimer((prev) => Math.max(0, prev - 1));
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [localTimer]);

  const handleOptionClick = (index: number) => {
    if (selectedOption === null && localTimer > 0) {
      setSelectedOption(index);
      onSubmitAnswer(index);
    }
  };

  const timerPercentage = (localTimer / question.timer) * 100;
  const isWarning = localTimer <= 3;

  // Map options to colors (matching your design)
  const optionColors = ["how", "what", "which", "where"];

  return (
    <div className="quiz-screen">
      <div className="quiz-header">
        <div className="question-counter">
          {question.currentIndex + 1}/{question.totalQuestions}
        </div>
        <button className="help-icon-btn">?</button>
      </div>

      <div className="timer-section">
        <div className="timer-display">
          <div className={`timer-value ${isWarning ? "warning" : ""}`}>
            {localTimer}s
          </div>
          <div className="timer-label">Time Remaining</div>
        </div>
        <div className="timer-bar-container">
          <div
            className={`timer-bar-fill ${isWarning ? "warning" : ""}`}
            style={{ width: `${timerPercentage}%` }}
          />
        </div>
      </div>

      <div className="question-card">
        {/* Uncomment if you have question images */}
        {/* {question.image && (
          <img
            src={question.image}
            alt="Question"
            className="question-image"
          />
        )} */}
        <p className="question-text">{question.question}</p>
      </div>

      <div className="options-grid">
        {question.options.map((option, index) => (
          <button
            key={index}
            className={`option-button ${optionColors[index]} ${
              selectedOption === index ? "selected" : ""
            }`}
            onClick={() => handleOptionClick(index)}
            disabled={selectedOption !== null || localTimer === 0}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}
