import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
const MAX_ATTEMPTS = 5
const MIN_NUMBER = 1
const MAX_NUMBER = 10
function App() {
  const [secret, setSecret] = useState(() => Math.floor(Math.random() * MAX_NUMBER) + MIN_NUMBER)
  const [guess, setGuess] = useState('')
  const [attempts, setAttempts] = useState(MAX_ATTEMPTS)
  const [message, setMessage] = useState('Enter a number from 1 to 10 and beat the game!')
  const [history, setHistory] = useState([])
  const [status, setStatus] = useState('playing')
  const [theme, setTheme] = useState('dark')
  const [shake, setShake] = useState(false)
  const [animateWin, setAnimateWin] = useState(false)
  const [listening, setListening] = useState(false)
  const recognitionRef = useRef(null)
  const [speechSupported, setSpeechSupported] = useState(() =>
    typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)
  )

  const playTone = (frequency, duration = 0.18, type = 'sine') => {
    const AudioContext = window.AudioContext || window.webkitAudioContext
    if (!AudioContext) return
    const audioCtx = new AudioContext()
    const oscillator = audioCtx.createOscillator()
    const gain = audioCtx.createGain()

    oscillator.type = type
    oscillator.frequency.value = frequency
    oscillator.connect(gain)
    gain.connect(audioCtx.destination)

    gain.gain.setValueAtTime(0.0001, audioCtx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.25, audioCtx.currentTime + 0.02)

    oscillator.start()
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration)
    oscillator.stop(audioCtx.currentTime + duration)
  }

  const playSound = (eventType) => {
    if (eventType === 'success') {
      playTone(880, 0.24, 'triangle')
      setTimeout(() => playTone(1240, 0.18, 'triangle'), 120)
    } else if (eventType === 'error') {
      playTone(220, 0.18, 'square')
    } else if (eventType === 'click') {
      playTone(440, 0.1, 'sine')
    }
  }

  const normalizeVoiceNumber = (text) => {
    const wordsToNumbers = {
      zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10'
    }
    const cleaned = text.toLowerCase().trim()
    const digitMatch = cleaned.match(/\d+/)
    if (digitMatch) return digitMatch[0]
    const tokens = cleaned.split(/\s+|[-]/)
    for (const token of tokens) {
      if (wordsToNumbers[token] !== undefined) return wordsToNumbers[token]
    }
    return ''
  }

  const initVoiceRecognition = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      setSpeechSupported(false)
      return
    }
    const recognition = new SpeechRecognition()
    recognition.lang = 'en-US'
    recognition.interimResults = false
    recognition.maxAlternatives = 1
    recognition.onstart = () => setListening(true)
    recognition.onend = () => setListening(false)
    recognition.onerror = () => {
      setMessage('Voice input is not available right now. Try typing instead.')
      setListening(false)
    }
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript
      const normalized = normalizeVoiceNumber(transcript)
      if (normalized) {
        setGuess(normalized)
        setMessage(`Heard “${transcript}”. Ready to submit.`)
      } else {
        setMessage(`Could not understand “${transcript}”. Speak a number 1 to 10.`)
      }
    }
    recognitionRef.current = recognition
  }

  useEffect(() => {
    initVoiceRecognition()
  }, [])

  const handleVoiceInput = () => {
    if (!speechSupported || !recognitionRef.current) {
      setMessage('Voice input is not supported in this browser.')
      return
    }
    try {
      recognitionRef.current.start()
    } catch {
      setMessage('Voice recognition is busy or unsupported. Please try again.')
    }
  }

  const hint = useMemo(() => {
    if (status !== 'playing') return ''
    const value = Number(guess)
    if (!guess || Number.isNaN(value)) return 'Choose a number to begin.'
    if (value < MIN_NUMBER || value > MAX_NUMBER) return ''
    if (value === secret) return 'Perfect hit!'
    return value < secret ? 'Too low — go higher.' : 'Too high — go lower.'
  }, [guess, secret, status])
  useEffect(() => {
    if (!shake) return undefined
    const timer = window.setTimeout(() => setShake(false), 420)
    return () => window.clearTimeout(timer)
  }, [shake])
  useEffect(() => {
    if (status !== 'won') return undefined
    setAnimateWin(true)
    const timer = window.setTimeout(() => setAnimateWin(false), 1400)
    return () => window.clearTimeout(timer)
  }, [status])
  const handleToggleTheme = () => {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'))
  }
  const handleGuess = (event) => {
    event.preventDefault()
    const value = Number(guess)
    if (!Number.isInteger(value) || value < MIN_NUMBER || value > MAX_NUMBER) {
      setMessage(`Please enter a whole number between ${MIN_NUMBER} and ${MAX_NUMBER}.`)
      return
    }
    if (status !== 'playing') return
    const nextAttempts = attempts - 1
    const guessResult = value === secret ? 'Correct' : value < secret ? 'Higher' : 'Lower'
    setHistory([{ guess: value, result: guessResult, attemptsLeft: nextAttempts }, ...history])
    setAttempts(nextAttempts)
    if (value === secret) {
      setStatus('won')
      setMessage(`🎉 You nailed it! The number was ${secret}.`)
      playSound('success')
    } else if (nextAttempts <= 0) {
      setStatus('lost')
      setMessage(`💥 Game over! The number was ${secret}.`)
      playSound('error')
    } else {
      setShake(true)
      setMessage(value < secret ? 'Try a higher number.' : 'Try a lower number.')
      playSound('error')
    }
    setGuess('')
  }
  const handleReset = () => {
    playSound('click')
    setSecret(Math.floor(Math.random() * MAX_NUMBER) + MIN_NUMBER)
    setGuess('')
    setAttempts(MAX_ATTEMPTS)
    setHistory([])
    setStatus('playing')
    setShake(false)
    setAnimateWin(false)
    setMessage('Enter a number from 1 to 10 and beat the game!')
  }
  const usedAttempts = MAX_ATTEMPTS - attempts
  const progress = Math.min(100, Math.max(0, Math.round((usedAttempts / MAX_ATTEMPTS) * 100)))
  return (
    <div className={`app-shell ${theme}`}>
      <div className={`game-card ${status} ${shake ? 'shake' : ''}`}>
        <div className="top-row">
          <div>
            <div className="game-title">Guess My Number</div>
            <p className="subtitle">Pick a number between {MIN_NUMBER} and {MAX_NUMBER}. You have {MAX_ATTEMPTS} chances.</p>
          </div>
          <button className="btn toggle" type="button" onClick={handleToggleTheme}>
            {theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
        </div>
        <div className="status-row">
          <div className={`status-chip ${status}`}>
            {status === 'playing' ? `Chances left: ${attempts}` : status === 'won' ? 'Victory' : 'Defeat'}
          </div>
          <button className="btn ghost" type="button" onClick={handleReset}>Restart</button>
        </div>
        <div className="game-panel">
          <div className={`target-card ${status} ${animateWin ? 'success' : ''}`}>
            <span>{status === 'playing' ? '?' : secret}</span>
          </div>
          <div className="game-info">
            <p className="message">{message}</p>
            {status === 'playing' && <p className="hint">{hint}</p>}
            <div className="meter">
              <div className="meter-bar" style={{ width: `${progress}%` }} />
            </div>
            <div className="meter-label">Progress: {progress}%</div>
          </div>
        </div>
        <form className="guess-form" onSubmit={handleGuess}>
          <label className="input-group">
            <span>Your guess</span>
            <input
              type="number"
              min={MIN_NUMBER}
              max={MAX_NUMBER}
              value={guess}
              onChange={(event) => setGuess(event.target.value)}
              placeholder="1 - 10"
              disabled={status !== 'playing'}
              autoFocus
            />
          </label>
          <div className="button-row">
            <button className={`btn voice ${listening ? 'listening' : ''}`} type="button" onClick={handleVoiceInput} disabled={status !== 'playing' || !speechSupported}>
              {listening ? 'Listening…' : 'Voice input'}
            </button>
            <button className="btn primary" type="submit" disabled={status !== 'playing' || guess.trim() === ''}>Make Guess</button>
          </div>
        </form>
        <div className="meta-grid">
          <div className="meta-card">
            <span className="meta-title">Attempts</span>
            <strong>{attempts}</strong>
          </div>
          <div className="meta-card">
            <span className="meta-title">Guesses</span>
            <strong>{history.length}</strong>
          </div>
        </div>
        <div className="history-panel">
          <div className="history-header">Guess History</div>
          <ul className="history-list">
            {history.length === 0 ? (
              <li className="history-empty">No guesses yet. Start the game!</li>
            ) : (
              history.map((entry, index) => (
                <li key={`${entry.guess}-${index}`} className="history-item">
                  <span>#{history.length - index}</span>
                  <span>{entry.guess}</span>
                  <span>{entry.result}</span>
                  <span>{entry.attemptsLeft} left</span>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>
    </div>
  )
}
export default App
