'use strict';
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const message = document.querySelector('#status');
const resultTitle = document.querySelector('#result-title');
const readout = document.querySelector('#readout');
const readoutSlot = document.querySelector('#readout-slot');
const board = document.querySelector('.board');
const swipeCoach = document.querySelector('#swipe-coach');
const swipeToggle = document.querySelector('#swipe-toggle');
const reset = document.querySelector('#reset');
const progress = document.querySelector('#progress');
const sound = document.querySelector('#sound');
const controls = document.querySelector('#cut-buttons');
const width = 480;
const height = 600;
const levelNav=document.querySelector('#levels');
const objective=document.querySelector('#objective');
const hint=document.querySelector('#hint');
const next=document.querySelector('#next');
const gateIndicator=document.querySelector('#gate-indicator');
const coachText=document.querySelector('#swipe-coach-text');
const replayIntro=document.querySelector('#replay-intro');
const chapterList=document.querySelector('#chapter-list');

const ropeColor='#e9d0a1';
const bridgeY=475;
const gateReach=202;
const simulationStep=1 / 120;
const mooringTolerance=16;
const settlingTime=.4;
const tetherLever=-12;
const inverseInertia=1/2600;
// Longest a swipe can keep a steadyInSwipe raft from swinging (seconds from its first cut).
const swipeHoldTime=1.2;
const hold=(name,x,y,offset)=>({name,x,y,offset});
const guide=(name,x,y)=>({name,x,y,guide:true});
// How the status line refers to a rope when it is the only one left on its raft.
const say=(line,words,group)=>({...line,say:words,group});
// The mill wheel, shared by the landmark drawing and its contact water so both use
// the same circle: it sits on the right bank with roughly half its rim in the channel.
const millWheel={x:418,y:511,r:18};
const levels=[
  {
    current:{kind:'workshop',y:150},
    name:'Workshop', title:'Reconnect the workshop',
    victory:'Both rafts docked! The carpenter is crossing to reopen the workshop.',
    payoff:'workshop', walkTo:446,
    // Clip-ready feedback on this board (see "Workshop polish" below): the cut snaps and
    // recoils, the rope left on a raft twangs as it takes the load, docking splashes and
    // settles, lanterns flare as the carpenter passes, and the lit bridge holds a moment
    // before the panel.
    polished:true, payoffHold:1.3,
    // The approved dusk scene from its own art set (see "Workshop art" below): deep teal
    // water, cool banks with one lantern lit and the workshop dark; on the win the light
    // runs along the new bridge to the workshop door as it opens.
    dusk:true,
    payoffTitle:'Workshop reopened', payoffText:'The carpenter is back at the bench. The bakery is next.',
    intro:'Bring the left raft into gap 1 first. A rope you leave tied keeps pulling its raft.',
    // Named, event-driven status lines, and colour-matched numbers on each raft and its gap.
    feedback:{rafts:['left raft','right raft'],gaps:['gap 1','gap 2']},
    markers:['#ffd27f','#9fe6d6'],
    hint:'Ropes you leave tied keep pulling, so the order you cut them changes where a raft swings. The right raft can only seat once the left one has docked.',
    water:['#153440','#286a70','#113c49'], lamp:'#ffbd68',
    rafts:[
      { x:156,y:299,rotation:-.24,target:156,halfWidth:87,lines:[
        say(hold('Left rope 1',39,201,[-66,-17]),'an upper rope','its upper ropes'),
        say(hold('Left rope 2',41,263,[-62,12]),'an upper rope','its upper ropes'),
        say(guide('Lower left rope',69,387),'its lower rope')
      ] },
      { x:290,y:192,rotation:.26,target:326,halfWidth:87,needs:[0],lines:[
        say(hold('Right rope 1',433,102,[17,-22]),'its top rope'),
        say(hold('Right rope 2',431,154,[41,-16]),'its second rope'),
        say(hold('Right rope 3',434,209,[55,4]),'its third rope'),
        say(hold('Right rope 4',430,264,[65,20]),'its bottom rope')
      ] }
    ]
  },
  {
    current:{kind:'bakery',y:142},
    name:'Bakery', title:'Open the village bakery',
    victory:'Both rafts docked! The carpenter is crossing to the bakery.',
    payoff:'bakery', walkTo:426, darkHouse:true,
    payoffTitle:'The bakery is open', payoffText:'Warm bread is on the counter again. The watermill is next.',
    intro:'A rope you leave tied keeps steering its raft. Cut a raft’s last rope and it is committed to its path.',
    hint:'Use short swipes when ropes sit close together. A line lower down can change the way a raft turns.',
    water:['#26374c','#426c7a','#29394e'], lamp:'#ffbc93',
    feedback:{rafts:['left raft','right raft'],gaps:['the left gap','the right gap']},
    markers:['#ffd27f','#9fe6d6'],
    rafts:[
      { x:156,y:290,rotation:-.30,target:156,halfWidth:87,lines:[
        say(hold('Left rope 1',36,115,[-55,-19]),'its top rope','its upper ropes'),
        say(hold('Left rope 2',43,188,[-61,-6]),'its second rope','its upper ropes'),
        say(hold('Left rope 3',48,243,[-69,11]),'its third rope','its upper ropes'),
        say(guide('Lower left rope',68,382.5),'its bottom rope')
      ] },
      { x:326,y:245,rotation:.55,target:326,halfWidth:87,lines:[
        say(hold('Right rope 1',436,118,[17,-21]),'its top rope','its upper ropes'),
        say(hold('Right rope 2',432,173,[38,-18]),'its second rope','its upper ropes'),
        say(guide('Right rope 3',413,360),'its third rope','its lower ropes'),
        say(hold('Right rope 4',430,411,[53,13]),'its bottom rope','its lower ropes')
      ] }
    ]
  },
  {
    current:{kind:'mill',y:135},
    name:'Mill', title:'Reach the old watermill',
    victory:'The crossing is whole! The watermill wheel is starting to turn.', wheel:millWheel,
    payoff:'mill', walkTo:404,
    payoffTitle:'The watermill is running', payoffText:'Flour for the bakery again. The sluice gate is next.',
    intro:'The middle section rests on the two outer rafts. Its gap opens once both of them are docked.',
    hint:'The outer rafts support the middle section. Watch its angle as it drifts.',
    water:['#18364a','#337b7b','#1d4d56'], lamp:'#ffe19c',
    feedback:{rafts:['left raft','right raft','middle section'],gaps:['the left gap','the right gap','the middle gap']},
    markers:['#ffd27f','#f6b59a','#9fe6d6'],
    rafts:[
      { x:125,y:299,rotation:-.35,target:125,halfWidth:57,lines:[
        say(hold('Left rope 1',35,191,[-41,-15]),'an upper rope','its upper ropes'),
        say(hold('Left rope 2',41,255,[-38,10]),'an upper rope','its upper ropes'),
        say(guide('Lower left rope',69,387),'its lower rope')
      ] },
      { x:355,y:272,rotation:.32,target:355,halfWidth:58,lines:[
        say(hold('Right rope 1',441,163,[38,-16]),'an upper rope','its upper ropes'),
        say(hold('Right rope 2',437,230,[43,7]),'an upper rope','its upper ropes'),
        say(guide('Lower right rope',411,373.5),'its lower rope')
      ] },
      // steadyInSwipe: one stroke across both banks frees it as one cut would (see cut()).
      // cutTogether: the Cut controls can tick any of its ropes and cut them in one step.
      { x:240,y:133,rotation:.13,target:240,halfWidth:58,needs:[0,1],steadyInSwipe:true,cutTogether:true,lines:[
        say(hold('Upper raft rope 1',51,77,[-47,-4]),'a left-bank rope','its left-bank ropes'),
        say(hold('Upper raft rope 2',60,103,[-45,13]),'a left-bank rope','its left-bank ropes'),
        say(hold('Upper raft rope 3',417,66,[44,-16]),'a right-bank rope','its right-bank ropes'),
        say(hold('Upper raft rope 4',425,104,[46,14]),'a right-bank rope','its right-bank ropes')
      ] }
    ]
  },
  {
    current:{kind:'sluice',y:140},
    name:'Sluice',title:'Pass the sluice gate',victory:'Through the gate and docked! The sluice keeper is crossing.',
    intro:'The gate opens and closes on a cycle. The raft has to reach it while the way is open.',
    hint:'The strip above the river shows how wide the gate opens over its cycle. A loose raft takes about a second to reach the gate. On the strip, ◇ is when it will get there, ● when it did, and □ where your last raft got there.',
    water:['#202e45','#356d73','#263f50'],lamp:'#eed6a0',
    gate:{x:240,y:305,period:7.2,opens:1.1,openAt:1.8,closes:4.05,closedAt:4.75},
    feedback:{rafts:['raft'],gaps:['the dock']},
    payoff:'sluice', walkTo:420,
    payoffTitle:'The sluice is working', payoffText:'The gate stands open and the water runs calm below it. The locks are next.',
    rafts:[
      {x:240,y:149,rotation:0,target:240,halfWidth:55,lines:[
        say(hold('Left rope',52,83,[-47,-17]),'its left rope'),
        say(hold('Right rope',428,83,[47,-17]),'its right rope')
      ]}
    ]
  },
  {
    current:{kind:'sluice',y:140},
    name:'Locks',title:'Work the twin locks',victory:'Both locks are working! The village is crossing.',
    intro:'The left raft (A) belongs in lock A, the right raft (B) in lock B. Each has to reach the gate while it is open.',
    hint:'Letters and colours match each raft to its ropes and its lock. Watch each raft’s angle as it hangs, and where the gate will be when it arrives: ◇ is when a loose raft will reach the gate, ● when it did, □ the last attempt.',
    water:['#1f2d44','#347079','#223c4d'],lamp:'#f2d79c',
    gate:{x:240,y:305,period:6.8,opens:1.0,openAt:1.7,closes:3.75,closedAt:4.45},
    feedback:{rafts:['left raft','right raft'],gaps:['lock A','lock B']},
    markers:['#ffd27f','#9fe6d6'], letters:['A','B'],
    payoff:'locks', walkTo:420, walkers:3,
    payoffTitle:'Chapter complete', payoffText:'The village is whole again. Replay any board from the list above; your progress is kept.',
    rafts:[
      {x:168,y:150,rotation:0,target:168,halfWidth:52,lines:[
        say(hold('Left rope A',116,86,[-44,-18]),'its left rope','its outer ropes'),
        say(hold('Centre rope A',168,70,[0,-24]),'its centre rope'),
        say(hold('Right rope A',220,86,[44,-18]),'its right rope','its outer ropes')
      ]},
      {x:312,y:150,rotation:0,target:312,halfWidth:52,lines:[
        say(hold('Left rope B',260,86,[-44,-18]),'its left rope','its outer ropes'),
        say(hold('Centre rope B',312,70,[0,-24]),'its centre rope'),
        say(hold('Right rope B',364,86,[44,-18]),'its right rope','its outer ropes')
      ]}
    ]
  }
];
// The opening: a short Workshop scene that is not one of the five boards, so the
// board list, the nav and the saved 'cleared' count are untouched by it. One moored
// raft, one rope, one gap between longer piers and a gentle, steady current. The raft
// holds still until the rope is cut, so the drift after the cut is always the same and
// docks; the panel waits for the carpenter to cross and the workshop to light up.
const TUTORIAL=-1;
const tutorialLevel={
  tutorial:true,
  current:{kind:'calm',y:118},
  name:'Opening', title:'Bring the carpenter home', victory:'Docked! The carpenter is crossing to the workshop.',
  intro:'Cut the rope. The current will carry the raft into the gap.',
  hint:'Swipe across the rope, or press its Cut button below. The current does the rest.',
  water:['#153440','#286a70','#113c49'], lamp:'#ffbd68', pier:152, walkTo:446, payoff:'opening',
  payoffTitle:'The workshop is lit', payoffText:'Next, the Workshop moorings. There, the order you cut ropes matters.',
  coach:{text:'Swipe across the rope to free the raft',top:'7%'},
  rafts:[
    { x:216,y:232,rotation:-.05,target:240,halfWidth:87,lines:[
      hold('Mooring rope',44,154,[-62,-14])
    ] }
  ]
};
let stage=0, level, rafts, ropes, buttons, particles, pointer, lastPoint, trail, elapsed, outcome, crossed, audio, soundOn=false;
let cleared=0, accumulator=0, wake=[], foam=[], gateTime=0;
let firstCutMade=false, tutorialDone=false, returning=false, restored=0, keyboardCut=false;
let freshBoard=-1, lastLoss=null, wheelTurn=0;
// Workshop polish: short-lived marks (cut flashes, dock ripples and seams), when each
// bridge lantern lit, and the pause between the finished payoff and the result panel.
let effects=[], lanternLitAt=[], payoffWait=0;
// Mill, keyboard: the "cut together" group for the middle section (null on other boards).
let groupCut=null;
// Gate boards: when each loose raft reached the gate (cycle seconds), and the marks
// from the last lost attempt, drawn hollow on the gate strip during the retry.
let arrivals=[], ghostArrivals=[];
// What every board looks like restored, for the chapter screen.
const chapterLines=['Workshop reopened','Bakery open','Watermill running','Sluice gate working','Locks working'];
try{
  firstCutMade=localStorage.getItem('after-the-flood-first-cut')==='1';
  // '1' = finished, 'skipped' = the player chose a board during the opening.
  tutorialDone=['1','skipped'].includes(localStorage.getItem('after-the-flood-tutorial'));
  // Saves from before the opening existed resume their board instead of replaying it.
  returning=localStorage.getItem('after-the-flood-cleared')!=null||firstCutMade;
  const value=Number(localStorage.getItem('after-the-flood-cleared'));
  if(Number.isInteger(value)&&value>=0&&value<=levels.length)cleared=value;
}catch{}
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const levelButtons=levels.map(({name},i)=>{
  const button=document.createElement('button');
  button.textContent=name;
  button.addEventListener('click',()=>{
    if(stage===TUTORIAL&&!tutorialDone)skipTutorial();
    startLevel(i);
  });
  levelNav.append(button);
  return button;
});
function updateLevelButtons(){
  levelButtons.forEach((button,i)=>{
    button.disabled=i>cleared;
    button.setAttribute('aria-current',i===stage?'step':'false');
    button.dataset.cleared=String(i<cleared);
    button.dataset.fresh=String(i===freshBoard);   // just unlocked: highlighted until visited
  });
}
function skipTutorial(){
  tutorialDone=true;
  try{
    localStorage.setItem('after-the-flood-tutorial','skipped');
    if(firstCutMade)localStorage.setItem('after-the-flood-first-cut','1');
  }catch{}
}
function updateProgress(){
  const count=rafts.filter(raft=>raft.phase==='docked').length;
  progress.textContent=count+' / '+rafts.length+(rafts.length===1?' raft':' rafts');
  return count;
}
function showSwipeCoach(show){
  if(show){
    const rope=ropes.find(rope=>!rope.cut);
    if(!rope)return;
    const end=endpoint(rope);
    const bend=ropeBend(rope,end);
    const x=(rope.x+2*bend.x+end.x)/4;
    const y=(rope.y+2*bend.y+end.y)/4;
    const angle=Math.atan2(end.y-rope.y,end.x-rope.x)+Math.PI/2;
    swipeCoach.style.setProperty('--swipe-x',x/width*100+'%');
    swipeCoach.style.setProperty('--swipe-y',y/height*100+'%');
    swipeCoach.style.setProperty('--swipe-angle',angle+'rad');
  }
  coachText.textContent=level.coach?.text??'Swipe a finger across a rope';
  swipeCoach.style.setProperty('--coach-top',level.coach?.top??'28%');
  swipeCoach.hidden=!show;
  swipeToggle.textContent=show?'Hide swipe demo':'Show swipe demo';
  swipeToggle.setAttribute('aria-expanded',String(show));
}
swipeToggle.addEventListener('click',()=>showSwipeCoach(swipeCoach.hidden));
replayIntro.addEventListener('click',()=>startLevel(TUTORIAL));

function startLevel(i){
  if(i!==TUTORIAL&&(i<0||i>=levels.length||i>cleared))return;
  ghostArrivals=outcome==='lost'&&stage===i?arrivals:[];
  arrivals=[];
  stage=i;level=i===TUTORIAL?tutorialLevel:levels[i];
  if(pointer!=null&&canvas.hasPointerCapture(pointer))canvas.releasePointerCapture(pointer);
  releasePageHeight();
  ropes=[];
  rafts=level.rafts.map((spec,index)=>{
    const raft={...spec,phase:'held',time:0,restraints:[],vx:0,vy:0,spin:0,wakeTime:0,hangTime:0,still:0};
    for(const line of spec.lines){
      const rope={...line,raft:index,cut:false};
      ropes.push(rope);
      if(rope.guide)raft.tether=rope;
      else raft.restraints.push(rope);
    }
    return raft;
  });
  for(const rope of ropes){
    const end=endpoint(rope);
    rope.length=Math.hypot(end.x-rope.x,end.y-rope.y);
  }
  buttons=ropes.map((rope,index)=>{
    const button=document.createElement('button');
    button.textContent='Cut '+rope.name;
    // detail is 0 when a button is pressed from the keyboard.
    button.addEventListener('click',event=>{keyboardCut=event?.detail===0;cut(index);});
    return button;
  });
  groupCut=buildGroupCut();
  controls.replaceChildren(...buttons,...(groupCut?[groupCut.box]:[]));
  pointer=null;keyboardCut=false;trail=[];particles=[];outcome='';crossed=0;restored=0;wheelTurn=0;elapsed=0;accumulator=0;wake=[];foam=[];
  effects=[];lanternLitAt=[];payoffWait=0;
  delete board.dataset.result;
  delete readout.dataset.result;
  readoutSlot.append(readout);
  resultTitle.hidden=true;
  resultTitle.textContent='';
  chapterList.hidden=true;
  reset.textContent='Restart';
  reset.classList.remove('primary');
  message.textContent=level.intro??'Guide the rafts into the marked gaps.';
  // After a loss, the retry opens by recalling what went wrong (never the cut order).
  if(lastLoss?.stage===i)message.textContent='Try again. Last time, '+lastLoss.text+'.';
  lastLoss=null;
  if(freshBoard===i)freshBoard=-1;
  objective.textContent=level.title;hint.textContent=level.hint;
  gateTime=0;gateIndicator.hidden=!level.gate;
  updateGateIndicator();
  next.hidden=true;
  next.textContent=level.tutorial?'Continue'
    :stage<levels.length-1?'Continue to '+levels[stage+1].name:'Replay from Workshop';
  swipeToggle.disabled=false;
  showSwipeCoach(Boolean(level.tutorial)||!firstCutMade);
  updateProgress();updateLevelButtons();updateGroupCut();paintWater();
}
const mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>t*t*(3-2*t);
function endpoint(rope){
  const raft=rafts[rope.raft];
  if(rope.guide){
    const lever=rope.x<raft.target?tetherLever:-tetherLever;
    return {x:raft.x+lever*Math.cos(raft.rotation),y:raft.y+lever*Math.sin(raft.rotation)};
  }
  const [x,y]=rope.offset, cosine=Math.cos(raft.rotation), sine=Math.sin(raft.rotation);
  return {x:raft.x+x*cosine-y*sine,y:raft.y+x*sine+y*cosine};
}
function playTone(frequency,duration,kind='sine',gain=.08,delay=0){
  if(!soundOn||!audio||audio.state!=='running')return;
  const now=audio.currentTime+delay, oscillator=audio.createOscillator(), envelope=audio.createGain();
  oscillator.type=kind;
  oscillator.frequency.setValueAtTime(frequency,now);
  oscillator.frequency.exponentialRampToValueAtTime(frequency*.52,now+duration);
  envelope.gain.setValueAtTime(gain,now);
  envelope.gain.exponentialRampToValueAtTime(.001,now+duration);
  oscillator.connect(envelope);envelope.connect(audio.destination);
  oscillator.start(now);oscillator.stop(now+duration);
}
let noiseBuffer;
// Filtered noise on the same audio context: the crack of a rope, the slap of water.
function playNoise(duration,frequency,gain=.06,delay=0,type='bandpass'){
  if(!soundOn||!audio||audio.state!=='running')return;
  if(!noiseBuffer){
    noiseBuffer=audio.createBuffer(1,Math.ceil(audio.sampleRate*.5),audio.sampleRate);
    const data=noiseBuffer.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  }
  const now=audio.currentTime+delay,source=audio.createBufferSource(),filter=audio.createBiquadFilter(),envelope=audio.createGain();
  source.buffer=noiseBuffer;filter.type=type;filter.frequency.value=frequency;filter.Q.value=type==='bandpass'?1.3:.7;
  envelope.gain.setValueAtTime(gain,now);envelope.gain.exponentialRampToValueAtTime(.001,now+duration);
  source.connect(filter);filter.connect(envelope);envelope.connect(audio.destination);
  source.start(now);source.stop(now+duration);
}
sound.addEventListener('click',async()=>{
  if(!soundOn){
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio){sound.textContent='No audio';sound.disabled=true;return;}
    try{
      audio??=new Audio();
      await audio.resume();
      soundOn=audio.state==='running';
    }catch{soundOn=false;}
  }else soundOn=false;
  sound.textContent=soundOn?'Sound on':'Sound off';
  sound.setAttribute('aria-pressed',String(soundOn));
  if(soundOn)playTone(385,.14);
});
function cut(index,point){
  const rope=ropes[index];
  if(outcome||rope.cut)return false;
  const end=endpoint(rope);
  // One swipe cuts several ropes in the same instant: describe the set that held the
  // raft just before that swipe, not just the last rope in it.
  const owner=rafts[rope.raft];
  if(owner.heldAt!==elapsed){owner.heldAt=elapsed;owner.heldBefore=describeHeld(attachedLines(owner));}
  // Mill middle section: a swipe that starts freeing it once both supports have docked
  // holds it steady until the finger lifts (at most swipeHoldTime), so one stroke across
  // both banks releases it as one cut would, whichever bank the stroke crosses first.
  // A rope the stroke misses stays tied, and the raft swings on it after the lift.
  if(point&&pointer!==null&&owner.steadyInSwipe&&owner.phase==='held'&&
      attachedLines(owner).length===owner.lines.length&&!waitingFor(owner).length)
    owner.swipeHold=elapsed+swipeHoldTime;
  rope.cut=true;rope.stub=end;rope.cutAt=elapsed;buttons[index].disabled=true;
  if(!firstCutMade){
    firstCutMade=true;
    if(!level.tutorial)try{localStorage.setItem('after-the-flood-first-cut','1');}catch{}
  }
  if(!swipeCoach.hidden)showSwipeCoach(false);
  swipeToggle.disabled=ropes.every(rope=>rope.cut);
  point??={x:(rope.x+end.x)/2,y:(rope.y+end.y)/2};
  for(let i=0;i<9;i++){
    const direction=i*2.399, speed=29+i*11;
    particles.push({ ...point,vx:Math.cos(direction)*speed,vy:Math.sin(direction)*speed,color:ropeColor,life:.42 });
  }
  if(level.polished){
    // Where the rope parted, as a vector from its raft end, so both frayed pieces can recoil.
    rope.cutPoint={x:point.x,y:point.y};rope.cutRotation=owner.rotation;
    effects.push({kind:'snap',x:point.x,y:point.y,at:elapsed,life:.26,
      angle:Math.atan2(end.y-rope.y,end.x-rope.x)});
    playNoise(.07,2600,.1);                       // the crack
    playTone(560+index*37,.07,'triangle',.05);    // and the twang of the freed end
  }else playTone(330+index*51,.085,'triangle');
  const raft=rafts[rope.raft];
  if(raft.phase!=='docked'&&!raft.release&&attachedLines(raft).length===0)
    raft.release={hung:raft.hangTime>.9,held:raft.heldBefore,againstGate:Boolean(raft.againstGate)};   // how the raft was let go
  if(raft.phase!=='docked'&&level.feedback){
    raft.noted=false;
    message.textContent=cutFeedback(raft);
  }else if(raft.phase!=='docked'){
    const remaining=raft.restraints.filter(line=>!line.cut).length;
    if(remaining===0){
      message.textContent=raft.tether&&!raft.tether.cut
        ?'The last rope is pulling the raft around.'
        :'The raft is free in the current.';
    }else if(remaining===1){
      message.textContent='One mooring line is still holding this raft.';
    }
  }
  updateGroupCut();      // a selected rope cut any other way leaves the selection
  return true;
}
// --- Cut together (Mill, keyboard) ------------------------------------------------
// A swipe can part all four middle ropes at once; the Cut buttons go one at a time,
// too slowly for the section to seat. Once both supports have docked, this group lets
// a keyboard player tick any of the middle section's attached ropes and cut them all
// on the same simulation step. Unticked ropes stay tied. Selection clears on restart
// or a board change (startLevel rebuilds it) and when a ticked rope is cut another way.
function buildGroupCut(){
  const index=rafts.findIndex(raft=>raft.cutTogether);
  if(index<0)return null;
  const raft=rafts[index];
  const box=document.createElement('fieldset');box.className='group-cut';
  const legend=document.createElement('legend');legend.textContent=`Cut the ${raftName(raft)}’s ropes together`;
  const note=document.createElement('p');note.className='group-note';
  const checks=[];
  ropes.forEach((rope,i)=>{
    if(rope.raft!==index)return;
    const label=document.createElement('label'),input=document.createElement('input');
    input.type='checkbox';
    input.addEventListener('change',()=>{rope.selected=input.checked;updateGroupCut();});
    const text=document.createElement('span');
    text.textContent=`${rope.name} (${rope.x<raft.target?'left':'right'} bank)`;
    label.append(input,text);
    checks.push({rope,index:i,input,label});
  });
  const button=document.createElement('button');
  button.type='button';button.textContent='Cut selected ropes';
  button.addEventListener('click',event=>{keyboardCut=event?.detail===0;cutSelected();});
  box.append(legend,note,...checks.map(check=>check.label),button);
  const group={box,raft,checks,button,note};
  groupCut=group;updateGroupCut();
  return group;
}
function updateGroupCut(){
  if(!groupCut)return;
  const {raft,checks,button,note}=groupCut;
  const waiting=waitingFor(raft).map(support=>rafts[support]);
  const ready=!outcome&&raft.phase==='held'&&!waiting.length;
  for(const {rope,input} of checks){
    if(rope.cut||!ready){rope.selected=false;input.checked=false;}
    input.disabled=rope.cut||!ready;
  }
  const chosen=checks.filter(check=>check.rope.selected).length;
  const open=checks.filter(check=>!check.rope.cut).length;
  button.disabled=!chosen;
  note.textContent=ready?`${chosen} of ${open} attached ${open===1?'rope':'ropes'} selected.`
    :!outcome&&raft.phase==='held'&&waiting.length?`Available once ${theRafts(waiting)} ${has(waiting)} docked.`:'';
}
function cutSelected(){
  const chosen=groupCut.checks.filter(check=>check.rope.selected&&!check.rope.cut);
  for(const check of chosen)cut(check.index);   // all before the next simulation step
  // The pressed button is now disabled: keep keyboard focus in the group.
  if(keyboardCut&&!outcome)groupCut.checks.find(check=>!check.input.disabled)?.input.focus();
}
// --- Named feedback (levels with level.feedback) -------------------------------
// Short status lines tied to what a raft is doing. They describe ropes, rafts and
// gaps; they never prescribe which rope to cut next.
const attachedLines=raft=>[...raft.restraints,...(raft.tether?[raft.tether]:[])].filter(line=>!line.cut);
const raftName=raft=>level.feedback.rafts[rafts.indexOf(raft)];
const gapName=raft=>level.feedback.gaps[rafts.indexOf(raft)];
const capital=text=>text[0].toUpperCase()+text.slice(1);
const waitingFor=raft=>(raft.needs??[]).filter(support=>rafts[support].phase!=='docked');
// "the left raft" / "the left raft and the right raft", with a matching verb.
const theRafts=list=>list.map(raft=>'the '+raftName(raft)).join(' and ');
const has=list=>list.length>1?'have':'has';
function describeHeld(held){
  if(held.length===1)return held[0].say;
  if(held.length&&held.every(line=>line.group&&line.group===held[0].group))return held[0].group;
  return 'its remaining ropes';
}
function cutFeedback(raft){
  const name=raftName(raft),held=attachedLines(raft);
  if(held.length===0){
    const blocked=waitingFor(raft).map(support=>rafts[support]);
    if(blocked.length)
      return `The ${name} is loose, but ${gapName(raft)} only takes it once ${theRafts(blocked)} ${has(blocked)} docked.`;
    if(level.gate&&raft.againstGate)return `The ${name} is loose, right against the ${gateState().label.toLowerCase()} gate.`;
    const eta=level.gate?gateEta(raft):null;
    if(eta!=null){
      raft.etaMark=(gateTime+eta)%level.gate.period;
      return `The ${name} is loose. It will reach the gate in about ${eta.toFixed(1)} s.`;
    }
    return `The ${name} is loose. From here the current alone sets its path.`;
  }
  if(held.length===1)return `Only ${held[0].say} holds the ${name} now. It swings around that rope.`;
  return `The ${name} swings on ${describeHeld(held)==='its remaining ropes'?'the ropes still tied to it':describeHeld(held)}.`;
}
function sideOf(raft,x){
  const offset=x-raft.target;
  return Math.abs(offset)<=mooringTolerance?'in line with':offset>0?'right of':'left of';
}
// A raft that has stopped swinging on its remaining rope(s).
function hangingFeedback(raft){
  const on=describeHeld(attachedLines(raft));
  // Past the bridge line a raft can never come back up to seat.
  if(raft.y>bridgeY)
    return `The ${raftName(raft)} is stuck below the bridge on ${on} and can't reach ${gapName(raft)}. Restart to try again.`;
  return `The ${raftName(raft)} is hanging on ${on}, ${sideOf(raft,raft.x)} ${gapName(raft)}.`;
}
// Why a raft missed its gap, from what the game recorded: its crossing point, a missing
// support, a lost steering rope, or being let go after hanging on its last rope.
function missFeedback(raft,x){
  const name=raftName(raft),gap=gapName(raft);
  const blocked=waitingFor(raft).map(support=>rafts[support]);
  if(blocked.length){
    const short=`the ${name} reached ${gap} before ${theRafts(blocked)} had docked`;
    return {short,long:capital(short)+', so it could not seat.'};
  }
  const short=`the ${name} passed ${sideOf(raft,x)} ${gap}`;
  if(raft.gateHit&&raft.gateHit!=='Closed'){
    const arm=raft.gateHit==='Closing'?'the closing gate':'a moving gate arm';
    const why=raft.release?.hung
      ?`It was let go after hanging on ${raft.release.held}, and ${arm} pushed it aside`
      :`It got through the gate, but ${arm} pushed it aside`;
    return {short,long:`${capital(short)}. ${why}.`};
  }
  if(raft.tether?.cut)
    return {short,long:`${capital(short)}. ${capital(raft.tether.say)} was gone, so nothing steered it in.`};
  if(raft.release?.hung)
    return {short,long:`${capital(short)}. It was let go after hanging on ${raft.release.held}.`};
  return {short,long:`${capital(short)}. Where a raft is when its last rope goes decides where it lands.`};
}
function setPhase(raft,phase,text){
  raft.phase=phase;raft.time=0;
  if(text)message.textContent=text;
}
function finish(result,reason){
  const won=result==='won';
  outcome=result;
  updateGroupCut();
  showSwipeCoach(false);
  swipeToggle.disabled=true;
  if(won&&level.payoff){
    for(const button of buttons)button.disabled=true;
    if(level.tutorial)completeTutorial();
    else saveCleared();
    message.textContent=reason;
    playTone(523,.32,'sine',.05);
    playTone(659,.34,'sine',.05,.085);
    // Reduced motion: the carpenter is already home and the light already on.
    if(reducedMotion){crossed=1;restored=1;presentPayoffResult();}
    return;
  }
  board.dataset.result=result;
  readout.dataset.result=result;
  resultTitle.textContent=won
    ? (stage===levels.length-1?'Village reconnected':'Level complete')
    : (rafts.length===1?'Raft lost':'A raft was lost');
  resultTitle.hidden=false;
  message.textContent=won?reason:reason.replace(/^Raft lost downstream\. /,'');
  reset.textContent=won?'Replay':'Try again';
  reset.classList.toggle('primary',!won||stage===levels.length-1);
  board.append(readout);
  for(const button of buttons)button.disabled=true;
  if(!won)return;
  if(reducedMotion)crossed=1;
  saveCleared();
  next.hidden=stage===levels.length-1;
  playTone(523,.32,'sine',.05);
  playTone(659,.34,'sine',.05,.085);
  playTone(784,.46,'sine',.05,.17);
}
function saveCleared(){
  if(stage+1>cleared&&stage+1<levels.length)freshBoard=stage+1;
  cleared=Math.max(cleared,stage+1);
  try{localStorage.setItem('after-the-flood-cleared',String(cleared));}catch{}
  updateLevelButtons();
}
function completeTutorial(){
  tutorialDone=true;
  try{
    localStorage.setItem('after-the-flood-tutorial','1');
    localStorage.setItem('after-the-flood-first-cut','1');
  }catch{}
}
// Shown once the scene's payoff has played: Replay, and Continue to the next board.
function presentPayoffResult(quiet=false){
  board.dataset.result='won';
  readout.dataset.result='won';
  resultTitle.textContent=level.payoffTitle;
  resultTitle.hidden=false;
  message.textContent=level.payoffText;
  const chapterEnd=stage===levels.length-1;
  chapterList.hidden=!chapterEnd;
  if(chapterEnd)chapterList.replaceChildren(...chapterLines.map(text=>{
    const item=document.createElement('li');item.textContent='✓ '+text;return item;
  }));
  reset.textContent=chapterEnd?'Replay Locks':'Replay';
  reset.classList.remove('primary');
  board.append(readout);
  next.hidden=false;
  if(quiet)return;
  playTone(784,.46,'sine',.05);
  // The pressed Cut button is disabled by now, so keyboard players land on Continue.
  if(keyboardCut)next.focus({preventScroll:true});
}
// A finished chapter reopens on the restored Locks scene and its completion panel.
function showChapterComplete(){
  for(const raft of rafts){raft.x=raft.target;raft.y=bridgeY;raft.rotation=0;raft.phase='docked';}
  for(const rope of ropes){rope.cut=true;rope.stub=endpoint(rope);rope.cutAt=-9;}
  for(const button of buttons)button.disabled=true;
  outcome='won';crossed=1;restored=1;
  showSwipeCoach(false);swipeToggle.disabled=true;
  updateProgress();updateGateIndicator();presentPayoffResult(true);
}
function dock(raft){
  setPhase(raft,'docked');
  updateGroupCut();
  if(level.polished){
    raft.settledAt=elapsed;                       // drawRaft bobs it briefly
    if(!reducedMotion)for(const k of [0,1])
      effects.push({kind:'ripple',x:raft.target,y:bridgeY+4,at:elapsed+k*.16,life:.8,rx:raft.halfWidth+8,grow:44});
  }
  if(updateProgress()===rafts.length)finish('won',level.victory);
  else if(level.feedback){
    const index=rafts.indexOf(raft);
    const dependents=rafts.filter(other=>other.phase!=='docked'&&other.needs?.includes(index));
    let text=`The ${raftName(raft)} is in ${gapName(raft)}.`;
    for(const other of dependents){
      const waiting=waitingFor(other).map(support=>rafts[support]);
      text+=waiting.length
        ?` ${capital(gapName(other))} still needs ${theRafts(waiting)}.`
        :` ${capital(gapName(other))} is open: the ${raftName(other)} can seat now.`;
    }
    const out=rafts.filter(other=>other.phase==='held'&&!other.needs&&!dependents.includes(other));
    if(!dependents.length&&out.length)text+=` ${capital(theRafts(out))} ${out.length>1?'are':'is'} still out.`;
    message.textContent=text;
    playTone(174,.18,'triangle');
  }else{
    message.textContent='Raft docked. Bring in the remaining rafts.';
    playTone(174,.18,'triangle');
  }
}
// Distance constraints can pull on a raft, but a slack line cannot push it.
function tighten(rope,raft){
  if(rope.cut)return;
  const end=endpoint(rope);
  const dx=end.x-rope.x,dy=end.y-rope.y;
  const distance=Math.hypot(dx,dy);
  if(distance<=rope.length)return;
  const nx=dx/distance,ny=dy/distance;
  const arm=(end.x-raft.x)*ny-(end.y-raft.y)*nx;
  const impulse=(distance-rope.length)/(1+arm*arm*inverseInertia);
  raft.x-=nx*impulse;raft.y-=ny*impulse;
  raft.rotation-=arm*impulse*inverseInertia;
}
const ramp=value=>ease(Math.max(0,Math.min(1,value)));
// Currents belong to the river. Launch position and momentum determine where a raft arrives.
function riverSideFlow(x,y){
  if(level.current.kind==='calm')return 12+3*Math.sin(y/80+x/110);
  if(level.current.kind==='sluice')return 3*Math.sin(y/72+x/100);
  if(level.current.kind==='mill'){
    const west=ramp((192-x)/48),east=ramp((x-288)/48);
    const bend=ramp((410-y)/90);
    return (west-east)*146*bend+3*Math.sin(y/92+x/106);
  }
  if(level.current.kind==='bakery'){
    const west=ramp((208-x)/46),east=ramp((x-272)/46);
    const bend=ramp((401-y)/77);
    return (west-east)*202*bend+5*Math.sin(y/80);
  }
  const bend=ramp((400-y)/64),channel=ramp((257-x)/48);
  return 19+146*bend*channel;
}
function gateState(){
  return gateStateAt(gateTime%level.gate.period);
}
function gateStateAt(t){
  const gate=level.gate;
  if(t>=gate.opens&&t<gate.openAt)
    return {opening:ramp((t-gate.opens)/(gate.openAt-gate.opens)),label:'Opening'};
  if(t>=gate.openAt&&t<gate.closes)return {opening:1,label:'Open'};
  if(t>=gate.closes&&t<gate.closedAt)
    return {opening:1-ramp((t-gate.closes)/(gate.closedAt-gate.closes)),label:'Closing'};
  return {opening:0,label:'Closed'};
}
function updateGateIndicator(){
  if(!level.gate)return;
  const label=outcome==='won'?'Crossed':gateState().label;
  if(gateIndicator.dataset.state===label)return;
  gateIndicator.dataset.state=label;
  gateIndicator.textContent='Gate '+label.toLowerCase();
}
// Separate the rotated raft hull from a sliding arm along the shallowest contact axis.
function pushOffGateArm(raft,centerX,centerY,halfWidth){
  const sideX=Math.cos(raft.rotation),sideY=Math.sin(raft.rotation);
  let depth=Infinity,normalX=0,normalY=0;
  for(const [x,y] of [[1,0],[0,1],[sideX,sideY],[-sideY,sideX]]){
    const offset=(raft.x-centerX)*x+(raft.y-centerY)*y;
    const hull=raft.halfWidth*Math.abs(x*sideX+y*sideY)+26*Math.abs(y*sideX-x*sideY);
    const arm=halfWidth*Math.abs(x)+8*Math.abs(y);
    const overlap=hull+arm-Math.abs(offset);
    if(overlap<=0)return false;
    if(overlap<depth){
      depth=overlap;
      const sign=offset>=0?1:-1;
      normalX=x*sign;normalY=y*sign;
    }
  }
  raft.x+=normalX*depth;raft.y+=normalY*depth;
  return true;
}
function gateArmHalfWidth(opening){
  return gateReach*(1-opening)*.5;
}
function resolveGate(raft){
  const gate=level.gate;
  if(!gate||Math.abs(raft.y-gate.y)>raft.halfWidth+34)return false;
  const halfArm=gateArmHalfWidth(gateState().opening);
  if(halfArm===0)return false;
  const center=gateReach-halfArm;
  const left=pushOffGateArm(raft,gate.x-center,gate.y,halfArm);
  const right=pushOffGateArm(raft,gate.x+center,gate.y,halfArm);
  return left||right;
}
function advanceCurrent(dt){
  if(level.gate)gateTime+=dt;
  const current=level.current;
  for(const [index,raft] of rafts.entries()){
    if(raft.phase==='docked')continue;
    const allMoored=raft.restraints.every(rope=>!rope.cut)&&!raft.tether?.cut;
    if(allMoored)continue;
    if(raft.swipeHold>elapsed&&attachedLines(raft).length)continue;   // steady for the rest of this swipe
    if(raft.phase==='seating'){
      raft.time+=dt;
      const t=ease(Math.min(1,raft.time/settlingTime));
      raft.x=mix(raft.contact.x,raft.target,t);
      raft.y=mix(raft.contact.y,bridgeY,t);
      raft.rotation=mix(raft.contact.rotation,0,t);
      if(t===1){dock(raft);emitWake(raft,index);}
      continue;
    }
    const previousX=raft.x,previousY=raft.y,previousRotation=raft.rotation;
    const drag=1-Math.exp(-5*dt);
    raft.vx=mix(raft.vx,riverSideFlow(raft.x,raft.y),drag);
    raft.vy=mix(raft.vy,current.y,drag);
    raft.x+=raft.vx*dt;raft.y+=raft.vy*dt;

    const yaw=(riverSideFlow(raft.x,raft.y)-raft.vx)/current.y;
    raft.spin+=(yaw*1.25-raft.rotation*3.6-raft.spin*3.7)*dt;
    raft.rotation+=raft.spin*dt;
    let touchedGate=false;
    for(let pass=0;pass<10;pass++){
      for(const rope of raft.restraints)tighten(rope,raft);
      if(raft.tether)tighten(raft.tether,raft);
      const halfSpan=Math.abs(Math.cos(raft.rotation))*raft.halfWidth+Math.abs(Math.sin(raft.rotation))*26;
      raft.x=Math.max(57+halfSpan,Math.min(431-halfSpan,raft.x));
      if(resolveGate(raft))touchedGate=true;
    }
    if(level.gate&&!attachedLines(raft).length)noteGateArrival(raft,index,touchedGate);
    if(touchedGate && gateState().label==='Closed' &&
        raft.restraints.every(rope=>rope.cut) && (!raft.tether||raft.tether.cut)){
      raft.againstGate=true;
      emitWake(raft,index);
      finish('lost',level.feedback?closedGateLoss(raft)
        :'The raft hit the closed gate. Time the release so it reaches the opening.');
      return;
    }
    if(touchedGate&&!raft.againstGate){
      emitWake(raft,index);
      playTone(98,.23,'triangle');
      raft.againstGate=true;
      message.textContent=level.feedback?gateContactFeedback(raft):'The current is pushing the raft against the gate.';
    }else if(!touchedGate&&raft.againstGate){
      raft.againstGate=false;
      message.textContent=level.feedback?gateClearFeedback(raft):'The current is carrying the raft again.';
    }
    raft.againstGate=touchedGate;
    // A loose raft that slipped through the opening without touching an arm.
    if(level.gate&&level.feedback&&!raft.through&&!attachedLines(raft).length&&raft.y>level.gate.y+40){
      raft.through=true;
      if(!raft.gateHit)message.textContent=`The ${raftName(raft)} is through the gate.`;
    }
    raft.vx=(raft.x-previousX)/dt;raft.vy=(raft.y-previousY)/dt;
    raft.spin=(raft.rotation-previousRotation)/dt;
    trailWake(raft,dt);
    if(attachedLines(raft).length){
      raft.hangTime+=dt;
      const speed=Math.hypot(raft.vx,raft.vy);
      raft.still=speed<6?raft.still+dt:0;
      if(speed>25)raft.noted=false;
      if(level.feedback&&raft.still>=.8&&!raft.noted){
        raft.noted=true;
        message.textContent=raft.againstGate?gateContactFeedback(raft):hangingFeedback(raft);
      }
      // A raft still tied below the bridge line bobs on its rope rather than settling,
      // so it gets its own, time-based note.
      raft.below=raft.y>bridgeY+30?(raft.below??0)+dt:0;
      if(level.feedback&&raft.below>=1.2&&!raft.notedBelow){
        raft.notedBelow=true;
        message.textContent=hangingFeedback(raft);
      }
    }

    if(previousY<bridgeY&&raft.y>=bridgeY){
      const fraction=(bridgeY-previousY)/(raft.y-previousY);
      const x=mix(previousX,raft.x,fraction);
      if(Math.abs(x-raft.target)<=mooringTolerance&&
          (raft.needs??[]).every(support=>rafts[support].phase==='docked')){
        raft.contact={x:raft.x,y:raft.y,rotation:raft.rotation};
        raft.vx=0;raft.vy=0;raft.spin=0;
        if(level.polished)contactSplash(raft,index);
        setPhase(raft,'seating',level.feedback
          ?`The ${raftName(raft)} is settling into ${gapName(raft)}.`
          :'The raft is settling into the mooring.');
        continue;
      }
      const missingSupport=raft.needs?.some(support=>rafts[support].phase!=='docked');
      raft.missedReason=missingSupport
        ?raft.needs.length>1?'Dock both outer rafts before releasing the upper raft.':'Dock the first raft before releasing the second.'
        :raft.tether?.cut?'The raft lost its guide rope before reaching the gap.':'The raft drifted outside the marked mooring.';
      if(level.feedback){
        const miss=missFeedback(raft,x);
        raft.missedReason=miss.long;raft.missShort=miss.short;
      }
      message.textContent=raft.missedReason;
    }
    if(raft.y>height+30){
      if(level.feedback&&raft.missShort)lastLoss={stage,text:raft.missShort};
      finish('lost','Raft lost downstream. '+(raft.missedReason??'Keep the rafts aligned with the moorings.'));
      return;
    }
  }
}
// --- Gate boards: arrival timing and named causes ------------------------------
// A loose raft "reaches the gate" when its bow meets the gate line or it first touches
// an arm. The moment goes on the gate strip; the first contact's gate state is kept so
// a miss or a loss can say what actually happened.
function noteGateArrival(raft,index,touched){
  const gate=level.gate;
  if(touched&&!raft.gateHit)raft.gateHit=gateState().label;
  if(raft.arrival||!(touched||raft.y>=gate.y-34))return;
  raft.arrival={t:gateTime%gate.period,label:gateState().label};
  arrivals.push({t:raft.arrival.t,index});
}
// Seconds until a loose raft at rest or drifting reaches the gate line, stepping the same
// drag-towards-current update the simulation uses. Null once it is at or past the gate.
function gateEta(raft){
  const gate=level.gate,distance=gate.y-34-raft.y;
  if(distance<=0)return null;
  const drag=1-Math.exp(-5*simulationStep);
  let y=0,speed=raft.vy,time=0;
  while(y<distance&&time<6){speed=mix(speed,level.current.y,drag);y+=speed*simulationStep;time+=simulationStep;}
  return time;
}
const seconds=value=>value<.15?'a moment':value.toFixed(1)+' s';
function closedGateLoss(raft){
  const gate=level.gate,name=raftName(raft);
  const hit=raft.arrival??{t:gateTime%gate.period,label:'Closed'};
  let short,long;
  if(raft.release?.againstGate){
    short=`the ${name} was resting against the closed gate when its last rope went`;
    long=capital(short)+', so the current pinned it there.';
  }else if(hit.label==='Closed'){
    // Name the nearer gate event: just after it shut (late) or before it opened (early).
    const early=(gate.opens-hit.t+gate.period)%gate.period,late=(hit.t-gate.closedAt+gate.period)%gate.period;
    short=late<early
      ?`the ${name} reached the gate ${seconds(late)} after it had closed`
      :`the ${name} reached the closed gate ${seconds(early)} before it began to open`;
    long=capital(short)+'.';
  }else if(hit.label==='Closing'){
    short=`the gate had been closing for ${seconds((hit.t-gate.closes+gate.period)%gate.period)} when the ${name} reached it`;
    long=capital(short)+', and it shut against the raft.';
  }else{
    short=`the ${name} was still at the gate when it closed`;
    long=capital(short)+'.';
  }
  lastLoss={stage,text:short};
  return long;
}
function gateContactFeedback(raft){
  const held=attachedLines(raft),state=gateState().label.toLowerCase();
  return held.length
    ?`The ${raftName(raft)} is resting against the ${state} gate, still held by ${describeHeld(held)}.`
    :`The ${raftName(raft)} is pressed against the ${state} gate.`;
}
function gateClearFeedback(raft){
  const held=attachedLines(raft);
  if(!held.length&&raft.y>level.gate.y)return `The ${raftName(raft)} is through the gate.`;
  return held.length
    ?`The ${raftName(raft)} is off the gate, still held by ${describeHeld(held)}.`
    :`The ${raftName(raft)} is off the gate.`;
}
function emitWake(raft,index){
  if(reducedMotion)return;
  for(let i=0;i<12;i++){
    const vx=(i-5.5)*16;
    particles.push({x:raft.x+vx*.28,y:raft.y+20,vx,vy:-(33+i%3*14),color:index===0?'#fff0bf':'#baf7e9',life:.42});
  }
}
function trailWake(raft,dt){
  const speed=Math.hypot(raft.vx,raft.vy);
  if(reducedMotion||speed<26)return;
  if(level.polished)sampleWakeTrail(raft,speed);
  raft.wakeTime+=dt;
  if(raft.wakeTime<(level.polished?.05:.075))return;
  raft.wakeTime=0;
  const dx=raft.vx/speed,dy=raft.vy/speed;
  for(const side of [-1,1]){
    const offset=raft.halfWidth*.64*side;
    wake.push({x:raft.x-dx*22+dy*offset,y:raft.y-dy*22-dx*offset,
      vx:dy*22*side,vy:-dx*22*side,angle:Math.atan2(dy,dx),life:0,strong:level.polished});
  }
}
// --- Contact water (all five levels) -----------------------------------------
// How the moving water meets solid objects. Thin, broken pale-teal ripples follow the
// wetted (upstream) edges of the same geometry the player sees: the gate arms and their
// exposed tips, the bridge piers, the raft hulls, the mill wheel, and three stones that
// visibly protrude from the bank art. Off-white is kept for the few points where the
// flow breaks. Every mark is a short tapered sliver attached to its edge; a few tiny
// bubbles detach from curl ends, ride the LOCAL current a short way and fade, so they
// bend with the level's own flow field (clearly so at the Workshop bend). Visual only,
// skipped under reduced motion. The current runs top to bottom, so "upstream" is -y.
const contactTeal='#a6e4da', contactFoam='#f1f7f2';
// The piers reach further into the channel on the gate levels, to narrow the gap.
const pierEdge=()=>level.pier??(level.gate?186:80);
// Waterline x at the gate face (y~297) and the pier face (y~466), read from the alpha
// of canal-left-bank.png / canal-right-bank.png.
const canalShore={gateL:46,gateR:414,pierL:46,pierR:412};
// The stones that jut into the water, as shoreline contours from the same alpha,
// listed top to bottom. side -1 = left bank (water toward +x), 1 = right bank.
const canalRocks=[
  {side:-1,edge:[[50.5,207],[53,210],[54.5,213],[55,216],[56.5,219],[56.5,222],[55,225],[54,228],[53,231],[50,234]]},
  {side:1,edge:[[421.5,73],[420.5,76],[418,79],[417,82],[416,85],[415,88],[415.5,91],[415.5,94],[416,97],[417,100]]},
  {side:1,edge:[[420,209],[419.5,212],[418,215],[417.5,218],[417.5,221],[416,224],[415.5,227],[415.5,230],[415.5,233],[416,236],[417.5,239]]}
];
const hash=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s);};
// The gate as drawn by drawSluice: arm tips, the gap between them, and how exposed
// (in open water, with a gap beside it) each tip is.
function gateContactState(){
  const gate=level.gate,{opening}=gateState(),span=gateArmHalfWidth(opening)*2;
  const lTip=gate.x-gateReach+span,rTip=gate.x+gateReach-span,gap=rTip-lTip;
  const tipStrength=side=>{
    if(span<=0)return 0;
    const inWater=side<0?lTip-canalShore.gateL:canalShore.gateR-rTip;
    return ramp(gap/34)*ramp((inWater-6)/30);   // fades in as the gap forms, out onto the bank
  };
  return {gate,opening,span,lTip,rTip,gap,tipStrength};
}
// Water speed relative to a raft, in the raft's own rotated frame. s~1 for a tied raft
// with the current rushing past it, s~0 for one drifting at the current's speed.
function raftFlow(raft){
  const current=level.current;
  const rx=riverSideFlow(raft.x,raft.y)-raft.vx,ry=current.y-raft.vy;
  let s=Math.min(1,Math.hypot(rx,ry)/Math.abs(current.y));
  if(raft.phase==='docked'||raft.phase==='seating')s*=.55;
  const cos=Math.cos(raft.rotation),sin=Math.sin(raft.rotation);
  const lx=cos*rx+sin*ry,ly=-sin*rx+cos*ry;
  return {s,flip:ly<0?-1:1,lean:Math.max(-.7,Math.min(.7,lx/(Math.abs(ly)+25)))};
}
function emitContactBubbles(dt){
  const chance=rate=>Math.random()<rate*dt;
  const add=(x,y,s)=>{
    if(foam.length>=40)return;
    foam.push({x:x+(Math.random()-.5)*4,y:y+(Math.random()-.5)*3,r:.55+Math.random()*.75,
      drift:.2+Math.random()*.22,life:0,max:.45+Math.random()*.4,a:.3+.35*s});
  };
  if(level.gate){
    const g=gateContactState();
    for(const side of [-1,1]){
      const s=g.tipStrength(side);
      if(s>.05&&chance(2.4*s))add((side<0?g.lTip:g.rTip)-side*3,g.gate.y+30,s);
    }
  }
  for(const raft of rafts){
    const f=raftFlow(raft);
    if(f.s<.3)continue;
    const hx=raft.halfWidth+1.5,cos=Math.cos(raft.rotation),sin=Math.sin(raft.rotation);
    for(const side of [-1,1]){
      if(!chance(1.1*f.s))continue;
      const lx=side*(hx+5),ly=(-28+12+16*f.s)*f.flip;
      add(raft.x+cos*lx-sin*ly,raft.y+sin*lx+cos*ly,f.s);
    }
  }
  const edge=pierEdge();
  for(const x of [edge+1,width-edge-1])if(chance(.8))add(x,498,.5);
  for(const rock of canalRocks){
    const apex=rockApex(rock);
    if(chance(.45))add(apex[0]-rock.side*4,apex[1]+10,.4);
  }
}
function moveFoam(dt){
  const downstream=level.current.y;
  for(const b of foam){
    b.life+=dt;
    b.x+=riverSideFlow(b.x,b.y)*b.drift*dt;
    b.y+=downstream*b.drift*dt;
  }
  foam=foam.filter(b=>b.life<b.max);
}
// A short filled sliver along pts. 'mid' tapers to points at both ends; 'head' starts
// with some width at its attached end and thins to a point at the tail.
function ribbon(pts,w,color,alpha,profile='mid'){
  const n=pts.length;
  if(n<2||alpha<=.01)return;
  const left=[],right=[];
  for(let i=0;i<n;i++){
    const a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)];
    let dx=b[0]-a[0],dy=b[1]-a[1];const d=Math.hypot(dx,dy)||1;dx/=d;dy/=d;
    const u=i/(n-1);
    const h=w*.5*(profile==='head'?Math.pow(1-u,.85)*Math.min(1,.3+u*5):Math.pow(Math.sin(Math.PI*u),.75));
    left.push([pts[i][0]-dy*h,pts[i][1]+dx*h]);right.push([pts[i][0]+dy*h,pts[i][1]-dx*h]);
  }
  ctx.globalAlpha=Math.min(1,alpha);ctx.fillStyle=color;ctx.beginPath();
  ctx.moveTo(left[0][0],left[0][1]);
  for(let i=1;i<n;i++)ctx.lineTo(left[i][0],left[i][1]);
  for(let i=n-1;i>=0;i--)ctx.lineTo(right[i][0],right[i][1]);
  ctx.closePath();ctx.fill();
}
// A thin, broken ripple standing just upstream of a straight face y=faceY. Segments are
// laid out along x from a fixed origin (seeded by key), so the pattern stays attached to
// the object; their length, stand-off and brightness breathe slowly and a few are
// missing. spans = the wetted stretches of the face; segments are cut to them.
function faceRipple(x0,x1,faceY,strength,key,spans){
  if(strength<=.02)return;
  let x=x0-hash(key)*14;
  for(let k=0;x<x1;k++){
    const seed=key*31+k,len=10+hash(seed)*18,gap=2.5+hash(seed+.37)*7;
    const a=x,b=x+len;x=b+gap;
    if(hash(seed+.71)<.15)continue;
    const breath=.72+.28*Math.sin(elapsed*(1.1+hash(seed+.2))+seed*2.3);
    const mid=(a+b)/2,half=(b-a)/2*breath;
    for(const [lo,hi] of spans){
      const s=Math.max(lo,mid-half),e=Math.min(hi,mid+half);
      if(e-s<7)continue;                         // anything shorter reads as a dot
      const off=1.3+hash(seed+.5)*2.6+.6*Math.sin(elapsed*1.6+seed);
      const tilt=(hash(seed+.9)-.5)*2.2,bow=(hash(seed+.13)-.5)*1.1,waves=1+hash(seed+.27)*1.5;
      const pts=[];
      for(let i=0;i<=7;i++){
        const u=i/7,wobble=.35*Math.sin(u*Math.PI*2*waves+elapsed*1.9+seed);
        pts.push([s+(e-s)*u,faceY-off-tilt*(u-.5)-bow*Math.sin(Math.PI*u)-wobble]);
      }
      ribbon(pts,1.4+hash(seed+.3)*.8,contactTeal,strength*(.5+.3*hash(seed+.6))*(.75+.25*breath));
      if(hash(seed+.44)<.4&&e-s>10){            // a sparser, fainter sliver a little further out
        const off2=off+3+hash(seed+.8)*3,c=(s+e)/2+(hash(seed+.55)-.5)*8,h2=(e-s)*(.3+.25*hash(seed+.66));
        const far=[];
        for(let i=0;i<=4;i++){const u=i/4;far.push([c-h2+2*h2*u,faceY-off2+tilt*(u-.5)*.6-.3*Math.sin(Math.PI*u)]);}
        ribbon(far,1,contactTeal,strength*.26);
      }
    }
  }
}
// Water rounding an exposed arm tip and peeling off into the gap. Local frame: origin at
// the tip, +x pointing from the arm into the gap, +y downstream. The tip cap drawn by
// drawSluice spans x -4..4, y -9..9.
function tipCurls(tipX,armY,dir,s,key){
  ctx.save();ctx.translate(tipX,armY);ctx.scale(dir,1);
  const w=Math.sin(elapsed*2.1+key);
  ribbon([[-8,-11.4],[-2,-12.2],[3.6,-11],[7,-7],[8.2,-1.5],[7.8,4],[6.6,9+2*s]],2+.3*w,contactTeal,.6*s);
  ribbon([[-1.5,-12],[3.4,-10.8],[6.6,-7.2],[7.8,-2.5]],2.2,contactFoam,.72*s);   // flow breaks here
  for(let k=0;k<2;k++){                         // curls peeling off the tip and carried downstream
    const ph=(elapsed*(.75+.15*k)+k*.5+hash(key+k)*.2)%1,fade=Math.sin(Math.PI*ph)*s;
    if(fade<.03)continue;
    const cx=6.5+ph*3,cy=10+ph*24,r=3+ph*3.5,pts=[];
    for(let i=0;i<=5;i++){const a=-1.1+i/5*2.2;pts.push([cx+r*Math.cos(a)-r,cy+r*Math.sin(a)]);}
    ribbon(pts,1.4,contactTeal,.5*fade);
  }
  ctx.restore();
}
function gateContact(){
  const g=gateContactState();
  if(g.span<=0)return;
  const L=canalShore.gateL,R=canalShore.gateR,face=g.gate.y-8;
  // Closed: one continuous barrier across the joint. Otherwise each arm's face up to its tip.
  const spans=g.gap<=1?[[L+3,R-3]]:[[L+3,Math.min(g.lTip-3,R-3)],[Math.max(g.rTip+3,L+3),R-3]];
  faceRipple(L-12,R+12,face,1-.35*g.opening,7,spans);
  for(const side of [-1,1]){
    const s=g.tipStrength(side);
    if(s>.02)tipCurls(side<0?g.lTip:g.rTip,g.gate.y,-side,s,side<0?11:23);
  }
}
// Bow water curling round one hull corner and a short way down the side, then breaking
// into pieces that drift slightly off the hull and fade (raft frame; right corner, mirrored).
function cornerCurl(side,hx,hy,s,key){
  ctx.save();ctx.scale(side,1);
  const k1=Math.min(1,s);
  ribbon([[hx-10,-hy-3.4],[hx-3,-hy-3.3],[hx+2.4,-hy-1.6],[hx+4.6,-hy+2.5],[hx+5.4,-hy+8],[hx+5.8,-hy+9+7*k1]],1.9,contactTeal,.6*k1,'head');
  if(s>.3)ribbon([[hx-5,-hy-3],[hx+1,-hy-2.4],[hx+3.6,-hy+1.5]],2.1,contactFoam,.7*Math.min(1,(s-.3)/.5));
  for(let k=0;k<2;k++){
    const ph=(elapsed*(.5+.2*hash(key+k*5))+hash(key+k))%1,fade=Math.sin(Math.PI*ph)*k1;
    if(fade<.04)continue;
    const y=-hy+15+ph*(26+12*k1),x=hx+5.5+ph*(3+3*k1)+hash(key+k*7)*2,len=4+4*hash(key+k+.5);
    ribbon([[x-.3,y-len*.5],[x+.5,y],[x+1.2,y+len*.5]],1.3,contactTeal,.45*fade);
  }
  ctx.restore();
}
function raftContact(raft,index){
  const f=raftFlow(raft);
  if(f.s<.06)return;
  const hx=raft.halfWidth+1.5,hy=28,key=101+index*37;
  ctx.save();ctx.translate(raft.x,raft.y);ctx.rotate(raft.rotation);ctx.scale(1,f.flip);
  faceRipple(-hx-14,hx+14,-hy,f.s,key,[[-hx+6,hx-6]]);
  for(const side of [-1,1])cornerCurl(side,hx,hy,f.s*Math.max(.3,Math.min(1.3,1+side*f.lean*1.4)),key+side);
  ctx.restore();
}
// One bridge pier as drawn by drawPier: deck face at y=466 from the bank to its inner end
// (x=edge), with an end post (centre edge-9,465, r 5.3). Mirrored for the right pier.
function pierContact(edge,shore,key){
  faceRipple(shore-10,edge,466,.75,key,[[shore+3,edge-17]]);
  const cx=edge-9,cy=465,r=7.6,arc=[],b=.8+.2*Math.sin(elapsed*1.4+key);
  for(let i=0;i<=5;i++){const a=Math.PI*1.2+i/5*Math.PI*.72;arc.push([cx+r*Math.cos(a),cy+r*Math.sin(a)]);}
  ribbon(arc,1.8,contactTeal,.5*b);
  ribbon([[cx+2,cy-r-.1],[cx+5.6,cy-r+1.8],[cx+r+.4,cy-3]],1.9,contactFoam,.6*b);   // flow breaks round the post
  ribbon([[edge+1.5,cy-2],[edge+3.3,cy+3],[edge+3.8,cy+9],[edge+3.4,cy+13+2*b]],1.6,contactTeal,.45,'head');
  for(let k=0;k<2;k++){                         // pieces leaving the deck end and fading downstream
    const ph=(elapsed*(.5+.15*k)+k*.5+hash(key+k))%1,fade=Math.sin(Math.PI*ph);
    if(fade<.04)continue;
    const y=cy+19+ph*22+k*3,x=edge+3.5+ph*3.5+hash(key+k*3)*1.5,len=4+3*hash(key+k+.4);
    ribbon([[x-.4,y-len*.5],[x+.5,y],[x+1.3,y+len*.5]],1.2,contactTeal,.38*fade);
  }
}
function rockApex(rock){
  return rock.edge.reduce((best,p)=>-rock.side*p[0]>-rock.side*best[0]?p:best);
}
// A protruding stone: pressure ripple on its upstream face, a fleck of foam at its nose,
// and a short peel leaving it downstream.
function rockContact(rock,key){
  const into=-rock.side,e=rock.edge,ai=e.indexOf(rockApex(rock)),last=e.length-1;
  const at=(i,off)=>[e[i][0]+into*off,e[i][1]];
  const breath=.75+.25*Math.sin(elapsed*1.3+key);
  // a cushion of disturbed water wrapping the nose of the stone, following its outline
  const wrap=[],from=Math.max(0,ai-3),to=Math.min(last,ai+2);
  for(let i=from;i<=to;i++){
    const u=(i-from)/(to-from);                  // stands furthest off at the nose
    wrap.push(at(i,1.2+1.6*Math.sin(Math.PI*u)+.4*Math.sin(elapsed*1.7+i+key)));
  }
  ribbon(wrap,1.8,contactTeal,.5*breath);
  ribbon([at(Math.max(0,ai-1),2.4),at(ai,2.9),at(Math.min(last,ai+1),2.7)],1.7,contactFoam,.55*breath);
  // small crescents peeling off the nose and fading downstream
  const [ax,ay]=e[ai];
  for(let k=0;k<2;k++){
    const ph=(elapsed*(.5+.1*k)+k*.5+hash(key+k)*.3)%1,fade=Math.sin(Math.PI*ph);
    if(fade<.04)continue;
    const cx=ax+into*(3+ph*3.5),cy=ay+6+ph*13,r=2.5+ph*2,pts=[];
    for(let i=0;i<=4;i++){const a=-1+i/4*1.9;pts.push([cx+into*(r*Math.cos(a)-r),cy+r*Math.sin(a)]);}
    ribbon(pts,1.2,contactTeal,.4*fade);
  }
}
// The mill wheel stands on the right bank with its channel-facing rim in the water.
// The flow piles against that upstream rim, breaks at the shoulder, and curls away
// below it. Angles are canvas angles, so -y (upstream) is 1.5*PI and -x (channel) is PI.
function wheelContact(wheel){
  const {x,y,r}=wheel,breath=.78+.22*Math.sin(elapsed*1.5);
  const at=(a,off)=>[x+(r+off)*Math.cos(a),y+(r+off)*Math.sin(a)];
  const a0=Math.PI*.9,a1=Math.PI*1.52,wrap=[];      // wetted rim: channel side up to the top
  for(let i=0;i<=8;i++){
    const u=i/8,a=a0+(a1-a0)*u;
    wrap.push(at(a,1.6+1.5*Math.sin(Math.PI*u)+.4*Math.sin(elapsed*1.8+i)));
  }
  ribbon(wrap,2,contactTeal,.52*breath);
  ribbon([at(Math.PI*1.16,2.6),at(Math.PI*1.3,3.1),at(Math.PI*1.42,2.7)],1.9,contactFoam,.6*breath);
  for(let k=0;k<2;k++){                             // curls shed from the rim, carried downstream
    const ph=(elapsed*(.55+.12*k)+k*.5+hash(k+41)*.3)%1,fade=Math.sin(Math.PI*ph);
    if(fade<.04)continue;
    const cx=x-r-2-ph*4,cy=y+r*.45+ph*18,rad=2.5+ph*2.5,pts=[];
    for(let i=0;i<=4;i++){const a=-1+i/4*2;pts.push([cx-rad*Math.cos(a)+rad,cy+rad*Math.sin(a)]);}
    ribbon(pts,1.3,contactTeal,.42*fade);
  }
}
function drawContactBubbles(){
  for(const b of foam){
    const t=b.life/b.max,a=b.a*(t<.2?t/.2:1-(t-.2)/.8);
    if(a<=.01)continue;
    ctx.globalAlpha=a;ctx.fillStyle=contactFoam;
    ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,Math.PI*2);ctx.fill();
  }
}
// All contact water for the current level, drawn on the water layer beneath the banks.
// Each piece is driven by that level's own geometry, so a level without a gate or a
// wheel simply draws neither.
function drawContactWater(){
  if(reducedMotion)return;
  const edge=pierEdge();
  for(const side of [-1,1]){
    ctx.save();
    if(side>0){ctx.translate(width,0);ctx.scale(-1,1);}
    pierContact(edge,side<0?canalShore.pierL:width-canalShore.pierR,side<0?61:67);
    ctx.restore();
  }
  canalRocks.forEach((rock,i)=>rockContact(rock,i*13+5));
  if(level.wheel)wheelContact(level.wheel);
  if(level.gate)gateContact();
  rafts.forEach(raftContact);
  drawContactBubbles();
  ctx.globalAlpha=1;
}
// Raft wake rides the level's current, like the detached foam does.
function moveWake(dt){
  const downstream=level.current.y;
  for(const wave of wake){
    wave.life+=dt;
    advectRiverPoint(wave,riverSideFlow,downstream,dt);
    wave.x+=wave.vx*dt;wave.y+=wave.vy*dt;
  }
  wake=wake.filter(wave=>wave.life<.86);
}
function advance(dt){
  elapsed+=dt;
  if(!reducedMotion){moveWake(dt);moveFoam(dt);}
  for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=150*dt;p.life-=dt;}
  particles=particles.filter(p=>p.life>0);
  if(outcome==='won'){
    crossed=Math.min(1,crossed+dt*.62);
    if(level.wheel&&!reducedMotion)wheelTurn+=dt*(.6+3.4*crossed);   // the wheel spins up
    if(level.payoff&&crossed===1&&restored<1){
      restored=Math.min(1,restored+dt*1.4);
      // Reduced motion keeps the panel immediate; otherwise the lit scene can hold first.
      if(restored===1){if(level.payoffHold&&!reducedMotion)payoffWait=level.payoffHold;else presentPayoffResult();}
    }else if(payoffWait>0){
      payoffWait-=dt;
      if(payoffWait<=0){payoffWait=0;presentPayoffResult();}
    }
    if(level.polished)lightLanterns();
    expireEffects();
    updateGateIndicator();return;
  }
  if(outcome)return;
  accumulator+=dt;
  while(accumulator>=simulationStep&&!outcome){
    advanceCurrent(simulationStep);
    accumulator-=simulationStep;
  }
  if(!reducedMotion&&!outcome)emitContactBubbles(dt);
  if(level.polished&&!outcome)watchRopeLoad(dt);
  expireEffects();
  updateGateIndicator();
}
// --- Workshop polish -------------------------------------------------------------
// Every effect here starts from a gameplay event: a cut (cut), a raft touching the
// crossing (contactSplash), a raft seated (dock), a rope starting to pull its raft
// (watchRopeLoad) or the carpenter reaching a lantern (lightLanterns). They are drawn
// small and brief so ropes, rafts and gaps stay readable. Under reduced motion only the
// fades remain (cut and dock seams), with no recoil, twang, splash, bob or flare.
// Workshop wake: where the raft's two ends have been, so the wake visibly follows it.
function sampleWakeTrail(raft,speed){
  raft.trail??=[];
  if(raft.trail.length&&elapsed-raft.trail.at(-1).t<.03)return;
  const ax=Math.cos(raft.rotation),ay=Math.sin(raft.rotation),bx=-raft.vx/speed*14,by=-raft.vy/speed*14;
  const ends=[-1,1].map(side=>({x:raft.x+ax*side*raft.halfWidth*.92+bx,y:raft.y+ay*side*raft.halfWidth*.92+by}));
  raft.trail.push({t:elapsed,ends,ax,ay});
  while(raft.trail.length&&elapsed-raft.trail[0].t>wakeTrailLife)raft.trail.shift();
}
const wakeTrailLife=.9;
function expireEffects(){
  if(effects.length)effects=effects.filter(effect=>elapsed-effect.at<effect.life);
}
function contactSplash(raft,index){
  playTone(150,.2,'triangle',.11);playTone(92,.26,'sine',.09,.015);   // wood meeting wood
  playNoise(.2,750,.07,.01,'lowpass');                                 // and the water it pushes
  for(const side of [-1,1]){
    effects.push({kind:'seam',x:raft.target+side*raft.halfWidth,at:elapsed,life:.7});
    if(reducedMotion)continue;
    const x=raft.contact.x+side*raft.halfWidth,y=bridgeY-6;
    for(let i=0;i<11;i++){
      const lift=60+((i*37)%5)*22+i*6;
      particles.push({x:x-side*i,y,vx:side*(30+i*12),vy:-lift,color:i%2?'#f1fbf7':'#a6e4da',life:.55,dot:i%3?0:2});
    }
    effects.push({kind:'ripple',x,y:bridgeY,at:elapsed,life:.6,rx:6,grow:30});
  }
}
// A rope that starts pulling its raft takes the load with a twang; while it is pulling
// hard it wrings a few drops out of itself.
function watchRopeLoad(dt){
  for(const rope of ropes){
    const working=workingRope(rope);
    if(working&&!rope.working)rope.loadAt=elapsed;
    rope.working=working;
    if(!working||reducedMotion)continue;
    const raft=rafts[rope.raft],speed=Math.hypot(raft.vx,raft.vy);
    if(Math.random()<dt*16*Math.min(1,speed/180)){
      const end=endpoint(rope),u=.35+Math.random()*.55;
      particles.push({x:mix(rope.x,end.x,u),y:mix(rope.y,end.y,u),vx:(Math.random()-.5)*30,vy:-15-Math.random()*25,color:'#bfeee6',life:.32,dot:1.3});
    }
  }
}
function lanternWalker(){
  return mix(70,level.walkTo??420,ease(crossed));
}
function lightLanterns(){
  if(reducedMotion)return;
  const walker=lanternWalker();
  bridgeLanterns.forEach((x,i)=>{
    if(lanternLitAt[i]!=null||walker<x+3)return;   // halfway up drawBridgeLanterns' light-up ramp
    lanternLitAt[i]=elapsed;
    for(let k=0;k<6;k++)particles.push({x:x+(k-2.5)*1.5,y:439,vx:(k-2.5)*14,vy:-55-k%3*22,color:k%2?'#ffe2a0':'#ffb85c',life:.55,dot:1.6});
  });
}
function rect(x,y,w,h,r,color){
  ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
}
function circle(x,y,r,color){
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
}
function line(x,y,ex,ey,color,size){
  ctx.strokeStyle=color;ctx.lineWidth=size;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(ex,ey);ctx.stroke();
}
function poly(points,color){
  ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(...points[0]);
  for(const point of points.slice(1))ctx.lineTo(...point);
  ctx.closePath();ctx.fill();
}
function house(x,y,w,lit){
  ctx.save();ctx.translate(x,y);
  rect(-5,10,w+10,66,8,'#152532');rect(0,0,w,63,4,'#926e66');
  rect(4,4,w-8,54,3,'#af8272');rect(w*.54,29,w*.3,34,3,'#493c3d');
  poly([[-9,4],[w*.5,-34],[w+9,4]],'#37344f');
  poly([[-9,4],[w*.5,-34],[w*.45,4]],'#615170');
  line(-6,3,w+6,3,'#786780',3);
  for(let i=0;i<4;i++)line(w*(i+1)/10,2,w*.5,-28,'#524962',1);
  rect(8,24,w*.28,20,3,lit?'#ffe0a0':'#57747a');
  line(8+w*.14,25,8+w*.14,42,'#805d51',2);
  if(lit){const glow=ctx.createRadialGradient(18,34,1,18,34,27);glow.addColorStop(0,'#ffc67748');glow.addColorStop(1,'#ffc67700');circle(18,34,27,glow);}
  ctx.restore();
}
const riverArt=document.createElement('img');
riverArt.src='./art/twilight-river.webp';
const raftArt=document.createElement('img');
raftArt.src='./art/wood-raft.webp';
const canalArt=document.createElement('img');
canalArt.src='./art/canal-water.png';
const canalLeftArt=document.createElement('img');
canalLeftArt.src='./art/canal-left-bank.png';
const canalRightArt=document.createElement('img');
canalRightArt.src='./art/canal-right-bank.png';
const imageReady=image=>image.complete&&image.naturalWidth>0;
// --- Workshop art ----------------------------------------------------------------
// The Workshop board has its own painted set (art/workshop): a dusk water plate, banks
// whose near-bank lantern is already lit, a raft, and the lit workshop interior for the
// open door. The opening and the other boards keep the canal art above. Water and banks
// are prepared once, after loading; if they are not ready yet the canal art is drawn.
const workshopArt={};
for(const [name,file] of [['water','water'],['banks','banks'],['raft','raft'],['doorway','doorway'],['glints','amber-glints']]){
  const image=document.createElement('img');
  image.src='./art/workshop/workshop-'+file+'.webp';
  workshopArt[name]=image;
}
// The banks were painted for a narrower river than this level, so each half is placed to
// fit the level, whose rope posts, rafts, gaps and piers keep their coordinates. Board
// units. The left half moves out rigidly. The right half is remapped row by row: points
// at or left of x=river.at (open water) move by river's shift, points at or right of
// x=house.at (the workshop and bench) by house's, and the quay between is eased from one
// to the other. Shifts are per board row, as [y,shift] points joined by straight lines.
const workshopFit={
  left:-6,
  river:{at:345,shift:[[0,21],[340,20],[400,38],[445,55],[600,55]]},
  house:{at:421,shift:[[0,3],[455,3],[495,40],[600,40]]}
};
const alongRows=(points,y)=>{
  for(let i=1;i<points.length;i++)if(y<=points[i][0])
    return mix(points[i-1][1],points[i][1],(y-points[i-1][0])/(points[i][0]-points[i-1][0]));
  return points.at(-1)[1];
};
// Where a point of the right bank's art lands on the board (x at or right of house.at).
const onHouse=(x,y)=>x+alongRows(workshopFit.house.shift,y);
// Painted features, measured on workshop-banks.webp and given in board units before the fit.
const bankLantern={x:46.2+workshopFit.left,y:395.7};
const workshopDoor={x:428.7,y:293.9,w:29.1,h:68.4,skew:.515};
const workshopWindow={x:453.5,y:198.9,w:23.5,h:40.6,skew:.47};
let workshopLayers=null;
function workshopReady(){
  if(workshopLayers)return workshopLayers;
  const {water,banks}=workshopArt;
  if(!imageReady(water)||!imageReady(banks))return null;
  const fitted=fitBanks(banks);
  workshopLayers={water:seamlessWater(water),banks:fitted,shade:waterlineShade(fitted)};
  return workshopLayers;
}
// The water plate does not wrap, so the tile is shortened by a band and that band of its
// bottom is faded over its top: the tile's last row runs on into its first.
function seamlessWater(image){
  const w=image.naturalWidth,h=image.naturalHeight,band=Math.round(h*.12);
  const tile=document.createElement('canvas');tile.width=w;tile.height=h-band;
  const paint=tile.getContext('2d');
  paint.drawImage(image,0,0);
  const overlap=document.createElement('canvas');overlap.width=w;overlap.height=band;
  const blend=overlap.getContext('2d');
  blend.drawImage(image,0,h-band,w,band,0,0,w,band);
  blend.globalCompositeOperation='destination-in';
  const fade=blend.createLinearGradient(0,0,0,band);
  fade.addColorStop(0,'#000');fade.addColorStop(1,'#0000');
  blend.fillStyle=fade;blend.fillRect(0,0,w,band);
  paint.drawImage(overlap,0,0);
  return tile;
}
function fitBanks(image){
  const w=image.naturalWidth,h=image.naturalHeight,half=Math.floor(w/2),k=w/width;
  const out=document.createElement('canvas');out.width=w;out.height=h;
  const paint=out.getContext('2d');
  paint.drawImage(image,0,0,half,h,workshopFit.left*k,0,half,h);
  try{
    const source=document.createElement('canvas');source.width=w;source.height=h;
    const read=source.getContext('2d',{willReadFrequently:true});
    read.drawImage(image,0,0);
    const from=read.getImageData(half,0,w-half,h).data,span=w-half;
    const to=paint.createImageData(span,h),p=to.data;
    const c=workshopFit.river.at*k,a=workshopFit.house.at*k;
    for(let y=0;y<h;y++){
      const sc=alongRows(workshopFit.river.shift,y/k)*k,sa=alongRows(workshopFit.house.shift,y/k)*k;
      const c2=c+sc,a2=a+sa,row=y*span*4;
      for(let x=0;x<span;x++){
        const at=x+half;
        const sx=(at<=c2?at-sc:at>=a2?at-sa:c+(at-c2)*(a-c)/(a2-c2))-half;
        const x0=Math.floor(sx),f=sx-x0;
        if(x0<0||x0+1>=span)continue;
        const i0=row+x0*4,i1=i0+4,al0=from[i0+3]*(1-f),al1=from[i1+3]*f,alpha=al0+al1,o=row+x*4;
        if(!alpha)continue;
        p[o]=(from[i0]*al0+from[i1]*al1)/alpha;p[o+1]=(from[i0+1]*al0+from[i1+1]*al1)/alpha;
        p[o+2]=(from[i0+2]*al0+from[i1+2]*al1)/alpha;p[o+3]=alpha;
      }
    }
    paint.putImageData(to,half,0);
  }catch{                                   // pixels unreadable (e.g. opened from disk)
    paint.drawImage(image,half,0,w-half,h,half+workshopFit.house.shift[0][1]*k,0,w-half,h);
  }
  return out;
}
// A soft contact shadow where the banks meet the water, for depth. It is the banks' own
// outline, blurred and cast from off-canvas so only the shadow lands; it is drawn under the
// banks, so it shows only on the water. Built once, at board size.
function waterlineShade(banks){
  const out=document.createElement('canvas');out.width=width;out.height=height;
  const paint=out.getContext('2d'),away=width*4;
  paint.shadowColor='rgba(2,7,12,.9)';paint.shadowBlur=12;paint.shadowOffsetX=away;paint.shadowOffsetY=1.5;
  paint.drawImage(banks,-away,0,width,height);
  return out;
}
// Lantern light on the Workshop's water: broken amber glints from workshop-amber-glints.webp
// (three transparent variants), drawn with the supplied helper below. They lie on the water,
// after the shore shadow and under the banks, piers and rafts, which hide what they cover.
// Each column has a brightness profile, one weight per band (above 1 stacks a second pass):
// - the bank lantern's, just inside the water (the shore there is at x≈55-58), runs from
//   lantern height to below the pier in two pieces, with the strongest gold in a few clusters
//   and smaller flecks trailing downstream between them;
// - each bridge lantern's starts just under the docked deck (the sprite's sparse top rows are
//   hidden by it), brightest there, and fades over its own distance (fade, length).
// Sizes, strengths and variants vary from lamp to lamp; repeated variants are mirrored. Until
// the atlas loads, lanternReflection draws the older streaks instead.
// Under the bridge each column is brightest at the deck and fades over its own distance.
const fadeProfile=(fade,bands=10)=>Array.from({length:bands},(_,band)=>
  Math.max(.16,1.7*Math.exp(-band/(bands-1)/fade)));
const workshopGlints={
  // Two pieces: from lantern height down behind the pier, then a fresh cluster below it.
  bank:[
    {x:74,waterY:386,width:40,length:112,strength:.84,variant:1,
      profile:[.8,1.6,1.7,1.3,.5,.42,1.55,1.45,.5,.4,.36,.32,.3,.28,.26,.24]},
    {x:77,waterY:493,width:36,length:70,strength:.76,variant:2,flip:true,
      profile:[1.5,1.6,1.1,.55,.42,.36,.3,.26,.22,.18]},
  ],
  bridgeY:499,
  bridge:[
    {width:30,length:66,strength:.64,variant:0,fade:.34},
    {width:26,length:57,strength:.58,variant:2,fade:.55},
    {width:33,length:74,strength:.68,variant:1,fade:.26},
    {width:27,length:52,strength:.6,variant:0,flip:true,fade:.45},
    {width:25,length:62,strength:.55,variant:2,flip:true,fade:.38},
  ].map(glint=>({...glint,profile:fadeProfile(glint.fade)})),
};
// Each sprite column shrinks about tenfold onto the 480x600 board, which thins its streaks to
// under a pixel, so they average away to a faint smear. A copy is prepared once instead, with a
// vertical max filter: every fleck grows by glintSpreadAll source rows, and only the bright
// cores (alpha >= glintCore) by glintSpread, so the clusters hold their gold while dark water
// stays open between the flecks. Opacity is raised by glintGain and the colour warmed toward
// amber (glintWarm, RGB factors); it is drawn with high-quality smoothing. Tuned at 390 px
// phone size against the approved reference. The copy keeps the atlas's size, so the helper's
// sprite rectangles still apply, and carries complete/naturalWidth so the helper accepts it.
const glintGain=2.6,glintSpread=3,glintSpreadAll=1,glintCore=190,glintWarm=[1,.84,.55];
function brightenGlints(image){
  try{
    const out=document.createElement('canvas');out.width=image.naturalWidth;out.height=image.naturalHeight;
    const paint=out.getContext('2d',{willReadFrequently:true});
    paint.drawImage(image,0,0);
    const w=out.width,h=out.height,pixels=paint.getImageData(0,0,w,h),from=pixels.data.slice(),p=pixels.data;
    for(const [left,top,spanX,spanY] of workshopReflectionSprites)     // only the sprites are drawn
    for(let y=top;y<top+spanY;y++)for(let x=left;x<left+spanX;x++){
      let best=(y*w+x)*4;
      for(let d=-glintSpread;d<=glintSpread;d++){
        const yy=y+d;if(yy<0||yy>=h)continue;
        const at=(yy*w+x)*4;if((Math.abs(d)<=glintSpreadAll||from[at+3]>=glintCore)&&from[at+3]>from[best+3])best=at;
      }
      const o=(y*w+x)*4;
      p[o]=from[best]*glintWarm[0];p[o+1]=from[best+1]*glintWarm[1];p[o+2]=from[best+2]*glintWarm[2];p[o+3]=Math.min(255,from[best+3]*glintGain);
    }
    paint.putImageData(pixels,0,0);
    return Object.assign(out,{complete:true,naturalWidth:out.width});
  }catch{return image;}                     // pixels unreadable (e.g. opened from disk)
}
const glintsReady=()=>{
  if(!workshopLayers||!imageReady(workshopArt.glints))return false;
  workshopLayers.glints??=brightenGlints(workshopArt.glints);
  return true;
};
// Supplied with the reflection fix (workshop-glints.js). Added: an optional profile, one
// brightness weight per band (the band count follows it); without one it is unchanged.
const workshopReflectionSprites = [
  [145, 132, 250, 753],
  [648, 132, 250, 753],
  [1144, 132, 250, 753],
];

// x is the light's reflection center. waterY is the first visible water pixel
// below its bank or bridge. This pass belongs beneath all opaque scenery.
function drawWorkshopLanternGlints(ctx, atlas, {
  x, waterY, width, length, strength, variant, elapsed, reducedMotion, flip = false,
  profile = null,
}) {
  if (strength <= 0 || !atlas.complete || atlas.naturalWidth === 0) return;

  const [sourceX, sourceY, sourceWidth, sourceHeight] = workshopReflectionSprites[variant];
  const move = reducedMotion ? 0 : elapsed;
  const bands = profile ? profile.length : 10;
  const bandHeight = length / bands;
  const sourceBand = sourceHeight / bands;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.translate(x, waterY);
  if (flip) ctx.scale(-1, 1);

  for (let band = 0; band < bands; band++) {
    const depth = band / (bands - 1);
    const phase = variant * 1.8 + depth * 8;
    const sway = reducedMotion ? 0 : Math.sin(move * 2.4 + phase) * (0.25 + depth * 0.95);
    const pulse = reducedMotion ? 1 : 0.91 + Math.sin(move * 3.2 + phase) * 0.09;
    const taper = profile ? profile[band] : 1 - 0.58 * depth;
    // A band brighter than full opacity is drawn again with the rest (profile weights > 1).
    for (let alpha = strength * taper * pulse, pass = 0; alpha > 0 && pass < (profile ? 3 : 1); alpha -= 1, pass++) {
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.drawImage(
        atlas, sourceX, sourceY + band * sourceBand, sourceWidth, sourceBand,
        -width / 2 + sway, band * bandHeight, width, bandHeight
      );
    }
  }
  ctx.restore();
}
function drawWorkshopGlints(){
  if(!glintsReady())return;
  const atlas=workshopLayers.glints,motion={elapsed,reducedMotion};
  ctx.save();ctx.imageSmoothingQuality='high';
  for(const piece of workshopGlints.bank)drawWorkshopLanternGlints(ctx,atlas,{...piece,...motion});
  if(outcome!=='won'||level.payoff!=='workshop'){ctx.restore();return;}
  // Each lamp's glints come up with its own light (lanternLevel: 1 at once under reduced motion).
  const walker=lanternWalker();
  bridgeLanterns.forEach((x,i)=>{
    const glint=workshopGlints.bridge[i];
    drawWorkshopLanternGlints(ctx,atlas,{...glint,x,waterY:workshopGlints.bridgeY,
      strength:glint.strength*lanternLevel(i,walker),...motion});
  });
  ctx.restore();
}
// A parallelogram with upright sides (a painted door or window seen at an angle).
function skewedPath(shape){
  const x=onHouse(shape.x,shape.y);
  ctx.beginPath();ctx.moveTo(x,shape.y);ctx.lineTo(x+shape.w,shape.y+shape.w*shape.skew);
  ctx.lineTo(x+shape.w,shape.y+shape.w*shape.skew+shape.h);ctx.lineTo(x,shape.y+shape.h);ctx.closePath();
}
// The bank lantern is painted lit; this adds its light on the stones and pier.
function drawBankLanternGlow(){
  const {x,y}=bankLantern;
  ctx.save();ctx.globalCompositeOperation='lighter';
  const glow=ctx.createRadialGradient(x,y,1,x,y,58);
  glow.addColorStop(0,'#ffcf7a90');glow.addColorStop(.2,'#ffb45e38');glow.addColorStop(1,'#ffb45e00');
  circle(x,y,58,glow);ctx.restore();
}
// On the win the workshop window warms up with the door (restored, 0..1).
function drawWorkshopWindow(lit){
  if(lit<=0)return;
  ctx.save();skewedPath(workshopWindow);ctx.clip();
  ctx.globalCompositeOperation='screen';ctx.globalAlpha=lit*.9;
  const x=onHouse(workshopWindow.x,workshopWindow.y);
  const glass=ctx.createLinearGradient(0,workshopWindow.y,0,workshopWindow.y+workshopWindow.h+12);
  glass.addColorStop(0,'#ffd88a');glass.addColorStop(1,'#e48a3c');
  ctx.fillStyle=glass;ctx.fillRect(x,workshopWindow.y,workshopWindow.w,workshopWindow.h+14);
  ctx.restore();
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=lit;
  const cx=x+workshopWindow.w/2,cy=workshopWindow.y+workshopWindow.h/2+6;
  const glow=ctx.createRadialGradient(cx,cy,2,cx,cy,40);
  glow.addColorStop(0,'#ffc46e60');glow.addColorStop(1,'#ffc46e00');
  circle(cx,cy,40,glow);ctx.restore();
}
function drawLanternHead(x,y,lit,size=1){
  ctx.save();ctx.translate(x,y);ctx.scale(size,size);
  poly([[-5.5,-5],[0,-9.5],[5.5,-5]],'#1b1716');
  rect(-4.6,-5.5,9.2,12,1.6,'#1b1716');
  rect(-3.1,-3.8,6.2,8.6,1,'#4b3d33');
  if(lit>0){ctx.globalAlpha=lit;rect(-3.1,-3.8,6.2,8.6,1,'#ffe0a0');circle(0,.6,1.8,'#fffbe8');ctx.globalAlpha=1;}
  line(0,-3.8,0,4.8,'#1b1716',.9);
  ctx.restore();
}
// Lantern light on moving water: a column of short warm streaks under the light, broken
// and shimmering (held still under reduced motion), over a faint warm wash.
function lanternReflection(x,top,length,lit,seed){
  if(lit<=0)return;
  ctx.save();ctx.globalCompositeOperation='lighter';
  ctx.save();ctx.translate(x,top+length*.35);ctx.scale(1,length/26);
  const wash=ctx.createRadialGradient(0,0,0,0,0,16);
  wash.addColorStop(0,'#ffb45e44');wash.addColorStop(1,'#ffb45e00');
  ctx.globalAlpha=lit;circle(0,0,16,wash);ctx.restore();
  const t=reducedMotion?0:elapsed,hash=k=>{const v=Math.sin(k*12.9898+seed*78.233)*43758.5453;return v-Math.floor(v);};
  for(let y=top+2,k=0;y<top+length;k++){
    const u=(y-top)/length,gap=hash(k)<.2;
    const shimmer=3*Math.sin(t*2.4+k*1.7+seed*1.3)+(hash(k+9)-.5)*6;
    const flicker=reducedMotion?.85:.6+.4*Math.sin(t*3.1+k*2.3+seed);
    const half=(14-7*u)*(.4+.6*hash(k+3));
    if(!gap){
      ctx.globalAlpha=lit*(1-u*.8)*flicker;
      ctx.fillStyle=hash(k+5)<.35?'#ff9d45':'#ffd27a';
      ctx.beginPath();ctx.ellipse(x+shimmer,y,half,.75+hash(k+7)*.8,0,0,Math.PI*2);ctx.fill();
    }
    y+=2.2+hash(k+11)*4.4;
  }
  ctx.restore();
}
const tile = document.createElement('canvas');
tile.width=width;tile.height=height;
const terrain=tile.getContext('2d');
function paintWater(){
  const water=terrain.createLinearGradient(30,0,470,600);
  level.water.forEach((color,i)=>water.addColorStop([0,.54,1][i],color));
  terrain.fillStyle=water;terrain.fillRect(0,0,width,height);
  const light=terrain.createRadialGradient(298,338,18,298,338,230);
  light.addColorStop(0,'#69d9c62a');light.addColorStop(1,'#081c3700');
  terrain.fillStyle=light;terrain.fillRect(0,0,width,height);
}
// --- The shared water renderer (all five levels) -----------------------------
// Three art layers compose every level, bottom to top:
//   1. canal-water.png  - the moving surface, scaled to span the full board width
//      and repeated vertically. The asset already carries a blended vertical seam,
//      so its own scaled height is the repeat distance and the loop reads seamless.
//      It only ever translates straight downstream: the texture is never warped by
//      the side flow, so no level develops a stretched centre stripe. The level's
//      own current drives the scroll speed and everything drawn on top of it.
//   2. the raft wake and this level's contact water, so both sit on the surface and
//      are hidden by the banks rather than painting over the stones.
//   3. canal-left-bank.png / canal-right-bank.png - full-board overlays aligned at
//      (0,0); their transparent edges define the shoreline, so the water shows
//      through the channel while stones, plants and buildings stay sharp on top.
// There is no rectangular clip, so no level has a straight cut along the shore.
// Under reduced motion all three layers still render, with the water held still.
const canalFlow=.14;     // fraction of the downstream current -> ~20 px/s
function drawWaterLayers(){
  const flowing=imageReady(canalArt),workshop=level.dusk&&workshopReady();
  if(workshop){
    // Same downstream scroll as the canal water, on the Workshop's seamless tile.
    const th=workshop.water.height*width/workshop.water.width;
    const scroll=reducedMotion?0:(elapsed*level.current.y*canalFlow)%th;
    for(let y=scroll-th;y<height;y+=th)ctx.drawImage(workshop.water,0,y,width,th);
  }else if(flowing){
    const scale=width/canalArt.naturalWidth;        // span the full board width
    const th=canalArt.naturalHeight*scale;          // scaled height = vertical repeat distance
    const scroll=reducedMotion?0:(elapsed*level.current.y*canalFlow)%th;
    for(let y=scroll-th;y<height;y+=th)ctx.drawImage(canalArt,0,y,width,th);
  }else if(imageReady(riverArt))ctx.drawImage(riverArt,0,0,width,height);
  else ctx.drawImage(tile,0,0);
  drawWake();
  drawContactWater();
  if(level.polished)drawWaterEffects();
  if(workshop){
    ctx.drawImage(workshop.shade,0,0);
    drawWorkshopGlints();
    ctx.drawImage(workshop.banks,0,0,width,height);
    drawBankLanternGlow();
    if(outcome==='won')drawWorkshopWindow(restored);
  }else if(imageReady(canalLeftArt)&&imageReady(canalRightArt)){
    ctx.drawImage(canalLeftArt,0,0,width,height);
    ctx.drawImage(canalRightArt,0,0,width,height);
  }else if(!flowing&&!imageReady(riverArt)){        // nothing painted: the drawn stand-in
    for(const flip of [false,true]){
      ctx.save();if(flip){ctx.translate(width,0);ctx.scale(-1,1);}
      drawFallbackBank();
      ctx.restore();
    }
    house(406,411,78,outcome==='won');
  }
}
function drawWake(){
  for(const wave of wake){
    const spread=7+wave.life*26;
    const boost=wave.strong?2:1;
    ctx.globalAlpha=(1-wave.life/.86)*.13*boost;
    ctx.strokeStyle='#79dace';ctx.lineWidth=3.5;
    ctx.beginPath();
    ctx.ellipse(wave.x,wave.y,spread+4,4+wave.life*6,wave.angle+Math.PI/2,.24,2.87);
    ctx.stroke();
    ctx.globalAlpha=Math.min(1,(1-wave.life/.86)*.32*boost);
    ctx.strokeStyle='#cff5df';ctx.lineWidth=1.6;
    ctx.beginPath();
    ctx.ellipse(wave.x,wave.y,spread,3+wave.life*5,wave.angle+Math.PI/2,.2,2.9);
    ctx.stroke();
  }
  ctx.globalAlpha=1;
}
const bankEdge=[[100,0],[86,67],[68,105],[63,168],[53,213],[61,278],[52,330],[67,395],[71,448],[73,503],[55,550],[79,600]];
function drawFallbackBank(){
  poly([[0,0],...bankEdge,[0,600]],'#223b42');
  poly([[0,0],[88,0],[78,65],[58,100],[55,168],[44,205],[51,274],[42,331],[57,393],[59,447],[62,493],[44,547],[65,600],[0,600]],'#4a555b');
  for(let j=0;j<58;j++){
    const x=3+(j*37)%34,y=(j*73)%600;
    circle(x,y,3+j%4,j%3===0?'#6a6465':'#586266');
  }
  house(-11,40,66,true);house(-17,149,56,false);house(-14,324,46,true);house(-6,549,53,true);
  for(const y of [112,285,406,529]){
    circle(15,y,12,'#2a4848');circle(23,y-5,10,'#46625b');circle(9,y-8,9,'#627760');
  }
}
function drawPier(edge){
  rect(6,470,edge-5,23,4,'#15242b9c');
  rect(6,469,edge-6,21,4,'#503727');
  const deck=ctx.createLinearGradient(0,466,0,486);
  deck.addColorStop(0,'#bd9067');deck.addColorStop(.57,'#987052');deck.addColorStop(1,'#75513e');
  rect(6,466,edge-6,20,4,deck);
  for(let x=13;x<edge-4;x+=11){
    line(x,468,x,484,'#523d34',1.1);
    line(x+2,469,x+2,483,'#edd1a153',.85);
    circle(x+7,470,1,'#322e2d');circle(x+7,482,1,'#322e2d');
  }
  for(const y of [465,487]){
    circle(edge-9,y,5.3,'#443432');circle(edge-9,y-1,3.6,'#a68565');
  }
}
function drawWorld(){
  drawWaterLayers();
  for(const flip of [false,true]){
    ctx.save();if(flip){ctx.translate(width,0);ctx.scale(-1,1);}
    drawPier(pierEdge());
    ctx.restore();
  }
  if(level.dusk){
    // The piers sit in the dusk too; the bank lantern's glow then warms the left one.
    ctx.fillStyle='#0b1c2652';ctx.fillRect(0,463,width,28);
    if(workshopLayers)drawBankLanternGlow();
    return;            // the Workshop's lights are its lanterns, window and door
  }
  drawWorkshopLight();
  const lampOn=outcome==='won'&&(!level.tutorial||restored>0);
  if(lampOn){
    ctx.globalAlpha=level.tutorial?restored:1;
    const glow=ctx.createRadialGradient(429,465,2,429,465,72);
    glow.addColorStop(0,level.lamp+'b0');glow.addColorStop(.32,level.lamp+'45');glow.addColorStop(1,level.lamp+'00');
    circle(429,465,72,glow);
    ctx.globalAlpha=1;
  }
  circle(419,462,4,lampOn?'#fff3bf':'#b08962');
}
// The workshop is the house beside the bridge on the right-bank art. In the opening its
// window glass and lantern (measured from canal-right-bank.png, canvas units) start dark
// and warm up once the carpenter reaches the door. Only drawn over the real bank art.
const workshopGlass=[[412,376,22,36,4],[452,372,22,22,7],[472,374,8,28,3]];
function drawWorkshopLight(){
  if(!(level.tutorial||level.darkHouse)||!imageReady(canalRightArt))return;
  const lit=outcome==='won'?restored:0;
  if(lit<1){
    for(const [x,y,w,h,r] of workshopGlass){
      ctx.globalAlpha=.45*(1-lit);rect(x-2,y-2,w+4,h+4,r+2,'#18232c');
      ctx.globalAlpha=.8*(1-lit);rect(x,y,w,h,r,'#1d2a33');
    }
    ctx.globalAlpha=1;
  }
  if(lit>0){
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=lit;
    for(const [x,y,r] of [[423,394,40],[462,383,34],[452,466,52]]){
      const glow=ctx.createRadialGradient(x,y,1,x,y,r);
      glow.addColorStop(0,'#ffc46e70');glow.addColorStop(.45,'#ffb45e2c');glow.addColorStop(1,'#ffb45e00');
      circle(x,y,r,glow);
    }
    ctx.restore();
  }
}
function drawRaft(raft){
  const span=raft.halfWidth;
  const settle=raft.settledAt!=null&&!reducedMotion?elapsed-raft.settledAt:1;
  const bob=settle<.8?Math.exp(-settle*5.5):0;
  ctx.save();ctx.translate(raft.x,raft.y+3.2*bob*Math.sin(settle*17));ctx.rotate(raft.rotation+.022*bob*Math.sin(settle*13+1));
  rect(-span-3,-22,span*2+6,57,14,'#102d385f');
  const painted=level.dusk&&imageReady(workshopArt.raft);
  if(painted){
    // The Workshop raft: the planks of workshop-raft.webp (inside its transparent
    // padding, plus a few pixels for the soft edge) in the usual raft bounds.
    ctx.drawImage(workshopArt.raft,55,133,2063,462,-span-1,-28,(span+1)*2,56);
  }else if(imageReady(raftArt)){
    ctx.drawImage(raftArt,-span-1,-28,(span+1)*2,56);
  }else{
    for(const x of [-span+21,span-21])rect(x-16,-30,32,61,12,'#ba976b');
    rect(-span,-24,span*2,48,6,'#4f403e');
    const count=span>60?6:4,size=span*2/count;
    for(let i=0;i<count;i++){
      const x=-span+2+i*size;
      rect(x,-26,size-2,46,3,['#ae835a','#c39566','#ad7952'][i%3]);
      line(x+4,-17,x+4,15,'#dec08d66',2);
      circle(x+size-8,-20,1.6,'#62473e');circle(x+size-8,14,1.6,'#62473e');
    }
  }
  if(!painted)for(const x of [-span+11,span-11]){
    rect(x-3,-12,6,24,2,'#3d322b');line(x,-9,x,9,ropeColor,3);
  }
  ctx.restore();
  // Which gap this raft belongs to: the same number and colour as its gap.
  const index=rafts.indexOf(raft);
  if(level.markers&&raft.phase==='held'){
    const spot=badgeSpot(raft,index);
    badge(spot.x,spot.y,markerLabel(index),level.markers[index],waitingFor(raft).length?.6:1);
  }
}
function drawMoorings(){
  if(level.tutorial)drawTutorialGap();
  if(level.markers)return drawGapMarkers();
  ctx.setLineDash([7,6]);ctx.lineWidth=1.7;ctx.strokeStyle='#ffe1a4c7';
  for(const raft of rafts){
    if(raft.phase==='docked')continue;
    ctx.beginPath();ctx.roundRect(raft.target-raft.halfWidth+3,bridgeY-23,raft.halfWidth*2-6,45,5);ctx.stroke();
  }
  ctx.setLineDash([]);
}
// A numbered disc in a raft's colour, used on the raft and on its gap.
function badge(x,y,number,color,alpha=1){
  ctx.globalAlpha=alpha;
  circle(x,y+1,15.5,'#0b1a20c0');circle(x,y,14.5,'#13262d');circle(x,y,12.5,color);
  if(number){
    ctx.font='800 17px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle='#1d1a16';ctx.fillText(String(number),x,y+1);
  }else circle(x,y,4,'#1d1a16');      // no docking order on this board: colour only
  ctx.globalAlpha=1;
}
// What a waiting gap still waits for ("after 1", "after both 1s"), in a tag under the
// bridge: there is open water there, so the words keep a full, phone-readable size.
function drawWaitTag(x,words,color){
  ctx.font='800 16px system-ui,sans-serif';
  const w=(ctx.measureText(words)?.width||words.length*9)+22,y=bridgeY+42;
  const cx=Math.max(62+w/2,Math.min(418-w/2,x));
  ctx.globalAlpha=.75;ctx.setLineDash([3,4]);line(x,bridgeY+23,x,y-13,color,1.6);ctx.setLineDash([]);
  ctx.globalAlpha=1;rect(cx-w/2,y-13,w,26,13,'#0c1a21e8');
  ctx.strokeStyle=color;ctx.lineWidth=1.6;ctx.beginPath();ctx.roundRect(cx-w/2,y-13,w,26,13);ctx.stroke();
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(words,cx,y+1);
}
// The number on a raft and its gap is its docking stage: 1 for rafts that can seat
// straight away, then one more than the rafts it rests on. Boards without any
// dependency show colour only, since there is no order to read.
function dockStage(index){
  const needs=rafts[index].needs??[];
  return needs.length?1+Math.max(...needs.map(dockStage)):1;
}
const markerLabel=index=>level.letters?.[index]??(rafts.some(raft=>raft.needs)?dockStage(index):'');
function waitLabel(raft){
  const waiting=waitingFor(raft);
  if(raft.needs.length===1)return 'after '+dockStage(raft.needs[0]);
  return waiting.length===raft.needs.length?'after both '+dockStage(waiting[0])+'s':'after 1 more';
}
// Where a gap meets a gap it rests on: a clamp that lights in the support's colour
// once that raft has docked, so the middle of the Mill visibly hangs on its sides.
function drawSupportClamps(raft){
  for(const support of raft.needs??[]){
    const other=rafts[support],docked=other.phase==='docked';
    const x=other.target<raft.target?other.target+other.halfWidth:other.target-other.halfWidth;
    ctx.globalAlpha=docked?1:.55;
    rect(x-4,bridgeY-19,8,38,3,'#13262d');
    if(docked)rect(x-2.5,bridgeY-17,5,34,2,level.markers[support]);
    else{ctx.strokeStyle=level.markers[support];ctx.lineWidth=1.4;ctx.setLineDash([3,3]);
      ctx.beginPath();ctx.roundRect(x-2.5,bridgeY-17,5,34,2);ctx.stroke();ctx.setLineDash([]);}
  }
  ctx.globalAlpha=1;
}
// Where a raft's number sits: the point along its deck furthest from the raft's rope
// ends, so the badge never hides where a rope is tied.
function badgeSpot(raft,index){
  const ends=ropes.filter(rope=>rope.raft===index&&!rope.cut).map(endpoint);
  const cos=Math.cos(raft.rotation),sin=Math.sin(raft.rotation);
  let best=null,bestGap=-1;
  for(const along of [0,-.45,.45,-.25,.25]){
    const x=raft.x+along*raft.halfWidth*cos,y=raft.y+along*raft.halfWidth*sin;
    const gap=Math.min(Infinity,...ends.map(end=>Math.hypot(end.x-x,end.y-y)));
    if(gap>bestGap+4){best={x,y};bestGap=gap;}
  }
  return best;
}
// Workshop gaps: two separate boxes, each in its raft's colour and number. A gap that
// is waiting on another raft stays dim and says which one; the gap that can take a
// raft now is bright and breathes (held steady under reduced motion).
function drawGapMarkers(){
  const pulse=reducedMotion?.5:.5+.5*Math.sin(elapsed*3);
  rafts.forEach((raft,i)=>{
    if(raft.phase==='docked'||raft.phase==='seating')return;
    const ready=!waitingFor(raft).length,color=level.markers[i];
    const left=raft.target-raft.halfWidth+7,span=raft.halfWidth*2-14,top=bridgeY-22;
    ctx.globalAlpha=ready?.13+.1*pulse:.06;rect(left,top,span,44,6,color);
    ctx.globalAlpha=ready?.95:.55;ctx.strokeStyle=color;ctx.lineWidth=ready?2.6:1.8;
    ctx.setLineDash(ready?[9,5]:[4,6]);
    ctx.beginPath();ctx.roundRect(left,top,span,44,6);ctx.stroke();ctx.setLineDash([]);
    const label=markerLabel(i),words=ready?'':waitLabel(raft);
    badge(raft.target,bridgeY,label,color,ready?1:.6);
    if(words)drawWaitTag(raft.target,words,color);
  });
  rafts.forEach(raft=>{if(raft.phase!=='docked'&&raft.phase!=='seating')drawSupportClamps(raft);});
  ctx.globalAlpha=1;
}
// A rope that is pulling a raft the current is moving: drawn under the rope as a warm
// glow, so the player can see which line is doing the swinging.
function workingRope(rope){
  if(!level.markers||rope.cut||outcome)return false;
  const raft=rafts[rope.raft];
  if(raft.phase!=='held'||!ropes.some(line=>line.raft===rope.raft&&line.cut))return false;
  const end=endpoint(rope);
  return rope.length-Math.hypot(end.x-rope.x,end.y-rope.y)<=2;
}
// Workshop payoff: lanterns light along the new bridge as the carpenter passes them,
// then the workshop door opens onto a warm interior. Reduced motion shows it finished.
const bridgeLanterns=[76,156,241,326,404];
// The house door beside the bridge standing open on a warm interior.
function drawOpenDoor(alpha){
  if(alpha<=0||!imageReady(canalRightArt))return;
  ctx.save();ctx.globalAlpha=alpha;
  const doorway=ctx.createLinearGradient(0,396,0,464);
  doorway.addColorStop(0,'#ffd38a');doorway.addColorStop(1,'#e98f45');
  ctx.fillStyle=doorway;ctx.beginPath();ctx.roundRect(448,398,20,66,[10,10,1,1]);ctx.fill();
  ctx.globalCompositeOperation='lighter';
  const spill=ctx.createRadialGradient(456,462,2,456,462,46);
  spill.addColorStop(0,'#ffc26e80');spill.addColorStop(1,'#ffc26e00');
  circle(456,462,46,spill);ctx.restore();
}
// Bakery payoff: once the carpenter arrives the windows warm (drawWorkshopLight), the
// door opens, a tray of loaves sits on the pier and steam curls up from the doorway.
function drawBakeryPayoff(){
  if(level.payoff!=='bakery'||outcome!=='won')return;
  drawOpenDoor(restored);
  if(restored<=0)return;
  ctx.globalAlpha=restored;
  rect(431,452,40,6,2,'#4a3328');rect(434,457,3,10,1,'#3b2a22');rect(465,457,3,10,1,'#3b2a22');
  for(const [x,y] of [[438,448],[447,447],[456,448],[464,449],[443,443],[452,442],[460,443]]){
    ctx.fillStyle='#c98a4b';ctx.beginPath();ctx.ellipse(x,y,5,3.6,0,0,Math.PI*2);ctx.fill();
    line(x-2.4,y-1.4,x+1.6,y-2.2,'#f3cf90',1.1);
  }
  for(let k=0;k<3;k++){
    const phase=reducedMotion?.35+k*.2:(elapsed*.35+k/3)%1;
    const fade=Math.sin(Math.PI*phase)*restored,x=446+k*8,y=440-phase*46;
    ctx.globalAlpha=.55*fade;ctx.strokeStyle='#f4efe2';ctx.lineWidth=2.2;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(x,y+12);
    ctx.bezierCurveTo(x-6,y+6,x+6,y,x-1,y-8);ctx.stroke();
  }
  ctx.globalAlpha=1;
}
// Mill payoff: the wheel spins up (see advance) and throws spray off its channel side;
// the mill house glows. Under reduced motion the spray is drawn still, mid-throw.
function drawMillPayoff(){
  if(level.payoff!=='mill'||outcome!=='won'||!level.wheel)return;
  const {x,y,r}=level.wheel,power=reducedMotion?1:crossed;
  for(let k=0;k<7;k++){
    const phase=reducedMotion?k/7:(elapsed*1.3+k/7)%1;
    const angle=Math.PI*(1.05+.5*k/7);
    const sx=x+Math.cos(angle)*(r+2),sy=y+Math.sin(angle)*(r+2);
    const px=sx-phase*16,py=sy+phase*phase*30-phase*10;
    ctx.globalAlpha=.75*power*(1-phase);
    circle(px,py,1.6+1.2*(1-phase),contactFoam);
  }
  ctx.globalAlpha=.5*power;
  ctx.strokeStyle=contactTeal;ctx.lineWidth=2;ctx.beginPath();
  ctx.arc(x,y,r+4,Math.PI*.85,Math.PI*1.45);ctx.stroke();
  ctx.globalAlpha=1;
  if(restored>0){
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=restored;
    const glow=ctx.createRadialGradient(423,394,1,423,394,44);
    glow.addColorStop(0,'#ffd88a70');glow.addColorStop(1,'#ffd88a00');
    circle(423,394,44,glow);ctx.restore();
  }
}
function drawPayoff(){
  drawBakeryPayoff();drawMillPayoff();drawWorkshopPayoff();drawGatePayoff();
}
// Sluice and Locks payoff: calm water running through the open gate, the bridge
// lanterns lighting as the villagers pass, and on Locks a walkway lowered between the
// two rafts so the crossing is whole. Reduced motion shows it finished and still.
function drawGatePayoff(){
  if(!['sluice','locks'].includes(level.payoff)||outcome!=='won')return;
  const show=reducedMotion?1:ramp(crossed*2),gate=level.gate;
  const lanes=level.payoff==='locks'?[168,240,312]:[204,240,276];
  for(let row=0;row<5;row++){
    const travel=(row*24+(reducedMotion?0:elapsed*36))%120,y=gate.y+30+travel;
    const fade=Math.sin(Math.PI*travel/120)*show*.55;
    ctx.globalAlpha=fade;
    for(const x of lanes){line(x-8,y-4,x,y+3,'#d9f4ec',2);line(x+8,y-4,x,y+3,'#d9f4ec',2);}
  }
  ctx.globalAlpha=1;
  if(level.payoff==='locks'){
    const down=reducedMotion?1:ramp(crossed/.3),lift=(1-down)*26;
    ctx.globalAlpha=down;
    rect(217,470-lift,46,23,3,'#15242b9c');
    const deck=ctx.createLinearGradient(0,466-lift,0,486-lift);
    deck.addColorStop(0,'#bd9067');deck.addColorStop(.57,'#987052');deck.addColorStop(1,'#75513e');
    rect(217,466-lift,46,20,3,deck);
    for(let x=224;x<262;x+=10)line(x,468-lift,x,484-lift,'#523d34',1.1);
    ctx.globalAlpha=1;
  }
  drawBridgeLanterns();
}
function drawWorkshopPayoff(){
  if(level.payoff!=='workshop'||outcome!=='won')return;
  if(level.dusk)drawLightPath();
  drawBridgeLanterns();
  if(level.dusk)drawDoorOpening(restored);else drawOpenDoor(restored);
}
// Dusk: warm light carried along the deck behind the carpenter, then pouring out of the
// open door across the cobbles toward the bridge, so the eye ends on the doorway.
function drawLightPath(){
  const walker=lanternWalker();
  ctx.save();ctx.globalCompositeOperation='lighter';
  const deck=ctx.createLinearGradient(70,0,Math.max(71,walker+18),0);
  deck.addColorStop(0,'#ffb45e10');deck.addColorStop(.85,'#ffc4703a');deck.addColorStop(1,'#ffc47000');
  ctx.fillStyle=deck;ctx.fillRect(70,452,Math.max(1,walker+18-70),46);
  if(restored>0){
    // From the doorstep down the quay to the end of the bridge.
    const d=workshopDoor,x=onHouse(d.x,d.y)+d.w/2,y=d.y+d.h+d.skew*d.w/2;
    ctx.globalAlpha=ease(restored);
    ctx.translate(x-4,y+34);ctx.scale(1,1.5);
    const spill=ctx.createRadialGradient(0,-18,2,0,0,52);
    spill.addColorStop(0,'#ffd08ac0');spill.addColorStop(.4,'#ffb45e4c');spill.addColorStop(1,'#ffb45e00');
    circle(0,0,52,spill);
  }
  ctx.restore();
}
// Dusk: the workshop door swings in on its left hinge, the warm interior widening as it
// goes. Reduced motion shows it already open.
// The lit interior (workshop-doorway.webp) is mapped onto the painted doorway, and the
// painted door folds toward its left hinge in front of it.
function drawDoorOpening(open){
  const doorway=workshopArt.doorway;
  if(open<=0||!workshopLayers||!imageReady(doorway))return;
  const d=workshopDoor,x0=onHouse(d.x,d.y),swing=ease(open),fold=Math.cos(swing*Math.PI*.46);
  ctx.save();skewedPath(d);ctx.clip();
  ctx.save();ctx.translate(x0,d.y);ctx.transform(1,d.skew,0,1,0,0);
  ctx.globalAlpha=Math.min(1,open*4);
  ctx.drawImage(doorway,150,175,720,1220,0,0,d.w,d.h);
  ctx.restore();
  ctx.save();ctx.transform(fold,d.skew*(fold-1),0,1,x0*(1-fold),-d.skew*(fold-1)*x0);
  ctx.drawImage(workshopLayers.banks,0,0,width,height);
  ctx.restore();
  ctx.translate(x0,d.y);ctx.transform(1,d.skew,0,1,0,0);
  ctx.globalAlpha=.5*(1-fold);ctx.fillStyle='#000';ctx.fillRect(0,0,fold*d.w,d.h);
  ctx.globalAlpha=1;line(fold*d.w,0,fold*d.w,d.h,'#2a170d',1.2);
  ctx.restore();
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=swing;
  const cx=x0+d.w/2,cy=d.y+d.h*.6+d.skew*d.w/2;
  const glow=ctx.createRadialGradient(cx,cy,2,cx,cy,44);
  glow.addColorStop(0,'#ffc26e80');glow.addColorStop(1,'#ffc26e00');
  circle(cx,cy,44,glow);ctx.restore();
}
function drawBridgeLanterns(){
  const walker=lanternWalker();
  if(level.polished)drawFestoon(walker);
  bridgeLanterns.forEach((x,i)=>{
    const lit=lanternLevel(i,walker);
    // Workshop: each lantern flares as it lights, then settles to a wider steady glow.
    const flare=level.polished&&lanternLitAt[i]!=null?Math.exp(-(elapsed-lanternLitAt[i])*3.2):0;
    const reach=(level.polished?38:30)+34*flare;
    rect(x-2,443,4,14,1.5,'#3b2f28');
    if(level.dusk){drawDuskLantern(x,lit,flare,reach);return;}
    if(lit>0){
      ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=lit;
      const glow=ctx.createRadialGradient(x,441,1,x,441,reach);
      glow.addColorStop(0,'#ffd07ab0');glow.addColorStop(.35,'#ffb85c40');glow.addColorStop(1,'#ffb85c00');
      circle(x,441,reach,glow);ctx.restore();
      if(flare>.03){
        ctx.globalAlpha=flare;ctx.strokeStyle='#fff1c4';ctx.lineWidth=2;
        ctx.beginPath();ctx.arc(x,441,7+22*(1-flare),0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;
      }
    }
    circle(x,441,4.6+1.6*flare,'#2c2420');circle(x,441,3.4+1.6*flare,lit>.5?'#fff1c4':'#7b654f');
  });
}
// Dusk: a lantern head on the post, with a wider glow that lights the deck around it.
function drawDuskLantern(x,lit,flare,reach){
  drawLanternHead(x,435,lit,1.25+.2*flare);
  if(lit<=0)return;
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=lit;
  const glow=ctx.createRadialGradient(x,437,1,x,445,reach+12);
  glow.addColorStop(0,'#ffd07ac0');glow.addColorStop(.3,'#ffb85c48');glow.addColorStop(1,'#ffb85c00');
  circle(x,445,reach+12,glow);ctx.restore();
  if(flare>.03){
    ctx.globalAlpha=flare;ctx.strokeStyle='#fff1c4';ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(x,436,8+22*(1-flare),0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;
  }
}
const lanternLevel=(i,walker=lanternWalker())=>reducedMotion?1:ramp((walker-bridgeLanterns[i]+10)/26);
// Workshop: a sagging string of small lights between the lanterns, lit as the carpenter
// passes, so the whole crossing reads as restored.
function drawFestoon(walker){
  for(let i=0;i<bridgeLanterns.length-1;i++){
    const x0=bridgeLanterns[i],x1=bridgeLanterns[i+1],mid=(x0+x1)/2;
    ctx.strokeStyle='#2c2420';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(x0,439);ctx.quadraticCurveTo(mid,453,x1,439);ctx.stroke();
    for(const u of [.2,.4,.6,.8]){
      const x=mix(mix(x0,mid,u),mix(mid,x1,u),u),y=mix(mix(439,453,u),mix(453,439,u),u);
      const on=reducedMotion||walker>=x+3;
      if(on){ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.8;
        const glow=ctx.createRadialGradient(x,y+1,.5,x,y+1,9);glow.addColorStop(0,'#ffd88ab0');glow.addColorStop(1,'#ffd88a00');
        circle(x,y+1,9,glow);ctx.restore();}
      circle(x,y+1.6,1.9,on?'#fff0c0':'#5d4b3c');
    }
  }
}
// A rope ticked in the "cut together" group: a cool dashed band along it and a check
// mark near its post, distinct from the warm glow of a rope that is pulling.
function drawSelected(rope,end){
  ctx.globalAlpha=.85;ctx.setLineDash([9,6]);
  line(rope.x,rope.y,end.x,end.y,'#7fd3ff',11);
  ctx.setLineDash([]);ctx.globalAlpha=1;
  const x=mix(rope.x,end.x,.3),y=mix(rope.y,end.y,.3)-15;
  circle(x,y,10.5,'#0b1a20');circle(x,y,9,'#7fd3ff');
  ctx.strokeStyle='#0b1a20';ctx.lineWidth=2.6;ctx.lineCap='round';ctx.lineJoin='round';
  ctx.beginPath();ctx.moveTo(x-4.2,y+.3);ctx.lineTo(x-1.2,y+3.4);ctx.lineTo(x+4.4,y-3.2);ctx.stroke();
}
// A cut rope on the Workshop: both frayed pieces spring back from the break. The post
// side whips back to its stub; the raft side snaps to the raft's cleat, turning with the
// raft, and fades.
function drawRecoil(rope){
  const t=elapsed-rope.cutAt,{x:cx,y:cy}=rope.cutPoint;
  const px=cx-rope.x,py=cy-rope.y,full=Math.max(1,Math.hypot(px,py));
  const wobble=7*Math.exp(-t*7)*Math.sin(t*42);
  frayedPiece(rope.x,rope.y,px/full,py/full,11+Math.max(0,full-11)*Math.exp(-t*13),wobble,1);
  if(t>=.42)return;
  const raft=rafts[rope.raft],end=endpoint(rope),turn=raft.rotation-rope.cutRotation;
  const vx=cx-rope.stub.x,vy=cy-rope.stub.y,cos=Math.cos(turn),sin=Math.sin(turn);
  const rx=vx*cos-vy*sin,ry=vx*sin+vy*cos,length=Math.max(1,Math.hypot(rx,ry));
  frayedPiece(end.x,end.y,rx/length,ry/length,Math.max(5,length*Math.exp(-t*11)),-wobble*.8,1-t/.42);
}
function frayedPiece(x,y,ux,uy,length,wobble,alpha){
  const tx=x+ux*length,ty=y+uy*length,mx=x+ux*length/2-uy*wobble,my=y+uy*length/2+ux*wobble;
  ctx.globalAlpha=alpha;ctx.lineCap='round';
  for(const [color,size] of [['#122a34',6],[ropeColor,3.4]]){
    ctx.strokeStyle=color;ctx.lineWidth=size;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(mx,my,tx,ty);ctx.stroke();
  }
  const angle=Math.atan2(ty-my,tx-mx);
  for(const spread of [-.6,0,.6])line(tx,ty,tx+Math.cos(angle+spread)*4.5,ty+Math.sin(angle+spread)*4.5,'#f6e2bb',1.2);
  ctx.globalAlpha=1;
}
// The rope left on a raft takes the load: a quick, decaying vibration along it.
function drawTwang(rope,end,t){
  const dx=end.x-rope.x,dy=end.y-rope.y,d=Math.max(1,Math.hypot(dx,dy)),nx=-dy/d,ny=dx/d;
  const amplitude=9*Math.exp(-t*6)*Math.sin(t*30);
  ctx.lineCap='round';
  for(const [color,size] of [['#122a34',7],[ropeColor,4],['#fff6dc',1.3]]){
    ctx.strokeStyle=color;ctx.lineWidth=size;ctx.beginPath();
    for(let i=0;i<=12;i++){
      const u=i/12,offset=amplitude*Math.sin(Math.PI*u);
      ctx.lineTo(rope.x+dx*u+nx*offset,rope.y+dy*u+ny*offset);
    }
    ctx.stroke();
  }
}
// On the water, under the banks: dock ripples and the lanterns' reflections.
function drawWaterEffects(){
  for(const effect of effects){
    const k=(elapsed-effect.at)/effect.life;
    if(effect.kind!=='ripple'||k<0||k>1)continue;
    const rx=effect.rx+effect.grow*ease(k);
    ctx.globalAlpha=.6*(1-k);ctx.strokeStyle='#d9f4ec';ctx.lineWidth=.8+2*(1-k);
    ctx.beginPath();ctx.ellipse(effect.x,effect.y,rx,rx*.3,0,0,Math.PI*2);ctx.stroke();
  }
  // The wake: two lines leaving the raft's ends along the path it took, spreading and
  // fading with age, and drifting with the water texture.
  const drift=level.current.y*canalFlow;
  for(const raft of rafts){
    const trail=raft.trail;
    if(!trail?.length)continue;
    for(const side of [0,1]){
      for(let i=1;i<trail.length;i++){
        const a=trail[i-1],b=trail[i],age=elapsed-b.t;
        if(age>wakeTrailLife)continue;
        const out=(side?1:-1)*(elapsed-a.t)*26,out2=(side?1:-1)*age*26;
        ctx.globalAlpha=.6*(1-age/wakeTrailLife);
        line(a.ends[side].x+a.ax*out,a.ends[side].y+a.ay*out+(elapsed-a.t)*drift,
          b.ends[side].x+b.ax*out2,b.ends[side].y+b.ay*out2+age*drift,'#d9f4ec',3.2-age*2.2);
      }
    }
  }
  ctx.globalAlpha=1;
  // Dusk: the near lantern's light on the water, above and below the pier.
  // Workshop: the bank lantern's light on the water beside it, above and below the pier.
  // (Once the amber glints are loaded, drawWorkshopGlints draws these instead.)
  if(level.dusk&&workshopLayers&&!glintsReady())lanternReflection(bankLantern.x+26,404,190,1,7);
  if(outcome!=='won'||level.payoff!=='workshop')return;
  // Lantern light broken into warm streaks on the water below the bridge.
  const walker=lanternWalker();
  bridgeLanterns.forEach((x,i)=>{
    const lit=lanternLevel(i,walker);
    if(level.dusk){if(!glintsReady())lanternReflection(x,500,92,lit,i);return;}
    if(lit<=0)return;
    ctx.save();ctx.globalCompositeOperation='lighter';
    for(let k=0;k<5;k++){
      const shimmer=reducedMotion?0:2.2*Math.sin(elapsed*2.6+k*1.3+i*1.7);
      ctx.globalAlpha=.6*lit*(1-k*.16);
      ctx.fillStyle=k%2?'#ff9d45':'#ffc56e';
      ctx.beginPath();ctx.ellipse(x+shimmer,499+k*8.5,8.5-k*1.2,1.7,0,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
  });
}
// Over the rafts and ropes: the flash where a rope parted, and the bright seams where a
// raft meets the crossing.
function drawTopEffects(){
  for(const effect of effects){
    const k=(elapsed-effect.at)/effect.life;
    if(k<0||k>1)continue;
    if(effect.kind==='snap'){
      ctx.globalAlpha=1-k;
      if(!reducedMotion){
        ctx.strokeStyle='#fff3ca';ctx.lineWidth=.5+2.6*(1-k);
        ctx.beginPath();ctx.arc(effect.x,effect.y,4+15*ease(Math.min(1,k*1.4)),0,Math.PI*2);ctx.stroke();
      }
      circle(effect.x,effect.y,1.5+5*(1-k),'#fffbe8');
    }else if(effect.kind==='seam'){
      ctx.globalAlpha=(1-k)*.35;rect(effect.x-8,bridgeY-24,16,48,8,'#ffd98f');
      ctx.globalAlpha=(1-k)*.9;rect(effect.x-2.5,bridgeY-21,5,42,2.5,'#fff1c4');
    }
  }
  ctx.globalAlpha=1;
}
// The opening's single gap: a warm wash, a label and arrows over the mooring until a
// raft seats there. The arrows bob gently unless the player prefers reduced motion.
function drawTutorialGap(){
  const raft=rafts[0];
  if(raft.phase==='docked'||raft.phase==='seating')return;
  const left=raft.target-raft.halfWidth+3,span=raft.halfWidth*2-6;
  const pulse=reducedMotion?.5:.5+.5*Math.sin(elapsed*3);
  ctx.globalAlpha=.12+.1*pulse;rect(left,bridgeY-23,span,45,5,'#ffd58a');
  ctx.globalAlpha=1;
  ctx.font='700 14px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#0d1d24cc';ctx.fillText('Dock here',raft.target+1,bridgeY+1);
  ctx.fillStyle='#ffe7b8';ctx.fillText('Dock here',raft.target,bridgeY);
  const bob=reducedMotion?0:3*Math.sin(elapsed*3);
  for(const dx of [-58,58]){
    const x=raft.target+dx,y=bridgeY-34+bob;
    line(x-6,y-5,x,y+1,'#ffe1a4c7',2.4);line(x+6,y-5,x,y+1,'#ffe1a4c7',2.4);
  }
}
function drawSluice(){
  if(!level.gate)return;
  const gate=level.gate,state=gateState(),won=outcome==='won';
  // On a win the gate swings fully open and stays open: the sluice is working again.
  const opening=won?Math.max(state.opening,reducedMotion?1:ramp(crossed*2.5)):state.opening;
  const label=won?'Open':state.label;
  const span=gateArmHalfWidth(opening)*2;
  const lamp=won?'#ffd98f':gateLampColor(label);
  for(const side of [-1,1]){
    const post=gate.x+side*gateReach;
    if(span>0){
      const tip=post-side*span,left=Math.min(post,tip);
      rect(left,gate.y-3,span,18,5,'#101c25b8');
      rect(left,gate.y-8,span,15,4,'#563b35');
      line(post,gate.y-5,tip,gate.y-5,'#b78865',4);
      line(post,gate.y+3,tip,gate.y+3,'#785545',3);
      for(let x=left+8;x<left+span-3;x+=13)line(x,gate.y-6,x,gate.y+4,'#dfb48145',1.2);
      rect(tip-4,gate.y-9,8,18,3,'#d8af72');
      // Moving arms carry chevrons pointing the way their tips travel.
      if(!won&&(label==='Opening'||label==='Closing')&&span>34){
        const toward=label==='Opening'?side:-side;
        for(const step of [14,26]){
          const x=tip+side*step;
          line(x-toward*3,gate.y-5,x+toward*3,gate.y+1,'#1b1412',4);line(x-toward*3,gate.y+7,x+toward*3,gate.y+1,'#1b1412',4);
          line(x-toward*3,gate.y-5,x+toward*3,gate.y+1,'#fff1cf',2);line(x-toward*3,gate.y+7,x+toward*3,gate.y+1,'#fff1cf',2);
        }
      }
    }
    rect(post-11,gate.y-19,22,40,5,'#362d31');
    rect(post-9,gate.y-20,17,30,4,'#7b6760');
    line(post-6,gate.y+5,post+4,gate.y+5,'#ae9884',2);
    circle(post,gate.y-12,7,'#302e3a');
    circle(post,gate.y-12,4,lamp);
    const halo=ctx.createRadialGradient(post,gate.y-12,1,post,gate.y-12,12);
    halo.addColorStop(0,lamp+'9e');halo.addColorStop(1,lamp+'00');
    circle(post,gate.y-12,12,halo);
    if(won&&restored>0){
      ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=restored;
      const glow=ctx.createRadialGradient(post,gate.y-12,1,post,gate.y-12,34);
      glow.addColorStop(0,'#ffd98f90');glow.addColorStop(1,'#ffd98f00');
      circle(post,gate.y-12,34,glow);ctx.restore();
    }
  }
}
const gateLampColor=label=>label==='Open'?'#aaf3bd':label==='Opening'?'#ffe1a0':'#df9275';
// The gate strip: one gate cycle drawn as how wide the gap is over time, with the
// state in words, closed stretches hatched, and a pointer for now. Dashed ticks show
// when a loose raft will reach the gate; solid ticks when it did; hollow ones are from
// the last lost attempt. Shape and words carry the state, colour only repeats it.
// The gate strip: one gate cycle drawn as how wide the gap is over time, closed
// stretches hatched, and a pointer for now. The state in words lives in the gate
// indicator above the board, where it can be large. Arrival marks differ by shape:
// a hollow diamond where a loose raft is predicted to reach the gate, a filled disc
// (with the raft's letter on Locks) where it did, a hollow square for the last attempt.
const gateStrip={x:78,y:24,w:324,h:22};
function drawGateStrip(){
  if(!level.gate||outcome==='won')return;
  const gate=level.gate,{x,y,w,h}=gateStrip,base=y+h,at=t=>x+w*t/gate.period;
  ctx.globalAlpha=.86;rect(62,2,356,50,9,'#0c1a21');ctx.globalAlpha=1;
  for(const [from,to] of [[0,gate.opens],[gate.closedAt,gate.period]]){
    const left=at(from),right=at(to);
    ctx.save();ctx.beginPath();ctx.rect(left,base-7,right-left,7);ctx.clip();
    rect(left,base-7,right-left,7,0,'#4a3431');
    for(let hx=left-8;hx<right;hx+=5)line(hx,base,hx+7,base-7,'#d09a80',1.3);
    ctx.restore();
  }
  ctx.beginPath();ctx.moveTo(at(0),base);
  for(let i=0;i<=96;i++){const t=gate.period*i/96;ctx.lineTo(at(t),base-h*gateStateAt(t).opening);}
  ctx.lineTo(at(gate.period),base);ctx.closePath();
  ctx.globalAlpha=.9;ctx.fillStyle='#e8dcc2';ctx.fill();ctx.globalAlpha=1;
  ctx.font='800 15px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#13262d';ctx.fillText('open',at((gate.openAt+gate.closes)/2),base-h*.48);
  line(x,base,x+w,base,'#e8dcc2',1.4);
  for(const mark of ghostArrivals)drawStripMark(at(mark.t),mark.index,'previous');
  rafts.forEach((raft,i)=>{if(raft.etaMark!=null&&!raft.arrival)drawStripMark(at(raft.etaMark),i,'predicted');});
  for(const mark of arrivals)drawStripMark(at(mark.t),mark.index,'actual');
  const px=at(gateTime%gate.period);
  line(px,4,px,base+1,'#0c1a21',6);line(px,4,px,base+1,'#fff6dc',3);
  ctx.fillStyle='#fff6dc';ctx.beginPath();ctx.moveTo(px,base);ctx.lineTo(px+6,base+6);ctx.lineTo(px-6,base+6);ctx.fill();
}
function drawStripMark(x,index,kind){
  const {y,h}=gateStrip,base=y+h,lane=13,color=level.markers?.[index]??'#ffd27f';
  if(kind==='predicted')ctx.setLineDash([3,3]);
  line(x,lane+7,x,base,'#0c1a21',5);line(x,lane+7,x,base,color,kind==='actual'?2.6:1.8);
  ctx.setLineDash([]);
  ctx.lineJoin='round';
  const outline=path=>{ctx.beginPath();path();ctx.strokeStyle='#0c1a21';ctx.lineWidth=5.5;ctx.stroke();ctx.strokeStyle=color;ctx.lineWidth=2.6;ctx.stroke();};
  if(kind==='predicted')outline(()=>{ctx.moveTo(x,lane-8);ctx.lineTo(x+8,lane);ctx.lineTo(x,lane+8);ctx.lineTo(x-8,lane);ctx.closePath();});
  else if(kind==='previous')outline(()=>ctx.rect(x-6.5,lane-6.5,13,13));
  else{
    circle(x,lane,11.5,'#0c1a21');circle(x,lane,10,color);
    const letter=level.letters?.[index];
    if(letter){
      ctx.font='800 15px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillStyle='#1d1a16';ctx.fillText(letter,x,lane+1);
    }
  }
}
function drawLandmark(){
  if(stage===1){
    for(const dx of [0,9,18]){
      circle(430+dx,403,5,'#edb86e');
      line(428+dx,402,432+dx,402,'#a26c50',1);
    }
  }
  if(level.wheel){
    ctx.save();ctx.translate(level.wheel.x,level.wheel.y);
    if(outcome==='won'&&!reducedMotion)ctx.rotate(wheelTurn);
    circle(0,0,level.wheel.r,'#523e3a');circle(0,0,14,'#63949a');
    for(let i=0;i<8;i++){
      ctx.rotate(Math.PI/4);line(0,0,16,0,'#ba8a61',3);
    }
    circle(0,0,5,'#ebc38c');ctx.restore();
  }
}
// Which raft a rope post belongs to: a ring in the raft's colour and its letter, above
// an outer post and beside a centre post, so it never sits on a rope or another tag.
function drawRopeTag(rope){
  const color=level.markers[rope.raft],centre=Math.abs(rope.x-rafts[rope.raft].target)<1;
  const x=centre?rope.x+21:rope.x,y=centre?rope.y:rope.y-21;
  ctx.globalAlpha=rope.cut?.45:1;
  ctx.strokeStyle=color;ctx.lineWidth=2.6;ctx.beginPath();ctx.arc(rope.x,rope.y,9.5,0,Math.PI*2);ctx.stroke();
  circle(x,y,11.5,'#0b1a20');circle(x,y,10,color);
  ctx.font='800 16px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#1d1a16';ctx.fillText(level.letters[rope.raft],x,y+.5);
  ctx.globalAlpha=1;
}
function drawRope(rope){
  const end=endpoint(rope);
  if(rope.selected&&!rope.cut)drawSelected(rope,end);
  if(workingRope(rope)){
    const breath=reducedMotion?.5:.5+.5*Math.sin(elapsed*6);
    ctx.globalAlpha=.38+.24*breath;line(rope.x,rope.y,end.x,end.y,'#ffe3a3',13);ctx.globalAlpha=1;
  }
  if(rope.guide){
    ctx.fillStyle='#b6dcc551';ctx.beginPath();
    ctx.ellipse(rope.x,rope.y+10,12,4,0,0,Math.PI*2);ctx.fill();
    rect(rope.x-6,rope.y-4,12,16,4,'#674d3d');
    line(rope.x-3,rope.y+2,rope.x-3,rope.y+8,'#af8564',2);
  }
  circle(rope.x+1,rope.y+2,9,'#141e22b8');
  circle(rope.x,rope.y,7,'#403a34');circle(rope.x-1,rope.y-1,5.3,'#bb966a');
  circle(rope.x-1,rope.y-1,2.8,'#3f3730');circle(rope.x-2,rope.y-3,1.1,'#f0d3a6');
  if(level.letters)drawRopeTag(rope);
  if(rope.cut&&rope.cutPoint&&!reducedMotion&&elapsed-rope.cutAt<.5)return drawRecoil(rope);
  if(rope.cut){
    const d=Math.max(1,Math.hypot(rope.stub.x-rope.x,rope.stub.y-rope.y));
    const length=11+Math.max(0,1-(elapsed-rope.cutAt)*5)*13;
    line(rope.x,rope.y,rope.x+(rope.stub.x-rope.x)*length/d,rope.y+(rope.stub.y-rope.y)*length/d,ropeColor,3);
    return;
  }
  if(rope.length!==undefined){
    const remaining=rope.length-Math.hypot(end.x-rope.x,end.y-rope.y);
    if(remaining>2){
      // Match the curve used by hit detection when a rope goes slack.
      const bend=ropeBend(rope,end);
      for(const [color,size] of [['#122a34',7],[ropeColor,4]]){
        ctx.strokeStyle=color;ctx.lineWidth=size;ctx.beginPath();
        ctx.moveTo(rope.x,rope.y);ctx.quadraticCurveTo(bend.x,bend.y,end.x,end.y);ctx.stroke();
      }
      circle(end.x,end.y,5,'#594742');circle(end.x,end.y,2.5,ropeColor);
      return;
    }
  }
  const twang=level.polished&&rope.working&&rope.loadAt!=null&&!reducedMotion?elapsed-rope.loadAt:1;
  if(twang<.6){
    drawTwang(rope,end,twang);
    circle(end.x,end.y,5,'#594742');circle(end.x,end.y,2.5,ropeColor);
    return;
  }
  line(rope.x,rope.y,end.x,end.y,'#122a34',7);
  line(rope.x,rope.y,end.x,end.y,ropeColor,4);
  if(level.polished&&rope.working){ctx.globalAlpha=.6;line(rope.x,rope.y,end.x,end.y,'#fff6dc',1.3);ctx.globalAlpha=1;}
  const runs=Math.floor(Math.hypot(end.x-rope.x,end.y-rope.y)/8);
  const bearing=Math.atan2(end.y-rope.y,end.x-rope.x)+.95;
  const dx=Math.cos(bearing)*1.4,dy=Math.sin(bearing)*1.4;
  for(let i=1;i<runs;i++){
    const x=mix(rope.x,end.x,i/runs),y=mix(rope.y,end.y,i/runs);
    line(x-dx,y-dy,x+dx,y+dy,'#72503e88',1.1);
  }
  circle(end.x,end.y,5,'#594742');circle(end.x,end.y,2.5,ropeColor);
}
// The carpenter leads; on the last board the baker (with a loaf) and the miller
// (with a sack of flour) follow across the finished crossing.
function drawVillager(i){
  const x=mix(70,level.walkTo??420,ease(crossed))-i*38,y=471+Math.sin(crossed*38+i*1.7)*2;
  if(x<40)return;
  const coat=['#deaf63','#e9e1cf','#9fb0a8'][i],hat=['#714c46','#f4efe4','#5c5f66'][i];
  circle(x,y+7,10,'#694534');rect(x-7,y-6,14,19,5,coat);
  circle(x,y-8,7,'#f0bc8b');rect(x-8,y-14,16,5,2,hat);
  if(i===0)rect(x+5,y+4,10,8,2,'#a95246');
  if(i===1){circle(x+9,y+4,4.5,'#edb86e');line(x+7,y+3,x+11,y+3,'#a26c50',1);}
  if(i===2)rect(x+4,y-1,11,13,4,'#f1ece0');
}
function draw(){
  drawWorld();drawMoorings();drawLandmark();drawSluice();
  rafts.forEach(drawRaft);ropes.forEach(drawRope);
  if(level.polished)drawTopEffects();
  drawPayoff();drawGateStrip();
  if(outcome==='won')for(let i=(level.walkers??1)-1;i>=0;i--)drawVillager(i);
  for(const p of particles){
    ctx.globalAlpha=p.life/.42;
    if(p.dot)circle(p.x,p.y,p.dot,p.color);
    else line(p.x,p.y,p.x-p.vx*.023,p.y-p.vy*.023,p.color,2);
  }
  ctx.globalAlpha=1;
  trail=trail.filter(point=>elapsed-point.time<.20);
  for(let i=1;i<trail.length;i++){
    ctx.globalAlpha=Math.max(0,1-(elapsed-trail[i-1].time)/.20);
    line(trail[i-1].x,trail[i-1].y,trail[i].x,trail[i].y,'#fff3ca',3.4);
  }
  ctx.globalAlpha=1;
}
function position(event){
  const box=canvas.getBoundingClientRect();
  return {x:(event.clientX-box.left)*width/box.width,y:(event.clientY-box.top)*height/box.height,time:elapsed};
}
function intersection(a,b,c,d){
  const dx=b.x-a.x,dy=b.y-a.y,rx=d.x-c.x,ry=d.y-c.y;
  const cross=dx*ry-dy*rx;
  if(Math.abs(cross)<.001)return null;
  const t=((c.x-a.x)*ry-(c.y-a.y)*rx)/cross,s=((c.x-a.x)*dy-(c.y-a.y)*dx)/cross;
  return t>=0&&t<=1&&s>=0&&s<=1?{x:a.x+t*dx,y:a.y+t*dy,t}:null;
}
function ropeBend(rope,end){
  const distance=Math.hypot(end.x-rope.x,end.y-rope.y);
  return {x:(rope.x+end.x)/2,y:(rope.y+end.y)/2+Math.min(28,Math.max(0,(rope.length-distance)*.75))};
}
function hitRope(a,b,rope){
  const end=endpoint(rope);
  if(rope.length===undefined||rope.length-Math.hypot(end.x-rope.x,end.y-rope.y)<=2)
    return intersection(a,b,rope,end);

  const bend=ropeBend(rope,end);
  let previous=rope,first=null;
  for(let step=1;step<=8;step++){
    const t=step/8;
    const point={x:mix(mix(rope.x,bend.x,t),mix(bend.x,end.x,t),t),
      y:mix(mix(rope.y,bend.y,t),mix(bend.y,end.y,t),t)};
    const hit=intersection(a,b,previous,point);
    if(hit&&(!first||hit.t<first.t))first=hit;
    previous=point;
  }
  return first;
}
function move(event){
  if(event.pointerId!==pointer)return;
  const point=position(event);
  if(Math.hypot(point.x-lastPoint.x,point.y-lastPoint.y)<.5)return;
  const hits=[];
  ropes.forEach((rope,index)=>{
    if(rope.cut)return;
    const hit=hitRope(lastPoint,point,rope);
    if(hit)hits.push({...hit,index});
  });
  hits.sort((a,b)=>a.t-b.t).forEach(hit=>cut(hit.index,hit));
  trail.push(point);lastPoint=point;
}
// --- Keeping the board still under a finger ------------------------------------------
// The status line below the board changes as ropes are cut. A shorter status shortens
// the page, and on a page scrolled to the bottom the browser then scrolls up, sliding
// the board under the finger (13 px on a 360 x 740 phone). From the start of a swipe the
// page keeps at least the height it has, until the board restarts or changes or the
// window resizes, so the board never moves for that reason. A longer status only adds
// to the page below the board. In the full-screen view the board is sized to the space
// left by the status, so during a swipe its area also keeps its size; when the finger
// lifts it fits the view again, with the whole status in view.
const page=document.querySelector('main'),boardStage=document.querySelector('.board-stage');
function steadyBoard(){
  const expanded=page.classList.contains?.('game-expanded');
  const height=page.offsetHeight;
  if(!expanded&&height>(parseFloat(page.style.minHeight)||0))page.style.minHeight=height+'px';
  const stage=boardStage.getBoundingClientRect().height;   // read before pinning: unpinned it has no height of its own
  if(expanded&&stage){boardStage.style.flex='none';boardStage.style.height=stage+'px';}
}
function releaseBoardStage(){boardStage.style.flex='';boardStage.style.height='';}
function releasePageHeight(){page.style.minHeight='';}
globalThis.addEventListener?.('resize',()=>{if(pointer==null)releasePageHeight();});
canvas.addEventListener('pointerdown',event=>{
  if(pointer!==null||event.button!==0||outcome)return;
  steadyBoard();
  keyboardCut=false;
  canvas.setPointerCapture(event.pointerId);pointer=event.pointerId;
  lastPoint=position(event);trail=[lastPoint];
});
canvas.addEventListener('pointermove',move);
function endSwipe(){
  pointer=null;
  releaseBoardStage();
  for(const raft of rafts)delete raft.swipeHold;
}
canvas.addEventListener('pointerup',event=>{if(event.pointerId===pointer){move(event);endSwipe();}});
canvas.addEventListener('lostpointercapture',event=>{if(event.pointerId===pointer)endSwipe();});
reset.addEventListener('click',()=>startLevel(stage));
next.addEventListener('click',()=>startLevel(stage===levels.length-1?0:stage+1));
startLevel(!tutorialDone&&!returning?TUTORIAL:Math.min(cleared,levels.length-1));
if(stage===levels.length-1&&cleared>=levels.length)showChapterComplete();
draw();
let lastFrame;
function frame(ms){
  const dt=Math.min(.12,Math.max(0,(ms-(lastFrame??ms))/1000));
  lastFrame=ms;advance(dt);draw();requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
