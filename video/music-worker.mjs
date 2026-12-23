import { waveform } from './soundtrack.mjs';

self.onmessage = ({ data: { seconds, starts, soundtrack, score } }) => {
  const { buffer } = waveform(seconds, starts, soundtrack, score);
  self.postMessage(buffer, [buffer]);
};
