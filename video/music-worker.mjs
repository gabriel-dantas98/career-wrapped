import { waveform } from './soundtrack.mjs';

self.onmessage = ({ data: { seconds, starts } }) => {
  const { buffer } = waveform(seconds, starts);
  self.postMessage(buffer, [buffer]);
};
