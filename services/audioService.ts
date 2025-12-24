export class AudioVisualizerService {
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private dataArray: Uint8Array | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private animationId: number | null = null;

  initialize(stream: MediaStream): void {
    if (this.audioContext) {
      this.cleanup();
    }

    this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    this.analyser = this.audioContext.createAnalyser();
    this.source = this.audioContext.createMediaStreamSource(stream);

    this.analyser.fftSize = 256;
    const bufferLength = this.analyser.frequencyBinCount;
    this.dataArray = new Uint8Array(bufferLength);

    this.source.connect(this.analyser);
  }

  draw(canvas: HTMLCanvasElement): void {
    if (!this.analyser || !this.dataArray) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    const renderFrame = () => {
      if (!this.analyser || !this.dataArray) return;
      
      this.animationId = requestAnimationFrame(renderFrame);
      this.analyser.getByteFrequencyData(this.dataArray);

      ctx.fillStyle = '#111827'; // BG Color
      ctx.fillRect(0, 0, width, height);

      const barWidth = (width / this.dataArray.length) * 2.5;
      let barHeight;
      let x = 0;

      for (let i = 0; i < this.dataArray.length; i++) {
        barHeight = this.dataArray[i] / 2;

        // Gradient color based on height
        const r = barHeight + 25 * (i / this.dataArray.length);
        const g = 250 * (i / this.dataArray.length);
        const b = 50;

        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x, height - barHeight, barWidth, barHeight);

        x += barWidth + 1;
      }
    };

    renderFrame();
  }

  cleanup(): void {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
    if (this.audioContext) {
      this.audioContext.close();
    }
    this.audioContext = null;
    this.analyser = null;
    this.source = null;
  }
}
