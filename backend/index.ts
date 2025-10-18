import Bun from "bun";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

interface Vote {
  questionId: string;
  answerId: number;
  userId: string;
}

interface Question {
  id: string;
  text: string;
  answers: string[];
  correctAnswer?: number;
}

interface VoteResults {
  questionId: string;
  results: number[];
  totalVotes: number;
  correctAnswer?: number;
  showCorrectAnswer?: boolean;
}

let currentQuestion: Question = {
  id: "1",
  text: "What is your favorite color?",
  answers: ["Red", "Blue", "Green", "Yellow"]
};

let questionTimer: NodeJS.Timeout | null = null;
let lastQuestionTime = Date.now(); // Initialize with current time
const questionQueue: Question[] = [];
let isGeneratingQuestion = false;
let isBroadcastingQuestion = false;

const votes: Map<string, Vote> = new Map();
const connectedClients: Set<any> = new Set();
let showCorrectAnswer = false;

async function generateMathQuestion(): Promise<Question> {
  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-5-nano",
      messages: [
        {
          role: "system",
          content: `You are an expert math teacher. Generate a mathematical question with 4 multiple choice answers.

IMPORTANT RULES:
1. The question must be appropriate for high school level (algebra, geometry, or basic calculus)
2. The correct answer must be mathematically accurate
3. Wrong answers should be plausible but clearly incorrect
4. Use LaTeX format for math: $ for inline math, $$ for display math
5. Double-check your calculations before providing the correct answer index

Format your response as JSON with this EXACT structure:
{
  "question": "The math question in LaTeX format",
  "answers": ["Answer A", "Answer B", "Answer C", "Answer D"],
  "correct": 0
}

Where "correct" is the index (0-3) of the correct answer.

Examples of good questions:
- "What is the derivative of $x^2$?" with answers ["$x$", "$2x$", "$x^2$", "$2$"] and correct=1
- "Solve for $x$: $2x + 3 = 7$" with answers ["$x = 1$", "$x = 2$", "$x = 3$", "$x = 4$"] and correct=1

Make sure to verify your answer is correct before responding.`
        },
        {
          role: "user",
          content: "Generate a new math question with 4 multiple choice answers. Make sure the correct answer is accurate."
        }
      ]
    });

    const response = completion.choices[0]?.message?.content;
    if (!response) {
      throw new Error("No response from OpenAI");
    }

    // Clean the response to extract JSON
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("No JSON found in response");
    }

    const parsed = JSON.parse(jsonMatch[0]);
    
    // Validate the response
    if (!parsed.question || !parsed.answers || parsed.answers.length !== 4 || 
        typeof parsed.correct !== 'number' || parsed.correct < 0 || parsed.correct > 3) {
      throw new Error("Invalid response format");
    }
    
    console.log(`Generated question: ${parsed.question}`);
    console.log(`Answers: ${parsed.answers.join(', ')}`);
    console.log(`Correct answer index: ${parsed.correct}`);
    
    return {
      id: `math_${Date.now()}`,
      text: parsed.question,
      answers: parsed.answers,
      correctAnswer: parsed.correct
    };
  } catch (error) {
    console.error("Error generating math question:", error);
    // Fallback question
    return {
      id: `fallback_${Date.now()}`,
      text: "What is $2 + 2$?",
      answers: ["3", "4", "5", "6"],
      correctAnswer: 1
    };
  }
}

function calculateResults(): VoteResults {
  const results = [0, 0, 0, 0];
  let totalVotes = 0;

  votes.forEach(vote => {
    if (vote.questionId === currentQuestion.id && vote.answerId >= 0 && vote.answerId < 4) {
      results[vote.answerId] = (results[vote.answerId] || 0) + 1;
      totalVotes++;
    }
  });

  return {
    questionId: currentQuestion.id,
    results,
    totalVotes,
    correctAnswer: showCorrectAnswer ? currentQuestion.correctAnswer : undefined,
    showCorrectAnswer
  };
}

function broadcastResults() {
  const results = calculateResults();
  const message = JSON.stringify({
    type: "results",
    data: results
  });

  connectedClients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}

function broadcastQuestion() {
  const message = JSON.stringify({
    type: "question",
    data: currentQuestion
  });

  connectedClients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}

async function generateQuestionInBackground() {
  if (isGeneratingQuestion) {
    console.log("Already generating a question in background, skipping...");
    return;
  }
  
  isGeneratingQuestion = true;
  try {
    const newQuestion = await generateMathQuestion();
    questionQueue.push(newQuestion);
    console.log(`Question pre-generated and added to queue. Queue size: ${questionQueue.length}`);
    
    // Keep generating if queue is getting low, but with a delay
    if (questionQueue.length < 2) {
      setTimeout(() => {
        if (!isGeneratingQuestion) {
          generateQuestionInBackground();
        }
      }, 3000);
    }
  } catch (error) {
    console.error("Error pre-generating question:", error);
  } finally {
    isGeneratingQuestion = false;
  }
}

async function getNextQuestion(): Promise<Question> {
  // If we have questions in queue, use the first one
  if (questionQueue.length > 0) {
    const question = questionQueue.shift()!;
    console.log(`Using pre-generated question. Queue size: ${questionQueue.length}`);
    return question;
  }
  
  // Otherwise generate one immediately
  console.log("No pre-generated questions available, generating immediately...");
  return await generateMathQuestion();
}

async function generateAndBroadcastNewQuestion() {
  const now = Date.now();
  
  // Check if enough time has passed since last question (with 100ms tolerance)
  const timeSinceLastQuestion = now - lastQuestionTime;
  if (timeSinceLastQuestion < 9900) { // 9.9 seconds instead of 10 to account for small delays
    console.log(`Not enough time passed. Last question: ${lastQuestionTime}, Now: ${now}, Diff: ${timeSinceLastQuestion}ms (need 9900ms)`);
    return;
  }
  
  // Prevent multiple simultaneous broadcasts
  if (isBroadcastingQuestion) {
    console.log("Already broadcasting a question, skipping...");
    return;
  }
  
  isBroadcastingQuestion = true;
  try {
    const newQuestion = await getNextQuestion();
    currentQuestion = newQuestion;
    votes.clear();
    showCorrectAnswer = false;
    lastQuestionTime = now;
    
    broadcastQuestion();
    broadcastResults();
    console.log(`New question broadcasted at ${now} (${timeSinceLastQuestion}ms since last): ${newQuestion.text}`);
    
    // Pre-generate next question in background (but not immediately)
    setTimeout(() => generateQuestionInBackground(), 2000);
  } catch (error) {
    console.error("Error generating new question:", error);
  } finally {
    isBroadcastingQuestion = false;
  }
}

function startQuestionTimer() {
  if (questionTimer) {
    clearInterval(questionTimer);
  }
  
  // Pre-generate initial questions
  generateQuestionInBackground();
  generateQuestionInBackground();
  
  // Use setTimeout recursively instead of setInterval for more precise timing
  const scheduleNextQuestion = () => {
    questionTimer = setTimeout(async () => {
      await generateAndBroadcastNewQuestion();
      scheduleNextQuestion(); // Schedule the next one
    }, 10000); // 10 seconds
  };
  
  scheduleNextQuestion();
  
  console.log("Question timer started - new questions every 10 seconds");
  console.log("Pre-generating questions in background...");
}

const server = Bun.serve({
    port: 3001,
    async fetch(req, server) {
      const success = server.upgrade(req);
      if (success) {
        return undefined;
      }

      const url = new URL(req.url);
      
      // Handle CORS preflight requests
      if (req.method === "OPTIONS") {
        return new Response(null, {
          status: 200,
          headers: {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type, Authorization",
          },
        });
      }
      
  
      return new Response("MathArena Server", {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization",
        }
      });
    },
    websocket: {
      open(ws) {
        console.log("Client connected");
        connectedClients.add(ws);
        
        ws.send(JSON.stringify({
          type: "question",
          data: currentQuestion
        }));
        
        const results = calculateResults();
        ws.send(JSON.stringify({
          type: "results",
          data: results
        }));
      },
      
      close(ws) {
        console.log("Client disconnected");
        connectedClients.delete(ws);
      },
      
      async message(ws, message) {
        try {
          const data = JSON.parse(message.toString());
          
          if (data.type === "vote") {
            const vote: Vote = {
              questionId: data.questionId,
              answerId: data.answerId,
              userId: data.userId || `user_${Date.now()}_${Math.random()}`
            };
            
            votes.set(vote.userId, vote);
            
            console.log(`Vote received: ${vote.userId} voted for ${vote.answerId}`);
            
            // Show correct answer after first vote
            showCorrectAnswer = true;
            broadcastResults();
          }
        } catch (error) {
          console.error("Error processing message:", error);
        }
      },
    },
  });
  
  console.log(`Vote server listening on ${server.hostname}:${server.port}`);
  
  // Start the question timer
  startQuestionTimer();
  