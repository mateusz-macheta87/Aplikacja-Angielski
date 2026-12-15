import { ALL_FACTS, ASK_CLIPS } from '../../src/engine/multiplication';
import { MATH_PL_SPRITE } from '../../src/data/mathPlAudioSprite';
import { STORY_IDS, STORY_TEMPLATES, storyContainerSentence, storyItemSentence } from '../../src/data/mathStories';
import { writeFileSync } from 'node:fs';
const W=['','jeden','dwa','trzy','cztery','pięć','sześć','siedem','osiem','dziewięć','dziesięć','jedenaście','dwanaście','trzynaście','czternaście','piętnaście','szesnaście','siedemnaście','osiemnaście','dziewiętnaście'];
const T=['','','dwadzieścia','trzydzieści','czterdzieści','pięćdziesiąt','sześćdziesiąt'];
const word=(n:number)=> n<20?W[n]: T[Math.floor(n/10)]+(n%10?' '+W[n%10]:'');
type P={key:string,text:string};
const facts:P[]=[];
for (const f of ALL_FACTS){ if(!MATH_PL_SPRITE[`q:${f.key}`]){
  facts.push({key:`q:${f.key}`,text:`Ile to ${f.a} razy ${f.b}?`},{key:`a:${f.key}`,text:`${f.a} razy ${f.b} to ${f.product}.`},{key:`r:${f.key}`,text:`${f.a} razy ile to ${f.product}?`});}}
const nums:P[]=[];
const need=new Set<number>(); for(const f of ALL_FACTS) for(let k=1;k<=f.a;k++) need.add(k*f.b);
for(const n of [...need].sort((x,y)=>x-y)) if(!MATH_PL_SPRITE[`n:${n}`]) nums.push({key:`n:${n}`,text:word(n)});
const asks:P[]=Object.entries(ASK_CLIPS).map(([key,text])=>({key,text}));
const stories:P[][]=STORY_IDS.map(id=>{const ps:P[]=[];for(let n=2;n<=10;n++)ps.push({key:`story:${id}:c:${n}`,text:storyContainerSentence(id,n)});for(let n=2;n<=10;n++)ps.push({key:`story:${id}:i:${n}`,text:storyItemSentence(id,n)});ps.push({key:`story:${id}:q`,text:STORY_TEMPLATES[id].question});return ps;});
const batches=[{name:'b12',items:[...facts,...asks]},{name:'b13',items:nums},...stories.map((s,i)=>({name:`b${14+i}`,items:s}))];
let total=0;
const out=batches.map(b=>{const prompt='[warmly] '+b.items.map(p=>p.text).join(' … ');total+=prompt.length;console.log(b.name,b.items.length,prompt.length);return {...b,prompt};});
console.log('total',total);
writeFileSync('batches65.json',JSON.stringify(out,null,1));
