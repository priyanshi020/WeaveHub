/**
 * Voice input and output via the Web Speech API.
 *
 * Both hooks degrade to `supported: false` rather than throwing, so every caller
 * can render a voice affordance optimistically and simply hide it where the
 * browser has no support (Firefox has no SpeechRecognition, for instance).
 */

import { useCallback, useEffect, useRef, useState } from 'react';

const Recognition =
  typeof window !== 'undefined'
    ? window.SpeechRecognition ?? window.webkitSpeechRecognition
    : undefined;

const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;

/* ------------------------------------------------------------------ *
 * Speech to text
 * ------------------------------------------------------------------ */

/**
 * Dictation with live interim results.
 *
 * @param {object}   options
 * @param {Function} options.onResult   called with the final transcript
 * @param {string}   options.lang       BCP-47 tag, defaults to Indian English
 * @param {boolean}  options.continuous keep listening past the first pause
 */
export function useSpeechInput({ onResult, lang = 'en-IN', continuous = false } = {}) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState(null);

  const recognitionRef = useRef(null);
  /* Held in a ref so restarting recognition doesn't need a fresh instance and
     the latest callback is always used without re-subscribing. */
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  const supported = Boolean(Recognition);

  useEffect(() => {
    if (!supported) return undefined;

    const recognition = new Recognition();
    recognition.lang = lang;
    recognition.continuous = continuous;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      let finalText = '';
      let pending = '';

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result.isFinal) finalText += result[0].transcript;
        else pending += result[0].transcript;
      }

      setInterim(pending);
      if (finalText.trim()) {
        setInterim('');
        onResultRef.current?.(finalText.trim());
      }
    };

    recognition.onerror = (event) => {
      // 'aborted' and 'no-speech' are normal outcomes, not failures worth surfacing.
      if (event.error === 'aborted' || event.error === 'no-speech') {
        setListening(false);
        return;
      }
      setError(
        event.error === 'not-allowed'
          ? 'Microphone access was blocked. Allow it in your browser settings to use voice.'
          : `Voice input failed (${event.error})`
      );
      setListening(false);
    };

    recognition.onend = () => {
      setListening(false);
      setInterim('');
    };

    recognitionRef.current = recognition;

    return () => {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      try {
        recognition.abort();
      } catch {
        /* already stopped */
      }
      recognitionRef.current = null;
    };
  }, [supported, lang, continuous]);

  const start = useCallback(() => {
    if (!recognitionRef.current || listening) return;
    setError(null);
    setInterim('');
    try {
      recognitionRef.current.start();
      setListening(true);
    } catch {
      // start() throws if called while already running — treat as already-on.
      setListening(true);
    }
  }, [listening]);

  const stop = useCallback(() => {
    if (!recognitionRef.current) return;
    try {
      recognitionRef.current.stop();
    } catch {
      /* nothing to stop */
    }
    setListening(false);
  }, []);

  const toggle = useCallback(() => {
    if (listening) stop();
    else start();
  }, [listening, start, stop]);

  return { supported, listening, interim, error, start, stop, toggle };
}

/* ------------------------------------------------------------------ *
 * Text to speech
 * ------------------------------------------------------------------ */

/** Strips the markdown the assistant writes so it isn't read out literally. */
function forSpeech(text = '') {
  return String(text)
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/[*_`#>]/g, '')
    .replace(/₹\s?([\d,.]+)/g, '$1 rupees')
    .replace(/\bGSM\b/g, 'G S M')
    .replace(/\bMOQ\b/g, 'minimum order quantity')
    .replace(/\s+/g, ' ')
    .trim();
}

export function useSpeechOutput({ lang = 'en-IN' } = {}) {
  const [speaking, setSpeaking] = useState(false);
  /** Off by default — unprompted audio is hostile. The user opts in. */
  const [enabled, setEnabled] = useState(false);
  const utteranceRef = useRef(null);

  const supported = Boolean(synth);

  const cancel = useCallback(() => {
    if (!synth) return;
    synth.cancel();
    setSpeaking(false);
  }, []);

  /** Speaking always cancels whatever is queued, so replies can't overlap. */
  const speak = useCallback(
    (text, { force = false } = {}) => {
      if (!synth || (!enabled && !force)) return;
      const content = forSpeech(text);
      if (!content) return;

      synth.cancel();

      const utterance = new SpeechSynthesisUtterance(content);
      utterance.lang = lang;
      utterance.rate = 1.02;
      utterance.pitch = 1;

      /* Prefer a voice matching the locale; the default is often wrong. */
      const voices = synth.getVoices();
      const match =
        voices.find((v) => v.lang === lang) ??
        voices.find((v) => v.lang?.startsWith(lang.split('-')[0]));
      if (match) utterance.voice = match;

      utterance.onstart = () => setSpeaking(true);
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);

      utteranceRef.current = utterance;
      synth.speak(utterance);
    },
    [enabled, lang]
  );

  // Leaving the page mid-sentence should not keep the voice going.
  useEffect(() => () => cancel(), [cancel]);

  const toggleEnabled = useCallback(() => {
    setEnabled((prev) => {
      if (prev) cancel();
      return !prev;
    });
  }, [cancel]);

  return { supported, speaking, enabled, setEnabled, toggleEnabled, speak, cancel };
}

export default { useSpeechInput, useSpeechOutput };
