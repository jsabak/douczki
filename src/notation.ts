import {
  atBeat,
  pitchName,
  type Bar,
  type Clef,
  type Note,
  type Score,
  type Tone,
} from './score.ts';
import type { Verdict } from './pitch.ts';
import { caption } from './navigation.ts';
import { meterWidth, planSystems, staffLeft as left } from './layout.ts';

const NS = 'http://www.w3.org/2000/svg';
function svg<K extends keyof SVGElementTagNameMap>(
  parent: Element,
  tag: K,
  attrs: Record<string, string | number>,
) {
  const el = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
  parent.append(el);
  return el;
}
function line(parent: Element, x: number, y: number, x2: number, y2: number, width = 1) {
  return svg(parent, 'line', {
    x1: x,
    y1: y,
    x2,
    y2,
    stroke: 'currentColor',
    'stroke-width': width,
  });
}
function text(
  parent: Element,
  x: number,
  y: number,
  content: string,
  cls: string,
  anchor = 'middle',
) {
  const el = svg(parent, 'text', { x, y, class: cls, 'text-anchor': anchor, fill: 'currentColor' });
  el.textContent = content;
  return el;
}
function glyph(parent: Element, x: number, y: number, code: number) {
  return text(parent, x, y, String.fromCodePoint(code), 'music', 'start');
}
const clefs: Record<Clef, [number, number, number]> = {
  // SMuFL glyph, baseline from top of staff, diatonic step of bottom line
  G: [0xe050, 30, 30],
  G8vb: [0xe052, 30, 23],
  F: [0xe062, 10, 18],
  C3: [0xe05c, 20, 24],
  C4: [0xe05c, 10, 22],
};
const accidental = [0xe264, 0xe260, 0xe261, 0xe262, 0xe263];
const order = [3, 0, 4, 1, 5, 2, 6];
function keyAlter(tone: Tone, key: number) {
  const index = order.indexOf((tone.step + 7) % 7);
  return key > 0 && index < key ? 1 : key < 0 && index >= 7 + key ? -1 : 0;
}
function drawMeter(parent: Element, bar: Bar, x: number, top: number) {
  const group = svg(parent, 'g', {
    class: 'meter',
    'data-meter': bar.meter.join('/'),
    'data-measure': bar.index + 1,
  });
  const columns = Math.max(...bar.meter) > 9 ? 2 : 1;
  for (const [i, num] of bar.meter.entries()) {
    const digits = String(num);
    const start = x + 6 + (columns - digits.length) * 7.5;
    [...digits].forEach((ch, j) =>
      glyph(group, start + j * 15, top + 10 + i * 20, 0xe080 + Number(ch)),
    );
  }
}
function header(
  parent: Element,
  bar: Bar,
  part: number,
  left: number,
  top: number,
  showTime: boolean,
) {
  const clef = bar.clefs[part];
  const [code, offset] = clefs[clef];
  glyph(parent, left + 8, top + offset, code);
  let x = left + 44;
  const positions = bar.key < 0 ? [4, 1, 5, 2, 6, 3, 7] : [0, 3, -1, 2, 5, 1, 4];
  const delta = { G: 0, G8vb: 0, F: 2, C3: 1, C4: -1 }[clef];
  for (let i = 0; i < Math.abs(bar.key); i++) {
    glyph(parent, x, top + (positions[i] + delta) * 5, bar.key < 0 ? 0xe260 : 0xe262);
    x += 10;
  }
  if (showTime) drawMeter(parent, bar, x, top);
}
type Beam = { up: boolean; tip: number };
function drawBeams(row: Element, notes: Note[], cx: (n: Note) => number, y: number, clef: Clef) {
  const result = new Map<number, Beam>();
  let group: Note[] = [];
  for (const note of notes) {
    if (!note.tones.length || note.value >= 1 || note.beam === 'no') {
      group = [];
      continue;
    }
    if (note.beam === 'begin') group = [note];
    else if (group.length) group.push(note);
    if (note.beam !== 'end' || group.length < 2) continue;
    const steps = group.flatMap((n) => n.tones.map((t) => 40 - (t.step - clefs[clef][2]) * 5));
    const up = Math.min(...steps) + Math.max(...steps) > 40;
    const tip = up ? Math.min(...steps) - 34 : Math.max(...steps) + 34;
    const stem = (n: Note) => cx(n) + (up ? 5.3 : -5.3);
    const flags = (n: Note) => Math.round(-Math.log2(n.value));
    group.forEach((n, i) => {
      result.set(n.id, { up, tip });
      for (let flag = 0; flag < flags(n); flag++) {
        const h = y + tip + (up ? 1 : -1) * (2.2 + flag * 7);
        const next = group[i + 1];
        if (next && flags(next) > flag) line(row, stem(n) - 0.6, h, stem(next) + 0.6, h, 4.5);
        else if (!i || flags(group[i - 1]) <= flag)
          line(row, stem(n), h, stem(n) + (next ? 9 : -9), h, 4.5);
      }
    });
    group = [];
  }
  return result;
}
function drawNote(
  parent: Element,
  note: Note,
  x: number,
  y: number,
  clef: Clef,
  key: number,
  altered: Map<number, number>,
  beam?: Beam,
) {
  const g = svg(parent, 'g', { class: 'note', 'data-id': note.id, 'data-beat': note.start });
  const hint = svg(g, 'title', {});
  hint.textContent = note.tones.map((t) => pitchName(t.midi)).join(' / ') || 'Pauza';
  if (!note.tones.length) {
    const code = Math.max(0, Math.min(7, Math.round(Math.log2(4 / note.value))));
    glyph(g, x - 5, y + (code === 0 ? 10 : 20), 0xe4e3 + code);
    for (let d = 0; d < note.dots; d++) glyph(g, x + 10 + 5 * d, y + 15, 0xe1e7);
    return g;
  }
  const offsets = note.tones.map((t) => 40 - (t.step - clefs[clef][2]) * 5);
  const low = Math.max(...offsets),
    high = Math.min(...offsets);
  const up = beam?.up ?? high + low > 40;
  for (let h = -10; h >= high; h -= 10) line(g, x - 10, y + h, x + 10, y + h, 1.3);
  for (let h = 50; h <= low; h += 10) line(g, x - 10, y + h, x + 10, y + h, 1.3);
  for (const [i, tone] of note.tones.entries()) {
    const pos = y + offsets[i];
    if (tone.alter !== (altered.get(tone.step) ?? keyAlter(tone, key))) {
      glyph(g, x - 19, pos, accidental[tone.alter + 2]);
      altered.set(tone.step, tone.alter);
    }
    const head = note.value >= 4 ? 0xe0a2 : note.value === 2 ? 0xe0a3 : 0xe0a4;
    glyph(g, x - (note.value >= 4 ? 8.5 : 5.9), pos, head);
    for (let d = 0; d < note.dots; d++)
      glyph(g, x + 10 + 5 * d, pos - (offsets[i] % 10 === 0 ? 5 : 0), 0xe1e7);
  }
  if (note.value < 4) {
    const flags = Math.max(0, Math.round(-Math.log2(note.value)));
    const stem = x + (up ? 5.3 : -5.3);
    const length = 34 + Math.max(0, flags - 2) * 5;
    const tip = beam?.tip ?? (up ? Math.min(high - length, 20) : Math.max(low + length, 20));
    line(g, stem, y + (up ? low - 1 : high + 1), stem, y + tip, 1.25);
    if (flags && !beam) glyph(g, stem - 0.6, y + tip, 0xe240 + (flags - 1) * 2 + (up ? 0 : 1));
  }
  text(g, x, y - 16, '', 'mark');
  return g;
}

// Horizontal spacing depends on all parts, so a consonant or a rest never
// moves the other voices away from the same beat.
function measure(bar: Bar) {
  const widths = new Map<number, number>();
  for (const note of bar.notes) {
    const at = Math.round(note.start * 1e6) / 1e6;
    const need = Math.max(24 + note.dots * 5, Math.min(115, note.lyric.length * 7.6 + 6));
    widths.set(at, Math.max(need, widths.get(at) ?? 0));
  }
  if (!widths.size) widths.set(bar.start, 40);
  const slots = [...widths.keys()].sort((a, b) => a - b);
  const sizes = slots.map(
    (at, i) => widths.get(at)! + 6 * Math.sqrt((slots[i + 1] ?? bar.end) - at),
  );
  const before = bar.direction?.begin ? 16 : 0;
  const after = bar.direction?.times ? 16 : 0;
  const label = caption(bar.direction);
  const width = Math.max(
    // A sustained chord needs only one column, even across several staves.
    slots.length === 1 ? 72 : 110,
    Math.min(290, 48 + label.length * 8),
    sizes.reduce((a, b) => a + b, 0) + 12 + before + after,
  );
  return { bar, slots, sizes, width, before, after, label };
}
function repeatSign(row: Element, x: number, y: number, direction: 1 | -1) {
  line(row, x, y, x, y + 40, 3.8);
  line(row, x + direction * 5, y, x + direction * 5, y + 40, 1.2);
  for (const dy of [15, 25])
    svg(row, 'circle', { cx: x + direction * 10, cy: y + dy, r: 2, fill: 'currentColor' });
}
type Layout = ReturnType<typeof measure>;
type System = {
  el: HTMLDivElement;
  bars: Layout[];
  width: number;
  height: number;
  indent: number;
  showTime: boolean;
  scale: number;
  spacing: number;
  stretch: number;
  lyricY: number[];
  positions: { beat: number; x: number }[];
};
export class Sheet {
  private score: Score;
  private container: HTMLElement;
  private systems: System[] = [];
  private byBar = new Map<number, System>();
  private active?: System;
  private cursorX?: number;
  private selected = 0;
  private zoom = 1;
  private observer: IntersectionObserver;
  private feedback = new Map<number, Verdict>();
  private loop?: { first: number; last: number };
  private current?: SVGGElement;
  private nodes = new Map<number, SVGGElement>();
  private onSeek: (beat: number) => void;
  constructor(container: HTMLElement, score: Score, onSeek: (beat: number) => void) {
    this.container = container;
    this.score = score;
    this.onSeek = onSeek;
    this.observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const index = Number((entry.target as HTMLElement).dataset.row);
          const sys = this.systems[index];
          if (sys?.el !== entry.target) continue;
          if (entry.isIntersecting) this.paint(sys);
          else if (sys !== this.active) this.unpaint(sys);
        }
      },
      { root: container, rootMargin: '500px' },
    );
  }
  load(score: Score) {
    this.score = score;
    this.selected = 0;
    this.feedback.clear();
    this.loop = undefined;
    this.container.scrollTo(0, 0);
  }
  layout(zoom: number, beat: number) {
    this.zoom = zoom;
    this.observer.disconnect();
    this.byBar.clear();
    this.systems = [];
    this.nodes.clear();
    this.active = undefined;
    this.current = undefined;
    this.container.replaceChildren();
    const padding = parseFloat(getComputedStyle(this.container).paddingLeft);
    const available = this.container.clientWidth - padding * 2;
    const scale =
      this.zoom * (available < 600 ? Math.min(0.9, Math.max(0.69, available / 478)) : 1);
    const width = Math.max(340, available / scale);
    const bars = this.score.bars.map(measure);
    for (const { start, end, indent, showTime, width: size, stretch } of planSystems(bars, width)) {
      const group = bars.slice(start, end);
      const el = document.createElement('div');
      el.className = 'system';
      el.dataset.row = String(this.systems.length);
      // Keep all syllables on a staff aligned below its lowest sung note.
      const lyricY = this.score.parts.map(() => 73);
      for (const { bar } of group) {
        for (const note of bar.notes) {
          if (!note.lyric) continue;
          const bottom = clefs[bar.clefs[note.part]][2];
          for (const tone of note.tones)
            lyricY[note.part] = Math.max(lyricY[note.part], 40 + (bottom - tone.step) * 5 + 22);
        }
      }
      const extra = Math.max(...lyricY) - 73;
      const spacing = 107 + extra;
      const height = spacing * (this.score.parts.length - 1) + 147 + extra;
      el.style.width = size * scale + 'px';
      el.style.height = height * scale + 'px';
      const sys: System = {
        el,
        bars: group,
        width: size,
        height,
        indent,
        showTime,
        scale,
        spacing,
        stretch,
        lyricY,
        positions: [],
      };
      this.systems.push(sys);
      for (const layout of group) this.byBar.set(layout.bar.index, sys);
      this.container.append(el);
      this.observer.observe(el);
    }
    this.follow(beat, true);
  }
  private unpaint(sys: System) {
    if (!sys.el.childElementCount) return;
    for (const layout of sys.bars) for (const note of layout.bar.notes) this.nodes.delete(note.id);
    sys.el.replaceChildren();
    sys.positions = [];
  }
  private paint(sys: System) {
    if (sys.el.childElementCount) return;
    const { el, width, height, bars, indent, showTime, spacing, stretch, lyricY } = sys;
    const root = svg(el, 'svg', {
      viewBox: '0 0 ' + width + ' ' + height,
      width: '100%',
      height: '100%',
      role: 'img',
      'aria-label': 'Takty ' + (bars[0].bar.index + 1) + '–' + (bars.at(-1)!.bar.index + 1),
    });
    const top = 48,
      last = top + (this.score.parts.length - 1) * spacing + 40;
    const tint = svg(root, 'rect', {
      class: 'tint',
      x: 0,
      y: top - 20,
      width,
      height: spacing - 5,
      rx: 10,
    });
    tint.setAttribute('transform', 'translate(0 ' + this.selected * spacing + ')');
    const cursor = svg(root, 'g', { class: 'cursor', visibility: 'hidden' });
    svg(cursor, 'rect', {
      x: -10,
      y: top - 19,
      width: 20,
      height: last - top + 38,
      rx: 5,
      fill: 'currentColor',
      opacity: 0.11,
    });
    line(cursor, 0, top - 18, 0, last + 18, 1.5);
    svg(cursor, 'path', { d: 'M-6 24 h12 l-6 8Z', fill: 'currentColor' });
    const first = bars[0].bar;
    const rows = this.score.parts.map((name, i) => {
      const y = top + spacing * i;
      const row = svg(root, 'g', {
        class: 'staff' + (i === this.selected ? ' chosen' : ''),
        'data-part': i,
      });
      const label = text(
        row,
        left - 14,
        y + 25,
        name.length > 9 ? name.slice(0, 8) + '…' : name,
        'part',
        'end',
      );
      if (name.length > 7) {
        label.setAttribute('textLength', '58');
        label.setAttribute('lengthAdjust', 'spacingAndGlyphs');
      }
      for (let j = 0; j <= 4; j++) line(row, left, y + j * 10, width - 2, y + j * 10, 0.85);
      header(row, first, i, left, y, showTime);
      return row;
    });
    line(root, left, top, left, last, 1.3);
    if (rows.length > 1) {
      line(root, left - 4, top - 2, left - 4, last + 2, 3.8);
      for (const [y, dir] of [
        [top, -1],
        [last, 1],
      ])
        svg(root, 'path', {
          d:
            'M' +
            (left - 6) +
            ' ' +
            y +
            'q8 ' +
            dir * 2 +
            ' 12 ' +
            dir * 9 +
            'q-2 ' +
            -dir * 8 +
            ' -12 ' +
            -dir * 13 +
            'Z',
          fill: 'currentColor',
        });
    }
    let boundary = left,
      x = indent;
    for (const layout of bars) {
      const { bar, slots, sizes, before, after, label } = layout;
      if (bar !== first) {
        const meter = meterWidth(bar, this.score.bars[bar.index - 1]);
        if (meter) {
          rows.forEach((row, part) => drawMeter(row, bar, x, top + part * spacing));
          x += meter;
        }
      }
      const end = x + layout.width * stretch;
      const number = bar.index + 1;
      const marker = svg(root, 'g', { 'data-bar': number, class: 'bar-label' });
      svg(marker, 'rect', { x: boundary, y: 1, width: end - boundary, height: 20, rx: 5 });
      text(marker, boundary + 5, 16, String(number), 'measure-number', 'start');
      if (label) {
        const sign = text(marker, boundary + 34, 16, label, 'direction', 'start');
        if (label.length * 8 > end - boundary - 40) {
          sign.setAttribute('textLength', String(end - boundary - 40));
          sign.setAttribute('lengthAdjust', 'spacingAndGlyphs');
        }
        if (bar.direction?.endings) {
          line(marker, boundary + 30, 3, end - 3, 3).setAttribute('class', 'direction');
          line(marker, boundary + 30, 3, boundary + 30, 14).setAttribute('class', 'direction');
        }
      }
      this.highlightBar(marker, number);
      const positions = new Map<number, number>();
      const factor = (end - x - 12 - before - after) / sizes.reduce((a, b) => a + b, 0);
      let pos = x + 6 + before;
      for (const [i, beat] of slots.entries()) {
        const offset = sizes[i] * factor;
        const cx = pos + offset * 0.42;
        positions.set(beat, cx);
        sys.positions.push({ beat, x: cx });
        pos += offset;
      }
      for (const [part, row] of rows.entries()) {
        const y = top + part * spacing;
        const notes = bar.notes.filter((n) => n.part === part);
        const altered = new Map<number, number>();
        const cx = (n: Note) => positions.get(Math.round(n.start * 1e6) / 1e6)!;
        const beams = drawBeams(row, notes, cx, y, bar.clefs[part]);
        for (const [index, note] of notes.entries()) {
          const at = cx(note);
          const node = drawNote(
            row,
            note,
            at,
            y,
            bar.clefs[part],
            bar.key,
            altered,
            beams.get(note.id),
          );
          this.nodes.set(note.id, node);
          this.color(note.id);
          if (note.lyric) {
            const lyric = text(row, at, y + lyricY[part], note.lyric, 'lyric');
            if (note.lyric.length > 12) {
              lyric.setAttribute('textLength', '102');
              lyric.setAttribute('lengthAdjust', 'spacingAndGlyphs');
            }
            const next = notes.slice(index + 1).find((n) => n.lyric);
            if (note.hyphen) {
              const center = next
                ? (at + cx(next)) / 2 + (note.lyric.length - next.lyric.length) * 1.8
                : end - 5;
              text(row, center, y + lyricY[part], '-', 'lyric');
            }
          }
          if ((note.slur || note.tones.some((t) => t.tie)) && note.tones.length) {
            const to = notes[index + 1] ? cx(notes[index + 1]) : end;
            const levels = [...note.tones, ...(notes[index + 1]?.tones ?? [])].map(
              (t) => 40 - (t.step - clefs[bar.clefs[part]][2]) * 5,
            );
            const above = beams.get(note.id) ? !beams.get(note.id)!.up : levels[0] <= 20;
            const base = y + (above ? Math.min(...levels) - 9 : Math.max(...levels) + 9);
            const dir = above ? -1 : 1;
            svg(row, 'path', {
              d:
                'M' +
                at +
                ' ' +
                base +
                ' q' +
                (to - at) / 2 +
                ' ' +
                dir * 14 +
                ' ' +
                (to - at) +
                ' 0 q' +
                (at - to) / 2 +
                ' ' +
                dir * 10 +
                ' ' +
                (at - to) +
                ' 0',
              fill: 'currentColor',
            });
          }
        }
        if (before) repeatSign(row, x, y, 1);
        if (after) repeatSign(row, end, y, -1);
        else {
          const final = bar.index === this.score.bars.length - 1;
          line(row, end, y, end, y + 40, final ? 4 : 1.2);
          if (final) line(row, end - 6, y, end - 6, y + 40, 1.1);
        }
      }
      boundary = x = end;
    }
    root.addEventListener('click', (event) => {
      const x = (event.clientX - root.getBoundingClientRect().left) / sys.scale;
      if (x < left) return;
      const closest = sys.positions.reduce((a, b) =>
        Math.abs(a.x - x) < Math.abs(b.x - x) ? a : b,
      );
      this.onSeek(closest.beat);
    });
  }
  private highlightBar(marker: Element, number: number) {
    marker.classList.toggle(
      'repeated',
      !!this.loop && number >= this.loop.first && number <= this.loop.last,
    );
  }
  highlightLoop(loop?: { first: number; last: number }) {
    this.loop = loop;
    this.container
      .querySelectorAll<SVGGElement>('.bar-label')
      .forEach((marker) => this.highlightBar(marker, Number(marker.dataset.bar)));
  }
  select(part: number) {
    this.selected = part;
    for (const sys of this.systems) {
      sys.el
        .querySelector('.tint')
        ?.setAttribute('transform', 'translate(0 ' + part * sys.spacing + ')');
      sys.el
        .querySelectorAll('.staff')
        .forEach((el, i) => el.classList.toggle('chosen', part === i));
    }
  }
  follow(beat: number, force = false) {
    const bar = atBeat(this.score.bars, beat) ?? this.score.bars.at(-1)!;
    const sys = this.byBar.get(bar.index)!;
    const changed = this.active !== sys;
    if (changed) {
      this.active?.el.querySelector('.cursor')?.setAttribute('visibility', 'hidden');
      this.active = sys;
      this.paint(sys);
    }
    const positions = sys.positions;
    const current = positions.findLast((p) => p.beat <= beat + 1e-6) ?? positions[0];
    const x = beat >= this.score.duration ? sys.width - 3 : current.x;
    const note = atBeat(this.score.tracks[this.selected], beat);
    const node = note && this.nodes.get(note.id);
    if (this.current !== node) {
      this.current?.classList.remove('current');
      this.current = node;
      node?.classList.add('current');
    }
    // Avoid reading layout between attacks, even on high refresh rate screens.
    if (!changed && !force && this.cursorX === x) return;
    this.cursorX = x;
    const cursor = sys.el.querySelector('.cursor')!;
    if (changed) cursor.setAttribute('visibility', 'visible');
    cursor.setAttribute('transform', 'translate(' + x + ' 0)');
    const view = this.container;
    if (changed || force) {
      const top = sys.el.offsetTop;
      const bottom = top + sys.el.offsetHeight;
      const target = top + (this.selected * sys.spacing + 65) * sys.scale;
      if (top < view.scrollTop || bottom > view.scrollTop + view.clientHeight) {
        view.scrollTop =
          sys.el.offsetHeight > view.clientHeight ? target - view.clientHeight / 2 : top - 10;
      }
    }
    const offset = x * sys.scale;
    if (
      offset < view.scrollLeft + 30 ||
      offset > view.scrollLeft + view.clientWidth - 48 ||
      changed ||
      force
    )
      view.scrollLeft = offset > view.clientWidth - 48 ? offset - view.clientWidth / 3 : 0;
  }
  mark(id: number, result: Verdict) {
    if (this.feedback.get(id) === result) return;
    this.feedback.set(id, result);
    this.color(id);
  }
  unmark(id: number) {
    if (this.feedback.delete(id)) this.color(id);
  }
  private color(id: number) {
    const result = this.feedback.get(id);
    const node = this.nodes.get(id);
    if (!node) return;
    if (result) node.dataset.result = result;
    else delete node.dataset.result;
    const symbol = node.querySelector('.mark');
    if (symbol) symbol.textContent = result ? { good: '✓', low: '↓', high: '↑' }[result] : '';
  }
  clear() {
    const ids = [...this.feedback.keys()];
    this.feedback.clear();
    ids.forEach((id) => this.color(id));
  }
}
