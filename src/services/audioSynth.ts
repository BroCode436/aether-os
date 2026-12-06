/**
 * Procedural royalty-free WAV audio synthesizer.
 * Generates genuine 16-bit PCM WAV ArrayBuffers so built-in tracks work 100%
 * offline in standard <audio> elements with seek, duration, and Web Audio API analysis.
 */

export interface SynthTrackSpec {
  id: string;
  fileName: string;
  title: string;
  artist: string;
  album: string;
  durationSec: number;
  coverHue: number;
  preset: 'aurora' | 'nocturne' | 'pulse' | 'horizon';
}

export const BUILTIN_TRACKS: SynthTrackSpec[] = [
  {
    id: 'track-aurora',
    fileName: '01 - Midnight Aurora.wav',
    title: 'Midnight Aurora',
    artist: 'Aether Ensemble',
    album: 'Glass & Silicon',
    durationSec: 28,
    coverHue: 222,
    preset: 'aurora',
  },
  {
    id: 'track-nocturne',
    fileName: '02 - Warm Nocturne.wav',
    title: 'Warm Nocturne',
    artist: 'Kairo',
    album: 'Late Terminal',
    durationSec: 26,
    coverHue: 268,
    preset: 'nocturne',
  },
  {
    id: 'track-pulse',
    fileName: '03 - Kinetic Drift.wav',
    title: 'Kinetic Drift',
    artist: 'SysAudio',
    album: 'Kernel Echoes',
    durationSec: 24,
    coverHue: 185,
    preset: 'pulse',
  },
  {
    id: 'track-horizon',
    fileName: '04 - Alpine Horizon.wav',
    title: 'Alpine Horizon',
    artist: 'Vesper',
    album: 'Minimalism IV',
    durationSec: 30,
    coverHue: 158,
    preset: 'horizon',
  },
];

function encodeWav(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  writeString(22, ''); // placeholder
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return buffer;
}

const midiToFreq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

export function synthesizeTrackWav(spec: SynthTrackSpec): ArrayBuffer {
  const sampleRate = 22050;
  const totalSamples = Math.floor(spec.durationSec * sampleRate);
  const samples = new Float32Array(totalSamples);

  const chordsByPreset: Record<SynthTrackSpec['preset'], number[][]> = {
    aurora: [
      [48, 55, 60, 64, 67], // Cmaj7
      [45, 52, 57, 60, 64], // Am7
      [41, 48, 53, 57, 60], // Fmaj7
      [43, 50, 55, 59, 62], // G6
    ],
    nocturne: [
      [50, 57, 60, 64, 69], // Dm9
      [46, 53, 58, 62, 65], // Bbmaj7
      [43, 50, 55, 58, 62], // Gm7
      [45, 52, 57, 61, 64], // A7
    ],
    pulse: [
      [40, 47, 52, 55, 59], // Em7
      [48, 55, 60, 64, 67], // Cmaj7
      [45, 52, 57, 60, 64], // Am7
      [47, 54, 59, 62, 66], // Bm7
    ],
    horizon: [
      [46, 53, 58, 62, 65], // Bbmaj7
      [43, 50, 55, 58, 62], // Gm7
      [48, 55, 60, 63, 67], // Cm7
      [41, 48, 53, 57, 60], // Fmaj7
    ],
  };

  const chords = chordsByPreset[spec.preset];
  const barDur = spec.durationSec / chords.length;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const chordIdx = Math.min(chords.length - 1, Math.floor(t / barDur));
    const localT = t - chordIdx * barDur;
    const chord = chords[chordIdx];

    // Smooth pad envelope per bar
    const padAttack = Math.min(1, localT / 0.8);
    const padRelease = Math.min(1, (barDur - localT) / 0.8);
    const padEnv = padAttack * padRelease;

    let sample = 0;

    // Warm pad harmonics
    for (let n = 0; n < chord.length; n++) {
      const freq = midiToFreq(chord[n]);
      const detune = 1 + (n % 2 === 0 ? 0.0018 : -0.0018);
      sample += Math.sin(2 * Math.PI * freq * t) * 0.11;
      sample += Math.sin(2 * Math.PI * freq * detune * t) * 0.07;
    }
    sample *= padEnv;

    // Gentle arpeggio / bell pluck
    const stepDur = spec.preset === 'pulse' ? 0.25 : 0.5;
    const stepIdx = Math.floor(t / stepDur);
    const stepLocalT = t - stepIdx * stepDur;
    const arpNote = chord[stepIdx % chord.length] + 12;
    const arpFreq = midiToFreq(arpNote);
    const arpEnv = Math.exp(-stepLocalT * (spec.preset === 'pulse' ? 7 : 4.5));
    sample +=
      (Math.sin(2 * Math.PI * arpFreq * t) + 0.25 * Math.sin(4 * Math.PI * arpFreq * t)) *
      arpEnv *
      0.14;

    // Subtle sub-bass pulse
    const bassFreq = midiToFreq(chord[0] - 12);
    const beatT = t % 1.0;
    const bassEnv = 0.55 + 0.45 * Math.exp(-beatT * 3);
    sample += Math.sin(2 * Math.PI * bassFreq * t) * bassEnv * 0.14;

    // Global fade in/out to avoid clicks
    const fadeIn = Math.min(1, t / 0.6);
    const fadeOut = Math.min(1, (spec.durationSec - t) / 1.2);
    samples[i] = Math.tanh(sample * 1.15) * 0.72 * fadeIn * fadeOut;
  }

  return encodeWav(samples, sampleRate);
}
