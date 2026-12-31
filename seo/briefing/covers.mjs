/* The cover of each briefing: its own number, drawn once, and one sentence
   saying how to read it. The drawings live in brand/covers.mjs, except the
   dice, which count the thirty reports. */
import { cover } from '../../brand/covers.mjs';
import { dice } from './methodology-figures.mjs';
import { field } from './kit.mjs';
export const COVERS = {
  'year-one': [() => field([['k', 2], ['o', 28]], { cols: 6, r: 4.1 }), 'One dot is one company. The 28 hollow ones took the year off reporting Scope 3.'],
  'data-gap': [() => cover('data-gap', true), 'One dot is 1% of private-fund emissions data. The hollow ones are estimates: as much as 90%.'],
  denominator: [() => cover('denominator', true), 'The same loan twice, 60 solid dots. The company it was lent to grew from 120 to 180, so the lender’s share fell from a half to a third.'],
  'ledger-forecast': [() => cover('ledger-forecast', true), 'What has been recorded runs level on the left. What is forecast spreads to the right.'],
};
/** The picture on a card: any cover, or the dice set in the same frame. */
export const thumb = name => name === 'methods' ? dice().replace(/^<svg[^>]*?viewBox="[^"]*"/, '<svg class="cv" viewBox="-204 -30 1308 817.5"').replace(/class="([kgh])"/g, (_, k) => `class="cd${{ k: '', g: ' cb', h: ' ch' }[k]}"`).replace('class="q"', 'class="cd"') : cover(name);
