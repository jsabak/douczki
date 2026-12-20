export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
export type Verdict = 'good' | 'low' | 'high';
export function verdict(cents: number): Verdict {
  return Math.abs(cents) <= 40 ? 'good' : cents < 0 ? 'low' : 'high';
}
export function deviation(frequency: number, pitches: number[]) {
  const midi = 69 + 12 * Math.log2(frequency / 440);
  const target = pitches.reduce((a, b) => (Math.abs(a - midi) <= Math.abs(b - midi) ? a : b));
  return { target, cents: 100 * (midi - target) };
}

export function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length >>> 1;
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}

// YIN cumulative mean normalized difference. Reuse scratch space for each frame.
export class Detector {
  private samples = new Float32Array(1024);
  private diff = new Float32Array(256);
  private raw = new Float32Array(256);
  detect(input: Float32Array, sampleRate: number) {
    const stride = Math.max(1, Math.floor(sampleRate / 9000));
    const rate = sampleRate / stride;
    const limit = Math.min(254, Math.ceil(rate / 60));
    const count = Math.min(
      Math.floor(input.length / stride),
      Math.floor(rate * 0.064),
      this.samples.length,
    );
    const window = count - limit - 1;
    if (window < limit) return null;
    let energy = 0;
    for (let i = 0, offset = input.length - count * stride; i < count; i++) {
      let sum = 0;
      for (let j = 0; j < stride; j++) sum += input[offset++];
      const value = (this.samples[i] = sum / stride);
      energy += value * value;
    }
    if (energy / count < 0.000016) return null;
    let total = 0;
    const first = Math.floor(rate / 1200);
    for (let tau = 1; tau <= limit + 1; tau++) {
      let sum = 0;
      for (let i = 0; i < window; i++) {
        const delta = this.samples[i] - this.samples[i + tau];
        sum += delta * delta;
      }
      total += sum;
      this.raw[tau] = sum;
      this.diff[tau] = total ? (sum * tau) / total : 1;
      const t = tau - 1;
      if (t >= first && this.diff[t] < 0.15 && this.diff[t] <= this.diff[tau]) {
        // Fit the unnormalized valley to avoid bias towards shorter periods.
        const a = this.raw[t - 1],
          b = this.raw[t],
          c = this.raw[t + 1];
        const shift = (a - c) / (2 * (a - 2 * b + c) || 1);
        const pitch = rate / (t + shift);
        return pitch >= 60 && pitch <= 1200 ? pitch : null;
      }
    }
    return null;
  }
}

export class Microphone {
  private stream?: MediaStream;
  private source?: MediaStreamAudioSourceNode;
  private analyser?: AnalyserNode;
  private buffer = new Float32Array(4096);
  private detector = new Detector();
  private request = 0;
  get active() {
    return !!this.stream;
  }
  async open(onLost: () => void, bluetooth: boolean) {
    this.close();
    const localFile = location.protocol === 'file:';
    if (!navigator.mediaDevices?.getUserMedia)
      throw new Error(
        localFile
          ? 'Ta przeglądarka nie udostępnia mikrofonu plikom lokalnym. Otwórz Douczki.html w Chrome.'
          : 'Dostęp do mikrofonu wymaga HTTPS lub adresu localhost.',
      );
    const request = this.request;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          // Echo cancellation can make Android use the headset communication route.
          echoCancellation: bluetooth,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 1,
        },
      });
      if (this.request !== request) {
        stream.getTracks().forEach((track) => track.stop());
        return false;
      }
      this.stream = stream;
      stream.getAudioTracks()[0].onended = () => {
        if (this.request === request) {
          this.close();
          onLost();
        }
      };
      return true;
    } catch (error) {
      if (this.request !== request) return false;
      this.close();
      if (error instanceof DOMException && error.name === 'NotAllowedError')
        throw new Error(
          localFile
            ? 'Brak zgody na mikrofon. Sprawdź dostęp w przeglądarce i ustawieniach systemu. Możesz też otworzyć plik w Chrome.'
            : 'Brak zgody na mikrofon. Zezwól na dostęp w przeglądarce i spróbuj ponownie.',
        );
      throw new Error('Nie można uruchomić mikrofonu. Sprawdź podłączenie i ustawienia wejścia.');
    }
  }
  connect(context: AudioContext) {
    if (!this.stream) return;
    this.source = context.createMediaStreamSource(this.stream);
    this.analyser = context.createAnalyser();
    this.analyser.fftSize = context.sampleRate > 64000 ? 8192 : 4096;
    this.buffer = new Float32Array(this.analyser.fftSize);
    this.source.connect(this.analyser);
  }
  read() {
    if (!this.analyser) return null;
    this.analyser.getFloatTimeDomainData(this.buffer);
    return this.detector.detect(this.buffer, this.analyser.context.sampleRate);
  }
  close() {
    this.request++;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.source?.disconnect();
    this.stream = undefined;
    this.source = undefined;
    this.analyser = undefined;
  }
}
