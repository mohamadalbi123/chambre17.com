import {rows,dateIn,dayBounds,offsetLabel,buildSchedule,status,overlaps,merge} from './engine.js?v=20261209-2';
import fallbackZones from './timezones.js';
const $=id=>document.getElementById(id);
const zoneKey='chambre17.market-hours.timezone',themeKey='chambre17.market-hours.theme';
function read(key){try{return localStorage.getItem(key);}catch{return null;}}
function save(key,value){try{if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value);}catch{$('zone-message').textContent='Preferences cannot be saved in this browser session.';}}
function validZone(zone){try{new Intl.DateTimeFormat('en',{timeZone:zone}).format();return true;}catch{return false;}}
function detectLocalZone(){const z=Intl.DateTimeFormat().resolvedOptions().timeZone;return z&&validZone(z)?z:'UTC';}
const stored=read(zoneKey);
let manual=!!stored&&validZone(stored),zone=manual?stored:detectLocalZone(),live=true,selected=Date.now(),date=dateIn(selected,zone),bounds,schedule;
let timezoneList;
try{timezoneList=Intl.supportedValuesOf('timeZone');}catch{timezoneList=fallbackZones;}
timezoneList=[...new Set(['UTC',...timezoneList,...fallbackZones.filter(validZone),zone])].sort();
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
function time(ms,seconds=false){return new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',...(seconds?{second:'2-digit'}:{}),hourCycle:'h23'}).format(ms);}
function stamp(ms){return new Intl.DateTimeFormat('en-GB',{timeZone:zone,day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',timeZoneName:'shortOffset',hourCycle:'h23'}).format(ms);}
function position(t){return Math.max(0,Math.min(100,(t-bounds[0])/(bounds[1]-bounds[0])*100));}
function duration(ms){const minutes=Math.max(1,Math.ceil(ms/60000)),days=Math.floor(minutes/1440),hours=Math.floor(minutes%1440/60),mins=minutes%60;return `${days?days+'d ':''}${hours?hours+'h ':''}${mins||!hours?mins+'m':''}`.trim();}
function zoneOptions(query=''){
 const words=query.toLowerCase().replaceAll('_',' ').trim().split(/\s+/);
 const matches=timezoneList.filter(z=>words.every(w=>z.toLowerCase().replaceAll('_',' ').includes(w)));
 $('timezone').replaceChildren();
 for(const z of [...new Set([zone,...matches])]){const o=make('option','',z.replaceAll('_',' '));o.value=z;o.selected=z===zone;$('timezone').append(o);}
 $('zone-message').textContent=query?`${matches.length} matches in the timezone list.`:'';
}
const forex=rows.filter(r=>r.open);
const equity=rows.filter(r=>['overnight','premarket','regular','afterhours'].includes(r.id));
const displayRows=[...forex.map((r,i)=>({...r,flag:['🇦🇺','🇯🇵','🇬🇧','🇺🇸'][i],country:['Australia','Japan','United Kingdom','United States'][i],ids:[r.id]})),{id:'equity',name:'US stocks',flag:'🇺🇸',country:'United States',ids:equity.map(r=>r.id)},{id:'gold',name:'Gold',flag:'🇺🇸',country:'United States',ids:['gold']}];
const views=new Map();
for(const row of displayRows){
 const line=make('div','session-row'),label=make('div','row-label'),title=make('div','row-title'),flag=make('span','flag',row.flag),state=make('div','status'),countdown=make('div','countdown'),track=make('div','track');
 flag.setAttribute('role','img');flag.setAttribute('aria-label',row.country);title.append(flag,make('span','',row.name));label.append(title,state,countdown);track.dataset.row=row.id;line.append(label,track);$('session-rows').append(line);views.set(row.id,{state,countdown,track});
}
function drawBar(track,a,b,color,label,unknown=false){
 if(b<=bounds[0]||a>=bounds[1])return;
 const start=Math.max(a,bounds[0]),end=Math.min(b,bounds[1]),bar=make('div','bar'+(unknown?' unknown':''));
 bar.style.left=position(start)+'%';bar.style.width=(position(end)-position(start))+'%';bar.style.setProperty('--bar',color);bar.title=`${label}: ${stamp(a)} → ${stamp(b)} · ${zone}`;bar.setAttribute('aria-label',bar.title);bar.dataset.start=a;bar.dataset.end=b;track.append(bar);
}
function rebuild(){
 bounds=dayBounds(date,zone);schedule=buildSchedule(bounds[0]-2*86400000,bounds[1]+12*86400000);
 schedule.intervals.equity=merge(equity.flatMap(r=>schedule.intervals[r.id]));
 const hours=(bounds[1]-bounds[0])/3600000;$('chart').style.setProperty('--hours',hours);
 $('axis').replaceChildren();const ticks=[];for(let t=bounds[0];t<bounds[1];t+=3600000)ticks.push(t);ticks.push(bounds[1]);
 const labels=ticks.map((t,i)=>i===ticks.length-1?'24':time(t).replace(':00',''));
 ticks.forEach((t,i)=>{const repeated=labels.filter(l=>l===labels[i]).length>1;const tick=make('span','tick'+(repeated?' repeated':''),labels[i]+(repeated?(labels.indexOf(labels[i])===i?'a':'b'):''));tick.style.left=position(t)+'%';tick.title=stamp(t);$('axis').append(tick);});
 $('cursor').max=String(Math.round((bounds[1]-bounds[0])/60000)-1);
 for(const row of displayRows){const track=views.get(row.id).track;track.replaceChildren();if(row.open)for(const [a,b] of overlaps(schedule,...bounds)){const band=make('div','overlap');band.style.left=position(a)+'%';band.style.width=(position(b)-position(a))+'%';track.append(band);}for(const id of row.ids){const source=rows.find(r=>r.id===id);for(const [a,b] of schedule.intervals[id])drawBar(track,a,b,source.color,source.name);}const group=row.id==='equity'?'equity':row.id==='gold'?'gold':null;if(group)for(const [a,b]of schedule.unknown[group])drawBar(track,a,b,'#d5ae6a','Holiday hours need review',true);}
}
function rowStatus(row){
 if(row.id!=='equity')return status(schedule,row.id,selected);
 if(schedule.unknown.equity.some(([a,b])=>selected>=a&&selected<b))return {unknown:true};
 const active=equity.find(r=>status(schedule,r.id,selected).open);
 const base=status(schedule,'equity',selected);
 const unknownStart=schedule.unknown.equity.find(([a])=>a>selected)?.[0];
 if(unknownStart&&(!base.next||unknownStart<base.next))base.next=null;
 return {...base,phase:active?.name,next:active?status(schedule,active.id,selected).next:base.next};
}
function update(){
 const now=Date.now();if(!manual){const detected=detectLocalZone();if(detected!==zone){zone=detected;zoneOptions();date=dateIn(live?now:selected,zone);rebuild();}}
 if(live){selected=now;const d=dateIn(now,zone);if(d!==date){date=d;rebuild();}}
 $('clock').textContent=time(now,true);$('clock').dateTime=new Date(now).toISOString();
 $('today').textContent=new Intl.DateTimeFormat('en-GB',{timeZone:zone,day:'numeric',month:'short'}).format(now);
 $('zone-label').textContent=offsetLabel(selected,zone);
 $('selected').textContent=live?'Today':time(selected);
 $('live').hidden=live;
 $('cursor').value=String(Math.floor((selected-bounds[0])/60000));$('cursor').setAttribute('aria-valuetext',`${stamp(selected)} ${zone}`);
 $('chart').style.setProperty('--cursor-position',position(selected)+'%');
 const warnings=[];
 for(const row of displayRows){const s=rowStatus(row),v=views.get(row.id);v.state.textContent=s.unknown?'Needs review':s.open?(s.phase?'Open · '+s.phase.replace('Regular session','Regular'):'Open'):'Closed';v.state.className='status'+(s.unknown?' uncertain':s.open?' active':'');v.countdown.textContent=s.unknown?'Holiday hours unverified':s.next?`${s.open?'Closes':'Opens'} in ${duration(s.next-selected)}`:'Next time unverified';v.track.querySelectorAll('.bar').forEach(b=>b.classList.toggle('active',!b.classList.contains('unknown')&&selected>=+b.dataset.start&&selected<+b.dataset.end));}
 if(Object.values(schedule.unknown).some(ranges=>ranges.some(([a,b])=>a<bounds[1]&&b>bounds[0])))warnings.push('Some holiday hours need review.');
 $('calendar-note').textContent=warnings.join(' ');$('calendar-note').hidden=!warnings.length;
}
function chooseZone(next,local=false){if(!validZone(next))return;zone=next;manual=!local;save(zoneKey,local?null:zone);$('zone-search').value='';zoneOptions();$('timezone-search-panel').open=false;date=dateIn(selected,zone);rebuild();update();}
$('zone-search').addEventListener('input',e=>zoneOptions(e.target.value));
$('timezone').addEventListener('change',e=>chooseZone(e.target.value));
$('local-zone').addEventListener('click',()=>chooseZone(detectLocalZone(),true));
$('live').addEventListener('click',()=>{live=true;selected=Date.now();date=dateIn(selected,zone);rebuild();update();});
$('cursor').addEventListener('input',e=>{live=false;selected=bounds[0]+Number(e.target.value)*60000;update();});
function trackPointer(e){const rect=e.currentTarget.getBoundingClientRect();live=false;const fraction=Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width));selected=Math.min(bounds[1]-1,bounds[0]+Math.round(fraction*(bounds[1]-bounds[0])/60000)*60000);update();}
for(const v of views.values()){v.track.addEventListener('pointerdown',e=>{if(e.button!==0)return;v.track.setPointerCapture(e.pointerId);trackPointer(e);});v.track.addEventListener('pointermove',e=>{if(v.track.hasPointerCapture(e.pointerId))trackPointer(e);});}
let light=read(themeKey)==='light';function setTheme(){document.documentElement.dataset.theme=light?'light':'dark';$('theme').textContent=light?'Dark mode':'Light mode';$('theme').setAttribute('aria-pressed',String(light));document.querySelector('meta[name=theme-color]').content=light?'#f4f6f8':'#101419';}setTheme();$('theme').addEventListener('click',()=>{light=!light;save(themeKey,light?'light':'dark');setTheme();});
zoneOptions();rebuild();update();
setInterval(()=>{if(!document.hidden)update();},1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)update();});window.addEventListener('pageshow',update);
