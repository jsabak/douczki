import './style.css';
import licenseText from '../LICENSE?raw';
import { version } from '../package.json';
import releases from './releases.json';
import {
  createIcons,
  createElement,
  CircleQuestionMark,
  Download,
  FolderOpen,
  Link2,
  Minus,
  Plus,
  Maximize,
  Minimize,
  UsersRound,
  Headphones,
  History,
  Mic,
  ArrowDown,
  ArrowUp,
  Check,
  SkipBack,
  SkipForward,
  Play,
  Pause,
  Repeat,
  Metronome,
  Volume2,
  VolumeX,
  SlidersHorizontal,
  ChevronUp,
  X,
  Eraser,
} from 'lucide';
import { example } from './example.ts';
import { downloadScore, rehearsalLink, scoreUrl } from './remote.ts';
import {
  parseScore,
  unpack,
  atBeat,
  pitchName,
  MAX_BYTES,
  type Score,
  type Note,
} from './score.ts';
import { performanceScore } from './navigation.ts';
import { Player, region, type Mix } from './player.ts';
import { Microphone, deviation, verdict, median } from './pitch.ts';
import { Sheet } from './notation.ts';

createIcons({
  icons: {
    CircleHelp: CircleQuestionMark,
    Download,
    FolderOpen,
    Link2,
    Minus,
    Plus,
    Maximize,
    UsersRound,
    Headphones,
    History,
    Mic,
    ArrowDown,
    ArrowUp,
    Check,
    SkipBack,
    SkipForward,
    Play,
    Repeat,
    Metronome,
    Volume2,
    SlidersHorizontal,
    ChevronUp,
    X,
    Eraser,
  },
});
const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const input = (id: string) => el<HTMLInputElement>(id);
const click = (id: string, action: () => void) => el(id).addEventListener('click', action);
function icon(id: string, shape: Parameters<typeof createElement>[0], label: string) {
  const button = el(id);
  button.replaceChildren(createElement(shape));
  button.setAttribute('aria-label', label);
  button.title = label + (id === 'play' ? ' (spacja)' : '');
}
function range(id: string, value: number) {
  const node = input(id);
  node.value = String(value);
  node.style.setProperty(
    '--percent',
    ((value - Number(node.min)) / (Number(node.max) - Number(node.min))) * 100 + '%',
  );
}
function setText(id: string, value: string) {
  const node = el(id);
  if (node.textContent !== value) node.textContent = value;
}
let toastTimer = 0;
function notify(message: string) {
  setText('toast', message);
  el('toast').hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (el('toast').hidden = true), 7500);
}
const player = new Player();
const mic = new Microphone();
let score = parseScore(example);
let playback = score;
let selected = 0,
  mix: Mix = 'lead',
  zoom = 1,
  tempo = score.bpm,
  practice = false;
let request = 0,
  frame = 0,
  lastProgress = -Infinity,
  lastBar: Score['bars'][number] | undefined,
  lastRead = -1,
  starting = false;
const sheet = new Sheet(el('sheet'), score, seekWritten);
const modes = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-mix]'));
const guide = el<HTMLDialogElement>('guide');
const downloads = el<HTMLDialogElement>('downloads');
const remote = el<HTMLDialogElement>('remote');
const address = input('score-url');
const android = /Android/i.test(navigator.userAgent);
const editor = el<HTMLDialogElement>('loop-editor');
let first = 1,
  last = score.bars.length,
  resumeAfterEdit = false;
const labels = { good: 'Czysto', low: 'Za nisko', high: 'Za wysoko' };
let measuring: Note | undefined,
  values: number[] = [];
function resetReading() {
  measuring = undefined;
  values = [];
  setText('target', '');
  setText('result', '');
}
function clear() {
  sheet.clear();
  resetReading();
}
function updateMix() {
  player.setMix(selected, mix);
  el('parts')
    .querySelectorAll('button')
    .forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === selected)));
  for (const button of modes) {
    button.setAttribute('aria-pressed', String(button.dataset.mix === mix));
    button.querySelectorAll('b').forEach((bar, i) => {
      bar.hidden = i >= score.parts.length;
      bar.classList.toggle('focus', i === selected);
    });
  }
  const mode = modes.find((b) => b.dataset.mix === mix)!;
  setText(
    'summary',
    score.parts[selected] + ' · ' + mode.textContent!.trim() + (practice ? ' · Mikrofon' : ''),
  );
}
function practiceUI() {
  el('mic').setAttribute('aria-checked', String(practice));
  el('bluetooth-option').hidden = !android || !practice;
  el('feedback').hidden = !practice;
  setText(
    'status',
    !practice
      ? 'Włącz mikrofon, aby sprawdzić, czy trafiasz w nuty.'
      : mic.active
        ? 'Mikrofon aktywny. Śpiewaj w słuchawkach.'
        : starting
          ? 'Czekam na dostęp do mikrofonu…'
          : 'Załóż słuchawki i włącz odtwarzanie. Mikrofon włączy się razem z muzyką.',
  );
  updateMix();
}
function grade(beat: number) {
  const note = atBeat(playback.tracks[selected], beat);
  if (!note?.tones.length) {
    resetReading();
    setText('target', 'Pauza');
    return;
  }
  if (measuring !== note) {
    measuring = note;
    sheet.unmark(note.id);
    values = [];
    setText('target', note.tones.map((t) => pitchName(t.midi)).join(' / '));
    setText('result', '…');
    el('result').removeAttribute('data-result');
  }
  // Skip attacks and transitions. The analyser covers the previous 64 ms.
  const seconds = ((beat - note.start) * 60) / tempo;
  if (seconds < Math.min(0.078, ((note.end - note.start) * 30) / tempo)) return;
  const frequency = mic.read();
  if (frequency === null) return;
  const { cents } = deviation(
    frequency,
    note.tones.map((t) => t.midi),
  );
  values.push(cents);
  if (values.length < 2) return;
  const delta = median(values),
    result = verdict(delta);
  sheet.mark(note.id, result);
  el('result').dataset.result = result;
  setText('result', labels[result] + ' · ' + (delta > 0.5 ? '+' : '') + Math.round(delta) + ' ct');
}
function clock(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
}
function writtenPosition(beat: number) {
  const bar = atBeat(playback.bars, beat) ?? playback.bars.at(-1)!;
  const written = score.bars[bar.index];
  const end = player.loop || written.end < score.duration ? written.end - 1e-7 : written.end;
  return { bar, point: Math.min(end, written.start + (beat - bar.start)) };
}
const lead = el<HTMLSelectElement>('cursor-lead');
for (let ms = 0; ms <= 250; ms += 25) lead.add(new Option(ms + ' ms', String(ms)));
const leadKey = 'douczki.cursorLeadMs';
try {
  const saved = localStorage.getItem(leadKey);
  if (saved && Array.from(lead.options).some((option) => option.value === saved))
    lead.value = saved;
} catch {
  // Storage may be disabled, especially for a standalone file.
}
let leadMs = Number(lead.value);
lead.onchange = () => {
  leadMs = Number(lead.value);
  draw(true);
  try {
    localStorage.setItem(leadKey, lead.value);
  } catch {
    // The correction still works in this tab.
  }
};
function draw(force = false, time?: number) {
  const { position, count } = player.display(leadMs);
  const { bar, point } = writtenPosition(position);
  sheet.follow(point, force);
  const counter = el('count-in');
  if (counter.hidden === !!count) counter.hidden = !count;
  if (count) {
    setText(
      'guide-tone',
      count.pitch === undefined ? 'Tylko metronom' : 'Przygotuj się · ' + pitchName(count.pitch),
    );
    setText('pulse', count.number + ' / ' + count.total);
  }
  // Check note boundaries every frame. The transport needs fewer updates.
  if (time !== undefined && bar === lastBar && time - lastProgress < 100) return;
  lastBar = bar;
  lastProgress = time ?? -Infinity;
  const beat = player.position;
  range('seek', beat);
  const visit = bar.visits && bar.visits > 1 ? ' · wykonanie ' + bar.visit + '/' + bar.visits : '';
  setText('bar', 'Takt ' + (bar.index + 1) + ' z ' + score.bars.length + visit);
  const from = player.loop?.start ?? 0;
  setText('elapsed', clock(((beat - from) * 60) / tempo));
  setText('duration', clock(((playback.duration - from) * 60) / tempo));
  const description = el('bar').textContent! + ', ' + el('elapsed').textContent;
  const seek = input('seek');
  if (seek.getAttribute('aria-valuetext') !== description)
    seek.setAttribute('aria-valuetext', description);
}
function tick(time: number) {
  if (!player.playing) return;
  draw(false, time);
  if (
    mic.active &&
    !player.countingIn &&
    player.position < playback.duration &&
    time - lastRead >= 28
  ) {
    grade(player.position);
    lastRead = time;
  }
  frame = requestAnimationFrame(tick);
}
function pause() {
  request++;
  starting = false;
  player.pause();
  cancelAnimationFrame(frame);
  if (android && mic.active) player.releaseOutput();
  mic.close();
  icon('play', Play, 'Odtwórz');
  practiceUI();
  draw();
}
async function start() {
  const token = ++request;
  starting = true;
  icon('play', Pause, 'Pauza');
  practiceUI();
  try {
    // On Android a headset can switch profiles when capture starts. Open the
    // output on the new route. Elsewhere keep resume() in the user gesture.
    const captureFirst = android && practice;
    if (captureFirst) player.releaseOutput();
    const output = captureFirst ? undefined : await player.prepare();
    if (request !== token) return;
    if (practice) {
      const opened = await mic.open(
        () => {
          practice = false;
          pause();
          if (android) player.releaseOutput();
          notify('Mikrofon został odłączony.');
        },
        android && input('bluetooth').checked,
      );
      if (!opened || request !== token) return;
      const context = output ?? (await player.prepare());
      if (request !== token) return;
      mic.connect(context);
    }
    starting = false;
    if (player.position >= playback.duration && practice) clear();
    resetReading();
    player.play(practice);
    practiceUI();
    draw(true);
    frame = requestAnimationFrame(tick);
  } catch (error) {
    if (request !== token) return;
    const message = error instanceof Error ? error.message : 'Nie udało się rozpocząć odtwarzania.';
    practice = false;
    pause();
    notify(message);
  }
}
function toggle() {
  if (player.playing || starting) pause();
  else void start();
}
function seek(beat: number) {
  if (player.loop) {
    if (beat < player.loop.start - 1e-6 || beat > player.loop.end + 1e-6) {
      notify('Wybrany takt jest poza pętlą. Zmień zakres lub wyłącz pętlę.');
      return;
    }
    if (beat >= player.loop.end - 1e-6) beat = player.loop.start;
  } else if (beat >= playback.duration && (player.playing || starting)) pause();
  player.seek(beat);
  resetReading();
  draw(true);
}
function seekWritten(point: number) {
  const written = atBeat(score.bars, point + 1e-6);
  if (!written) return;
  const here = player.position;
  const visits = playback.bars.filter((b) => b.index === written.index);
  if (!visits.length) {
    notify(
      player.loop
        ? 'Wybrany takt jest poza pętlą. Zmień zakres lub wyłącz pętlę.'
        : 'Odtwarzanie omija ten takt. Wyłącz powtórki i skoki, aby go usłyszeć.',
    );
    return;
  }
  const visit =
    atBeat(visits, here) ??
    visits.reduce((a, b) => (Math.abs(a.start - here) <= Math.abs(b.start - here) ? a : b));
  seek(visit.start + Math.max(0, point - written.start));
}
function step(direction: number) {
  const bars = playback.bars;
  const current = atBeat(bars, player.position);
  const index = current ? bars.indexOf(current) : bars.length;
  seek(bars[Math.max(0, Math.min(bars.length - 1, index + direction))].start);
}
function setTempo(value: number) {
  tempo = value;
  player.setTempo(value);
  range('tempo', tempo);
  setText('bpm', String(tempo));
  draw();
}
function layout() {
  sheet.layout(zoom, writtenPosition(player.display(leadMs).position).point);
  setText('scale', Math.round(zoom * 100) + '%');
  el<HTMLButtonElement>('more').disabled = zoom >= 1.6;
  el<HTMLButtonElement>('less').disabled = zoom <= 0.7;
}
function load(next: Score) {
  const planned = performanceScore(next);
  if (el('sheet').childElementCount) pause();
  score = next;
  playback = planned;
  selected = 0;
  zoom = 1;
  practice = false;
  player.load(playback);
  sheet.load(score);
  setText('title', score.title);
  el('title').title = score.title;
  document.title = score.title + ' · Douczki';
  setText('composer', score.composer);
  input('follow').checked = true;
  el('directions').hidden = !score.bars.some(({ direction: d }) => d?.times || d?.jump);
  first = 1;
  last = score.bars.length;
  input('first').max = input('last').max = String(last);
  syncLoop();
  el('parts').replaceChildren(
    ...score.parts.map((name, i) => {
      const button = document.createElement('button');
      const initial = document.createElement('span'),
        label = document.createElement('span');
      initial.textContent =
        score.parts.filter((p) => p[0] === name[0]).length === 1
          ? name[0].toUpperCase()
          : String(i + 1);
      initial.className = 'initial';
      initial.setAttribute('aria-hidden', 'true');
      label.textContent = name;
      button.title = name;
      button.append(initial, label);
      button.onclick = () => {
        if (selected !== i) {
          selected = i;
          clear();
          sheet.select(i);
          updateMix();
          if (practice && player.playing) player.seek(player.position);
          draw(true);
        }
      };
      return button;
    }),
  );
  layout();
  setTempo(score.bpm);
  practiceUI();
}
let importRequest = 0;
let pending: AbortController | undefined;
let currentUrl = '';
function showScore(bytes: Uint8Array, name: string, url = '') {
  load(parseScore(unpack(bytes), name));
  currentUrl = url;
  el('toast').hidden = true;
}
function urlStatus(message = '', error = false) {
  el('url-status').classList.toggle('error', error);
  setText('url-status', message);
}
function busy(controller?: AbortController) {
  pending = controller;
  address.readOnly = !!controller;
  el<HTMLButtonElement>('submit-url').disabled = !!controller;
  el<HTMLButtonElement>('copy-url').disabled = !!controller;
}
function closeRemote() {
  pending?.abort();
  busy();
  remote.close();
}
function promptUrl(value: string) {
  ++importRequest;
  pause();
  urlStatus();
  address.value = value;
  remote.showModal();
  address.select();
}
async function openUrl() {
  if (pending) return;
  const controller = new AbortController();
  const { signal } = controller;
  busy(controller);
  urlStatus('Pobieram partyturę…');
  const timeout = window.setTimeout(() => controller.abort(), 30000);
  try {
    const url = scoreUrl(address.value);
    const { bytes, name } = await downloadScore(url, signal);
    signal.throwIfAborted();
    showScore(bytes, name, url.href);
    remote.close();
  } catch (error) {
    if (pending !== controller) return;
    urlStatus(
      signal.aborted
        ? 'Serwer nie odpowiedział na czas. Spróbuj ponownie.'
        : error instanceof Error
          ? error.message
          : 'Nie udało się otworzyć pliku.',
      true,
    );
    address.focus();
  } finally {
    window.clearTimeout(timeout);
    controller.abort();
    if (pending === controller) busy();
  }
}
click('open-url', () => promptUrl(currentUrl));
click('cancel-url', closeRemote);
remote.oncancel = closeRemote;
address.oninput = () => urlStatus();
el('url-form').onsubmit = (event) => {
  event.preventDefault();
  void openUrl();
};
async function openFile(file: File) {
  if (remote.open) closeRemote();
  const token = ++importRequest;
  try {
    if (file.size > MAX_BYTES) throw new Error('Wybierz plik o rozmiarze do 16 MB.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (token !== importRequest) return;
    showScore(bytes, file.name);
  } catch (error) {
    notify(error instanceof Error ? error.message : 'Nie udało się otworzyć pliku.');
  }
}
click('open', () => input('file').click());
input('file').onchange = () => {
  const file = input('file').files?.[0];
  if (file) void openFile(file);
  input('file').value = '';
};
window.addEventListener('dragover', (e) => {
  e.preventDefault();
  if (e.dataTransfer?.types.includes('Files')) el('drop').hidden = false;
});
window.addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) el('drop').hidden = true;
});
window.addEventListener('drop', (e) => {
  e.preventDefault();
  el('drop').hidden = true;
  const file = e.dataTransfer?.files[0];
  if (file) void openFile(file);
});
click('help', () => {
  pause();
  guide.showModal();
});
// The standalone HTML runs from disk and WebView2 blocks external navigation.
if (location.protocol !== 'file:' && location.origin !== 'https://douczki.invalid') {
  el('copy-url').hidden = false;
  click('copy-url', async () => {
    let link: string;
    try {
      link = rehearsalLink(location.href, scoreUrl(address.value));
    } catch (error) {
      urlStatus((error as Error).message, true);
      address.focus();
      return;
    }
    try {
      await navigator.clipboard.writeText(link);
      urlStatus('Skopiowano link do Douczek z adresem pliku. Udostępniaj tylko publiczne adresy.');
    } catch {
      urlStatus('Brak dostępu do schowka. Skopiuj link ręcznie: ' + link);
    }
  });
  el('download').hidden = false;
  click('download', () => {
    pause();
    downloads.showModal();
  });
}
setText('version', version);
const dateFormat = new Intl.DateTimeFormat('pl-PL', { dateStyle: 'long', timeZone: 'UTC' });
for (const release of releases) {
  const entry = document.createElement('section');
  const heading = document.createElement('h3');
  heading.textContent = release.version;
  if (release.version === version) {
    const current = document.createElement('span');
    current.textContent = 'Twoja wersja';
    heading.append(current);
  }
  const date = document.createElement('time');
  date.dateTime = release.date;
  date.textContent = dateFormat.format(new Date(release.date));
  heading.append(date);
  const list = document.createElement('ul');
  for (const change of release.changes) {
    const item = document.createElement('li');
    item.textContent = change;
    list.append(item);
  }
  entry.append(heading, list);
  el('release-list').append(entry);
}
click('history', () => el<HTMLDialogElement>('releases').showModal());
const licenses = el<HTMLDetailsElement>('licenses');
setText('app-license', licenseText);
licenses.ontoggle = async () => {
  if (!licenses.open || el('notices').textContent) return;
  try {
    const response = await fetch('./THIRD-PARTY-NOTICES.txt');
    if (!response.ok) throw new Error();
    setText('notices', await response.text());
  } catch {
    notify('Nie udało się odczytać informacji o licencjach.');
  }
};
click('settings', () => {
  document.body.classList.add('show-panel');
  el('close').focus();
});
function hidePanel() {
  document.body.classList.remove('show-panel');
}
click('close', hidePanel);
document.addEventListener(
  'click',
  (e) => {
    if (
      !(e.target as Element).closest('#settings,#panel') &&
      document.body.classList.contains('show-panel')
    )
      hidePanel();
  },
  true,
);
click('less', () => {
  zoom = Math.max(0.7, +(zoom - 0.1).toFixed(1));
  layout();
});
click('more', () => {
  zoom = Math.min(1.6, +(zoom + 0.1).toFixed(1));
  layout();
});
click('scale', () => {
  zoom = 1;
  layout();
});
function expand() {
  const state = document.body.classList.toggle('expanded');
  el('expand').setAttribute('aria-pressed', String(state));
  icon('expand', state ? Minimize : Maximize, state ? 'Przywróć widok' : 'Powiększ widok nut');
  layout();
}
click('expand', expand);
for (const button of modes)
  button.onclick = () => {
    mix = button.dataset.mix as Mix;
    updateMix();
  };
click('play', toggle);
click('prev', () => step(-1));
click('next', () => step(1));
function syncLoop() {
  const loop = player.loop;
  input('seek').min = String(loop?.start ?? 0);
  input('seek').max = String(playback.duration);
  el('warnings').hidden = !playback.warnings.length;
  setText('warnings', playback.warnings.join(' '));
  setText('length', 'Taktów do odtworzenia: ' + playback.bars.length);
  const label = first === last ? String(first) : first + '–' + last;
  el('loop').setAttribute('aria-pressed', String(!!loop));
  const action = loop ? 'Wyłącz pętlę' : 'Powtarzaj takty ' + label;
  el('loop').title = action;
  el('loop').setAttribute('aria-label', action);
  el('fragment').classList.toggle('active', !!loop);
  setText('fragment-label', loop ? 'Pętla ' + label : 'Pętla');
  sheet.highlightLoop(loop ? { first, last } : undefined);
}
function setRepeat(enabled: boolean, from = first, to = last) {
  const follow = input('follow').checked;
  let next: Score;
  try {
    if (enabled) region(score, from, to);
    next = enabled
      ? performanceScore(score, follow, from - 1, to - 1)
      : performanceScore(score, follow);
  } catch (error) {
    notify(error instanceof Error ? error.message : 'Nie można odtworzyć fragmentu.');
    return false;
  }
  const { bar, point } = writtenPosition(player.position);
  const same =
    next.bars.find((b) => b.index === bar.index && b.visit === bar.visit) ??
    next.bars.find((b) => b.index === bar.index);
  first = from;
  last = to;
  playback = next;
  const start = next.bars[0].start;
  const position = enabled || !same ? start : same.start + (point - score.bars[bar.index].start);
  player.setSequence(next, position, enabled ? { start, end: next.duration } : undefined);
  resetReading();
  syncLoop();
  draw(true);
  return true;
}
input('follow').onchange = () => {
  if (!setRepeat(!!player.loop)) input('follow').checked = !input('follow').checked;
};
click('loop', () => setRepeat(!player.loop));
function fillEditor(start: number, end: number) {
  input('first').value = String(start);
  input('last').value = String(end);
  input('last').setCustomValidity('');
}
click('fragment', () => {
  resumeAfterEdit = player.playing;
  if (resumeAfterEdit || starting) pause();
  fillEditor(first, last);
  el('no-loop').hidden = !player.loop;
  editor.showModal();
  input('first').select();
});
click('cancel-loop', () => editor.close());
click('whole', () => fillEditor(1, score.bars.length));
function applyLoop(enabled: boolean, from = first, to = last) {
  editor.close();
  setRepeat(enabled, from, to);
  if (resumeAfterEdit) void start();
}
click('no-loop', () => applyLoop(false));
for (const id of ['first', 'last'])
  input(id).oninput = () => {
    input('last').setCustomValidity(
      input('first').valueAsNumber > input('last').valueAsNumber
        ? 'Ostatni takt nie może być wcześniejszy niż pierwszy.'
        : '',
    );
  };
el('loop-form').onsubmit = (e) => {
  e.preventDefault();
  applyLoop(true, input('first').valueAsNumber, input('last').valueAsNumber);
};
click('mic', () => {
  const resume = player.playing;
  if (resume || starting) pause();
  practice = !practice;
  resetReading();
  practiceUI();
  if (resume) void start();
});
click('clear', clear);
input('bluetooth').onchange = () => {
  if (!practice || (!player.playing && !starting)) return;
  pause();
  void start();
};
input('seek').oninput = () => seek(+input('seek').value);
input('tempo').oninput = () => setTempo(+input('tempo').value);
click('reset-tempo', () => setTempo(score.bpm));
let previous = 80;
function volume(value: number) {
  range('volume', value);
  player.setVolume(value / 100);
  if (value > 0) previous = value;
  icon('mute', value > 0 ? Volume2 : VolumeX, value > 0 ? 'Wycisz' : 'Włącz dźwięk');
}
input('volume').oninput = () => volume(+input('volume').value);
click('mute', () => volume(+input('volume').value ? 0 : previous));
document.addEventListener('keydown', (e) => {
  if (
    remote.open ||
    guide.open ||
    downloads.open ||
    editor.open ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey
  )
    return;
  if (e.key === 'Escape') {
    if (document.body.classList.contains('expanded')) expand();
    hidePanel();
    return;
  }
  if (
    e.code === 'Space' &&
    e.target !== input('follow') &&
    e.target !== input('bluetooth') &&
    e.target !== lead &&
    (!(e.target instanceof HTMLButtonElement) ||
      !e.target.matches(':focus-visible') ||
      e.target.id === 'play')
  ) {
    e.preventDefault();
    if (!e.repeat) toggle();
  }
  if (
    !(e.target instanceof HTMLInputElement) &&
    e.target !== lead &&
    (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
  ) {
    e.preventDefault();
    step(e.key === 'ArrowLeft' ? -1 : 1);
  }
});
player.onFinish = pause;
player.onLoop = () => {
  if (practice) resetReading();
  draw(true);
};
player.onFallback = () =>
  notify('Nie udało się załadować wszystkich próbek pianina. Braki zastąpi dźwięk sinusoidalny.');
window.addEventListener('pagehide', pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && (mic.active || starting)) pause();
});
new ResizeObserver(layout).observe(el('sheet'));
volume(80);
load(score);
if (document.querySelector('meta[name=local-score]')) {
  const token = importRequest;
  fetch('./local.mscz')
    .then(async (response) => {
      if (!response.ok) throw new Error();
      const blob = await response.blob();
      if (token === importRequest) await openFile(new File([blob], 'Utwór.mscz'));
    })
    .catch(() => notify('Nie udało się otworzyć lokalnego utworu.'));
} else {
  const url = new URLSearchParams(location.search).get('url');
  if (url !== null) {
    promptUrl(url);
    void openUrl();
  }
}
