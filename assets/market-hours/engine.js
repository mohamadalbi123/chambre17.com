// Exchange wall-clock schedules are converted to instants before display conversion.
const formatters = new Map();
const HOUR = 3600000;
export function parts(ms, zone) {
  if (!formatters.has(zone)) formatters.set(zone, new Intl.DateTimeFormat('en-CA', {timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}));
  return Object.fromEntries(formatters.get(zone).formatToParts(ms).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
}
export function dateIn(ms, zone) { const p=parts(ms,zone); return `${p.year}-${p.month}-${p.day}`; }
export function addDays(date, n) { return new Date(Date.parse(date+'T12:00:00Z')+n*24*HOUR).toISOString().slice(0,10); }
export function weekday(date) { return new Date(date+'T12:00:00Z').getUTCDay(); }
export function offsetMinutes(ms,zone) { const p=parts(ms,zone); return (Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second)-Math.floor(ms/1000)*1000)/60000; }
export function wall(date,time,zone) {
  const target=Date.parse(`${date}T${time}:00Z`);
  const offsets=new Set([-36,-12,0,12,36].map(h=>offsetMinutes(target+h*HOUR,zone)));
  const candidates=[...offsets].map(o=>target-o*60000).sort((a,b)=>a-b);
  const exact=candidates.filter(t=>{const p=parts(t,zone);return dateIn(t,zone)===date && `${p.hour}:${p.minute}`===time;});
  if (exact.length) return exact[0]; // Earlier occurrence of an ambiguous wall time.
  // Compatible forward resolution for a skipped wall time, e.g. DST at midnight.
  return candidates.filter(t=>dateIn(t,zone)>=date && t+offsetMinutes(t,zone)*60000>=target)[0] ?? candidates.at(-1);
}
export function dayBounds(date,zone) { return [wall(date,'00:00',zone),wall(addDays(date,1),'00:00',zone)]; }
export function offsetLabel(ms,zone) { const m=offsetMinutes(ms,zone),a=Math.abs(m); return `UTC${m<0?'−':'+'}${String(Math.floor(a/60)).padStart(2,'0')}:${String(a%60).padStart(2,'0')}`; }
export const rows=[
 {id:'sydney',name:'Sydney',zone:'Australia/Sydney',open:'07:00',close:'16:00',group:'Forex · reference sessions',color:'#b295ff'},
 {id:'tokyo',name:'Tokyo',zone:'Asia/Tokyo',open:'09:00',close:'18:00',color:'#f59a81'},
 {id:'london',name:'London',zone:'Europe/London',open:'08:00',close:'17:00',color:'#61cdb6'},
 {id:'newyork',name:'New York',zone:'America/New_York',open:'08:00',close:'17:00',color:'#78b9fa'},
 {id:'overnight',name:'Overnight',zone:'America/New_York',group:'US equities · NYSE Arca',color:'#a79aff'},
 {id:'premarket',name:'Pre-market',zone:'America/New_York',color:'#74b5e9'},
 {id:'regular',name:'Regular session',zone:'America/New_York',color:'#67d4ad'},
 {id:'afterhours',name:'After-hours',zone:'America/New_York',color:'#e4ae72'},
 {id:'equityclosed',name:'Maintenance / closed',zone:'America/New_York',color:'#798493',closure:true},
 {id:'gold',name:'COMEX Gold · GC',zone:'America/Chicago',group:'Gold futures · CME Globex',color:'#e0bf6f'},
 {id:'goldclosed',name:'Maintenance / closed',zone:'America/Chicago',color:'#798493',closure:true}
];
// Reviewed NYSE published holiday table; no extrapolation beyond calendar coverage.
export const nyseHolidays=new Set([
 '2026-01-01','2026-01-19','2026-02-16','2026-04-03','2026-05-25','2026-06-19','2026-07-03','2026-09-07','2026-11-26','2026-12-25',
 '2027-01-01','2027-01-18','2027-02-15','2027-03-26','2027-05-31','2027-06-18','2027-07-05','2027-09-06','2027-11-25','2027-12-24',
 '2028-01-17','2028-02-21','2028-04-14','2028-05-29','2028-06-19','2028-07-04','2028-09-04','2028-11-23','2028-12-25']);
const early=new Set(['2026-11-27','2026-12-24','2027-11-26','2028-07-03','2028-11-24']);
const business=d=>weekday(d)>0&&weekday(d)<6&&!nyseHolidays.has(d);
export function merge(intervals) {
 const out=[]; for(const i of [...intervals].sort((a,b)=>a[0]-b[0])) {const last=out.at(-1); if(last&&i[0]<=last[1]) last[1]=Math.max(last[1],i[1]); else out.push([...i]);} return out;
}
function complement(intervals,start,end) {const out=[];let cursor=start;for(const [a,b] of merge(intervals)){if(b<=start||a>=end)continue;if(a>cursor)out.push([cursor,Math.min(a,end)]);cursor=Math.max(cursor,b);}if(cursor<end)out.push([cursor,end]);return out;}
export function buildSchedule(start,end) {
 const result=Object.fromEntries(rows.map(r=>[r.id,[]])); const unknown={equity:[],gold:[]};
 const first=addDays(new Date(start).toISOString().slice(0,10),-3),last=addDays(new Date(end).toISOString().slice(0,10),3);
 const add=(id,d,o,c,z,previous=false)=>result[id].push([wall(previous?addDays(d,-1):d,o,z),wall(d,c,z)]);
 for(let d=first;d<=last;d=addDays(d,1)) {
  const wd=weekday(d),ny='America/New_York',ct='America/Chicago';
  for(const row of rows.filter(r=>r.open)) if(wd>0&&wd<6) add(row.id,d,row.open,row.close,row.zone);
  if(d<'2026-12-07'||d>'2028-12-31') unknown.equity.push([wall(addDays(d,-1),'21:00',ny),wall(d,'20:00',ny)]);
  else if(business(d)) {add('overnight',d,'21:00','04:00',ny,true); add('premarket',d,'04:00','09:30',ny);add('regular',d,'09:30',early.has(d)?'13:00':'16:00',ny);add('afterhours',d,early.has(d)?'13:00':'16:00',early.has(d)?'17:00':'20:00',ny);}
  // GC ordinary sessions: previous evening 17:00 CT through trade-day 16:00 CT.
  // Confirmed Christmas 2026 and New Year 2027 overrides. Other future holiday
  // windows are deliberately unknown until CME's final product schedule is reviewed.
  if(d<'2026-12-07'||d>'2027-12-31') {unknown.gold.push([wall(addDays(d,-1),'17:00',ct),wall(d,'17:00',ct)]);continue;}
  const pending=new Set(['2027-01-18','2027-02-15','2027-03-26','2027-05-31','2027-06-18','2027-07-05','2027-09-06','2027-11-25','2027-11-26','2027-12-24']);
  if(pending.has(d)) unknown.gold.push([wall(addDays(d,-1),'17:00',ct),wall(wd===5?addDays(d,2):d,'17:00',ct)]);
  else if(wd>0&&wd<6&&!['2026-12-25','2027-01-01'].includes(d)) add('gold',d,'17:00',d==='2026-12-24'?'12:45':'16:00',ct,true);
 }
 for(const row of rows) result[row.id]=merge(result[row.id]);
 const equities=['overnight','premarket','regular','afterhours'].flatMap(id=>result[id]);
 result.equityclosed=complement([...equities,...unknown.equity],start,end);
 result.goldclosed=complement([...result.gold,...unknown.gold],start,end);
 return {intervals:result,unknown:{equity:merge(unknown.equity),gold:merge(unknown.gold)}};
}
export function status(schedule,id,at) {
 const group=['gold','goldclosed'].includes(id)?'gold':['overnight','premarket','regular','afterhours','equityclosed'].includes(id)?'equity':null;
 const uncertain=group?schedule.unknown[group]:[];
 if(uncertain.some(([a,b])=>at>=a&&at<b))return {unknown:true,open:false,next:null};
 const ranges=schedule.intervals[id],active=ranges.find(([a,b])=>at>=a&&at<b);
 let next=active?active[1]:ranges.find(([a])=>a>at)?.[0];
 const unknownStart=uncertain.find(([a])=>a>at)?.[0];
 if(unknownStart && (!next||unknownStart<next))next=null;
 return {open:!!active,next:next??null,unknown:false};
}
export function overlaps(schedule,start,end) {
 const events=rows.filter(r=>r.open).flatMap(r=>schedule.intervals[r.id].flatMap(([a,b])=>[[Math.max(a,start),1],[Math.min(b,end),-1]]).filter(([t])=>t>=start&&t<=end));
 const times=[...new Set([start,end,...events.map(e=>e[0])])].sort((a,b)=>a-b),out=[];
 for(let i=0;i<times.length-1;i++){const a=times[i],b=times[i+1];const n=rows.filter(r=>r.open&&schedule.intervals[r.id].some(([s,e])=>s<=a&&e>a)).length;if(n>=2)out.push([a,b]);}return merge(out);
}
