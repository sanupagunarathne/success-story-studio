// Deterministic text/timing alignment only; never changes approved prose or ASR input.
import {failure} from './common.mjs';
const normal=s=>s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[\u2019\u2018\u02bc]/gu,"'").replace(/[^\p{L}\p{N}']/gu,'');
const contractions={"can't":'cannot',"cannot":'cannot',"won't":'willnot',"don't":'donot',"doesn't":'doesnot',"didn't":'didnot',"isn't":'isnot',"aren't":'arenot',"wasn't":'wasnot',"weren't":'werenot',"haven't":'havenot',"hasn't":'hasnot',"hadn't":'hadnot',"couldn't":'couldnot',"wouldn't":'wouldnot',"shouldn't":'shouldnot',"mustn't":'mustnot',"i'm":'iam',"we're":'weare',"they're":'theyare',"you're":'youare',"it's":'itis',"i've":'ihave',"we've":'wehave',"they've":'theyhave',"i'll":'iwill',"we'll":'wewill',"they'll":'theywill',"let's":'letus'};
const small='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const tens={twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90};
const spellings={judgement:'judgment',judgements:'judgments'};
function numberText(text){
 const cleaned=text.normalize('NFKC').toLowerCase().replace(/[,.!?;:]$/,'').trim();
 if(cleaned.includes(',')&&!/^[-+]?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(cleaned))return null;
 const raw=cleaned.replaceAll(',','').replace(/^a (?=(?:hundred|thousand|million)(?:\s|$))/,'one ');
 if(/^[-+]?\d+(?:\.\d+)?$/.test(raw)){const negative=raw.startsWith('-'),[integer,fraction='']=raw.replace(/^[-+]/,'').split('.'),whole=integer.replace(/^0+(?=\d)/,''),tail=fraction.replace(/0+$/,'');return(negative&&(whole!=='0'||tail)?'-':'')+whole+(tail?'.'+tail:'');}
 const parts=raw.replace(/[\u2010\u2011\u2013\u2014-]/gu,' ').split(/\s+/);if(!parts.length||parts[0]==='and'||parts.at(-1)==='and')return null;
 if(['minus','negative'].includes(parts[0])){const positive=numberText(parts.slice(1).join(' '));return positive!==null?(positive==='0'?'0':positive.startsWith('-')?positive.slice(1):'-'+positive):null;}
 if(parts.includes('point')){const at=parts.indexOf('point'),whole=at?numberText(parts.slice(0,at).join(' ')):'0',dec=parts.slice(at+1).map(x=>small.indexOf(x));if(whole!==null&&dec.length&&dec.every(x=>x>=0&&x<=9))return numberText(whole+'.'+dec.join(''));return null;}
 if(parts.length>=2&&['nineteen','twenty'].includes(parts[0])){const rest=numberText(parts.slice(1).join(' '));if(rest!==null&&Number(rest)>=10&&Number(rest)<100)return String(small.indexOf(parts[0])===19?1900+Number(rest):2000+Number(rest));}
 let total=0,group=0,seen=false,lastUnit=false;
 for(const part of parts){
  if(part==='and'){if(!seen||!parts.includes('hundred')&&!parts.includes('thousand'))return null;continue;}
  const unit=small.indexOf(part);
  if(unit>=0){if(lastUnit)return null;group+=unit;lastUnit=true;seen=true;}
  else if(tens[part]){if(lastUnit||group%100!==0)return null;group+=tens[part];lastUnit=false;seen=true;}
  else if(part==='hundred'){if(!group||group>=10)return null;group*=100;lastUnit=false;}
  else if(part==='thousand'||part==='million'){if(!group)return null;total+=group*(part==='thousand'?1000:1000000);group=0;lastUnit=false;}
  else return null;
 }
 return seen?String(total+group):null;
}
function canonical(tokens){
 const text=tokens.join(' ').normalize('NFKC').replace(/[,.!?;:]$/,'');
 const unit=text.match(/^([$\u00a3\u20ac])(.+)$/)||text.match(/^(.+?)(%| percent| dollars?| pounds?| euros?)$/i);
 if(unit){const prefix=['$','\u00a3','\u20ac'].includes(unit[1]),amount=numberText(prefix?unit[2]:unit[1]),symbol=prefix?unit[1]:unit[2].trim().toLowerCase(),suffix={'$':'usd','\u00a3':'gbp','\u20ac':'eur','%':'percent',percent:'percent',dollar:'usd',dollars:'usd',pound:'gbp',pounds:'gbp',euro:'eur',euros:'eur'}[symbol];if(amount!==null&&suffix)return '#'+amount+suffix;}
 const number=numberText(text);if(number!==null)return '#'+number;
 return tokens.map(t=>contractions[normal(t)]||spellings[normal(t)]||normal(t).replaceAll("'",'')).join('');
}
function distance(a,b){
 let row=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(next[j-1]+1,row[j]+1,row[j-1]+(a[i-1]===b[j-1]?0:1));row=next;}return row[b.length];
}
function soundex(s){const codes={b:1,f:1,p:1,v:1,c:2,g:2,j:2,k:2,q:2,s:2,x:2,z:2,d:3,t:3,l:4,m:5,n:5,r:6};let result=s[0],previous=codes[s[0]];for(const c of s.slice(1)){const code=codes[c];if(code&&code!==previous)result+=code;if(c!=='h'&&c!=='w')previous=code;}return(result+'000').slice(0,4);}
function relation(a,b){
 const ca=canonical(a),cb=canonical(b);if(ca&&ca===cb)return {kind:'equivalent',cost:0};
 if(ca.startsWith('#')||cb.startsWith('#'))return null;
 const x=normal(a.join('')),y=normal(b.join(''));if(!x||!y)return null;
 // Explicit short ASR confusions need exact neighboring anchors and remain visible in the audit.
 if(a.length===1&&b.length===1&&['an|and','and|an','it|at','at|it'].includes(x+'|'+y))return {kind:'contextual-asr',cost:3};
 const edits=distance(x,y),name=a.every(t=>/^\p{Lu}/u.test(t));
 if(name&&Math.min(x.length,y.length)>=4&&edits<=2&&edits/Math.max(x.length,y.length)<=.4&&soundex(x)===soundex(y))return {kind:'proper-name-asr',cost:2+edits/10};
 if(a.length===1&&/[\u2010\u2011\u2013\u2014-]/u.test(a[0])&&Math.min(x.length,y.length)>=8&&edits<=2&&edits/Math.max(x.length,y.length)<=.25&&soundex(x)===soundex(y))return {kind:'orthographic-asr',cost:2+edits/10};
 return null;
}
export function alignCaptionWords(script,transcript,options={}){
 const spoken=script.trim().split(/\s+/u),n=spoken.length,m=transcript?.length;
 if(!script.trim()||!Array.isArray(transcript)||!m||n>1000||m>1200)throw failure('CAPTION_ALIGNMENT','Empty or excessive alignment input',409);
 for(let i=0;i<m;i++){const w=transcript[i];if(typeof w.text!=='string'||!w.text.trim()||!Number.isFinite(w.start)||!Number.isFinite(w.end)||w.start<0||w.end<=w.start||(i&&w.start<transcript[i-1].end-.001))throw failure('CAPTION_TIMING','Invalid or overlapping measured word timing',409);}
 const approved=new Map(),entries=options.spellings||[];
 if(!Array.isArray(entries)||entries.length>2||entries.length&&!/^[a-f0-9]{64}$/.test(options.authorizationSha256||''))throw failure('CAPTION_AUTHORIZATION','Invalid owner spelling authorization',409);
 for(const entry of entries){
  const {scriptIndex,sourceIndex,approvedText,observedText,start,end}=entry,key=scriptIndex+':'+sourceIndex,w=transcript[sourceIndex];
  if(!Number.isInteger(scriptIndex)||!Number.isInteger(sourceIndex)||approved.has(key)||spoken[scriptIndex]!==approvedText||!w||w.text!==observedText||w.start!==start||w.end!==end||!/^\p{Lu}[\p{L}]+$/u.test(approvedText)||normal(approvedText).length<4||!/^[\p{L}]+$/u.test(observedText))throw failure('CAPTION_AUTHORIZATION','Owner spelling entry differs from exact approved word or measured interval',409);
  approved.set(key,{kind:'owner-reviewed-name-asr',authorizationSha256:options.authorizationSha256,cost:3});
 }
 const reviewed=options.reviewedWords||[];
 if(!Array.isArray(reviewed)||entries.length+reviewed.length>2||reviewed.length&&!/^[a-f0-9]{64}$/.test(options.audioReviewAuthorizationSha256||''))throw failure('CAPTION_AUTHORIZATION','Invalid owner audio review',409);
 for(const entry of reviewed){
  const {scriptIndex,sourceIndex,approvedText,observedText,start,end}=entry,key=scriptIndex+':'+sourceIndex,w=transcript[sourceIndex];
  if(!Number.isInteger(scriptIndex)||!Number.isInteger(sourceIndex)||approved.has(key)||spoken[scriptIndex]!==approvedText||!w||w.text!==observedText||w.start!==start||w.end!==end||numberText(approvedText.replace(/[.,!?;:]$/,''))!==null||numberText(observedText.replace(/[.,!?;:]$/,''))!==null||!/^\p{L}+(?:['’]\p{L}+)*[.,!?;:]?$/u.test(approvedText)||!/^\p{L}+(?:['’]\p{L}+)*[.,!?;:]?$/u.test(observedText))throw failure('CAPTION_AUTHORIZATION','Audio review must bind one exact approved word and measured ASR interval; number/phrase overrides are refused',409);
  approved.set(key,{kind:'owner-reviewed-word-asr',authorizationSha256:options.audioReviewAuthorizationSha256,cost:3});
 }
 const table=Array.from({length:n+1},()=>Array(m+1).fill(null));table[0][0]={cost:0};
 const scriptGroups=spoken.map((_,i)=>Array.from({length:6},(_,k)=>spoken.slice(i,i+k+1))),asrGroups=transcript.map((_,i)=>Array.from({length:6},(_,k)=>transcript.slice(i,i+k+1).map(w=>w.text)));
 for(let i=0;i<n;i++)for(let j=Math.max(0,i-16);j<=Math.min(m-1,i+16);j++){
  const previous=table[i][j];if(!previous)continue;
  for(let a=1;a<=Math.min(6,n-i);a++)for(let b=1;b<=Math.min(6,m-j);b++){
   if(a>1&&b>1)continue;
   const match=relation(scriptGroups[i][a-1],asrGroups[j][b-1])||(a===1&&b===1?approved.get(i+':'+j):null);if(!match)continue;
   const cost=previous.cost+match.cost+.03*(a+b-2),old=table[i+a][j+b];
   if(!old||cost<old.cost-1e-9)table[i+a][j+b]={cost,i,j,a,b,kind:match.kind,...(match.authorizationSha256?{authorizationSha256:match.authorizationSha256}:{})};
  }
 }
 if(!table[n][m])throw failure('CAPTION_ALIGNMENT','Unmatched narration/transcript content; no omissions or unrelated substitutions admitted',409);
 const groups=[];let i=n,j=m;while(i||j){const g=table[i][j];groups.unshift(g);i=g.i;j=g.j;}
 for(const [key,review]of approved)if(!groups.some(g=>g.kind===review.kind&&g.i+':'+g.j===key))throw failure('CAPTION_AUTHORIZATION','Owner mapping was not consumed at its exact bound position',409);
 const fuzzy=groups.filter(g=>g.kind!=='equivalent');
 if(fuzzy.reduce((sum,g)=>sum+g.a,0)>Math.min(8,Math.max(1,Math.floor(n*.05))))throw failure('CAPTION_ALIGNMENT','Significant transcription mismatch requires review',409);
 for(let k=0;k<groups.length;k++)if(groups[k].kind!=='equivalent'&&((k>0&&groups[k-1].kind!=='equivalent')||(k+1<groups.length&&groups[k+1].kind!=='equivalent')||groups[k].kind==='contextual-asr'&&(k===0||k===groups.length-1)))throw failure('CAPTION_ALIGNMENT','Unanchored or consecutive transcription differences require review',409);
 const words=[];
 for(const g of groups){
  const source=transcript.slice(g.j,g.j+g.b),text=spoken.slice(g.i,g.i+g.a),start=source[0].start,end=source.at(-1).end;
  const weights=text.map(t=>Math.max(1,normal(t).length)),total=weights.reduce((s,v)=>s+v,0);let used=0;
  for(let k=0;k<g.a;k++){
   const from=k===0?start:words.at(-1).end;used+=weights[k];const to=k===g.a-1?end:Number((start+(end-start)*used/total).toFixed(6));
   if(to<=from)throw failure('CAPTION_TIMING','Merged interval too short to subdivide safely',409);
   words.push({text:text[k],start:from,end:to,originalText:source.map(w=>w.text).join(' '),sourceFirst:g.j,sourceLast:g.j+g.b-1,sourceIntervals:source.map(w=>({text:w.text,start:w.start,end:w.end})),alignment:g.kind,...(g.authorizationSha256?{ownerAuthorizationSha256:g.authorizationSha256}:{}),estimated:g.a>1,estimateMethod:g.a>1?'character-weighted subdivision of measured outer boundaries':null});
  }
 }
 return words;
}
