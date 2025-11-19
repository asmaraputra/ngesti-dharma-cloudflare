export interface CaptchaChallenge {
  question: string;
  answer: number;
  id: string;
}

export function generateCaptcha(): CaptchaChallenge {
  const num1 = Math.floor(Math.random() * 50) + 1;
  const num2 = Math.floor(Math.random() * 50) + 1;
  const operators = ['+', '-', '*'] as const;
  const operator = operators[Math.floor(Math.random() * operators.length)];
  
  let answer: number;
  switch (operator) {
    case '+':
      answer = num1 + num2;
      break;
    case '-':
      answer = num1 - num2;
      break;
    case '*':
      answer = num1 * num2;
      break;
    default:
      answer = num1 + num2;
  }
  
  return {
    question: `${num1} ${operator} ${num2}`,
    answer,
    id: Math.random().toString(36).substr(2, 9),
  };
}

export function verifyCaptcha(userAnswer: string | number, correctAnswer: number): boolean {
  try {
    const answer = typeof userAnswer === 'string' ? parseInt(userAnswer, 10) : userAnswer;
    return !isNaN(answer) && answer === correctAnswer;
  } catch {
    return false;
  }
}
