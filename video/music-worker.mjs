import { waveform } from './soundtrack.mjs';

self.onmessage = ({ data: { seconds, starts, soundtrack } }) => {
  const { buffer } = waveform(seconds, starts, soundtrack);
  self.postMessage(buffer, [buffer]);
};
