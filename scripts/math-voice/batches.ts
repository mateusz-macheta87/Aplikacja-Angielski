import { ALL_FACTS } from '../../src/engine/multiplication';
import { writeFileSync } from 'node:fs';
type P = { key: string; text: string };
const batches: P[][] = [];
// group facts into batches of ~ 9-10 facts (27-30 phrases)
const facts = [...ALL_FACTS];
for (let i = 0; i < facts.length; i += 9) {
  const chunk = facts.slice(i, i + 9);
  const ps: P[] = [];
  for (const f of chunk) {
    ps.push({ key: `q:${f.key}`, text: `Ile to ${f.a} razy ${f.b}?` });
    ps.push({ key: `a:${f.key}`, text: `${f.a} razy ${f.b} to ${f.product}.` });
    ps.push({ key: `r:${f.key}`, text: `${f.a} razy ile to ${f.product}?` });
  }
  batches.push(ps);
}
const extras: P[] = [
  ['celebrate:3','Mistrzowsko!'],['celebrate:ok','Brawo!'],['celebrate:try','Dobra próba!'],
  ['lightning:record','Nowy rekord!'],['lightning:fast','Super szybko!'],['riddle:almost','Prawie! Policz po kolei.'],
  ...[2,10,5,3,4,6,7,8,9].map(n=>[`greet:table-${n}`,`Cześć! Dziś ćwiczymy razy ${n}.`]),
  ['greet:mixed','Cześć! Dziś mieszanka wszystkich tabliczek.'],['greet:test','Cześć! Dziś wielki sprawdzian. Dasz radę!'],
  ['greet:done','Brawo! Cała tabliczka zrobiona. Zagraj w Błyskawicę!'],
].map(([key,text])=>({key,text}));
batches.push(extras);
const out = batches.map((ps,i)=>({ i, prompt: '[warmly] ' + ps.map(p=>p.text).join(' … '), keys: ps.map(p=>p.key), texts: ps.map(p=>p.text) }));
writeFileSync('batches.json', JSON.stringify(out, null, 1));
let total=0; for (const b of out){ total+=b.prompt.length; console.log(b.i, b.keys.length, b.prompt.length); }
console.log('total chars', total);
