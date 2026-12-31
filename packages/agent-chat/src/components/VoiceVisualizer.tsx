import { useEffect, useRef } from 'react';

interface VoiceVisualizerProps {
  stream: MediaStream | null;
}

export function VoiceVisualizer({ stream }: VoiceVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!stream || !canvasRef.current) return;

    // Initialize Web Audio API context
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return; // Fallback for ancient browsers

    const audioContext = new AudioContextClass();
    const analyser = audioContext.createAnalyser();

    // We use a relatively small FFT size for a smooth, wide frequency spread
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.85; // Higher smoothing for a more fluid, less jittery wave

    const source = audioContext.createMediaStreamSource(stream);
    source.connect(analyser);

    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    let animationFrameId: number;

    const render = () => {
      if (!canvasRef.current) return;

      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Handle high-DPI displays (Retina)
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();

      if (canvas.width !== rect.width * dpr || canvas.height !== rect.height * dpr) {
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
        ctx.scale(dpr, dpr);
      }

      const width = rect.width;
      const height = rect.height;

      analyser.getByteFrequencyData(dataArray);

      ctx.clearRect(0, 0, width, height);

      const numBars = 45;
      const barWidth = 3;
      const gap = (width - numBars * barWidth) / (numBars - 1);

      // Draw bars from center outwards to look like the Gemini design
      for (let i = 0; i < numBars; i++) {
        // Map the 45 bars to the frequency bins (0 to ~60 to avoid high freq noise)
        const freqIndex = Math.floor(i * (60 / numBars));
        const value = dataArray[freqIndex] || 0;

        // Create an envelope so the center bars are naturally taller
        // Distance from center (0 to 1)
        const centerOffset = Math.abs(i - numBars / 2) / (numBars / 2);
        // Inverse envelope (1 at center, ~0.2 at edges)
        const envelope = Math.max(0.2, 1 - Math.pow(centerOffset, 1.5));

        // Calculate final height with a smooth noise gate
        // This ignores low-level background hiss (e.g., fan noise)
        const noiseThreshold = 15; // Out of 255
        const cleanValue = Math.max(0, value - noiseThreshold);
        const percent = cleanValue / (255 - noiseThreshold);

        // Boost the visual sensitivity by 2.5x so normal speaking volume fills the height
        const sensitivity = 2.5;
        const boostedPercent = Math.min(1, percent * sensitivity);

        const minHeight = 4;
        const maxHeight = height * 0.9; // Leave a little padding

        const rawHeight = minHeight + boostedPercent * (maxHeight - minHeight);
        const barHeight = Math.max(minHeight, rawHeight * envelope);

        const x = i * (barWidth + gap);
        const y = (height - barHeight) / 2;

        // Draw rounded rectangle
        ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(x, y, barWidth, barHeight, barWidth / 2);
        } else {
          // Fallback for older browsers
          ctx.rect(x, y, barWidth, barHeight);
        }
        ctx.fill();
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      source.disconnect();
      analyser.disconnect();
      if (audioContext.state !== 'closed') {
        audioContext.close();
      }
    };
  }, [stream]);

  return (
    <canvas
      ref={canvasRef}
      className="ac-w-full ac-h-full ac-block"
      style={{ width: '100%', height: '100%' }}
    />
  );
}
