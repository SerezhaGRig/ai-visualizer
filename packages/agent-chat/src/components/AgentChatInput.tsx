import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { cn } from '../utils/styling';
import { VoiceVisualizer } from './VoiceVisualizer';

interface AgentChatInputProps {
  input: string;
  setInput: (value: string) => void;
  onSubmit: (e?: FormEvent, overrideText?: string) => void;
  userPlaceholder?: string;
  voiceApiUrl?: string;
  isVisible?: boolean;
}

export function AgentChatInput({
  input,
  setInput,
  onSubmit,
  userPlaceholder = 'Type a message…',
  voiceApiUrl,
  isVisible = true,
}: AgentChatInputProps) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const autoSendRef = useRef(false);
  const isStartingRef = useRef(false);
  const isVisibleRef = useRef(isVisible);

  // Sync the latest visibility state to a ref for the async callbacks
  useEffect(() => {
    isVisibleRef.current = isVisible;
  }, [isVisible]);

  const startRecording = async () => {
    if (!voiceApiUrl) return console.warn('voiceApiUrl not provided');
    if (isStartingRef.current || isListening) return; // Prevent double-starts while waiting for mic
    isStartingRef.current = true;

    try {
      // Request high-fidelity audio by disabling aggressive browser noise suppression.
      // This prevents the browser from artificially cutting out low-volume words.
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: false,
          autoGainControl: true,
        },
      });
      // Increase the recording bitrate to 128kbps for high fidelity. Default is often too compressed.
      const options: MediaRecorderOptions = { audioBitsPerSecond: 128000 };
      if (MediaRecorder.isTypeSupported('audio/webm')) {
        options.mimeType = 'audio/webm';
      }
      const mediaRecorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = mediaRecorder;
      autoSendRef.current = false;
      setMediaStream(stream);

      // Isolate chunks to this specific recording session to prevent cross-contamination
      const sessionChunks: Blob[] = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) sessionChunks.push(e.data);
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(sessionChunks, { type: options?.mimeType || 'audio/mp4' });
        stream.getTracks().forEach((track) => track.stop());

        // Only update UI if the user hasn't already started a NEW recording
        // AND the widget hasn't been closed by the host app.
        const isStillActive =
          mediaRecorderRef.current === mediaRecorder && isVisibleRef.current !== false;

        if (!isStillActive) {
          // If the widget was hidden, drop the audio completely to "clean" the state
          return;
        }

        setIsListening(false);
        setMediaStream(null);
        setIsTranscribing(true);

        try {
          const formData = new FormData();
          formData.append('audio', audioBlob, 'recording');

          const response = await fetch(voiceApiUrl, {
            method: 'POST',
            body: formData,
          });

          if (response.ok) {
            const { text } = await response.json();

            if (autoSendRef.current) {
              const finalMessage = input ? `${input.trim()} ${text}` : text;
              onSubmit(undefined, finalMessage);
            } else {
              const clean = input.trim();
              setInput(clean ? `${clean} ${text}` : text);
            }
          } else {
            console.error('Transcription failed:', await response.text());
          }
        } catch (e) {
          console.error('Network error during transcription:', e);
        } finally {
          if (isStillActive) {
            setIsTranscribing(false);
          }
        }
      };

      mediaRecorder.start();
      setIsListening(true);
    } catch (err) {
      console.error('Microphone access denied:', err);
    } finally {
      isStartingRef.current = false;
    }
  };

  const stopRecording = (autoSend: boolean = false) => {
    const recorderToStop = mediaRecorderRef.current;
    if (recorderToStop && recorderToStop.state !== 'inactive') {
      if (autoSend) autoSendRef.current = true;

      // Immediately show transcribing state so the UI feels responsive
      setIsListening(false);
      setIsTranscribing(true);

      // Delay the actual stop by 400ms. We MUST stop the specific recorder instance
      // we captured in case the user rapidly started a new recording.
      setTimeout(() => {
        if (recorderToStop.state !== 'inactive') {
          recorderToStop.stop();
        }
      }, 400);
    }
  };

  const toggleListening = useCallback(() => {
    if (isListening) stopRecording(false);
    else startRecording();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isListening, voiceApiUrl, input]);

  // Cleanup audio on unmount or when the chat is explicitly hidden by the host app
  useEffect(() => {
    if (isVisible === false) {
      const recorder = mediaRecorderRef.current;
      if (recorder) {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        if (recorder.stream) {
          recorder.stream.getTracks().forEach((track) => track.stop());
        }
      }

      // The user closed the chat, reset active audio recording state but preserve typed draft
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsListening(false);
      setMediaStream(null);
    }
  }, [isVisible]);

  const handleSendClick = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      if (isListening) {
        stopRecording(true);
      } else {
        if (!input.trim()) return;
        onSubmit(undefined);
        setInput('');
        requestAnimationFrame(() => inputRef.current?.focus());
      }
    },
    [isListening, input, onSubmit, setInput],
  );

  const handleSubmit = useCallback(
    (e?: FormEvent) => {
      e?.preventDefault();
      if (isListening) {
        stopRecording(true);
      } else {
        if (!input.trim()) return;
        onSubmit(e);
        setInput('');
        requestAnimationFrame(() => inputRef.current?.focus());
      }
    },
    [input, onSubmit, setInput, isListening],
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      e.stopPropagation();
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSubmit();
      }
    },
    [handleSubmit],
  );

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      setInput(e.target.value);
    },
    [setInput],
  );

  // Auto-resize textarea when input changes programmatically or via typing
  useEffect(() => {
    if (inputRef.current && !isListening && !isTranscribing) {
      const textarea = inputRef.current;

      if (!input) {
        // When empty, strictly enforce the 42px resting height to match buttons
        textarea.style.height = '42px';
        return;
      }

      // Hide overflow temporarily so scrollbars don't shrink the width and artificially wrap text
      const prevOverflow = textarea.style.overflow;
      textarea.style.overflow = 'hidden';

      // Reset height to 'auto' to force scrollHeight to shrink to fit the current text naturally
      textarea.style.height = 'auto';

      // scrollHeight does not include borders. Since we use border-box, we MUST add 2px
      // for the top/bottom borders.
      const computedHeight = textarea.scrollHeight + 2;

      // Clamp between 42px (1 line) and 130px (5 lines)
      textarea.style.height = `${Math.max(42, Math.min(computedHeight, 130))}px`;

      // Restore original overflow
      textarea.style.overflow = prevOverflow;
    }
  }, [input, isListening, isTranscribing]);

  return (
    <form
      onSubmit={handleSubmit}
      className="ac-input-form ac-border-t ac-border-white/[0.06] ac-bg-white/[0.02] ac-px-4 ac-py-3"
      id="agent-chat-input-form"
    >
      <div className="ac-flex ac-items-end ac-gap-2">
        <button
          type="button"
          onClick={toggleListening}
          disabled={isTranscribing}
          className={cn(
            'ac-rounded-xl ac-flex ac-items-center ac-justify-center ac-shrink-0',
            'ac-transition-all ac-duration-200 ac-cursor-pointer',
            isListening || isTranscribing
              ? 'ac-bg-red-500/15 ac-text-red-400'
              : 'ac-bg-white/[0.05] ac-text-slate-400 hover:ac-bg-white/10 hover:ac-text-slate-300',
            isTranscribing && 'ac-opacity-50 ac-cursor-not-allowed',
          )}
          style={{ width: '42px', height: '42px' }}
          aria-label={isListening ? 'Stop listening' : 'Start voice input'}
        >
          {isListening || isTranscribing ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" stroke="none">
              <rect x="6" y="6" width="12" height="12" rx="2" />
            </svg>
          ) : (
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" y1="19" x2="12" y2="22" />
            </svg>
          )}
        </button>

        {isListening || isTranscribing ? (
          <div
            className="ac-flex-1 ac-bg-white/[0.05] ac-border ac-border-white/[0.08] ac-rounded-xl ac-px-4 ac-py-2.5 ac-flex ac-items-center ac-justify-center ac-gap-1.5 ac-overflow-hidden"
            style={{ height: '42px' }}
          >
            {isListening ? (
              <VoiceVisualizer stream={mediaStream} />
            ) : (
              <span className="ac-text-sm ac-text-slate-400 ac-animate-pulse">
                Transcribing audio...
              </span>
            )}
          </div>
        ) : (
          <textarea
            ref={inputRef}
            value={input}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            onKeyUp={(e) => e.stopPropagation()}
            onKeyPress={(e) => e.stopPropagation()}
            placeholder={userPlaceholder}
            rows={1}
            enterKeyHint="send"
            autoComplete="off"
            className={cn(
              'ac-flex-1 ac-resize-none ac-bg-white/[0.05] ac-border ac-border-white/[0.08] ac-rounded-xl',
              'ac-px-4 ac-py-2.5 ac-text-sm ac-text-slate-100 ac-placeholder-slate-500',
              'ac-outline-none focus:ac-border-blue-500/40 focus:ac-ring-1 focus:ac-ring-blue-500/20',
              'ac-transition-colors ac-duration-200 ac-max-h-40 ac-scrollbar-thin',
            )}
            id="agent-chat-input"
          />
        )}

        <button
          type="button"
          onClick={handleSendClick}
          disabled={(!input.trim() && !isListening) || isTranscribing}
          className={cn(
            'ac-rounded-xl ac-flex ac-items-center ac-justify-center',
            'ac-transition-all ac-duration-200 ac-shrink-0',
            (input.trim() || isListening) && !isTranscribing
              ? 'ac-bg-blue-600 ac-text-white hover:ac-bg-blue-700 ac-shadow-sm hover:ac-shadow-md ac-cursor-pointer'
              : 'ac-bg-white/[0.05] ac-text-slate-600 ac-cursor-not-allowed',
          )}
          style={{ width: '42px', height: '42px' }}
          aria-label="Send message"
          id="agent-chat-send-btn"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="22" y1="2" x2="11" y2="13" />
            <polygon points="22 2 15 22 11 13 2 9 22 2" />
          </svg>
        </button>
      </div>
      <p
        className={cn(
          'ac-input-hint ac-text-[10px] ac-text-slate-600 ac-mt-1.5 ac-text-center',
          !isListening && 'ac-input-hint--keyboard',
        )}
      >
        {isListening
          ? 'Tap Send to submit automatically'
          : 'Press Enter to send · Shift+Enter for new line'}
      </p>
    </form>
  );
}
