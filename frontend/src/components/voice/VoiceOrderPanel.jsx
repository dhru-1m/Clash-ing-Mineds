import React, { useState, useRef, useCallback, useEffect } from 'react'
import './VoiceOrder.css'

// Proxy through the Express server
const API = '/api'

const LANG_FLAGS = { english: '🇬🇧', hindi: '🇮🇳', hinglish: '🔀', auto: '🌐' }
const LANG_LABELS = { english: 'English', hindi: 'Hindi', hinglish: 'Hinglish', auto: 'Auto' }
const LANG_BCP47 = { english: 'en-IN', hindi: 'hi-IN', hinglish: 'hi-IN', auto: 'en-IN' }

const STEP = {
    IDLE: 'idle', RECORDING: 'recording', PROCESSING: 'processing',
    UPSELL: 'upsell', CONFIRMED: 'confirmed', ERROR: 'error',
}

const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition
const hasSpeechAPI = Boolean(SpeechRec)

export default function VoiceOrderPanel() {
    const [step, setStep] = useState(STEP.IDLE)
    const [transcript, setTranscript] = useState('')
    const [liveText, setLiveText] = useState('')
    const [manualText, setManualText] = useState('')
    const [inputMode, setInputMode] = useState(hasSpeechAPI ? 'mic' : 'text')
    const [language, setLanguage] = useState('auto')
    const [result, setResult] = useState(null)
    const [upsellAnswer, setUpsellAnswer] = useState(null)
    const [error, setError] = useState('')
    const [recordSeconds, setRecordSeconds] = useState(0)

    const recogRef = useRef(null)
    const timerRef = useRef(null)
    const finalRef = useRef('')

    useEffect(() => () => {
        recogRef.current?.stop()
        clearInterval(timerRef.current)
    }, [])

    const reset = () => {
        recogRef.current?.stop()
        clearInterval(timerRef.current)
        setStep(STEP.IDLE); setTranscript(''); setLiveText(''); setManualText('')
        setResult(null); setError(''); setUpsellAnswer(null); setRecordSeconds(0)
        finalRef.current = ''
    }

    // Listen for custom event from CustomerMenuPanel
    useEffect(() => {
        const handleAddItem = (e) => {
            const item = e.detail;
            // Stop recording if active
            recogRef.current?.stop();
            clearInterval(timerRef.current);
            recogRef.current = null;
            // Reset result/error state but keep accumulated manualText
            setStep(STEP.IDLE);
            setInputMode('text');
            setError('');
            setResult(null);
            setUpsellAnswer(null);
            setLiveText('');
            setRecordSeconds(0);
            finalRef.current = '';

            setManualText(prev => {
                const addText = `1 ${item.item_name}`;
                if (prev && prev.trim()) {
                    return `${prev}, ${addText}`;
                }
                return addText;
            });
        };

        window.addEventListener('vo-add-item', handleAddItem);
        return () => window.removeEventListener('vo-add-item', handleAddItem);
    }, []);

    const startRecording = useCallback(() => {
        if (!hasSpeechAPI) {
            setInputMode('text')
            setError('Web Speech API not supported. Use Chrome or Edge, or type below.')
            return
        }
        setError(''); setLiveText(''); finalRef.current = ''

        const recog = new SpeechRec()
        recog.lang = LANG_BCP47[language] || 'en-IN'
        recog.continuous = true
        recog.interimResults = true

        recog.onresult = (evt) => {
            let interim = '', finalChunk = ''
            for (let i = evt.resultIndex; i < evt.results.length; i++) {
                const t = evt.results[i][0].transcript
                if (evt.results[i].isFinal) finalChunk += t + ' '
                else interim += t
            }
            if (finalChunk) finalRef.current += finalChunk
            setLiveText(finalRef.current + interim)
        }

        recog.onerror = (e) => {
            if (e.error === 'no-speech') return
            if (e.error === 'not-allowed') {
                clearInterval(timerRef.current)
                setError('Mic permission denied. Click the mic icon in the browser address bar to allow.')
                setStep(STEP.ERROR)
            }
        }

        recog.onend = () => {
            if (recogRef.current && step === STEP.RECORDING) {
                try { recog.start() } catch (_) { }
            }
        }

        recog.start()
        recogRef.current = recog
        setStep(STEP.RECORDING)
        let sec = 0
        timerRef.current = setInterval(() => { sec++; setRecordSeconds(sec) }, 1000)
    }, [language, step])

    const stopAndSubmit = useCallback(() => {
        clearInterval(timerRef.current)
        const r = recogRef.current
        recogRef.current = null
        r?.stop()
        const final = (finalRef.current || liveText).trim()
        if (!final) {
            setStep(STEP.IDLE)
            setError('Nothing heard. Try again or switch to text mode.')
            return
        }
        setTranscript(final)
        submitOrder(final)
    }, [liveText])

    const submitOrder = useCallback(async (text) => {
        if (!text?.trim()) return
        setStep(STEP.PROCESSING); setError('')
        try {
            const resp = await fetch(`${API}/voice/order`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ transcript: text.trim(), language }),
            })
            const data = await resp.json()
            if (!resp.ok) throw new Error(data.detail || data.error || 'Server error')
            setResult(data)
            if (!data.success) {
                setError(data.response_text || 'Could not recognise items. Try again.')
                setStep(STEP.ERROR)
            } else if (data.upsell?.available) {
                setStep(STEP.UPSELL)
            } else {
                setStep(STEP.CONFIRMED)
            }
        } catch (e) {
            setError(e.message + ' — Ensure both Express and Voice API are running')
            setStep(STEP.ERROR)
        }
    }, [language])

    const respondToUpsell = async (accepted) => {
        setUpsellAnswer(accepted)
        if (accepted && result?.upsell?.item) {
            try {
                await fetch(`${API}/voice/accept-upsell`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        session_id: result.order_id || '',
                        accepted: true,
                        pending_upsell: result.upsell.item,
                    }),
                })
            } catch (_) { }
        }
        setStep(STEP.CONFIRMED)
    }

    const total = (result?.order?.total_value || 0) +
        (upsellAnswer && result?.upsell?.item ? result.upsell.item.price : 0)

    return (
        <div className="vo-panel">
            <div className="vo-header">
                <h2>
                    {inputMode === 'mic' ? '🎙' : '⌨️'} Voice Order Terminal
                    {!hasSpeechAPI && <span className="vo-no-api"> (text mode only — open in Chrome/Edge for mic)</span>}
                </h2>
                <div className="vo-lang-select">
                    {Object.entries(LANG_LABELS).map(([k, v]) => (
                        <button key={k}
                            className={`vo-lang-btn ${language === k ? 'active' : ''}`}
                            onClick={() => setLanguage(k)}>
                            {LANG_FLAGS[k]} {v}
                        </button>
                    ))}
                </div>
            </div>

            {step === STEP.IDLE && hasSpeechAPI && (
                <div className="vo-mode-toggle">
                    <button className={`vo-mode-btn ${inputMode === 'mic' ? 'active' : ''}`}
                        onClick={() => { setInputMode('mic'); setError('') }}>🎙 Microphone</button>
                    <button className={`vo-mode-btn ${inputMode === 'text' ? 'active' : ''}`}
                        onClick={() => { setInputMode('text'); setError('') }}>⌨️ Type Order</button>
                </div>
            )}

            {error && <div className="vo-error">{error}</div>}

            {step === STEP.IDLE && inputMode === 'mic' && (
                <div className="vo-mic-zone">
                    <div className="vo-mic-icon">🎙</div>
                    <p className="vo-hint">Speak in <strong>English</strong>, <strong>Hindi</strong>, or <strong>Hinglish</strong></p>
                    <p className="vo-hint-sm">"Ek paneer butter masala aur do garlic naan"</p>
                    <button className="vo-btn vo-btn-record" onClick={startRecording}>🔴 Start Speaking</button>
                    <p className="vo-hint-sm" style={{ marginTop: 6 }}>Uses browser speech recognition — no API key needed</p>
                </div>
            )}

            {step === STEP.IDLE && inputMode === 'text' && (
                <div className="vo-text-zone">
                    <p className="vo-hint">Type your order (English / Hindi / Hinglish)</p>
                    <textarea className="vo-textarea" rows={3} value={manualText}
                        onChange={e => setManualText(e.target.value)}
                        placeholder="e.g. Ek paneer butter masala full aur do garlic naan chahiye..."
                        onKeyDown={e => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault()
                                setTranscript(manualText)
                                submitOrder(manualText)
                            }
                        }}
                    />
                    <button className="vo-btn vo-btn-submit" disabled={!manualText.trim()}
                        onClick={() => { setTranscript(manualText); submitOrder(manualText) }}>
                        🚀 Place Order
                    </button>
                    <p className="vo-hint-sm">Press Enter or click Place Order</p>
                </div>
            )}

            {step === STEP.RECORDING && (
                <div className="vo-recording">
                    <div className="vo-recording-row">
                        <span className="vo-rec-dot">●</span>
                        <span className="vo-recording-label">Listening… {recordSeconds}s</span>
                    </div>
                    <div className="vo-live-transcript">
                        {liveText
                            ? <span className="vo-live-text">{liveText}</span>
                            : <span className="vo-live-placeholder">Speak now…</span>}
                    </div>
                    <button className="vo-btn vo-btn-stop" onClick={stopAndSubmit}>
                        ⏹ Done — Process Order
                    </button>
                    <p className="vo-hint-sm">Click when finished speaking</p>
                </div>
            )}

            {step === STEP.PROCESSING && (
                <div className="vo-processing">
                    <div className="vo-spinner">⚙️</div>
                    <p>Processing: <em>"{transcript}"</em></p>
                    <p className="vo-hint-sm">NLU → Item match → Upsell check → KOT creation</p>
                </div>
            )}

            {step === STEP.UPSELL && result?.upsell?.item && (
                <div className="vo-upsell">
                    <div className="vo-upsell-icon">⬆</div>
                    <p className="vo-upsell-prompt">{result.upsell.prompt_text}</p>
                    <p className="vo-upsell-price">+ ₹{result.upsell.item.price}</p>
                    <div className="vo-upsell-btns">
                        <button className="vo-btn vo-btn-accept" onClick={() => respondToUpsell(true)}>✅ Yes, Add It!</button>
                        <button className="vo-btn vo-btn-decline" onClick={() => respondToUpsell(false)}>❌ No Thanks</button>
                    </div>
                </div>
            )}

            {step === STEP.CONFIRMED && result && (
                <div className="vo-confirmed">
                    <div className="vo-confirmed-icon">✅</div>
                    <h3>Order Placed!</h3>
                    <div className="vo-transcript-box">
                        <span className="vo-label">You said:</span>
                        <em>"{transcript || manualText}"</em>
                        <span className="vo-lang-tag">{LANG_FLAGS[result.language] || '🌐'} {result.language}</span>
                    </div>
                    <div className="vo-order-summary">
                        <div className="vo-summary-header">KOT: <code>{result.kot_id}</code></div>
                        {result.order?.items?.map((item, i) => (
                            <div key={i} className="vo-summary-row">
                                <span>{item.quantity}x {item.item_name}</span>
                                <span>Rs.{item.line_total?.toFixed(0)}</span>
                            </div>
                        ))}
                        {upsellAnswer && result.upsell?.item && (
                            <div className="vo-summary-row vo-summary-upsell">
                                <span>1x {result.upsell.item.item_name} (Upsell)</span>
                                <span>Rs.{result.upsell.item.price}</span>
                            </div>
                        )}
                        <div className="vo-summary-total">
                            <span>Total</span>
                            <span>Rs.{total.toFixed(0)}</span>
                        </div>
                    </div>
                    <p className="vo-confirmed-msg">Sent to Mock PoS (MongoDB)</p>
                    <button className="vo-btn vo-btn-new" onClick={reset}>New Order</button>
                </div>
            )}
        </div>
    )
}
