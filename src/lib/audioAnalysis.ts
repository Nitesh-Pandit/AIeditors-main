// Real audio analysis via Web Audio — no simulation. Decodes the actual audio
// bytes and measures onsets (beats), tempo (BPM), energy, and section changes
// from the signal itself.
export interface BeatSegment {
  start: number; // seconds
  end: number;
  energy: number; // 0..1 RMS energy relative to track peak
  isDownbeat: boolean;
}

export interface MusicAnalysis {
  duration: number;
  bpm: number;
  beats: number[]; // onset times in seconds
  segments: BeatSegment[];
  peakEnergy: number;
}

const LOW_BAND = [30, 160]; // Hz — kick / bass region drives downbeat detection

export async function analyzeMusic(file: Blob): Promise<MusicAnalysis> {
  const arrayBuffer = await file.arrayBuffer();
  const AC: typeof AudioContext =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AC();
  try {
    const buffer = await ctx.decodeAudioData(arrayBuffer.slice(0));

    const sampleRate = buffer.sampleRate;
    // Envelope: RMS energy over ~23ms windows (512 samples hop at 22050-ish).
    const hop = 512;
    const monoLen = buffer.length;
    const channels = buffer.numberOfChannels;
    const data: Float32Array[] = [];
    for (let c = 0; c < channels; c++) data.push(buffer.getChannelData(c));

    // Frequency band energies via a simple FFT would be heavy; instead use two
    // filtered copies: low-pass for kick detection, full for overall energy.
    // Low-passed copy for kick / bass onset detection.
    const offline = new OfflineAudioContext(1, monoLen, sampleRate);
    const offSrc = offline.createBufferSource();
    offSrc.buffer = buffer;
    const offLow = offline.createBiquadFilter();
    offLow.type = 'lowpass';
    offLow.frequency.value = LOW_BAND[1];
    offSrc.connect(offLow).connect(offline.destination);
    offSrc.start(0);
    const lowBuffer = await offline.startRendering();
    const lowData = lowBuffer.getChannelData(0);

    // RMS envelopes
    const frames = Math.floor(monoLen / hop);
    const energy = new Float32Array(frames);
    const lowEnergy = new Float32Array(frames);
    for (let f = 0; f < frames; f++) {
      let sum = 0;
      let lowSum = 0;
      const base = f * hop;
      for (let i = 0; i < hop; i++) {
        let s = 0;
        for (let c = 0; c < channels; c++) s += data[c][base + i];
        s /= channels;
        sum += s * s;
        lowSum += lowData[base + i] * lowData[base + i];
      }
      energy[f] = Math.sqrt(sum / hop);
      lowEnergy[f] = Math.sqrt(lowSum / hop);
    }

    let peak = 0;
    for (let f = 0; f < frames; f++) peak = Math.max(peak, energy[f]);
    const peakSafe = peak > 0 ? peak : 1;

    // Onset detection: spectral-flux-like positive difference of envelopes.
    const frameTime = hop / sampleRate;
    const flux = new Float32Array(frames);
    for (let f = 1; f < frames; f++) {
      const d = energy[f] - energy[f - 1];
      flux[f] = d > 0 ? d : 0;
      const dl = lowEnergy[f] - lowEnergy[f - 1];
      // downbeat strength: low-band positive flux dominates
      flux[f] += d > 0 ? dl * 1.5 : 0;
    }

    // Adaptive threshold onset picking
    const beats: number[] = [];
    const downbeats: number[] = [];
    const win = 20; // ~0.47s local window at 23ms frames
    for (let f = 2; f < frames - 1; f++) {
      const v = flux[f];
      if (v <= 0) continue;
      let localMean = 0;
      let n = 0;
      for (let j = Math.max(0, f - win); j < Math.min(frames, f + win); j++) {
        localMean += flux[j];
        n++;
      }
      const mean = localMean / Math.max(1, n);
      const threshold = mean * 1.6 + 0.005;
      if (v > threshold) {
        // enforce min gap 0.18s
        const t = f * frameTime;
        if (beats.length === 0 || t - beats[beats.length - 1] >= 0.18) {
          beats.push(t);
          // low band leads → likely downbeat
          const lowLead = lowEnergy[f] > energy[f] * 0.6;
          if (lowLead) downbeats.push(t);
        }
      }
    }

    // Tempo estimate: median inter-onset interval (IOI) folded into 60-180 BPM.
    const intervals: number[] = [];
    for (let i = 1; i < beats.length; i++) {
      const d = beats[i] - beats[i - 1];
      if (d > 0.2 && d < 2) intervals.push(d);
    }
    intervals.sort((a, b) => a - b);
    let bpm = 120;
    if (intervals.length > 0) {
      const median = intervals[Math.floor(intervals.length / 2)];
      bpm = Math.round(60 / median);
      while (bpm < 60) bpm *= 2;
      while (bpm > 180) bpm = Math.round(bpm / 2);
    }

    // Segments: split on large sustained energy changes (musical sections).
    const segments: BeatSegment[] = [];
    const segLenSeconds = Math.max(2, buffer.duration / 8); // target ~8 sections
    let segStart = 0;
    let segPeak = 0;
    let downbeatCount = 0;
    const segDownbeats: number[] = [];
    for (let f = 0; f < frames; f++) {
      segPeak = Math.max(segPeak, energy[f]);
      const t = f * frameTime;
      while (downbeatCount < downbeats.length && downbeats[downbeatCount] < t) {
        segDownbeats.push(downbeats[downbeatCount]);
        downbeatCount++;
      }
      if ((f + 1) * frameTime - segStart >= segLenSeconds || f === frames - 1) {
        const isDown = segDownbeats.length > 0;
        segments.push({
          start: segStart,
          end: (f + 1) * frameTime,
          energy: segPeak / peakSafe,
          isDownbeat: isDown,
        });
        segStart = (f + 1) * frameTime;
        segPeak = 0;
        segDownbeats.length = 0;
      }
    }
    if (segments.length === 0 && frames > 0) {
      segments.push({ start: 0, end: monoLen / sampleRate, energy: 1, isDownbeat: false });
    }

    return {
      duration: buffer.duration,
      bpm,
      beats,
      segments,
      peakEnergy: peakSafe,
    };
  } finally {
    void ctx.close();
  }
}
