// The starter's pistol, synthesised: a crack of noise and a low thump, with no
// sound file to download. Browsers only let audio start from a user gesture,
// so arm() is called from the click or key that starts the run.

let audio: AudioContext | null = null;

export function armGun() {
  if (typeof window === 'undefined') return;
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;
  audio ??= new Ctx();
  if (audio.state === 'suspended') void audio.resume();
}

export function fireGun() {
  if (!audio) return;
  const now = audio.currentTime;
  // The crack: half a second of white noise, falling away fast, through a high-pass.
  const length = Math.floor(audio.sampleRate * 0.5);
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (audio.sampleRate * 0.045));
  const noise = audio.createBufferSource();
  noise.buffer = buffer;
  const crack = audio.createBiquadFilter();
  crack.type = 'highpass';
  crack.frequency.value = 900;
  const level = audio.createGain();
  level.gain.value = 0.55;
  noise.connect(crack).connect(level).connect(audio.destination);
  noise.start(now);
  // The thump underneath it.
  const thump = audio.createOscillator();
  const body = audio.createGain();
  thump.frequency.setValueAtTime(140, now);
  thump.frequency.exponentialRampToValueAtTime(40, now + 0.18);
  body.gain.setValueAtTime(0.5, now);
  body.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
  thump.connect(body).connect(audio.destination);
  thump.start(now);
  thump.stop(now + 0.3);
}
