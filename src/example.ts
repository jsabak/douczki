// An original eight-bar vocal exercise. Use the same import path as an MSCX file.
const melodies = [
  '64 67 69 67 64|65 69 67 65 64|62 64 65 67 69|67 64 62|64 67 72 71 69|67 65 64 62 60|62 64 65 64 62|60',
  '60 64 65 64 60|60 65 64 62 60|59 60 62 64 65|64 60 59|60 64 67 67 65|64 62 60 59 57|59 60 62 60 59|55',
  '55 60 60 60 55|57 60 60 57 55|55 55 57 60 60|60 55 55|55 60 64 62 60|60 57 55 55 52|55 55 57 55 55|52',
  '48 48 53 48 48|53 53 48 50 48|43 48 50 48 53|48 48 43|48 48 48 43 53|48 50 48 43 45|43 48 50 43 43|48',
];
const words =
  'Ra- nek bu- dzi las,|słoń- ce wo- ła nas.|Pły- nie ci- chy śpiew|po- śród drzew.|Ra- zem każ- dy głos|nie- sie się przez most.|Słu- chaj, jak brzmi ten|ton.'.split(
    '|',
  );
function staff(line: string, i: number) {
  const clef = ['G', 'G', 'G8vb', 'F'][i];
  return (
    '<Staff id="' +
    (i + 1) +
    '">' +
    line
      .split('|')
      .map((bar, b) => {
        const notes = bar.split(' ');
        const values =
          notes.length === 1
            ? ['whole']
            : notes.length === 3
              ? ['quarter', 'quarter', 'half']
              : ['quarter', 'eighth', 'eighth', 'quarter', 'quarter'];
        return (
          '<Measure><voice>' +
          (b === 0 ? '<Clef><concertClefType>' + clef + '</concertClefType></Clef>' : '') +
          notes
            .map((pitch, n) => {
              const lyric = words[b].split(' ')[n];
              return (
                '<Chord><durationType>' +
                values[n] +
                '</durationType>' +
                (i % 2 === 0
                  ? '<Lyrics><text>' +
                    lyric.replace('-', '') +
                    '</text>' +
                    (lyric.endsWith('-') ? '<syllabic>begin</syllabic>' : '') +
                    '</Lyrics>'
                  : '') +
                '<Note><pitch>' +
                pitch +
                '</pitch></Note></Chord>'
              );
            })
            .join('') +
          '</voice></Measure>'
        );
      })
      .join('') +
    '</Staff>'
  );
}
export const example =
  '<museScore version="4.0"><Score><metaTag name="workTitle">Poranek</metaTag><metaTag name="composer">Ćwiczenie na cztery głosy</metaTag>' +
  ['S', 'A', 'T', 'B']
    .map((label) => '<Part><Staff/><trackName>' + label + '</trackName></Part>')
    .join('') +
  melodies.map(staff).join('') +
  '</Score></museScore>';
