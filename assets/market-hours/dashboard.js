import {rows,parts,dateIn,addDays,dayBounds,offsetLabel,buildSchedule,status,overlaps} from './engine.js?v=20261209-2';
import fallbackZones from './timezones.js';
const $=id=>document.getElementById(id);
const zoneKey='chambre17.market-hours.timezone',themeKey='chambre17.market-hours.theme';
function read(key){try{return localStorage.getItem(key);}catch{return null;}}
function save(key,value){try{if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value);return true;}catch{$('zone-message').textContent='Preferences cannot be saved in this browser session.';return false;}}
function validZone(zone){try{new Intl.DateTimeFormat('en',{timeZone:zone}).format();return true;}catch{return false;}}
export function detectLocalZone(){const z=Intl.DateTimeFormat().resolvedOptions().timeZone;return z&&validZone(z)?z:'UTC';}
const stored=read(zoneKey);
let manual=!!stored&&validZone(stored),zone=manual?stored:detectLocalZone(),live=true,selected=Date.now(),date=dateIn(selected,zone),bounds,schedule;
let timezoneList;
try{timezoneList=Intl.supportedValuesOf('timeZone');}catch{timezoneList=fallbackZones;}
timezoneList=[...new Set(['UTC',...timezoneList,...fallbackZones.filter(validZone),zone])].sort();
const views=new Map();
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
function time(ms,seconds=false){return new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',...(seconds?{second:'2-digit'}:{}),hourCycle:'h23'}).format(ms);}
function stamp(ms){return new Intl.DateTimeFormat('en-GB',{timeZone:zone,day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',timeZoneName:'shortOffset',hourCycle:'h23'}).format(ms);}
function position(t){return Math.max(0,Math.min(100,(t-bounds[0])/(bounds[1]-bounds[0])*100));}
function duration(ms){const s=Math.max(0,Math.ceil(ms/1000)),d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60);return s<60?`${s}s`:`${d?d+'d ':''}${h}h ${String(m).padStart(2,'0')}m`;}
function zoneOptions(query=''){
 const words=query.toLowerCase().replaceAll('_',' ').trim().split(/\s+/);
 const matches=timezoneList.filter(z=>words.every(w=>z.toLowerCase().replaceAll('_',' ').includes(w)));
 $('timezone').replaceChildren();
 for(const z of [...new Set([zone,...matches])]){const o=make('option','',z.replaceAll('_',' '));o.value=z;o.selected=z===zone;$('timezone').append(o);}
 $('zone-message').textContent=query?`${matches.length} matching timezones. Choose a result below.`:'';
}
const marketDetails={sydney:['🇦🇺','Australia'],tokyo:['🇯🇵','Japan'],london:['🇬🇧','United Kingdom'],newyork:['🇺🇸','United States']};
function marketGroup(row){return row.open?'forex':row.id.startsWith('gold')?'gold':'equity';}
function createRows(){
 for(const row of rows){
  const group=marketGroup(row);
  if(row.group){const g=make('div','group-row');g.dataset.group=group;g.append(make('div','group-name',row.group));const track=make('div','group-track');g.append(track);$('session-rows').append(g);if(row.id==='sydney')g.id='forex-group';}
  const line=make('div','session-row');line.dataset.group=group;
  const label=make('div','row-label'),identity=make('div','market-identity'),flag=make('span','flag',row.closure?'Ⅱ':(marketDetails[row.id]?.[0]||'🇺🇸'));
  flag.setAttribute('role','img');flag.setAttribute('aria-label',row.closure?'Scheduled closure':(marketDetails[row.id]?.[1]||'United States'));
  const info=make('div','market-info'),title=make('div','row-title',row.name),localClock=make('div','market-clock'),state=make('span','status','—'),countdown=make('div','countdown','—'),stateBlock=make('div','row-state');
  info.append(title,localClock);identity.append(flag,info);stateBlock.append(state,countdown);label.append(identity,stateBlock);
  const track=make('div','track');track.dataset.row=row.id;line.append(label,track);$('session-rows').append(line);views.set(row.id,{state,countdown,track,localClock});
 }
}
function drawBar(track,a,b,color,cls='',label){if(b<=bounds[0]||a>=bounds[1])return;const start=Math.max(a,bounds[0]),end=Math.min(b,bounds[1]);const bar=make('div',`bar ${cls}`,label||`${time(start)} – ${end===bounds[1]?'24:00':time(end)}`);bar.style.left=position(start)+'%';bar.style.width=(position(end)-position(start))+'%';bar.style.setProperty('--bar',color);bar.title=`${stamp(a)} → ${stamp(b)} · ${zone}`;bar.dataset.start=a;bar.dataset.end=b;track.append(bar);}
function rebuild(){
 bounds=dayBounds(date,zone);schedule=buildSchedule(bounds[0]-2*86400000,bounds[1]+12*86400000);
 $('date').value=date;const hours=(bounds[1]-bounds[0])/3600000;$('chart').style.setProperty('--hours',hours);
 $('day-label').textContent=new Intl.DateTimeFormat('en-GB',{timeZone:zone,weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(bounds[0]);
 $('axis').replaceChildren();const ticks=[];for(let t=bounds[0];t<bounds[1];t+=3600000)ticks.push(t);ticks.push(bounds[1]);
 const labels=ticks.map((t,i)=>i===ticks.length-1?'24:00':time(t));
 ticks.forEach((t,i)=>{const label=labels[i];const repeated=labels.filter(l=>l===label).length>1;const tick=make('span','tick',label.replace(':00','')+(repeated?(labels.indexOf(label)===i?'a':'b'):''));tick.style.left=position(t)+'%';tick.title=stamp(t);$('axis').append(tick);});
 $('cursor').max=String(Math.round((bounds[1]-bounds[0])/60000)-1);
 const overlapRanges=overlaps(schedule,...bounds);
 for(const row of rows){const track=views.get(row.id).track;track.replaceChildren();if(row.open)for(const [a,b] of overlapRanges){const band=make('div','overlap');band.style.left=position(a)+'%';band.style.width=(position(b)-position(a))+'%';track.append(band);}for(const [a,b] of schedule.intervals[row.id])drawBar(track,a,b,row.color,row.closure?'closed':'');const group=row.id.startsWith('gold')?'gold':!row.open?'equity':null;if(group)for(const [a,b]of schedule.unknown[group])drawBar(track,a,b,'#d5ae6a','unknown','Needs review');}
 const fx=$('forex-group').querySelector('.group-track');fx.replaceChildren();for(const [a,b] of overlaps(schedule,...bounds)){const band=make('div','overlap');band.style.left=position(a)+'%';band.style.width=(position(b)-position(a))+'%';band.title=`Overlapping forex reference windows: ${stamp(a)} → ${stamp(b)}`;fx.append(band);}
 $('dst-note').textContent=hours===24?'The axis is midnight to midnight in the selected timezone. Every session follows its own market’s daylight-saving rules.':`DST transition: this local day has ${hours} elapsed hours. Missing or repeated wall-clock hours are shown accurately; a / b distinguish repeated hours. The marker follows real elapsed time.`;
 $('previous').disabled=date<=$('date').min;$('next').disabled=date>=$('date').max;
}
function update(){
 const now=Date.now();if(!manual){const detected=detectLocalZone();if(detected!==zone){zone=detected;zoneOptions();date=dateIn(live?now:selected,zone);rebuild();}}
 if(live){selected=now;const d=dateIn(now,zone);if(d!==date){date=d;rebuild();}}
 $('clock').textContent=time(now,true);$('clock').dateTime=new Date(now).toISOString();
 $('today').textContent=`${dateIn(now,zone)} · ${offsetLabel(now,zone)}`;
 $('zone-label').textContent=`${zone} · ${offsetLabel(selected,zone)} ${manual?'· Saved':'· Local'}`;
 $('selected').textContent=`${live?'Live':'Exploring'} · ${stamp(selected)}`;
 $('mode').textContent=live?'● LIVE':'◷ EXPLORING';
 $('cursor').value=String(Math.floor((selected-bounds[0])/60000));$('cursor').setAttribute('aria-valuetext',`${stamp(selected)} ${zone}`);
 const cursorPosition=position(selected);
 $('chart').style.setProperty('--cursor-position',cursorPosition+'%');
 $('time-line').style.left=cursorPosition+'%';
 $('time-badge').style.left=cursorPosition+'%';
 $('time-badge').style.transform=cursorPosition<9?'translateX(0)':cursorPosition>91?'translateX(-100%)':'translateX(-50%)';
 $('time-badge').textContent=time(selected);
 const warnings=[];
 for(const row of rows){const s=status(schedule,row.id,selected),v=views.get(row.id);v.localClock.textContent=row.closure?'Scheduled downtime':new Intl.DateTimeFormat('en-GB',{timeZone:row.zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZoneName:'short'}).format(selected);v.state.textContent=s.unknown?'REVIEW':row.closure?(s.open?'CLOSED':'—'):(s.open?'OPEN':'CLOSED');v.state.className='status'+(s.unknown?' unknown':s.open&&!row.closure?' active':'');v.countdown.textContent=s.unknown?'Holiday / calendar needs review':s.next?`${row.closure?(s.open?'Ends':'Starts'):(s.open?'Closes':'Opens')} in ${duration(s.next-selected)}`:'Next transition not verified';v.track.querySelectorAll('.bar').forEach(b=>b.classList.toggle('active',!row.closure&&!b.classList.contains('unknown')&&selected>=+b.dataset.start&&selected<+b.dataset.end));}
 if(Object.values(schedule.unknown).some(ranges=>ranges.some(([a,b])=>a<bounds[1]&&b>bounds[0])))warnings.push('Some exchange hours on this day need review. Hatched amber windows have no OPEN/CLOSED prediction.');
 warnings.push('Forex = reference activity windows. Holiday and broker availability may differ.');
 $('calendar-note').textContent=warnings.join(' ');
}
function chooseZone(next,local=false){if(!validZone(next))return;zone=next;manual=!local;save(zoneKey,local?null:zone);$('zone-search').value='';zoneOptions();$('timezone-search-panel').open=false;date=dateIn(selected,zone);rebuild();update();}
function exploreDate(d){if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||d<$('date').min||d>$('date').max){$('date').value=date;return;}live=false;date=d;rebuild();selected=bounds[0]+(bounds[1]-bounds[0])/2;update();}
$('zone-search').addEventListener('input',e=>zoneOptions(e.target.value));
$('timezone').addEventListener('change',e=>chooseZone(e.target.value));
$('local-zone').addEventListener('click',()=>chooseZone(detectLocalZone(),true));
$('date').addEventListener('change',e=>exploreDate(e.target.value));
$('previous').addEventListener('click',()=>exploreDate(addDays(date,-1)));$('next').addEventListener('click',()=>exploreDate(addDays(date,1)));
$('live').addEventListener('click',()=>{live=true;selected=Date.now();date=dateIn(selected,zone);rebuild();update();});
$('cursor').addEventListener('input',e=>{live=false;selected=bounds[0]+Number(e.target.value)*60000;update();});
function trackPointer(e){const rect=e.currentTarget.getBoundingClientRect();live=false;const fraction=Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width));selected=Math.min(bounds[1]-1,bounds[0]+Math.round(fraction*(bounds[1]-bounds[0])/60000)*60000);update();}
createRows();
for(const button of document.querySelectorAll('[data-filter]'))button.addEventListener('click',()=>{
 const filter=button.dataset.filter;
 document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
 document.querySelectorAll('#session-rows > [data-group]').forEach(row=>{row.hidden=filter!=='all'&&row.dataset.group!==filter;});
});
for(const v of views.values()){v.track.addEventListener('pointerdown',e=>{if(e.button!==0)return;v.track.setPointerCapture(e.pointerId);trackPointer(e);});v.track.addEventListener('pointermove',e=>{if(v.track.hasPointerCapture(e.pointerId))trackPointer(e);});}
let light=read(themeKey)==='light';function setTheme(){document.documentElement.dataset.theme=light?'light':'dark';$('theme').textContent=light?'Dark mode':'Light mode';$('theme').setAttribute('aria-pressed',String(light));document.querySelector('meta[name=theme-color]').content=light?'#f4f6f8':'#101419';}setTheme();$('theme').addEventListener('click',()=>{light=!light;save(themeKey,light?'light':'dark');setTheme();});
zoneOptions();rebuild();update();
setInterval(()=>{if(!document.hidden)update();},1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)update();});window.addEventListener('pageshow',update);
