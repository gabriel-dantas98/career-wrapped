import { Player, type PlayerRef } from '@remotion/player';
import { Html5Video } from 'remotion';
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { Wrapped } from './Wrapped';
import type { Script } from './types';
import { Share } from './Share';
import './story.css';

type Story = Script & { clips?: { portrait: string; landscape: string } };
const payload = document.getElementById('story')!;
const script: Story = JSON.parse(payload.textContent!);

// Blob URLs support seeking in local files without passing a multi-megabyte URL
// through the player on every frame. Decode each embedded orientation once.
function unpack(source: string, mime = 'video/mp4') {
  const prefix = 'data:' + mime + ';base64,';
  if (!source.startsWith(prefix)) return source;
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  for (let i = prefix.length; i < source.length; i += 65536) {
    const binary = atob(source.slice(i, i + 65536));
    const bytes = new Uint8Array(binary.length);
    for (let j = 0; j < bytes.length; j++) bytes[j] = binary.charCodeAt(j);
    chunks.push(bytes);
  }
  return URL.createObjectURL(new Blob(chunks, { type: mime }));
}

if (script.clips?.portrait.startsWith('data:')) {
  payload.remove();
  script.clips.portrait = unpack(script.clips.portrait);
  script.clips.landscape = unpack(script.clips.landscape);
}
const { scenes, fps, durationInFrames } = script;
const card = scenes.at(-1)?.blocks.find(b => b.t === 'card');
const landscape = matchMedia('(orientation: landscape)');
const clock = (frame: number) => {
  const seconds = Math.floor(frame / fps);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
};

const icons = {
  play: 'M7 4v16l13-8z', pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
  prev: 'M5 5h2v14H5zM19 5v14L8 12z', next: 'M17 5h2v14h-2zM5 5v14l11-7z',
  sound: 'M3 9h4l5-4v14l-5-4H3zM15 8q4 4 0 8M18 5q7 7 0 14',
  silent: 'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6',
  expand: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  replay: 'M4 11a8 8 0 1 1 2 7M4 5v6h6',
};

function Control({ icon, label, action, disabled }: {
  icon: keyof typeof icons; label: string; action: (event: MouseEvent) => void; disabled?: boolean;
}) {
  return <button type="button" aria-label={label} title={label} onClick={action} disabled={disabled}>
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" strokeWidth="1.7"
      strokeLinecap="round" strokeLinejoin="round" fill={['play', 'pause', 'prev', 'next'].includes(icon) ? 'currentColor' : 'none'}>
      <path d={icons[icon]} />
    </svg>
  </button>;
}

// Construct only the audio in a worker so the scene can appear immediately.
function useTrack(enabled: boolean) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled) return;
    if (script.soundtrack === 'custom') {
      const track = unpack(script.music, 'audio/mpeg');
      setUrl(track);
      return () => URL.revokeObjectURL(track);
    }
    const file = new Blob([document.getElementById('synth')!.textContent!], { type: 'text/javascript' });
    const source = URL.createObjectURL(file);
    let track = '';
    let worker: Worker;
    try {
      worker = new Worker(source);
    } catch {
      URL.revokeObjectURL(source);
      setUrl('');
      return;
    }
    worker.onmessage = ({ data }) => {
      track = URL.createObjectURL(new Blob([data], { type: 'audio/wav' }));
      setUrl(track);
      worker.terminate();
    };
    worker.onerror = () => { worker.terminate(); setUrl(''); };
    worker.postMessage({ soundtrack: script.soundtrack, seconds: durationInFrames / fps, starts: scenes.map(s => s.from / script.barFrames) });
    return () => {
      worker.terminate();
      URL.revokeObjectURL(source);
      if (track) URL.revokeObjectURL(track);
    };
  }, [enabled]);
  return url;
}

// The demo and finished exports share playback. Previews and unavailable media use the live composition.
function Playback({ clip, music, onFailure }: { clip: string; music: string; onFailure: () => void }) {
  if (!clip) return <Wrapped {...script} music={music} />;
  return <Html5Video src={clip} playsInline pauseWhenBuffering onError={onFailure}
    style={{ width: '100%', height: '100%', objectFit: 'contain' }} />;
}

function Experience() {
  const ref = useRef<PlayerRef>(null);
  const [wide, setWide] = useState(landscape.matches);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [frame, setFrame] = useState(0);
  const [poster, setPoster] = useState<number | null>(0);
  const [failed, setFailed] = useState(false);
  const source = script.clips?.[wide ? 'landscape' : 'portrait'];
  const clip = source && !failed ? new URL(source, document.baseURI).href : '';
  const track = useTrack(!clip);
  const preparing = !clip && track === null;
  const silent = !clip && track === '';
  const onFailure = useCallback(() => setFailed(true), []);
  const inputProps = useMemo(() => ({ clip, music: track ?? '', onFailure }), [clip, track, onFailure]);
  const current = scenes.findIndex(s => frame < s.from + s.frames);
  const touch = useRef<Pick<Touch, 'clientX' | 'clientY'> | null>(null);
  const finished = frame >= durationInFrames - 1;
  const position = poster ?? (finished ? durationInFrames : frame);
  const playLabel = playing ? 'Pausar' : finished ? 'Rever' : 'Reproduzir';

  function jump(index: number) {
    if (index < 0 || index >= scenes.length) return;
    const scene = scenes[index];
    const active = ref.current?.isPlaying();
    setPoster(active ? null : scene.from);
    // While paused, show all the text instead of the first frame of a transition.
    ref.current?.seekTo(scene.from + (active ? 0 : scene.frames - 8));
  }
  function toggle(event?: MouseEvent) {
    if (preparing) return;
    const player = ref.current!;
    if (poster !== null || finished) player.seekTo(poster ?? 0);
    setPoster(null);
    player.toggle(event);
  }

  useEffect(() => {
    const player = ref.current!;
    const update = () => setFrame(player.getCurrentFrame());
    const play = () => setPlaying(true);
    const pause = () => setPlaying(false);
    const resize = () => setWide(landscape.matches);
    const sound = () => setMuted(player.isMuted());
    player.addEventListener('frameupdate', update);
    player.addEventListener('seeked', update);
    player.addEventListener('play', play);
    player.addEventListener('pause', pause);
    player.addEventListener('mutechange', sound);
    landscape.addEventListener('change', resize);
    return () => {
      player.removeEventListener('frameupdate', update);
      player.removeEventListener('seeked', update);
      player.removeEventListener('play', play);
      player.removeEventListener('pause', pause);
      player.removeEventListener('mutechange', sound);
      landscape.removeEventListener('change', resize);
    };
  }, []);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.altKey || e.metaKey || e.ctrlKey || (e.target as Element).closest('input, select, summary, dialog')) return;
      if (e.key === 'ArrowLeft') jump(current - 1);
      if (e.key === 'ArrowRight') jump(current + 1);
      if (e.code === 'Space' && !(e.target as Element).closest('button')) {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [current, preparing, poster, finished]);

  return <>
    <div className="screen" onTouchStart={e => { touch.current = e.touches[0]; }}
      onTouchEnd={e => {
        const origin = touch.current;
        touch.current = null;
        if (!origin) return;
        const dx = origin.clientX - e.changedTouches[0].clientX;
        if (Math.abs(dx) > Math.max(55, Math.abs(origin.clientY - e.changedTouches[0].clientY))) jump(current + Math.sign(dx));
      }}>
      <Player ref={ref} component={Playback} inputProps={inputProps}
        compositionWidth={wide ? 1920 : 1080} compositionHeight={wide ? 1080 : 1920}
        durationInFrames={durationInFrames} fps={fps} initialFrame={scenes[0].frames - 8}
        controls={false} clickToPlay={false} doubleClickToFullscreen={false} spaceKeyToPlayOrPause={false}
        style={{ width: '100%', height: '100%' }} moveToBeginningWhenEnded={false}
        errorFallback={() => <p>O navegador não conseguiu exibir as cenas. Abra o roteiro em texto abaixo.</p>} />
      <button className="surface" aria-label={playLabel + ' a retrospectiva'} onClick={toggle} disabled={preparing}/>
    </div>
    <nav aria-label="Reprodução">
      {current === scenes.length - 1 && card && <Share card={card} pause={() => ref.current?.pause()} />}
      <input aria-label="Tempo" min={0} max={durationInFrames - 1} type="range" value={Math.min(position, durationInFrames - 1)}
        onChange={e => { setPoster(null); ref.current?.seekTo(Number(e.target.value)); }} />
      <div className="bar">
        <Control icon="prev" label="Cena anterior" action={() => jump(current - 1)} disabled={current === 0}/>
        <Control icon={playing ? 'pause' : finished ? 'replay' : 'play'} label={playLabel} action={toggle} disabled={preparing} />
        <Control icon="next" label="Próxima cena" action={() => jump(current + 1)} disabled={current === scenes.length - 1}/>
        <select value={current} aria-label="Escolha a cena" onChange={e => jump(Number(e.target.value))}>
          {scenes.map((scene, i) => <option value={i} key={scene.from}>{String(i+1).padStart(2, '0')} · {scene.kicker}</option>)}
        </select>
        <time>{clock(position)} / {clock(durationInFrames)}</time>
        <Control icon={muted ? 'silent' : 'sound'} label={muted ? 'Ativar som' : 'Silenciar'} disabled={preparing || silent}
          action={() => muted ? ref.current?.unmute() : ref.current?.mute()} />
        {document.fullscreenEnabled && <Control icon="expand" label="Tela cheia" action={() => document.fullscreenElement
          ? document.exitFullscreen() : document.getElementById('player')!.requestFullscreen()} />}
      </div>
      {preparing && <output>Preparando a trilha…</output>}
      {silent && <output>Trilha indisponível. Você pode assistir sem som.</output>}
    </nav>
  </>;
}

createRoot(document.getElementById('player')!).render(<Experience />);
