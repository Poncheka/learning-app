// Hand-made covers for real Pliny stories, in the shape-list form a model returns. All pass check().
export const SAMPLES = [
  { title: 'The octopus that carries a coconut', cover: { anchor: 'coconut shell', twist: 'something small and bright hiding between the halves', idea: 'two black halves closing on a yellow dot, on a seabed', bg: 'blue', shapes: [
    { t: 'half', x: 100, y: 86, r: 76, dir: 'up', c: 'ink' }, { t: 'half', x: 100, y: 110, r: 76, dir: 'down', c: 'ink' }, { t: 'circle', x: 100, y: 98, r: 11, c: 'yellow' }, { t: 'bar', x: 0, y: 178, w: 200, h: 22, c: 'lilac' } ] } },
  { title: 'The actress who ran a bank in a nightgown', cover: { anchor: 'coin', twist: 'a red nightgown where the face should be', idea: 'a huge black coin with a red triangle on it, a small coin rolling away', bg: 'yellow', shapes: [
    { t: 'circle', x: 124, y: 96, r: 84, c: 'ink' }, { t: 'wedge', x: 96, y: 48, w: 56, h: 86, dir: 'up', c: 'vermilion' }, { t: 'circle', x: 22, y: 176, r: 12, c: 'ink' } ] } },
  { title: 'The library that lends people', cover: { anchor: 'bookshelf', twist: 'one of the books is a round red thing', idea: 'spines on a shelf, one of them a circle', bg: 'paper', shapes: [
    { t: 'bar', x: 30, y: 36, w: 36, h: 116, c: 'ink' }, { t: 'bar', x: 72, y: 60, w: 36, h: 92, c: 'blue' },
    { t: 'circle', x: 136, y: 128, r: 24, c: 'vermilion' }, { t: 'bar', x: 166, y: 48, w: 34, h: 104, c: 'ink' }, { t: 'bar', x: 0, y: 152, w: 200, h: 18, c: 'ink' } ] } },
  { title: 'The man who sold the Brooklyn Bridge', cover: { anchor: 'bridge', twist: 'a price tag hanging under it', idea: 'one great arch over black water, a red dot dangling below', bg: 'yellow', shapes: [
    { t: 'ring', x: 100, y: 140, r: 96, w: 18, c: 'ink' }, { t: 'bar', x: 0, y: 140, w: 200, h: 60, c: 'ink' }, { t: 'circle', x: 150, y: 170, r: 14, c: 'vermilion' } ] } },
  { title: 'The fish that lives without red blood', cover: { anchor: 'blood cells', twist: 'one of the red cells is drained to an outline', idea: 'four red dots, one empty, over blue water and a pale fish', bg: 'ink', shapes: [
    { t: 'half', x: 100, y: 200, r: 98, dir: 'up', c: 'blue' }, { t: 'dots', x: 34, y: 52, cols: 4, rows: 1, gap: 44, r: 16, c: 'vermilion', missing: 2 },
    { t: 'wedge', x: 124, y: 134, w: 76, h: 44, dir: 'left', c: 'paper' } ] } },
  { title: 'A pope put a dead pope on trial', cover: { anchor: 'throne', twist: 'a second throne facing it, its occupant only a dashed outline', idea: 'two thrones, one sitter solid and one dashed', bg: 'lilac', shapes: [
    { t: 'bar', x: 30, y: 36, w: 24, h: 164, c: 'ink' }, { t: 'bar', x: 54, y: 112, w: 48, h: 18, c: 'ink' }, { t: 'circle', x: 78, y: 82, r: 22, c: 'yellow' },
    { t: 'bar', x: 146, y: 36, w: 24, h: 164, c: 'ink' }, { t: 'ring', x: 122, y: 82, r: 20, w: 8, c: 'ink', dash: true } ] } },
  { title: 'The sewer alligators that became a legend', cover: { anchor: 'manhole', twist: 'a yellow jaw sliding out from under the street', idea: 'a manhole cover above a black street with a jaw in it', bg: 'vermilion', shapes: [
    { t: 'circle', x: 100, y: 76, r: 58, c: 'ink' }, { t: 'dots', x: 72, y: 48, cols: 3, rows: 3, gap: 28, r: 8, c: 'paper', missing: null },
    { t: 'bar', x: 0, y: 150, w: 200, h: 50, c: 'ink' }, { t: 'wedge', x: 24, y: 160, w: 120, h: 28, dir: 'right', c: 'yellow' } ] } },
  { title: 'The cult that released nerve gas on a subway', cover: { anchor: 'tunnel', twist: 'a pale cloud coming out of it instead of a train', idea: 'a black tunnel mouth with a lilac cloud inside', bg: 'paper', shapes: [
    { t: 'half', x: 100, y: 156, r: 92, dir: 'up', c: 'ink' }, { t: 'circle', x: 100, y: 118, r: 32, c: 'lilac' }, { t: 'bar', x: 0, y: 156, w: 200, h: 44, c: 'ink' } ] } },
];
