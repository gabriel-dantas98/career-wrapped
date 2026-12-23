import { useRef, useState } from 'react';
import { Avatar, downloadBadge } from './Avatar';
import type { Block } from './types';

const site = 'https://gabriel-dantas98.github.io/career-wrapped/';

export function Share({ card, pause }: { card: Extract<Block, { t: 'card' }>; pause: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const preview = useRef<HTMLTextAreaElement>(null);
  const [message, setMessage] = useState('');
  const [includeStats, setIncludeStats] = useState(false);
  const stats = includeStats ? card.cells.map(c => c.s + ' · ' + c.v + ' (' + c.l + ')').join('\n') + '\n\n' : '';
  const text = 'Minha classe no ' + card.label + ' é ' + card.name + '.\n\n' + stats + 'Faça sua retrospectiva em ' + site;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setMessage('Texto copiado!');
    } catch {
      preview.current?.select();
      setMessage('Texto selecionado. Use a opção Copiar do seu dispositivo.');
    }
  }
  async function share() {
    try {
      await navigator.share({ text });
    } catch (error) {
      if ((error as Error).name !== 'AbortError') setMessage('Não foi possível compartilhar. Você pode copiar o texto.');
    }
  }

  return <>
    <button className="share" onClick={() => {
      pause();
      setMessage('');
      dialog.current?.showModal();
    }}>
      <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="5" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/>
        <path d="m8 11 7-4m-7 6 7 4"/>
      </svg>
      Compartilhar minha retrospectiva
    </button>
    <dialog ref={dialog} aria-labelledby="share-title" onClose={() => setIncludeStats(false)}>
      <h2 id="share-title">Compartilhar minha retrospectiva</h2>
      {card.avatar && <div className="badge">
        <div className="badge-preview"><Avatar design={card.avatar} frame={94} size={140} /></div>
        <div>
          <strong>{card.name}</strong>
          <button onClick={() => downloadBadge(card.avatar!)}>Baixar badge em PNG</button>
        </div>
      </div>}
      <p>Confira o texto. O link leva ao Career Wrapped. Seu arquivo fica neste dispositivo.</p>
      <textarea aria-label="Texto para compartilhar" readOnly ref={preview} value={text} />
      <label><input type="checkbox" checked={includeStats} onChange={e => {
        setIncludeStats(e.target.checked);
        setMessage('');
      }}/> Incluir os números do cartão</label>
      <div role="status">{message}</div>
      <div className="actions">
        <button onClick={() => dialog.current?.close()}>Fechar</button>
        <button onClick={copy}>Copiar texto</button>
        {typeof navigator.share === 'function' && <button onClick={share}>Compartilhar</button>}
      </div>
    </dialog>
  </>;
}
