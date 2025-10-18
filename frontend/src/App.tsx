import { useState, useEffect, useRef } from 'react'
import 'katex/dist/katex.min.css'
import { InlineMath, BlockMath } from 'react-katex'

interface Question {
  id: string;
  text: string;
  answers: string[];
}

interface VoteResults {
  questionId: string;
  results: number[];
  totalVotes: number;
  correctAnswer?: number;
  showCorrectAnswer?: boolean;
}

function App() {
  const [question, setQuestion] = useState<Question | null>(null);
  const [results, setResults] = useState<VoteResults | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isNewQuestion, setIsNewQuestion] = useState(false);
  const [userId] = useState(() => `user_${Date.now()}_${Math.random()}`);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const ws = new WebSocket('ws://localhost:3001');
    wsRef.current = ws;

    ws.onopen = () => {
      setIsConnected(true);
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        
        if (message.type === 'question') {
          setQuestion(message.data);
          setSelectedAnswer(null);
          setIsNewQuestion(true);
          setTimeout(() => setIsNewQuestion(false), 2000);
        } else if (message.type === 'results') {
          setResults(message.data);
        }
      } catch (error) {
        console.error('Error parsing message:', error);
      }
    };

    ws.onclose = () => {
      setIsConnected(false);
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    return () => {
      ws.close();
    };
  }, []);

  const handleVote = (answerId: number) => {
    if (!question || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      return;
    }

    setSelectedAnswer(answerId);
    
    const voteMessage = {
      type: 'vote',
      questionId: question.id,
      answerId: answerId,
      userId: userId
    };

    wsRef.current.send(JSON.stringify(voteMessage));
  };

  const getPercentage = (votes: number, total: number) => {
    if (total === 0) return 0;
    return Math.round((votes / total) * 100);
  };

  const renderMathText = (text: string) => {
    const parts = text.split(/(\$\$.*?\$\$|\$.*?\$)/);
    return parts.map((part, index) => {
      if (part.startsWith('$$') && part.endsWith('$$')) {
        return <BlockMath key={index} math={part.slice(2, -2)} />;
      } else if (part.startsWith('$') && part.endsWith('$')) {
        return <InlineMath key={index} math={part.slice(1, -1)} />;
      } else {
        return <span key={index}>{part}</span>;
      }
    });
  };

  return (
    <div className="min-h-screen bg-neutral-900 text-slate-100">
      <header className="bg-neutral-900 border-b border-neutral-800 px-8 py-4 flex justify-between items-center">
        <h1 className="text-2xl text-slate-100">MathArena</h1>
        <div className={`px-6 py-2 rounded-lg text-sm font-medium ${
          isConnected 
            ? 'bg-green-900 text-green-100 border border-green-700' 
            : 'bg-red-900 text-red-100 border border-red-700'
        }`}>
          {isConnected ? 'Connected' : 'Disconnected'}
        </div>
      </header>

      <main className="flex flex-col justify-center items-center min-h-[calc(100vh-80px)] px-4">
        {question && (
          <div className={`rounded-xl p-8 w-full max-w-4xl transition-all duration-300`}>
            <h2 className="text-2xl text-slate-100 mb-8 text-center font-semibold">{renderMathText(question.text)}</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
              {question.answers.map((answer, index) => {
                let buttonClasses = 'flex items-center p-4 rounded-lg border-2 transition-all duration-200 hover:border-slate-400 hover:-translate-y-0.5 disabled:opacity-70 disabled:cursor-not-allowed disabled:transform-none';
                
                if (selectedAnswer === index) {
                  if (results?.showCorrectAnswer && results?.correctAnswer !== undefined) {
                    if (index === results.correctAnswer) {
                      buttonClasses += ' border-emerald-500 bg-emerald-900';
                    } else {
                      buttonClasses += ' border-red-500 bg-red-900';
                    }
                  } else {
                    buttonClasses += ' border-blue-500 bg-pink-800';
                  }
                } else if (results?.showCorrectAnswer && results?.correctAnswer !== undefined && index === results.correctAnswer) {
                  buttonClasses += ' border-emerald-500 bg-emerald-900';
                } else {
                  buttonClasses += ' border-neutral-700 bg-neutral-800';
                }
                
                return (
                  <button
                    key={index}
                    className={buttonClasses}
                    onClick={() => handleVote(index)}
                    disabled={!isConnected || results?.showCorrectAnswer}
                  >
                    <span className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-semibold mr-3 ${
                      selectedAnswer === index
                        ? results?.showCorrectAnswer && results?.correctAnswer !== undefined
                          ? index === results.correctAnswer
                            ? 'bg-emerald-500 text-white'
                            : 'bg-red-500 text-white'
                          : 'bg-blue-500 text-white'
                        : results?.showCorrectAnswer && results?.correctAnswer !== undefined && index === results.correctAnswer
                        ? 'bg-emerald-500 text-white'
                        : 'bg-slate-600 text-slate-300'
                    }`}>
                      {String.fromCharCode(65 + index)}
                    </span>
                    <span className="flex-1 text-left text-slate-100 font-medium text-sm">{renderMathText(answer)}</span>
                  </button>
                );
              })}
            </div>

            {results && (
              <div className="border-neutral-700 bg-neutral-800 rounded-xl p-6">
                <h3 className="text-slate-100 mb-4 text-center text-xl">Results</h3>
                {results.showCorrectAnswer && (
                  <div className="text-center mb-4 p-2 bg-emerald-900 rounded-lg border border-emerald-500">
                    <p className="text-emerald-400 font-semibold m-0">Correct answer: {String.fromCharCode(65 + (results.correctAnswer || 0))}</p>
                  </div>
                )}
                <div className="flex items-end justify-center gap-4 h-52">
                  {results.results.map((voteCount, index) => {
                    const percentage = getPercentage(voteCount, results.totalVotes);
                    const maxVotes = Math.max(...results.results);
                    const barHeight = maxVotes > 0 ? (voteCount / maxVotes) * 200 + 20 : 20;
                    
                    return (
                      <div key={index} className="flex flex-col items-center">
                        <div 
                          className="w-12 bg-gradient-to-t from-blue-600 to-blue-400 rounded-t transition-all duration-500"
                          style={{ height: `${barHeight}px` }}
                        ></div>
                        <div className="mt-2 text-center">
                          <div className="w-8 h-8 bg-slate-600 text-slate-300 rounded-full flex items-center justify-center text-sm font-semibold mb-1">
                            {String.fromCharCode(65 + index)}
                          </div>
                          <div className="text-slate-300 text-sm font-medium">{voteCount}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {!question && isConnected && (
          <div className="text-center">
            <p className="text-slate-300 text-lg">Loading question...</p>
          </div>
        )}

        {!isConnected && (
          <div className="text-center">
            <p className="text-red-400 text-lg mb-2">Unable to connect to vote server</p>
            <p className="text-slate-400">Make sure the backend server is running on port 3001</p>
          </div>
        )}
      </main>
    </div>
  )
}

export default App