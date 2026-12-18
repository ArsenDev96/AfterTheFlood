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
const gateIndicator=document.querySelector('#gate-indicator'),statusRow=document.querySelector('.status-row');
const coachText=document.querySelector('#swipe-coach-text');
const replayIntro=document.querySelector('#replay-intro');
const chapterList=document.querySelector('#chapter-list');
const guideEl=document.querySelector('#guide');
const locationEl=document.querySelector('#location');
const chapterEl=document.querySelector('#chapter-label');
const replayAction=document.querySelector('#replay-action');
const returnChapter=document.querySelector('#return-chapter');
const appView=document.querySelector('#app');
// The header names the place, not the puzzle (the puzzle's own title stays in #objective for
// screen readers).
const placeNames={Workshop:'The Workshop',Bakery:'The Bakery',Mill:'The Old Mill',Sluice:'The Sluice Gate',Locks:'The Twin Locks',Opening:'The Crossing'};
const romans=['I','II','III','IV','V'];
// The Reset button is an icon; its words live in its label and in the card's Replay action.
function setResetLabel(text){
  reset.setAttribute('aria-label',text);reset.title=text;
  if(replayAction)replayAction.textContent=text;
}

const ropeColor='#e9d0a1';
const bridgeY=475;
const gateReach=202;
// A board's gate may be narrower than the canal's: its own reach (arm length when closed) and water's edge at the gate.
const reachOf=()=>level?.gate?.reach??gateReach;
const gateShore=()=>level?.gate?.shore??[canalShore.gateL,canalShore.gateR];
const simulationStep=1 / 120;
const mooringTolerance=16;
const settlingTime=.4;
const tetherLever=-12;
const inverseInertia=1/2600;
// Longest a swipe can keep a steadyInSwipe raft from swinging (seconds from its first cut).
const swipeHoldTime=1.2;
const hold=(name,x,y,offset)=>({name,x,y,offset});
// A guide may carry slack (extra length beyond the gap to its raft at the start) and its own
// lever (where along the raft it is tied; by default the side away from its post).
const guide=(name,x,y,more)=>({name,x,y,guide:true,...more});
// How the status line refers to a rope when it is the only one left on its raft.
const say=(line,words,group)=>({...line,say:words,group});
// The mill wheel, shared by the landmark drawing and its contact water so both use
// the same circle: it sits on the right bank with roughly half its rim in the channel.
// The waterwheel is painted into the banks (mill-banks.webp); this is only the space it occupies, kept so ropes, rafts and the walk stay clear of it.
const millWheelPlan={x:398,y:218,rx:31,ry:50,axle:{x:428,y:222},reserve:[366,164,432,270]};
// The water's edge of mill-banks.webp every 10 rows down to the bridge (from the art's alpha, as
// measureShore does): rafts stop against these walls (keepOffQuay).
const millQuay={step:10,bottom:452,margin:1,widest:89.0,narrowest:338.5,
  left:[88.8,89.0,86.3,87.0,83.1,82.4,84.7,87.5,88.7,89.0,83.8,77.3,77.1,76.5,77.3,75.5,75.7,76.9,76.0,75.4,75.6,74.2,73.7,72.3,71.7,72.6,72.0,70.1,70.3,69.7,68.4,66.9,65.7,63.7,66.0,65.1,65.8,63.7,64.0,65.3,66.3,65.0,65.7,63.1,64.3,62.3],
  right:[355.5,356.5,352.1,351.9,345.0,342.8,340.0,340.3,339.0,340.2,339.8,339.1,340.0,340.1,340.4,338.9,339.1,340.2,340.4,339.4,338.8,339.4,339.4,339.3,339.8,339.5,338.5,339.3,338.8,339.7,339.1,338.5,340.2,339.3,340.4,339.7,339.0,339.8,340.2,340.1,340.0,339.7,340.0,340.8,339.3,340.1]};
const sluiceQuay={step:10,bottom:452,margin:1,widest:89.8,narrowest:338.4,
  left:[89.8,86.4,88.1,87.3,82.1,84.3,86.4,89.0,89.4,89.0,81.5,77.4,77.9,77.9,77.0,76.1,77.0,77.4,75.3,77.0,75.7,74.0,74.4,72.3,73.6,72.7,72.3,70.2,71.0,70.6,68.4,66.7,65.9,65.5,66.3,66.3,64.6,64.6,65.5,66.7,66.3,65.9,65.7,64.6,64.2,62.9],
  right:[357.2,353.4,352.1,347.0,344.0,341.2,338.8,339.5,338.8,340.1,339.3,338.8,339.7,339.7,339.3,338.4,339.7,339.7,339.3,338.8,338.4,339.7,338.4,339.7,339.3,338.8,339.3,339.3,338.8,339.7,338.8,339.7,339.3,339.7,339.9,340.1,339.3,341.4,340.1,341.4,339.7,341.0,340.5,341.4,340.1,341.4]};
// The Twin Locks' banks (locks-banks.webp): the water's edge, the narrowest within 5 rows of each 10th row (as measureShore reads
// the alpha). Down to y 105 the timber platform spans the river; its corner brackets are the walls there (no raft goes above y 117).
const locksQuay={step:10,bottom:452,margin:1,widest:74,narrowest:406,
  left:[74,74,74,74,74,74,74,74,74,74,74,73.6,63.7,59.9,60.3,59.9,59.5,60.3,59.9,60.3,60.3,59.5,59.9,59.9,59.9,59.9,59,58.6,59.5,59.5,59.5,59.5,59.5,59.5,59,59.5,59.5,59.5,59.5,59.5,59.5,59.5,59.5,59.9,59.9,59.9],
  right:[406,406,406,406,406,406,406,406,406,406,406,406,415.8,419.3,418.8,419.7,419.3,419.3,420.1,419.3,419.3,419.7,419.3,419.7,419.7,419.7,419.7,419.3,420.1,420.1,419.3,419.7,419.7,419.7,419.3,418.8,419.7,419.7,419.7,420.1,419.3,419.7,419.3,419.3,418.8,418]};
const levels=[
  {
    current:{kind:'workshop',y:150},
    name:'Workshop', title:'Reconnect the workshop',
    victory:'Both rafts docked! The carpenter is crossing to reopen the workshop.',
    payoff:'workshop', walkTo:446, entrance:true,
    // Clip-ready feedback on this board (see "Workshop polish" below): the cut snaps and
    // recoils, the rope left on a raft twangs as it takes the load, docking splashes and
    // settles, lanterns flare as the carpenter passes, and the lit bridge holds a moment
    // before the panel.
    polished:true, payoffHold:1.2,
    // The approved dusk scene from its own art set (see "Workshop art" below): deep teal
    // water, cool banks with one lantern lit and the workshop dark; on the win the light
    // runs along the new bridge to the workshop door as it opens.
    dusk:true,
    payoffTitle:'Workshop restored', payoffText:'Life returns to the village.',
    intro:'Bring the left raft into gap 1 first. A rope you leave tied keeps pulling its raft.',
    // Named, event-driven status lines, and colour-matched numbers on each raft and its gap.
    feedback:{rafts:['left raft','right raft'],gaps:['gap 1','gap 2']},
    markers:['#ffd27f','#9fe6d6'],
    hint:'Ropes you leave tied keep pulling, so the order you cut them changes where a raft swings. The right raft can only seat once the left one has docked.',
    water:['#153440','#286a70','#113c49'], lamp:'#ffbd68',
    // The water's edge of workshop-banks.webp every 10 rows down to the bridge (measured from
    // the art's alpha, as measureShore does): rafts stop against these walls (keepOffQuay), so
    // neither one rides up onto a quay, even while it swings on a rope tied there.
    quay:{step:10,bottom:452,margin:1,widest:79.5,narrowest:376.5,
      left:[79.5,76.5,75.5,77,74,74.5,76.5,78,79,78.5,73,69,68,68,67.5,66.5,67.5,68.5,67.5,66.5,67,65,65.5,64,
        63.5,63,63,61.5,62,61.5,59.5,58,57,56.5,56.5,56.5,55.5,55.5,56,57,57.5,56.5,56.5,55.5,55,54.5,54],
      right:[389,387.5,390.5,390,394,392.5,393,394.5,393.5,392.5,391,391,391,391,390,390,390.5,389.5,389.5,389,389,
        388,388,387,385,383.5,383.5,382,382,379.5,378,378,378,378,376.5,378,382,385,387.5,390,394,396.5,399,403,406,407,408.5]},
    // Every post stands at ground level: the left upper ropes on the cobbled walk, the rest on
    // the quay coping at the water's edge (the left guide above the lantern, the right guide
    // between the hanging sign and the barrel), clear of the carpenter's way up the right quay.
    // The right quay bulges into the river beside the door, so a loose right raft cannot reach
    // gap 2 without riding over it: the right raft starts further left and its bottom rope is a
    // guide that swings it in, as the left raft's lower rope does. Both guides carry slack, so
    // they draw tight partway down rather than at the start.
    rafts:[
      { x:156,y:299,rotation:-.24,target:156,halfWidth:87,lines:[
        say(hold('Left rope 1',39,201,[-66,-17]),'an upper rope','its upper ropes'),
        say(hold('Left rope 2',41,263,[-62,12]),'an upper rope','its upper ropes'),
        say(guide('Lower left rope',46,345,{slack:53}),'its lower rope')
      ] },
      // The right guide is tied just left of the raft's centre (lever), so once docked it runs
      // up to its post between the bridge lanterns rather than through the nearest one.
      { x:256,y:192,rotation:.26,target:326,halfWidth:87,needs:[0],lines:[
        say(hold('Right rope 1',396,104,[17,-22]),'its top rope'),
        say(hold('Right rope 2',396,156,[41,-16]),'its second rope'),
        say(hold('Right rope 3',396,210,[55,4]),'its third rope'),
        say(guide('Right rope 4',389,288,{slack:24,lever:-12}),'its bottom rope')
      ] }
    ]
  },
  {
    current:{kind:'bakery',y:142},
    name:'Bakery', title:'Open the village bakery',
    victory:'Both rafts docked! The baker is crossing to open the bakery.',
    payoff:'bakery', walkTo:426,
    // Built with the Workshop's physical rendering (crafted) and its dusk light on the Bakery's
    // own banks (bakery-banks.webp, see "Bakery" in the rendering section). The baker crosses,
    // turns up the cobbled lane between the quay's coping stones and the table, and steps in at the door.
    crafted:true, polished:true, entrance:true, payoffHold:1.2,
    route:[[34,484],[417,484],[418,447],[417,412],[419,388],[426,367],[434,350],[437,341]], quayPace:70, doorSpot:[437,343], walker:'baker', walkerScale:.92,
    payoffTitle:'The bakery is open', payoffText:'Warm bread is on the counter again. The watermill is next.',
    intro:'A rope you leave tied keeps steering its raft. Cut a raft’s last rope and it is committed to its path.',
    hint:'Use short swipes when ropes sit close together. A line lower down can change the way a raft turns.',
    water:['#26374c','#426c7a','#29394e'], lamp:'#ffbc93',
    feedback:{rafts:['left raft','right raft'],gaps:['the left gap','the right gap']},
    markers:['#ffd27f','#9fe6d6'],
    // Fitted to the river the bank art leaves open (about x 66-362 mid-board, 59-376 at the
    // bridge): shorter rafts, landings that reach out from both quays (pier), every post on the
    // quay coping, and starts and guide arcs that keep both rafts on the water. The right raft
    // starts lower, so it goes first; the left one swings down after it. channel is where the
    // quay walls stop a raft that swings toward its bank on the ropes left tied.
    pier:114, channel:[74,364],
    rafts:[
      { x:146,y:212,rotation:-.2,target:177,halfWidth:63,lines:[
        say(hold('Left rope 1',64,113,[-50,-20]),'its top rope','its upper ropes'),
        say(hold('Left rope 2',63,163,[-58,-6]),'its second rope','its upper ropes'),
        say(hold('Left rope 3',58,262,[-58,12]),'its third rope','its upper ropes'),
        say(guide('Lower left rope',57,352),'its bottom rope')
      ] },
      { x:292,y:262,rotation:.25,target:303,halfWidth:63,lines:[
        say(hold('Right rope 1',379,207,[50,-20]),'its top rope','its upper ropes'),
        say(hold('Right rope 2',379,238,[58,-4]),'its second rope','its upper ropes'),
        say(guide('Right rope 3',384,368),'its third rope','its lower ropes'),
        say(hold('Right rope 4',390,425,[60,14]),'its bottom rope','its lower ropes')
      ] }
    ]
  },
  {
    // The Mill's own painted banks (mill-banks.webp, see "Mill" in the rendering section) leave a narrower
    // river than the earlier canal art: about x 60-341 at the bridge and 68-340 above it, centred on
    // x 203. The bridge is three decks of halfWidth 45 across the gap between the piers (68 to 338), the
    // current converges on that centre (current.center), and every post stands on the stone coping.
    current:{kind:'mill',y:135,center:203},
    name:'Mill', title:'Reach the old watermill',
    victory:'The crossing is whole! The miller can walk to the old watermill.',
    payoff:'mill',
    crafted:true, set:'mill', polished:true, entrance:true, payoffHold:3.4, walker:'miller',
    // The way in: along the deck, up the cobbles between the coping and the millstone, to the mill door.
    route:[[34,484],[394,484],[398,452],[406,416],[424,390],[443,376],[457,367]], quayPace:70, doorSpot:[457,368], walkerScale:.92,
    // The space the painted waterwheel occupies (nothing is drawn for it).
    wheelPlan:millWheelPlan,
    payoffTitle:'The watermill is running', payoffText:'Flour for the bakery again. The sluice gate is next.',
    intro:'The middle section rests on the two outer rafts. Its gap opens once both of them are docked.',
    hint:'The outer rafts support the middle section. Watch its angle as it drifts.',
    water:['#18364a','#337b7b','#1d4d56'], lamp:'#ffe19c',
    feedback:{rafts:['left raft','right raft','middle section'],gaps:['the left gap','the right gap','the middle gap']},
    markers:['#ffd27f','#f6b59a','#9fe6d6'],
    pier:68, pierRight:142, pierShore:[60,141], lanterns:[90,146,260,316],
    channel:[56,350], bankLamp:{x:45.9,y:393},
    quay:millQuay,
    rafts:[
      { x:130,y:290,rotation:-.3,target:113,halfWidth:45,lines:[
        say(hold('Left rope 1',59,205,[-36,-13]),'an upper rope','its upper ropes'),
        say(hold('Left rope 2',59,262,[-34,9]),'an upper rope','its upper ropes'),
        say(guide('Lower left rope',52,354,{slack:40}),'its lower rope')
      ] },
      { x:275,y:270,rotation:.3,target:293,halfWidth:45,lines:[
        say(hold('Right rope 1',349,200,[34,-13]),'an upper rope','its upper ropes'),
        say(hold('Right rope 2',350,255,[35,8]),'an upper rope','its upper ropes'),
        say(guide('Lower right rope',353,354,{slack:20,lever:-16}),'its lower rope')
      ] },
      // steadyInSwipe: one stroke across both banks frees it as one cut would (see cut()).
      // cutTogether: the Cut controls can tick any of its ropes and cut them in one step.
      { x:203,y:130,rotation:.1,target:203,halfWidth:45,needs:[0,1],steadyInSwipe:true,cutTogether:true,lines:[
        say(hold('Upper raft rope 1',63,150,[-38,-4]),'a left-bank rope','its left-bank ropes'),
        say(hold('Upper raft rope 2',62,190,[-36,12]),'a left-bank rope','its left-bank ropes'),
        say(hold('Upper raft rope 3',347,80,[36,-12]),'a right-bank rope','its right-bank ropes'),
        say(hold('Upper raft rope 4',348,130,[37,10]),'a right-bank rope','its right-bank ropes')
      ] }
    ]
  },
  {
    // The Sluice's own painted banks (sluice-banks.webp, from art/sluice/sluice-banks-v1.png, see "Sluice" in the
    // rendering section): the river is about x 62-342, centred on x 203, so the gate's arms (reach 140), the
    // single raft's dock (target 203, deck faces at 153 and 253) and its two posts on the stone coping are fitted to it.
    current:{kind:'sluice',y:140},
    name:'Sluice',title:'Pass the sluice gate',victory:'Through the gate and docked! The sluice keeper is crossing.',
    intro:'The gate opens and closes on a cycle. The raft has to reach it while the way is open.',
    hint:'Watch the gate and the lanterns on its posts: red when it is shut, amber while it opens, green when it is open, flashing orange while it closes. A loose raft takes about a second to reach the gate, so let it go once the lanterns turn amber, or early in the green. Late in the green it meets the closing gate.',
    water:['#18364a','#337b7b','#1d4d56'],lamp:'#ffe19c',
    gate:{x:203,y:305,reach:140,shore:[70,339],strip:{x:100,y:24,w:232,h:22},period:7.2,opens:1.1,openAt:1.8,closes:4.05,closedAt:4.75},
    feedback:{rafts:['raft'],gaps:['the dock']},
    payoff:'sluice', walkTo:420,
    crafted:true, set:'sluice', polished:true, entrance:true, payoffHold:3.4, walker:'keeper',
    // The way in: along the deck, up the cobbles beside the coping, to the control house door.
    route:[[34,484],[372,484],[376,452],[386,418],[408,386],[432,356],[444,342],[452,334]], quayPace:70, doorSpot:[452,334], walkerScale:.92,
    lanes:[173,203,233],
    pier:153, pierRight:227, pierStart:58, pierShore:[60,141], lanterns:[96,141,265,310],
    channel:[56,350], bankLamp:{x:47,y:392},
    quay:sluiceQuay,
    payoffTitle:'The sluice is working', payoffText:'The gate stands open and the water runs calm below it. The locks are next.',
    rafts:[
      {x:203,y:149,rotation:0,target:203,halfWidth:50,lines:[
        say(hold('Left rope',60,108,[-42,-17]),'its left rope'),
        say(hold('Right rope',346,108,[42,-17]),'its right rope')
      ]}
    ]
  },
  {
    // The Twin Locks' own painted banks (locks-banks.webp, from art/locks/locks-banks-v1.png, see "Locks" in the rendering section): the
    // river is x 60-420 under a timber platform whose flat top (y 46-80) carries all six rope posts. The gate's numbers and cycle are the
    // canal's (reach 202 from x 38 and 442); its leaves run out of slots in the quay walls (shore), so only the part over the water is seen.
    // Rafts, targets and the gate line are unchanged; the posts moved 16 and 14 up onto the platform, so their ropes are that much longer.
    current:{kind:'sluice',y:140},
    name:'Locks',title:'Work the twin locks',victory:'Both locks are working! The village is crossing.',
    intro:'The left raft (A) belongs in lock A, the right raft (B) in lock B. Each has to reach the gate while it is open.',
    hint:'Letters and colours match each raft to its lock. Watch the gate and the lanterns on its posts: red when it is shut, amber while it opens, green when it is open, flashing orange while it closes. A loose raft takes about a second to reach the gate, so let each one go once the lanterns turn amber, or early in the green.',
    water:['#1f2d44','#347079','#223c4d'],lamp:'#f2d79c',
    gate:{x:240,y:305,shore:[60,420],period:6.8,opens:1.0,openAt:1.7,closes:3.75,closedAt:4.45},
    feedback:{rafts:['left raft','right raft'],gaps:['lock A','lock B']},
    markers:['#ffd27f','#9fe6d6'], letters:['A','B'],
    payoff:'locks',
    crafted:true, set:'locks', polished:true, payoffHold:1.4,
    // The chapter's finale (V6.2, see "Locks: the finale"): the keeper leads the carpenter, the baker and the miller in from the left
    // quay, over the whole crossing and into the lock-keeper's house on the right quay. Gaps are along the route, lanes across the deck.
    parade:{route:[[-40,484],[428,484],[447,471],[461,462]], pace:76, walkers:[
      {art:'keeper',gap:0,lane:0,scale:.92},{art:'carpenter',gap:46,lane:-3.5,scale:.93},
      {art:'baker',gap:89,lane:2.5,scale:.9},{art:'miller',gap:135,lane:-1.5,scale:.94}]},
    doorSpot:[456,430], lanternRamp:60,
    // The landings reach from each quay to its lock (x 52-116 and 364-428); the short span between the locks (x 220-260) is lowered
    // onto both rafts' ends once both are in, so the crossing is one deck. Its three lanterns stand on the landings and the span.
    pier:116, pierRight:116, pierStart:52, pierShore:[60,420], span:[220,260], lanterns:[84,240,396],
    channel:[61,417.5], bankLamp:{x:28.2,y:390.4}, quay:locksQuay,
    payoffTitle:'The village is whole again.', payoffText:'Five crossings restored. One village reunited.',
    rafts:[
      {x:168,y:150,rotation:0,target:168,halfWidth:52,lines:[
        say(hold('Left rope A',116,70,[-44,-18]),'its left rope','its outer ropes'),
        say(hold('Centre rope A',168,56,[0,-24]),'its centre rope'),
        say(hold('Right rope A',220,70,[44,-18]),'its right rope','its outer ropes')
      ]},
      {x:312,y:150,rotation:0,target:312,halfWidth:52,lines:[
        say(hold('Left rope B',260,70,[-44,-18]),'its left rope','its outer ropes'),
        say(hold('Centre rope B',312,56,[0,-24]),'its centre rope'),
        say(hold('Right rope B',364,70,[44,-18]),'its right rope','its outer ropes')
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
let stage=0, level, rafts, ropes, buttons, particles, pointer, lastPoint, trail, elapsed, outcome, crossed, entered=0, awake=0, parade=0, paradeSeen=[], paradeDone=false, smokeStart=null, soundOn=false;
let cleared=0, accumulator=0, wake=[], foam=[], gateTime=0;
let firstCutMade=false, tutorialDone=false, returning=false, restored=0, keyboardCut=false;
let freshBoard=-1, lastLoss=null, wheelTurn=0, wheelSpeed=0, wheelRun=0, wheelTick=0, millDrops=[], millRipples=[];
// Workshop polish: short-lived marks (cut flashes, dock ripples and seams), when each
// bridge lantern lit, and the pause between the finished payoff and the result panel.
let effects=[], lanternLitAt=[], payoffWait=0, stepSeen=-2, doorHeard=false, reopened=false, cueHeard=false, workshopHeard=false;
// Mill, keyboard: the "cut together" group for the middle section (null on other boards).
let groupCut=null;
// Gate boards: when each loose raft reached the gate (cycle seconds).
let arrivals=[];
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
  button.innerHTML='<span class="num">'+romans[levelNav.children.length]+'</span><span class="name">'+(placeNames[name]??name)+'</span><span class="state"></span>';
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
  progress.textContent='Bridge restored: '+count+'/'+rafts.length;
  progress.style.setProperty('--p',rafts.length?count/rafts.length:0);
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
  arrivals=[];
  stage=i;level=i===TUTORIAL?tutorialLevel:levels[i];setCarpenterRoute();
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
  // A rope is as long as the gap from its post to its raft, plus any slack its line sets.
  for(const rope of ropes){
    const end=endpoint(rope);
    rope.length=Math.hypot(end.x-rope.x,end.y-rope.y)+(rope.slack??0);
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
  pointer=null;keyboardCut=false;trail=[];particles=[];outcome='';crossed=0;entered=0;awake=0;parade=0;paradeSeen=[];paradeDone=false;smokeStart=null;restored=0;wheelTurn=0;wheelSpeed=wheelRun=wheelTick=0;millDrops=[];millRipples=[];elapsed=0;accumulator=0;wake=[];foam=[];
  effects=[];lanternLitAt=[];payoffWait=0;
  stepSeen=-2;doorHeard=reopened=cueHeard=workshopHeard=false;fx('reset');
  delete board.dataset.result;
  delete readout.dataset.result;
  if(level.dusk)board.dataset.scene='workshop';else if(level.crafted)board.dataset.scene='bakery';else delete board.dataset.scene;
  readoutSlot.append(readout);
  resultTitle.hidden=true;
  resultTitle.textContent='';
  chapterList.hidden=true;
  showFinaleCard(false);
  setResetLabel('Restart');
  reset.classList.remove('primary');
  message.textContent=level.intro??'Guide the rafts into the marked gaps.';
  // After a loss, the retry opens by recalling what went wrong (never the cut order).
  if(lastLoss?.stage===i)message.textContent='Try again. Last time, '+lastLoss.text+'.';
  lastLoss=null;
  if(freshBoard===i)freshBoard=-1;
  objective.textContent=level.title;hint.textContent=level.hint;
  if(locationEl)locationEl.textContent=placeNames[level.name]??level.name;
  if(chapterEl)chapterEl.textContent=level.tutorial?'PROLOGUE':'CHAPTER I';
  gateTime=0;gateIndicator.hidden=!level.gate;
  statusRow?.classList?.toggle('lamps',leafGate());   // the Sluice's and the Locks' status words carry a lamp dot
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
    const lever=rope.lever??(rope.x<raft.target?tetherLever:-tetherLever);
    return {x:raft.x+lever*Math.cos(raft.rotation),y:raft.y+lever*Math.sin(raft.rotation)};
  }
  const [x,y]=rope.offset, cosine=Math.cos(raft.rotation), sine=Math.sin(raft.rotation);
  return {x:raft.x+x*cosine-y*sine,y:raft.y+x*sine+y*cosine};
}
// All sound lives in audio.js (window.Sfx). playTone/playNoise are the older single sounds the
// other boards still use; the Workshop's own sounds are the named events below. Without
// Sfx (tests, no audio support) every call is a no-op.
const fx=(name,...args)=>globalThis.Sfx?.[name]?.(...args);
const playTone=(frequency,duration,kind,gain,delay)=>fx('tone',frequency,duration,kind,gain,delay);
const playNoise=(duration,frequency,gain,delay,type)=>fx('noise',duration,frequency,gain,delay,type);
// Stereo position from a board x: the bridge is wide, so keep it gentle.
const panOf=x=>Math.max(-.7,Math.min(.7,(x/width*2-1)*.6));
// The board's scene audio (restored workshop activity) follows what is on screen.
function syncSceneAudio(){
  fx('workshop',Boolean(level?.payoff==='workshop'&&awake>=1));
  if(level?.payoff==='mill'&&reducedMotion)fx('mill',awake>=1?.4:0);      // water only: the wheel stands still
}
sound.addEventListener('click',async()=>{
  const engine=globalThis.Sfx;
  if(!engine?.supported){sound.setAttribute('aria-label','No audio');sound.disabled=true;return;}
  if(!soundOn){
    try{soundOn=await engine.enable();}catch{soundOn=false;}
    if(soundOn)syncSceneAudio();
  }else{engine.disable();soundOn=false;}
  sound.setAttribute('aria-label',soundOn?'Sound on':'Sound off');
  sound.setAttribute('aria-pressed',String(soundOn));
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
    const shore=workshopLayers?.shore,row=Math.max(0,Math.min(height-1,Math.round(end.y)));
    if(shore&&end.x>shore.left[row]+4&&end.x<shore.right[row]-4)           // the raft's end of the rope falls in the river
      effects.push({kind:'plip',x:end.x,y:end.y+4,at:elapsed+.2,life:.95});
    fx('cut',panOf(point.x),Boolean(rope.working));   // the crack and the freed end's whip
  }else playTone(330+index*51,.085,'triangle');
  const raft=rafts[rope.raft];
  if(raft.phase!=='docked'&&!raft.release&&attachedLines(raft).length===0)
    raft.release={hung:raft.hangTime>.9,held:raft.heldBefore,againstGate:Boolean(raft.againstGate)};   // how the raft was let go
  if(level.polished&&raft.release&&!raft.releaseHeard){raft.releaseHeard=true;fx('release',panOf(raft.x));}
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
    return {short,long:withSluiceAdvice(`${capital(short)}. ${why}.`,raft.gateHit==='Closing'?'pushedClosing':'pushedOpening')};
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
    if(!level.polished){
      playTone(523,.32,'sine',.05);
      playTone(659,.34,'sine',.05,.085);
    }
    // Reduced motion: the carpenter is already home and the light already on.
    if(reducedMotion){
      crossed=1;entered=1;awake=1;restored=1;parade=paradeEnd();presentPayoffResult();
      if(level.entrance){cueHeard=workshopHeard=true;fx('restored');syncSceneAudio();}
    }
    return;
  }
  board.dataset.result=result;
  readout.dataset.result=result;
  resultTitle.textContent=won
    ? (stage===levels.length-1?'Village reconnected':'Level complete')
    : (rafts.length===1?'Raft lost':'A raft was lost');
  resultTitle.hidden=false;
  message.textContent=won?reason:reason.replace(/^Raft lost downstream\. /,'');
  setResetLabel(won?'Replay':'Try again');
  reset.classList.toggle('primary',!won||stage===levels.length-1);
  readoutSlot.append(readout);
  for(const button of buttons)button.disabled=true;
  if(!won)return;
  if(reducedMotion){crossed=1;entered=1;awake=1;}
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
  showFinaleCard(chapterEnd);
  chapterList.hidden=!chapterEnd;
  if(chapterEnd)chapterList.replaceChildren(...chapterLines.map(text=>{
    const item=document.createElement('li');item.textContent='✓ '+text;return item;
  }));
  setResetLabel(chapterEnd?'Replay Locks':'Replay');
  reset.classList.remove('primary');
  readoutSlot.append(readout);
  next.hidden=false;
  if(quiet)return;
  if(!level.polished)playTone(784,.46,'sine',.05);
  // The pressed Cut button is disabled by now, so keyboard players land on Continue.
  if(keyboardCut)(chapterEnd?returnChapter:next).focus({preventScroll:true});
}
// The chapter's last card (V6.2): it opens the way back to the chapter (Return to Chapter, the list of places) with the two replays
// beside it, and the dock grows to hold it whole (#app[data-finale], see game.css). The swipe line has no place under it.
function showFinaleCard(on){
  if(appView){if(on)appView.dataset.finale='true';else delete appView.dataset.finale;}
  if(returnChapter)returnChapter.hidden=!on;
  next.classList.toggle('primary',!on);next.classList.toggle('quiet',on);
  if(on&&guideEl)guideEl.dataset.show='false';
}
// A finished chapter reopens on the restored Locks scene and its completion panel.
function showChapterComplete(){
  for(const raft of rafts){raft.x=raft.target;raft.y=bridgeY;raft.rotation=0;raft.phase='docked';}
  for(const rope of ropes){rope.cut=true;rope.stub=endpoint(rope);rope.cutAt=-9;}
  for(const button of buttons)button.disabled=true;
  outcome='won';crossed=1;entered=1;awake=1;restored=1;parade=paradeEnd();
  showSwipeCoach(false);swipeToggle.disabled=true;
  updateProgress();updateGateIndicator();presentPayoffResult(true);
}
function dock(raft){
  setPhase(raft,'docked');
  updateGroupCut();
  if(level.polished){
    raft.settledAt=elapsed;                       // drawRaft bobs it briefly
    if(!reducedMotion)effects.push({kind:'lap',x:raft.target,half:raft.halfWidth,at:elapsed,life:1.2});
    if(!reducedMotion)for(const k of [0,1])
      effects.push({kind:'ripple',x:raft.target,y:bridgeY+4,at:elapsed+k*.16,life:.8,rx:raft.halfWidth+8,grow:44});
  }
  const everyDocked=updateProgress()===rafts.length;
  if(level.polished)fx('dock',panOf(raft.target),everyDocked);
  if(everyDocked)finish('won',level.victory);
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
    if(!level.polished)playTone(174,.18,'triangle');
  }else{
    message.textContent='Raft docked. Bring in the remaining rafts.';
    if(!level.polished)playTone(174,.18,'triangle');
  }
}
// A board's quay walls as measured from its bank art: the water's edge on each side every
// quay.step rows from the top, down to quay.bottom (below it the bridge and its piers take over).
function quayEdge(edge,y){
  const q=level.quay,i=Math.max(0,Math.min(edge.length-1.001,y/q.step)),k=Math.floor(i);
  return mix(edge[k],edge[k+1],i-k);
}
// Slides a raft sideways off whichever bank its painted outline (planks plus a pixel) overlaps,
// sampled along all four sides, so it stops against the wall instead of riding up the quay.
function keepOffQuay(raft,halfSpan){
  const q=level.quay;
  if(raft.x-halfSpan-2>q.widest&&raft.x+halfSpan+2<q.narrowest)return;
  const cosine=Math.cos(raft.rotation),sine=Math.sin(raft.rotation),long=raft.halfWidth+1,short=28;
  let push=0,pull=0;
  for(let u=-1;u<=1.001;u+=.125)for(const v of [-1,1])for(const [x,y] of [[u*long,v*short],[v*long,u*short]]){
    const px=raft.x+x*cosine-y*sine,py=raft.y+x*sine+y*cosine;
    if(py>q.bottom)continue;
    push=Math.max(push,px-quayEdge(q.right,py)+q.margin);
    pull=Math.max(pull,quayEdge(q.left,py)+q.margin-px);
  }
  raft.x+=pull-push;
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
    const c=level.current.center??240;      // the river's middle: the current bends towards it
    const west=ramp((c-48-x)/48),east=ramp((x-c-48)/48);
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
  return reachOf()*(1-opening)*.5;
}
function resolveGate(raft){
  const gate=level.gate;
  if(!gate||Math.abs(raft.y-gate.y)>raft.halfWidth+34)return false;
  const halfArm=gateArmHalfWidth(gateState().opening);
  if(halfArm===0)return false;
  const center=reachOf()-halfArm;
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
    // The quay walls a loose or swinging raft stops against: the shared channel unless a board
    // sets its own (the Bakery's banks leave a narrower river). A board with a quay profile
    // also keeps the whole raft off its curved banks (keepOffQuay).
    const [wallLeft,wallRight]=level.channel??[57,431];
    for(let pass=0;pass<10;pass++){
      for(const rope of raft.restraints)tighten(rope,raft);
      if(raft.tether)tighten(raft.tether,raft);
      const halfSpan=Math.abs(Math.cos(raft.rotation))*raft.halfWidth+Math.abs(Math.sin(raft.rotation))*26;
      raft.x=Math.max(wallLeft+halfSpan,Math.min(wallRight-halfSpan,raft.x));
      if(level.quay)keepOffQuay(raft,halfSpan);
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
// The Sluice has no timing strip, so its losses end with what to watch for instead: its lanterns.
// (A release from about a second before the gate opens until early in the open stretch gets through.)
const sluiceAdvice={
  pinned:'Keep it on its ropes until the lanterns turn amber.',
  early:'It takes about a second to get there, so let it go once the lanterns turn amber.',
  late:'Let it go once the lanterns turn amber, or early in the green.',
  closing:'Let it go earlier: once the lanterns turn amber, or early in the green.',
  pushedClosing:'Let it go a little earlier, while the lanterns are amber or newly green.',
  pushedOpening:'Let it go a little later, so the gate is wider when it arrives.'
};
// The gates read from their leaves and lanterns alone (no timing strip): the Sluice's and the Locks'.
const leafGate=()=>Boolean(level?.gate)&&['sluice','locks'].includes(level.set);
const withSluiceAdvice=(text,kind)=>leafGate()?text+' '+sluiceAdvice[kind]:text;
function closedGateLoss(raft){
  const gate=level.gate,name=raftName(raft);
  const hit=raft.arrival??{t:gateTime%gate.period,label:'Closed'};
  let short,long;
  if(raft.release?.againstGate){
    short=`the ${name} was resting against the closed gate when its last rope went`;
    long=withSluiceAdvice(capital(short)+', so the current pinned it there.','pinned');
  }else if(hit.label==='Closed'){
    // Name the nearer gate event: just after it shut (late) or before it opened (early).
    const early=(gate.opens-hit.t+gate.period)%gate.period,late=(hit.t-gate.closedAt+gate.period)%gate.period;
    short=late<early
      ?`the ${name} reached the gate ${seconds(late)} after it had closed`
      :`the ${name} reached the closed gate ${seconds(early)} before it began to open`;
    long=withSluiceAdvice(capital(short)+'.',late<early?'late':'early');
  }else if(hit.label==='Closing'){
    short=`the gate had been closing for ${seconds((hit.t-gate.closes+gate.period)%gate.period)} when the ${name} reached it`;
    long=withSluiceAdvice(capital(short)+', and it shut against the raft.','closing');
  }else{
    short=`the ${name} was still at the gate when it closed`;
    long=withSluiceAdvice(capital(short)+'.','closing');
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
// How far each bridge landing reaches into the river (a board may set a different one for its right bank).
const pierEdge=flip=>flip&&level.pierRight!=null?level.pierRight:(level.pier??(level.gate?186:80));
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
// The Locks' banks have no such stones (the right one would break the water in mid-river there).
const canalRocksOf=()=>level.set==='locks'?[]:canalRocks;
const hash=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s);};
// The gate as drawn by drawSluice: arm tips, the gap between them, and how exposed
// (in open water, with a gap beside it) each tip is.
// The Sluice follows the leaves as drawn (sluiceOpening: wound fully open after a win, whatever the cycle clock
// says), fades all its gate water out as the leaves withdraw into the quay walls, and none is left once they are
// in. Its iron shoe ends at the tip itself (the old cap reached 4 past it), so the tip water is drawn 4 closer.
// The Locks' leaves are the same; theirs run on 22 units into the quay walls (gate.shore), so they fade by the part still over the water.
function gateContactState(){
  const gate=level.gate,sluice=leafGate();
  const opening=sluice?sluiceOpening():gateState().opening,span=gateArmHalfWidth(opening)*2;
  const lTip=gate.x-reachOf()+span,rTip=gate.x+reachOf()-span,gap=rTip-lTip;
  const fade=sluice?ramp((span-leafHidden()-10)/40):1,lead=sluice?4:0;
  const tipStrength=side=>{
    if(span<=0)return 0;
    const [shoreL,shoreR]=gateShore(),inWater=side<0?lTip-shoreL:shoreR-rTip;
    return fade*ramp(gap/34)*ramp((inWater-6)/30);   // fades in as the gap forms, out onto the bank
  };
  return {gate,opening,span,lTip,rTip,gap,tipStrength,fade,lead};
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
      if(s>.05&&chance(2.4*s))add((side<0?g.lTip:g.rTip)+side*g.lead-side*3,g.gate.y+30,s);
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
  for(const x of [pierEdge()+1,width-pierEdge(true)-1])if(chance(.8))add(x,498,.5);
  for(const rock of canalRocksOf()){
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
  if(g.span<=0||g.fade<=0)return;
  const [L,R]=gateShore(),face=g.gate.y-8;
  // Closed: one continuous barrier across the joint. Otherwise each arm's face up to its tip.
  const spans=g.gap<=1?[[L+3,R-3]]:[[L+3,Math.min(g.lTip-3,R-3)],[Math.max(g.rTip+3,L+3),R-3]];
  faceRipple(L-12,R+12,face,(1-.35*g.opening)*g.fade,7,spans);
  for(const side of [-1,1]){
    const s=g.tipStrength(side);
    if(s>.02)tipCurls((side<0?g.lTip:g.rTip)+side*g.lead,g.gate.y,-side,s,side<0?11:23);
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
  const [shoreL,shoreR]=level.pierShore??[canalShore.pierL,canalShore.pierR];
  for(const side of [-1,1]){
    ctx.save();
    if(side>0){ctx.translate(width,0);ctx.scale(-1,1);}
    pierContact(pierEdge(side>0),side<0?shoreL:width-shoreR,side<0?61:67);
    ctx.restore();
  }
  canalRocksOf().forEach((rock,i)=>rockContact(rock,i*13+5));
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
    // The Workshop carpenter walks at a steady pace (see "Workshop carpenter"); the other
    // boards keep their eased crossing.
    crossed=level.entrance?walkCarpenterBridge(dt):Math.min(1,crossed+dt*.62);
    if(level.wheel&&!reducedMotion)wheelTurn+=dt*(.6+3.4*crossed);   // the wheel spins up
    if(level.payoff==='mill')spinMillWheel(dt);
    // The Locks' finale has four walkers and its own order of events (advanceParade).
    if(level.parade)advanceParade(dt);
    else if(level.payoff&&crossed===1&&(restored<1||entered<1)){
      restored=Math.min(1,restored+dt*1.4);
      // The Workshop carpenter then climbs the quay and goes in; the panel waits for him.
      if(level.entrance)entered=walkCarpenterQuay(dt);
      // Reduced motion keeps the panel immediate; otherwise the lit scene can hold first.
      if(restored===1&&(entered>=1||!level.entrance)){if(level.payoffHold&&!reducedMotion)payoffWait=level.payoffHold;else presentPayoffResult();}
    }else if(payoffWait>0){
      payoffWait-=dt;
      if(payoffWait<=0){payoffWait=0;presentPayoffResult();}
    }
    if(level.polished){lightLanterns();if(!reducedMotion)fx('motion',0);}
    if(level.entrance){carpenterSteps();awakenWorkshop(dt);}
    expireEffects();
    updateGateIndicator();return;
  }
  if(outcome){if(level.polished)fx('motion',0);return;}
  accumulator+=dt;
  while(accumulator>=simulationStep&&!outcome){
    advanceCurrent(simulationStep);
    accumulator-=simulationStep;
  }
  if(!reducedMotion&&!outcome)emitContactBubbles(dt);
  if(level.polished&&!outcome){
    watchRopeLoad(dt);
    // The fastest raft sets the sound of the water; it keeps its place across the board.
    let fastest=0,at=0;
    for(const raft of rafts){const v=raft.phase==='docked'?0:Math.hypot(raft.vx,raft.vy);if(v>fastest){fastest=v;at=raft.x;}}
    fx('motion',fastest/170,panOf(at));
  }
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
  fx('contact',panOf(raft.target));                                    // wood meeting wood, and the water it pushes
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
    if(working&&!rope.working){
      rope.loadAt=elapsed;
      fx('ropeLoad',panOf(rope.x),Math.hypot(rafts[rope.raft].vx,rafts[rope.raft].vy)/160);
    }
    rope.working=working;
    if(!working)continue;
    const raft=rafts[rope.raft],speed=Math.hypot(raft.vx,raft.vy);
    if(Math.random()<dt*.7*Math.min(1,speed/140))fx('strain',panOf(rope.x),Math.min(1,speed/140));
    if(reducedMotion)continue;
    if(Math.random()<dt*16*Math.min(1,speed/180)){
      const end=endpoint(rope),u=.35+Math.random()*.55;
      particles.push({x:mix(rope.x,end.x,u),y:mix(rope.y,end.y,u),vx:(Math.random()-.5)*30,vy:-15-Math.random()*25,color:'#bfeee6',life:.32,dot:1.3});
    }
  }
}
function lanternWalker(){
  if(level.parade)return paradeLead();
  if(level.entrance)return mix(carpenterPath[0][0],carpenterPath[1][0],crossed);
  return mix(70,level.walkTo??420,ease(crossed));
}
function lightLanterns(){
  if(reducedMotion)return;
  const walker=lanternWalker();
  bridgeLampXs().forEach((x,i)=>{
    if(lanternLitAt[i]==null&&walker>=x+3){lanternLitAt[i]=elapsed;fx('lantern',panOf(x));}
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
// The Bakery's banks: one painted plate for the whole board (1122x1402, the board's own 4:5),
// placed at (0,0) without any fit. Its river is transparent; the water is the Workshop's.
const bakeryArt={banks:document.createElement('img')};
bakeryArt.banks.src='./art/bakery/bakery-banks.webp';
const millArt={banks:document.createElement('img')};
millArt.banks.src='./art/mill/mill-banks.webp';
const sluiceArt={banks:document.createElement('img')};
sluiceArt.banks.src='./art/sluice/sluice-banks.webp';
const locksArt={banks:document.createElement('img')};
locksArt.banks.src='./art/locks/locks-banks.webp';
const workshopArt={};
for(const [name,file] of [['water','water'],['banks','banks'],['raft','raft'],['doorway','doorway'],['glints','reference-glints'],['lanterns','bridge-lanterns']]){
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
  workshopLayers={water:seamlessWater(water),banks:fitted,shade:waterlineShade(fitted),shore:measureShore(fitted),ivy:buildIvy(fitted)};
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
  const scale=2,out=document.createElement('canvas');out.width=width*scale;out.height=height*scale;
  const paint=out.getContext('2d'),away=width*4*scale;
  paint.shadowColor='rgba(2,7,12,.9)';paint.shadowBlur=12*scale;paint.shadowOffsetX=away;paint.shadowOffsetY=1.5*scale;
  paint.drawImage(banks,-away,0,width*scale,height*scale);
  return out;
}
// Lantern light on the Workshop's water: six reflection extracts cut from the approved
// reference (workshop-reference-glints.webp, 576x176; rectangles as in glints-layout.json).
// Each is drawn whole with its own sharp alpha, screen-blended on the water after the shore
// shadow and under the banks, piers, rafts and gap markers, which hide what they cover. No
// preparation pass, thickening or extra draws. Boxes are in board units and include each
// sprite's transparent padding.
const workshopGlintSprites={
  bankUpper:[3,4,89,165],bankLower:[99,4,88,157],
  bridge0:[195,4,89,160],bridge1:[291,4,89,160],bridge2:[387,4,89,160],bridge3:[483,4,78,160],
};
const workshopGlints={
  // The bank lamp, just inside the water: from about 20 px above the lantern down to the
  // pier, then again from the first open water below it.
  bank:[
    {sprite:'bankUpper',x:74,y:376,width:54,height:90,alpha:.9},
    {sprite:'bankLower',x:74,y:500,width:52,height:90,alpha:.9},
  ],
  // The bridge lamps, left to right, from the first water below the docked deck (its edge is
  // at bridgeY+28; the sprites' top padding tucks under it).
  bridgeTop:501,
  bridge:[
    {sprite:'bridge0',width:56,height:102,alpha:.93},
    {sprite:'bridge1',width:58,height:112,alpha:.9},
    {sprite:'bridge2',width:54,height:96,alpha:.95},
    {sprite:'bridge3',width:60,height:107,alpha:.91},
  ],
};
const glintsReady=()=>Boolean(workshopLayers)&&imageReady(workshopArt.glints);
function drawGlintSprite({sprite,x,y,width,height,alpha}){
  if(alpha<=0)return;
  const [sx,sy,sw,sh]=workshopGlintSprites[sprite];
  ctx.save();
  // The atlas carries its own color and alpha. Keeping the warm cores out of the
  // additive light pass avoids blending them toward the water's cool highlights.
  ctx.globalCompositeOperation='source-over';
  if(reducedMotion){
    ctx.globalAlpha=alpha;
    ctx.drawImage(workshopArt.glints,sx,sy,sw,sh,x-width/2,y,width,height);
    ctx.restore();
    return;
  }
  // The ripples move with the scrolling canal texture. The reflection stays
  // under the lamp while small portions of it stretch, travel and catch light.
  const flow=elapsed*level.current.y*canalFlow;
  const bands=16,sourceBand=sh/bands,destBand=height/bands;
  for(let i=0;i<bands;i++){
    const depth=(i+.5)/bands;
    const worldY=y+depth*height;
    const crest=(worldY-flow)*.26+x*.073;
    const cross=(worldY-flow*.72)*.14-x*.051;
    const offset=(Math.sin(crest)+.45*Math.sin(cross))*(.78+depth*1.25);
    const scaledWidth=width*(1+.24*Math.sin(crest+.8)+.10*Math.sin(cross));
    const brightnessWave=.69+.24*Math.sin(crest+1.1)+.07*Math.sin(cross);
    ctx.globalAlpha=alpha*brightnessWave;
    ctx.drawImage(workshopArt.glints,sx,sy+i*sourceBand,sw,sourceBand,
      x+offset-scaledWidth/2,y+i*destBand,scaledWidth,destBand);
  }
  // Short highlights ride individual crests. Each goes dark before wrapping.
  // Stable phases keep the ripples continuous across frames and replays.
  for(let i=0;i<36;i++){
    const seed=i*2.39996+x*.17;
    const phase=(flow*(.033+.009*Math.sin(seed))+.5+.5*Math.sin(seed*4.7))%1;
    const depth=(i+.5)/36;
    const d=depth+(phase-.5)*.18;
    if(d<=0||d>=1)continue;
    const pulse=Math.sin(Math.PI*phase)**2;
    const side=Math.sin(seed*2.7);
    const px=x+side*width*(.13+.12*d)+2*Math.sin(seed+phase*4);
    const py=y+d*height;
    const span=(1.2+5*pulse)*(1-.55*Math.abs(side));
    ctx.globalAlpha=alpha*pulse*Math.min(1,d*22)*(1-d)**.8;
    ctx.fillStyle=i%3?'#ffac36':'#ffdf83';
    ctx.fillRect(px-span/2,py,span,.65+.6*pulse);
    ctx.fillRect(px+span*.65,py+.95,1.15,.65);
  }
  ctx.restore();
}
function drawWorkshopGlints(){
  if(!glintsReady())return;
  const won=outcome==='won'&&level.payoff==='workshop';
  const walker=won?lanternWalker():0;
  const firstBridgeLight=won?lanternLevel(workshopBridgeLanterns[0],walker):0;
  for(const piece of workshopGlints.bank){
    // The first bridge light overlaps the downstream bank reflection.
    const strength=piece.sprite==='bankLower'?1-.7*firstBridgeLight:1;
    drawGlintSprite({...piece,alpha:piece.alpha*strength*(1+.03*flicker(0,.8))});
  }
  if(!won)return;
  // Each lamp's reflection comes up with its own light (lanternLevel: 1 at once under reduced motion).
  workshopBridgeLanterns.forEach((x,i)=>{
    const glint=workshopGlints.bridge[i];
    drawGlintSprite({...glint,x,y:workshopGlints.bridgeTop,alpha:glint.alpha*lanternLevel(x,walker)*(1+.06*flicker(i+1))});
  });
}
// A parallelogram with upright sides (a painted door or window seen at an angle).
function skewedPath(shape){
  const x=shape.flat?shape.x:onHouse(shape.x,shape.y);
  ctx.beginPath();ctx.moveTo(x,shape.y);ctx.lineTo(x+shape.w,shape.y+shape.w*shape.skew);
  ctx.lineTo(x+shape.w,shape.y+shape.w*shape.skew+shape.h);ctx.lineTo(x,shape.y+shape.h);ctx.closePath();
}
// Light that falls on the painted banks only (never on the water): `paint` draws the light in
// board units around (cx,cy), it is cut to the banks' own alpha, then laid over the art with
// `mode`. 'soft-light' keeps the stone and wood texture under it; 'lighter' only adds a trace.
const lightScratch={};
let bakeryLayers=null,millLayers=null,sluiceLayers=null,locksLayers=null;
// The Bakery's, the Mill's, the Sluice's and the Locks' prepared art (all are level.crafted; level.set names the last three).
const craftedLayers=()=>({mill:millLayers,sluice:sluiceLayers,locks:locksLayers})[level?.set]??bakeryLayers;
const craftedReady=()=>level.set==='mill'?millReady():level.set==='sluice'?sluiceReady():level.set==='locks'?locksReady():bakeryReady();
// The banks of the board in play (light on one board must never be cut to the other board's art).
const activeBanks=()=>level?.dusk?workshopLayers?.banks:craftedLayers()?.banks;
function lightOnBanks(key,cx,cy,r,paint,mode,alpha){
  const bank=activeBanks();if(!bank||alpha<=0)return;
  const k=bank.width/width,s=2,size=Math.ceil(r*2),px=size*s;
  const cv=lightScratch[key]||(lightScratch[key]=document.createElement('canvas'));
  if(cv.width!==px){cv.width=px;cv.height=px;}
  const c=cv.getContext('2d');c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='source-over';c.clearRect(0,0,px,px);
  c.setTransform(s,0,0,s,-(cx-r)*s,-(cy-r)*s);
  paint(c);
  c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='destination-in';
  c.drawImage(bank,(cx-r)*k,(cy-r)*k,size*k,size*k,0,0,px,px);
  ctx.save();ctx.globalCompositeOperation=mode;ctx.globalAlpha=alpha;ctx.drawImage(cv,cx-r,cy-r,size,size);ctx.restore();
}
// The bank lantern is painted lit, and the art's own glow is hot and wide. This tames it:
// the glass is taken down from white to deep gold with one small bright flame inside, the
// metal around it is shaded so it reads as a dark housing, the painted halo on the wall is
// pulled back, and a soft, textured warmth is laid on the stones only.
function drawBankLanternGlow(lamp=bankLantern){
  const {x,y}=lamp,fl=flicker(2,.7);
  const gx=x+.6,gy=y-1;                                   // the glass, measured on the art
  ctx.save();
  // 1 the painted halo, pulled back (wall and stone only; ring leaves the glass alone)
  lightOnBanks('lan-dim',gx,gy,40,c=>{
    const g=c.createRadialGradient(gx,gy,6,gx,gy,38);
    g.addColorStop(0,'#150b0500');g.addColorStop(.25,'#150b0555');g.addColorStop(.6,'#150b0530');g.addColorStop(1,'#150b0500');
    c.fillStyle=g;c.fillRect(gx-40,gy-40,80,80);
  },'source-over',.8);
  // 2 the glass: white-hot to deep gold, brightest at one small flame
  const glass=ctx.createRadialGradient(gx,gy+1,0,gx,gy,10);
  glass.addColorStop(0,'#c8701e8c');glass.addColorStop(.55,'#b25a1a66');glass.addColorStop(1,'#a0481400');
  ctx.fillStyle=glass;ctx.beginPath();ctx.ellipse(gx,gy,10,13,0,0,Math.PI*2);ctx.fill();
  ctx.globalCompositeOperation='lighter';
  const flame=ctx.createRadialGradient(gx,gy+1.5,0,gx,gy+1.5,4.4*(1+.05*fl));
  flame.addColorStop(0,'#ffcf7a99');flame.addColorStop(.5,'#ffa04a40');flame.addColorStop(1,'#ff903000');
  ctx.fillStyle=flame;ctx.beginPath();ctx.ellipse(gx,gy+1.5,4.4,6.4,0,0,Math.PI*2);ctx.fill();
  ctx.restore();
  // 3 soft warmth on the wall and paving: it keeps their texture and dies away with distance
  const wash=(c,r)=>{const g=c.createRadialGradient(gx+3,gy+3,2,gx+3,gy+3,r);
    g.addColorStop(0,'#ffbe6af0');g.addColorStop(.35,'#ffa44e90');g.addColorStop(.7,'#ff903c28');g.addColorStop(1,'#ff903c00');
    c.fillStyle=g;c.fillRect(gx-r,gy-r,r*2+8,r*2+8);};
  lightOnBanks('lan-wall',gx+3,gy+3,46,c=>wash(c,44),'soft-light',.85*(1+.04*fl));
  lightOnBanks('lan-add',gx+3,gy+3,30,c=>wash(c,28),'lighter',.1*(1+.05*fl));
}
// --- Workshop awakening ---------------------------------------------------------
// Once the carpenter steps through the door (entered) the workshop comes to life: the
// window warms (awake, 0..1), light spreads over the pavement, a shadow now and then
// crosses the glass and the chimney starts to smoke. All of it keeps running after the
// panel. Reduced motion shows the finished state, still.
function awakenWorkshop(dt){
  if(entered>=.8)awake=Math.min(1,awake+dt/1.1);
  if(awake>=.35&&smokeStart==null)smokeStart=elapsed;
  // Sound for the same moments: the shutters, then the warm resolution as the window lights,
  // then (once it is fully lit) the far-off woodwork, which carries on under the panel.
  if(entered>=.8&&!reopened){reopened=true;fx('reopen');}
  if(awake>=.35&&!cueHeard){cueHeard=true;fx('restored');}
  if(awake>=1&&!workshopHeard){workshopHeard=true;if(level.payoff==='workshop')fx('workshop',true);}
}
// A slow, uneven flicker in -1..1 from three unrelated rates, so it never reads as a pulse.
const flicker=(seed,rate=1)=>reducedMotion?0:
  .5*Math.sin(elapsed*3.1*rate+seed*1.7)+.3*Math.sin(elapsed*7.3*rate+seed*4.2)+.2*Math.sin(elapsed*11.9*rate+seed*.9);
const unit=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
// The lit window: a room with a lamp inside it, seen through old glass. Warmest near the lamp
// (up and left of centre), falling to dark edges and corners, panes that burn a little
// unevenly, a faint cool reflection on the glass and the frame's own bars drawn back over
// the light so the glazing stays legible. Light spills softly onto the wall around it.
function drawWorkshopWindow(lit){drawLitWindow(workshopWindow,lit,'win');}
function drawLitWindow(w,lit,key){
  if(lit<=0)return;
  const a=Math.min(1,ease(lit)),x0=w.flat?w.x:onHouse(w.x,w.y),W=w.w,H=w.h;
  ctx.save();skewedPath(w);ctx.clip();
  ctx.translate(x0,w.y);ctx.transform(1,w.skew,0,1,0,0);
  ctx.globalAlpha=a;
  const room=ctx.createRadialGradient(W*.4,H*.36,1,W*.5,H*.5,H*.74);
  room.addColorStop(0,'#f1bd72');room.addColorStop(.3,'#cf8a42');room.addColorStop(.68,'#7a3f1c');room.addColorStop(1,'#2a1307');
  ctx.fillStyle=room;ctx.fillRect(0,0,W,H);
  // The room: a ceiling beam, a shelf with a few jars, the hanging lamp's bright patch.
  ctx.globalAlpha=a*.5;ctx.fillStyle='#2a1307';ctx.fillRect(0,0,W,H*.1);
  ctx.globalAlpha=a*.34;ctx.fillRect(0,H*.6,W,1.1);
  ctx.globalAlpha=a*.2;
  [[.14,.05],[.3,.07],[.62,.045],[.8,.06]].forEach(([u,hh])=>ctx.fillRect(W*u,H*.6-H*hh,W*.07,H*hh));
  ctx.globalAlpha=a*.5;
  const lamp=ctx.createRadialGradient(W*.4,H*.3,0,W*.4,H*.3,H*.2);
  lamp.addColorStop(0,'#ffe1a0');lamp.addColorStop(1,'#ffe1a000');
  ctx.fillStyle=lamp;ctx.fillRect(0,0,W,H*.6);
  // Panes burn unevenly (2 columns by 3 rows), never in step with a pulse.
  for(let r=0;r<3;r++)for(let c=0;c<2;c++){
    const i=r*2+c,live=reducedMotion?0:.035*Math.sin(elapsed*(.7+i*.23)+i*2.1);
    ctx.globalAlpha=a*Math.max(0,.1+unit(i+21)*.16+live);ctx.fillStyle='#1c0d05';
    ctx.fillRect(c*W/2,r*H/3,W/2,H/3);
  }
  // Someone moves about inside: a soft dark shape crosses the glass every few seconds.
  if(!reducedMotion&&lit>=1){
    const period=7.5,since=elapsed-awakeSince(),cycle=Math.floor(since/period),t=(since/period-cycle)*period;
    if(cycle>=0&&unit(cycle+3)>.35&&t<2.6){
      const u=t/2.6,dir=unit(cycle+9)>.5?1:-1,px=W*(dir>0?mix(-.15,1.15,u):mix(1.15,-.15,u));
      ctx.globalAlpha=.3*Math.sin(Math.PI*u)**.7;ctx.fillStyle='#24110a';
      ctx.beginPath();ctx.ellipse(px,H*.46,3.1,3.7,0,0,Math.PI*2);ctx.fill();
      ctx.beginPath();ctx.ellipse(px,H*.74,5.8,9,0,0,Math.PI*2);ctx.fill();
    }
  }
  // Old glass: two faint cool streaks of the evening sky, uneven and barely there.
  ctx.globalAlpha=a*.09;ctx.fillStyle='#cfe4e6';
  ctx.beginPath();ctx.moveTo(W*.1,0);ctx.lineTo(W*.3,0);ctx.lineTo(W*.05,H*.55);ctx.lineTo(0,H*.55);ctx.closePath();ctx.fill();
  ctx.globalAlpha=a*.05;
  ctx.beginPath();ctx.moveTo(W*.62,H*.4);ctx.lineTo(W*.7,H*.4);ctx.lineTo(W*.5,H);ctx.lineTo(W*.42,H);ctx.closePath();ctx.fill();
  // Darker edges and corners, where the frame and the room's depth shade the glass.
  ctx.globalAlpha=a;
  const edge=(x1,y1,x2,y2,rect)=>{const g=ctx.createLinearGradient(x1,y1,x2,y2);g.addColorStop(0,'#1a0b0488');g.addColorStop(1,'#1a0b0400');ctx.fillStyle=g;ctx.fillRect(...rect);};
  edge(0,0,2.6,0,[0,0,2.6,H]);edge(W,0,W-2.6,0,[W-2.6,0,2.6,H]);edge(0,0,0,3,[0,0,W,3]);edge(0,H,0,H-3.4,[0,H-3.4,W,3.4]);
  // The frame's own bars, back over the light.
  ctx.globalAlpha=a*.92;ctx.fillStyle='#2b180d';
  ctx.fillRect(W/2-.7,0,1.4,H);ctx.fillRect(0,H/3-.6,W,1.2);ctx.fillRect(0,H*2/3-.6,W,1.2);
  ctx.globalAlpha=a*.4;ctx.fillStyle='#b9814a';
  ctx.fillRect(W/2+.7,0,.5,H);ctx.fillRect(0,H/3+.6,W,.5);ctx.fillRect(0,H*2/3+.6,W,.5);
  ctx.restore();
  // Warmth on the wall, shutter and sill around it: textured, wall only.
  const cx=x0+W/2,cy=w.y+H/2+w.skew*W/2+3,live=1+.03*flicker(9,.6);
  const spill=(c,r)=>{const g=c.createRadialGradient(cx,cy,3,cx,cy,r);
    g.addColorStop(0,'#ffbe6ac0');g.addColorStop(.45,'#ffa44e70');g.addColorStop(1,'#ff903c00');
    c.fillStyle=g;c.fillRect(cx-r,cy-r,r*2,r*2);};
  lightOnBanks(key+'-wall',cx,cy+6,42,c=>spill(c,40),'soft-light',1*a*live);
  lightOnBanks(key+'-add',cx,cy+6,26,c=>spill(c,24),'lighter',.1*a*live);
}
// When the window finished waking (for the passing shadow's schedule).
const awakeSince=()=>smokeStart??elapsed;
// --- Shore, foliage and atmosphere (Workshop) -------------------------------------
// Everything here is drawn from the existing art or from the clock: nothing changes the
// water physics or the board geometry. Reduced motion freezes it all.
const flowSpeed=()=>level.current.y*canalFlow;              // board px/s, the water texture's own drift
// Where the banks meet the water, per board row, read once from the banks' own alpha.
function measureShore(banks){
  const w=banks.width,h=banks.height,mid=Math.floor(w/2),k=w/width;
  let data;
  try{data=banks.getContext('2d').getImageData(0,0,w,h).data;}catch{return null;}
  const left=new Float32Array(height),right=new Float32Array(height);
  for(let y=0;y<height;y++){
    const row=Math.min(h-1,Math.round(y*h/height))*w*4;
    let a=mid;while(a>0&&data[row+a*4+3]<140)a--;
    let b=mid;while(b<w-1&&data[row+b*4+3]<140)b++;
    left[y]=a/k;right[y]=b/k;
  }
  for(const edge of [left,right])for(let pass=0;pass<2;pass++){
    const copy=edge.slice();
    for(let y=0;y<height;y++){let sum=0,n=0;for(let d=-5;d<=5;d++){const i=y+d;if(i>=0&&i<height){sum+=copy[i];n++;}}edge[y]=sum/n;}
  }
  // Stones and corners that stand out from the wall's line: the water breaks around them.
  const stones=(edge,sign,side)=>{
    const found=[];
    for(let y=16;y<height-16;y++){
      let mean=0;for(let d=-16;d<=16;d+=4)mean+=sign*edge[y+d];mean/=9;
      const prominence=sign*edge[y]-mean;
      if(prominence>.55&&sign*edge[y]>=sign*edge[y-1]&&sign*edge[y]>=sign*edge[y+1]){
        const last=found.at(-1);
        if(last&&y-last.y<30){if(prominence>last.prominence)found[found.length-1]={y,x:edge[y],side,sign,prominence};}
        else found.push({y,x:edge[y],side,sign,prominence});
      }
    }
    return found;
  };
  return {left,right,stones:[...stones(left,1,0),...stones(right,-1,1)]};
}
// Soft broken ripples lying along the stone walls and drifting downstream with the current,
// each fading in and out in place (so nothing has a boundary), plus a small, occasional
// disturbance below stones that stand out from the wall. Built from one soft pale blob, so
// there are no hard outlines.
let softBlob=null;
function blob(){
  if(softBlob)return softBlob;
  softBlob=document.createElement('canvas');softBlob.width=32;softBlob.height=64;
  const g=softBlob.getContext('2d'),grad=g.createRadialGradient(16,32,0,16,32,30);
  grad.addColorStop(0,'rgba(222,244,240,.95)');grad.addColorStop(.45,'rgba(200,236,232,.4)');grad.addColorStop(1,'rgba(200,236,232,0)');
  g.save();g.translate(16,32);g.scale(.52,1);g.translate(-16,-32);g.fillStyle=grad;g.fillRect(-20,0,72,64);g.restore();
  return softBlob;
}
function drawShoreWater(shore){
  if(!shore)return;
  const t=reducedMotion?0:elapsed,drift=flowSpeed()*.6,sprite=blob();
  ctx.save();
  for(const side of [0,1]){
    const edge=side?shore.right:shore.left,sign=side?-1:1;
    for(let i=0;i<26;i++){
      const seed=i*7.13+side*91.7,period=7+unit(seed)*7,phase=t/period+unit(seed+1);
      const cycle=Math.floor(phase),life=phase-cycle,env=Math.sin(Math.PI*life)**2;
      if(env<.02)continue;
      const span=height+80,length=12+unit(seed+cycle*3+2)*24,parts=3+Math.floor(unit(seed+cycle+6)*3);
      const y0=((unit(seed+3)*span+drift*t)%span)-40;
      const offset=1+unit(seed+cycle*5+4)*4.5,body=2+unit(seed+cycle+5)*1.8;
      for(let j=0;j<parts;j++){
        const u=j/(parts-1),y=y0+length*u,row=Math.max(0,Math.min(height-1,Math.round(y)));
        const x=edge[row]+sign*(offset+.7*Math.sin(y*.19+t*.7+seed)+u*1.2);
        const taper=Math.sin(Math.PI*(.15+.7*u)),h=3+4*taper;
        ctx.globalAlpha=.62*env*taper*(.7+.3*Math.sin(t*1.1+seed*2+j));
        ctx.drawImage(sprite,x-body,y-h,body*2,h*2);
      }
    }
  }
  for(const stone of shore.stones){
    const seed=stone.y*.37+stone.side*13,period=5.5+unit(seed)*4,phase=t/period+unit(seed+1);
    const cycle=Math.floor(phase),life=phase-cycle;
    if(unit(seed+cycle*1.7+2)<.4)continue;                 // not every pass
    const env=Math.sin(Math.PI*life)**1.5,sign=stone.sign;
    const x=stone.x+sign*1.6,y=stone.y+life*drift*period*.3;
    ctx.globalAlpha=.3*env;
    ctx.drawImage(sprite,x-3.2,y-6,6.4,12);                // the water piling at the stone
    const reach=8+8*unit(seed+3);
    for(const out of [.3,.7]){                             // and closing again downstream
      for(let j=1;j<=3;j++){
        ctx.globalAlpha=.22*env*(1-j/4);
        const bx=x+sign*(1+out*j*reach*.22),by=y+3+j*reach*.28;
        ctx.drawImage(sprite,bx-1.2,by-3,2.4,6);
      }
    }
  }
  ctx.restore();
}
// Ivy and shrubs, isolated from the banks by colour inside hand-marked areas (board units),
// so stone, roofs and wood are never touched. A second copy of just those leaves is drawn
// over the still art, each band of rows swaying a little differently, more toward the loose
// ends than the roots.
const ivyAreas=[
  {x0:42,y0:0,x1:86,y1:112,amp:1.15},{x0:2,y0:128,x1:46,y1:206,amp:.8},{x0:0,y0:268,x1:28,y1:460,amp:.95},
  {x0:22,y0:540,x1:66,y1:600,amp:1.1},{x0:380,y0:0,x1:420,y1:60,amp:1.1},{x0:420,y0:500,x1:470,y1:550,amp:1.2}
];
function buildIvy(banks,areas=ivyAreas){
  const w=banks.width,h=banks.height,k=w/width;
  let source;
  try{source=banks.getContext('2d').getImageData(0,0,w,h).data;}catch{return null;}
  const out=document.createElement('canvas');out.width=w;out.height=h;
  const paint=out.getContext('2d'),image=paint.createImageData(w,h),d=image.data;
  for(const area of areas){
    for(let y=Math.floor(area.y0*k);y<Math.min(h,Math.ceil(area.y1*k));y++){
      for(let x=Math.floor(area.x0*k);x<Math.min(w,Math.ceil(area.x1*k));x++){
        const i=(y*w+x)*4,r=source[i],g=source[i+1],b=source[i+2];
        if(source[i+3]<200)continue;
        const high=Math.max(r,g,b),low=Math.min(r,g,b);
        if(high<45)continue;
        const saturation=(high-low)/high;
        if(saturation<.22||g<b*1.05||g<r*.9)continue;      // leaves only: not stone, wood or lamplight
        d[i]=r;d[i+1]=g;d[i+2]=b;d[i+3]=Math.min(255,(saturation-.18)*6*255);
      }
    }
  }
  paint.putImageData(image,0,0);
  return {canvas:out,k,areas};
}
function drawIvy(ivy){
  if(!ivy||reducedMotion)return;
  const k=ivy.k,band=10,areas=ivy.areas;
  ctx.save();
  ctx.imageSmoothingQuality='high';ctx.globalAlpha=.85;
  areas.forEach((area,n)=>{
    const x0=Math.floor(area.x0*k),sw=Math.ceil((area.x1-area.x0)*k);
    for(let y=Math.floor(area.y0*k);y<area.y1*k;y+=band){
      const loose=.3+.7*(y/k-area.y0)/(area.y1-area.y0);
      const phase=elapsed*(1.05+.16*n)+y*.021+n*2.1;
      const sway=area.amp*loose*(Math.sin(phase)+.4*Math.sin(phase*2.3+1.7))*(.75+.25*Math.sin(elapsed*.31+n));
      const lift=.35*loose*Math.sin(phase*.8+n);
      ctx.drawImage(ivy.canvas,x0,y,sw,band,(x0+sway)/k,(y+lift)/k,sw/k,band/k);
    }
  });
  ctx.restore();
}
// Soft mist: drifting, fading in and out in place, over the quiet upper river and the water
// below the bridge, never over the middle of the board where the rafts work.
const mistSprites=[];
function mistSprite(i,tone='cool'){
  const key=tone+i;
  if(mistSprites[key])return mistSprites[key];
  const w=96,h=128,c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d'),image=g.createImageData(w,h);
  let seed=101+i*57;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  const grid=[];for(let k=0;k<100;k++)grid.push(rnd());
  const noise=(x,y,cells)=>{
    const gx=x/w*cells,gy=y/h*cells,ix=Math.floor(gx),iy=Math.floor(gy),fx=gx-ix,fy=gy-iy;
    const at=(a,b)=>grid[((iy+b)%10)*10+(ix+a)%10],sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
    return mix(mix(at(0,0),at(1,0),sx),mix(at(0,1),at(1,1),sx),sy);
  };
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const dx=(x-w/2)/(w/2),dy=(y-h/2)/(h/2),fall=Math.max(0,1-Math.hypot(dx,dy*.95));
    const a=fall**1.6*(.25+.55*noise(x,y,4)+.35*noise(x+9,y+5,8));
    const k=(y*w+x)*4;const rgb=tone==='warm'?[236,204,188]:[170,198,204];image.data[k]=rgb[0];image.data[k+1]=rgb[1];image.data[k+2]=rgb[2];image.data[k+3]=Math.min(255,a*255);
  }
  g.putImageData(image,0,0);mistSprites[key]=c;return c;
}
const mistBands=[{y0:6,y1:190,count:5,alpha:.1},{y0:512,y1:600,count:3,alpha:.08}];
function drawMist(tone='cool'){
  const t=reducedMotion?0:elapsed,vy=flowSpeed()*.5;
  ctx.save();
  mistBands.forEach((band,b)=>{
    for(let i=0;i<band.count;i++){
      const seed=b*40+i*9.7,period=38+unit(seed)*34,phase=t/period+unit(seed+1);
      const cycle=Math.floor(phase),life=phase-cycle,cs=seed+cycle*3.3;
      const env=Math.sin(Math.PI*life)**2;
      if(env<.02)continue;
      const w=120+unit(cs+2)*110,h=w*(.75+unit(cs+3)*.5);
      const x=110+unit(cs+4)*160+Math.sin(t*.07+seed)*14;
      const y=band.y0+unit(cs+5)*(band.y1-band.y0)+vy*life*period*.35-h/2;
      ctx.globalAlpha=band.alpha*env;
      ctx.drawImage(mistSprite((i+b*3+cycle)%4,tone),x-w/2,y,w,h);
    }
  });
  ctx.restore();
}
// Depth: the far river sits a little cooler and darker than the near water, a soft shadow
// drifts across the surface, and the lanterns scatter a faint warm halo.
function drawDepth(lamp=bankLantern){
  const t=reducedMotion?0:elapsed;
  ctx.save();
  const far=ctx.createLinearGradient(0,0,0,150);
  far.addColorStop(0,'rgba(5,18,26,.2)');far.addColorStop(1,'rgba(5,18,26,0)');
  ctx.fillStyle=far;ctx.fillRect(0,0,width,150);
  const near=ctx.createLinearGradient(0,500,0,height);
  near.addColorStop(0,'rgba(3,10,15,0)');near.addColorStop(1,'rgba(3,10,15,.2)');
  ctx.fillStyle=near;ctx.fillRect(0,500,width,height-500);
  for(const [n,size] of [[0,150],[1,110]]){
    const x=60+((t*(3.2+n*1.4)+n*260)%(width+240))-120,y=120+n*250+Math.sin(t*.05+n*2)*40;
    const cloud=ctx.createRadialGradient(x,y,0,x,y,size);
    cloud.addColorStop(0,'rgba(3,12,18,.1)');cloud.addColorStop(1,'rgba(3,12,18,0)');
    ctx.fillStyle=cloud;ctx.fillRect(x-size,y-size,size*2,size*2);
  }
  ctx.globalCompositeOperation='lighter';
  const halo=(x,y,radius,alpha)=>{
    const g=ctx.createRadialGradient(x,y,2,x,y,radius);
    g.addColorStop(0,'rgba(255,176,86,'+alpha+')');g.addColorStop(1,'rgba(255,176,86,0)');
    ctx.fillStyle=g;ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
  };
  halo(lamp.x+4,lamp.y,105,.09*(1+.06*flicker(2,.7)));
  if(outcome==='won'){
    const walker=lanternWalker();
    bridgeLampXs().forEach((x,i)=>{
      const lit=lanternLevel(x,walker);
      if(lit>0)halo(x,bridgeY-15,62,.1*lit*(1+.06*flicker(i+4,.8)));
    });
  }
  ctx.restore();
}
// Chimney smoke: soft wisps, each with its own start, drift, spread and life, computed from
// the clock so nothing is stored. The chimney's opening is at the upper right of the roof;
// the wind carries the plume left over the river as it climbs and thins out.
const smokeMouth={x:468.5,y:20};
const smokeSprites=[];
// Eight different puffs (two layers of value noise, warped), so no shape repeats in view.
function smokeSprite(i){
  if(smokeSprites[i])return smokeSprites[i];
  const size=64,c=document.createElement('canvas');c.width=c.height=size;
  const g=c.getContext('2d'),data=g.createImageData(size,size);
  let seed=17+i*31;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  const grid=[];for(let k=0;k<100;k++)grid.push(rnd());
  const value=(x,y,cells)=>{
    const gx=x/size*cells,gy=y/size*cells,ix=Math.floor(gx),iy=Math.floor(gy),fx=gx-ix,fy=gy-iy;
    const at=(a,b)=>grid[((iy+b)%10)*10+(ix+a)%10],sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
    return mix(mix(at(0,0),at(1,0),sx),mix(at(0,1),at(1,1),sx),sy);
  };
  const lean=(rnd()-.5)*.5,stretch=.85+rnd()*.3;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const wx=x+(value(x,y,5)-.5)*9,wy=y+(value(y+7,x,5)-.5)*9;
    const dx=(wx-size/2)/(size/2),dy=(wy-size/2)/(size/2)+lean*dx,fall=Math.max(0,1-Math.hypot(dx*stretch,dy/stretch));
    const a=Math.pow(fall,1.25)*(.3+.6*value(x,y,4)+.4*value(x+3,y+11,9));
    const k=(y*size+x)*4;data.data[k]=150;data.data[k+1]=166;data.data[k+2]=180;data.data[k+3]=Math.min(255,a*255);
  }
  g.putImageData(data,0,0);smokeSprites[i]=c;return c;
}
// The plume leaves the chimney mouth, climbs only a few pixels (the board's top edge is close),
// then the wind lays it over the river; each puff widens, thins and drifts on its own path.
// Puffs fade out before they reach the top edge instead of being cut by it.
function drawChimneySmoke(mouth=smokeMouth){
  if(awake<=0)return;
  const life=11,count=34,now=elapsed;
  if(reducedMotion){
    // A still, thin wisp.
    ctx.save();
    for(let i=0;i<7;i++){
      const u=i/6,x=mouth.x-u*34,y=mouth.y-3-u*8,r=5+u*8;
      ctx.globalAlpha=.16*(1-u*.7);ctx.drawImage(smokeSprite(i%8),x-r,y-r,r*2,r*2);
    }
    ctx.restore();return;
  }
  if(smokeStart==null)return;
  const gust=1+.22*Math.sin(now*.21)+.12*Math.sin(now*.53+1);
  ctx.save();
  for(let i=0;i<count;i++){
    const offset=i*life/count;
    const cycle=Math.floor((now-offset)/life),age=(now-offset)-cycle*life;
    const born=cycle*life+offset;
    if(born<smokeStart)continue;
    const strength=Math.min(1,(born-smokeStart)/3+.35);   // the first puffs are thinner
    const u=age/life,seed=cycle*31+i;
    const climb=(11+5*unit(seed+2))*(1-Math.exp(-age/2.6));
    const wind=(7+5*unit(seed+1))*gust;
    const x=mouth.x-wind*age*(.35+.65*Math.min(1,age/3))
      +Math.sin(age*.8+unit(seed+3)*6.28)*(.8+3.2*u)+Math.sin(age*.37+unit(seed+11)*6.28)*2.2*u+(unit(seed+4)-.5)*2;
    const y=mouth.y-climb+u*u*9*unit(seed+9)+Math.sin(age*.6+unit(seed+5)*6.28)*.9*u;
    const r=3.5+12.5*Math.pow(u,.62)*(.75+.5*unit(seed+6));
    const top=Math.max(0,Math.min(1,(y-r*.3)/(r*.9)));    // eased out before the board's top edge
    const fade=Math.min(1,age/1.1)*Math.pow(1-u,1.5)*top;
    if(fade<=.003)continue;
    ctx.globalAlpha=.7*fade*strength;
    const stretch=1.15+.5*u+(unit(seed+12)-.5)*.3;
    ctx.save();ctx.translate(x,y);ctx.rotate((unit(seed+7)-.5)*.9-.35*u);
    ctx.drawImage(smokeSprite(Math.floor(unit(seed+10)*8)),-r*stretch,-r*.9,r*2*stretch,r*1.8);
    ctx.restore();
  }
  ctx.restore();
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
  const bakery=!level.dusk&&level.crafted&&craftedReady();
  if(workshop||bakery){
    // Same downstream scroll as the canal water, on the Workshop's seamless tile.
    const plate=(workshop||bakery).water;
    const th=plate.height*width/plate.width;
    const scroll=reducedMotion?0:(elapsed*level.current.y*canalFlow)%th;
    for(let y=scroll-th;y<height;y+=th)ctx.drawImage(plate,0,y,width,th);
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
    ctx.drawImage(workshop.shade,0,0,width,height);
    drawWorkshopGlints();
    drawBridgeWater();drawRaftWater();
    drawShoreWater(workshop.shore);
    ctx.drawImage(workshop.banks,0,0,width,height);
    drawIvy(workshop.ivy);
    drawBankLanternGlow();
    if(outcome==='won'){drawWorkshopWindow(awake);drawChimneySmoke();}
  }else if(bakery){
    // The Workshop's water pass, in the same order.
    ctx.drawImage(bakery.shade,0,0,width,height);
    drawBakeryGlints();
    drawBridgeWater();drawRaftWater();
    drawShoreWater(bakery.shore);
    drawBakeryBanks(bakery);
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
  if(crafted())return drawPierDusk(edge);
  drawPierPlain(edge);
}
function drawPierPlain(edge){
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
    pierFlipped=flip;drawPier(pierEdge(flip));
    ctx.restore();
  }
  if(level.dusk){
    // The piers sit in the dusk too.
    ctx.fillStyle='#0b1c2652';ctx.fillRect(0,463,width,28);
    if(workshopLayers){drawDepth();drawMist();}
    return;            // the Workshop's lights are its lanterns, window and door
  }
  if(level.crafted){
    // The piers sit in the same dusk, then the Workshop's depth and mist.
    ctx.fillStyle='#0b1c2652';ctx.fillRect(0,463,width,28);
    if(craftedLayers()){drawDepth(level.bankLamp??bakeryStreetLamp);drawMist();}
    return;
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
// --- Physical rendering helpers (reusable by every level) ------------------------------
// Rendering only: nothing here reads or writes a raft's logical position, rotation, ropes or
// docking state. A level opts in with its own flag (the Workshop: level.dusk, the Bakery: level.crafted); the plain
// vector drawing is still used everywhere else.
//   raftSprite(span)       a raft's painted art, once, at 2x: tinted for dusk, wet rim, shadow
//   raftSway(raft,index)   buoyancy, drift roll and the settling after a rope lets go
//   drawRaftWater()        bow swell, flank ripples and trailing wake from the raft's velocity
//   drawBridgeWater()      lapping and downstream streaks around docked rafts
//   ropeStrand(sample,…)   a twisted-fibre rope along any path; taut and slack differ
//   drawPost / drawEye     brass-and-iron rope post and raft ring
//   brassMarker, gapOutline, drawWaitTag   the antique-brass puzzle indicators
//   drawPierDusk, drawBridgeFinish         wooden platforms and the finished bridge
function crafted(){return Boolean(level?.dusk||level?.crafted);}
const brass={light:'#e3c887',mid:'#b38e4c',dark:'#6d5230'};
const ivory='#efe3c6';
const serifFont='"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif';
const markerTone=color=>crafted()?({'#ffd27f':'#d9b76f','#9fe6d6':'#86c3b8'}[color]??color):color;
const raftSprites={};
const toneTint={dusk:'rgba(34,60,76,.17)',dawn:'rgba(120,78,58,.1)'};
function raftSprite(span){
  const tone=level.tone||'dusk',key=span+'|'+tone;
  if(raftSprites[key])return raftSprites[key];
  const art=workshopArt.raft,S=2,w=(span+1)*2,h=56,pad=14;
  const canvasOf=(cw,ch)=>{const c=document.createElement('canvas');c.width=Math.ceil(cw*S);c.height=Math.ceil(ch*S);return c;};
  // The art's own silhouette, blurred, in device pixels (shadow offsets are not scaled).
  const silhouette=blur=>{
    const c=canvasOf(w+2*pad,h+2*pad),g=c.getContext('2d'),away=c.width*2;
    g.shadowColor='#000';g.shadowBlur=blur*S;g.shadowOffsetX=away;
    g.drawImage(art,55,133,2063,462,pad*S-away,pad*S,w*S,h*S);
    return c;
  };
  const body=canvasOf(w,h),g=body.getContext('2d');
  g.imageSmoothingQuality='high';
  g.drawImage(art,55,133,2063,462,0,0,w*S,h*S);
  g.globalCompositeOperation='source-atop';
  g.fillStyle=toneTint[tone];g.fillRect(0,0,body.width,body.height);          // the scene's light
  const rim=canvasOf(w,h),r=rim.getContext('2d');                                   // wet, dark edge
  r.fillStyle='rgb(5,38,46)';r.fillRect(0,0,rim.width,rim.height);
  r.globalCompositeOperation='destination-out';r.drawImage(silhouette(5),-pad*S,-pad*S);
  g.globalAlpha=.62;g.drawImage(rim,0,0);g.globalAlpha=1;
  const shadow=silhouette(6),sg=shadow.getContext('2d');
  sg.globalCompositeOperation='source-in';sg.fillStyle='rgb(2,13,19)';sg.fillRect(0,0,shadow.width,shadow.height);
  const reflection=canvasOf(w,h),rg=reflection.getContext('2d');
  rg.drawImage(body,0,0);rg.globalCompositeOperation='source-atop';rg.fillStyle='rgba(6,34,42,.55)';rg.fillRect(0,0,reflection.width,reflection.height);
  return raftSprites[key]={body,shadow,reflection,w,h,pad};
}
// How the raft sits on the water, as a drawing offset only. Idle buoyancy; roll and heave while
// it drifts; a damped wobble after one of its ropes is cut; nearly still once docked.
function raftSway(raft,index){
  if(reducedMotion||!crafted())return {dy:0,rot:0};
  const t=elapsed,seed=index*1.9+.7,docked=raft.phase==='docked'||raft.phase==='seating';
  const sp=docked?0:Math.min(1,Math.hypot(raft.vx,raft.vy)/170),calm=docked?.15:1;
  let dy=calm*(.7*Math.sin(t*1.5+seed)+.3*Math.sin(t*2.3+seed*2))+.5*sp*Math.sin(t*3.1+seed);
  let rot=calm*.006*Math.sin(t*1.1+seed*1.3)+.014*sp*Math.sin(t*2.4+seed);
  let last=-1e9;
  for(const rope of ropes)if(rope.raft===index&&rope.cut&&rope.cutAt>last)last=rope.cutAt;
  const since=t-last;
  if(!docked&&since>=0&&since<2.5){rot+=.02*Math.exp(-since*2.6)*Math.sin(since*7);dy+=.8*Math.exp(-since*3)*Math.sin(since*9);}
  return {dy,rot};
}
function blobAt(x,y,w,h,angle,alpha){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalAlpha=alpha;ctx.drawImage(blob(),-w/2,-h/2,w,h);ctx.restore();
}
// Water moved by a raft, from its actual velocity: a swell across the leading face, ripples
// along both flanks that spread and fade, a soft wake behind. Drawn under the banks, so the
// shore hides whatever reaches it. Silent when the raft is still.
function drawRaftWater(){
  if(reducedMotion)return;
  const t=elapsed;
  ctx.save();
  rafts.forEach((raft,i)=>{
    const speed=raft.phase==='docked'?0:Math.hypot(raft.vx,raft.vy),sp=Math.min(1,speed/170);
    if(sp<.06)return;
    const ux=raft.vx/speed,uy=raft.vy/speed,nx=-uy,ny=ux,ax=Math.cos(raft.rotation),ay=Math.sin(raft.rotation),hx=raft.halfWidth,hy=24;
    const reach=Math.abs(ax*ux+ay*uy)*hx+Math.abs(-ay*ux+ax*uy)*hy;
    const half=Math.abs(ax*nx+ay*ny)*hx+Math.abs(-ay*nx+ax*ny)*hy;
    const lx=raft.x+ux*reach,ly=raft.y+uy*reach,angle=Math.atan2(-ux,uy);
    for(let k=-3;k<=3;k++){                                  // the swell across the bow
      const f=k/3,wob=1+.15*Math.sin(t*3+k+i);
      blobAt(lx+nx*f*half*.85+ux*3,ly+ny*f*half*.85+uy*3,9*wob,16*wob,angle,.3*sp*(1-.45*Math.abs(f)));
    }
    for(const side of [-1,1])for(let j=0;j<7;j++){          // the flanks, spreading and fading
      const u=j/6,back=u*(20+36*sp),out=half*(1-.08*u)+2+u*8;
      blobAt(lx+nx*side*out-ux*back,ly+ny*side*out-uy*back,3+u*3,7+u*9,angle,.28*sp*(1-u)**1.2);
    }
    for(let j=1;j<=5;j++){                                   // and the quiet water behind
      const u=j/5,back=reach+j*11*(.6+sp);
      blobAt(raft.x-ux*back,raft.y-uy*back,half*(.45+.7*u),9+8*u,angle,.18*sp*(1-u));
    }
  });
  ctx.restore();
}
// Docked rafts: a lap of water along the upstream edge and soft streaks slipping away
// downstream under the deck, so the finished bridge sits in the current.
function drawBridgeWater(){
  if(reducedMotion)return;
  const t=elapsed,speed=flowSpeed();
  ctx.save();
  rafts.forEach((raft,n)=>{
    if(raft.phase!=='docked')return;
    const left=raft.target-raft.halfWidth,span=raft.halfWidth*2;
    for(let i=0;i<7;i++){
      const x=left+span*(i+.5)/7+Math.sin(t*.8+i+n)*3;
      blobAt(x,bridgeY-27,16,5,-Math.PI/2,.16+.07*Math.sin(t*1.7+i*1.3+n));
    }
    for(let i=0;i<6;i++){
      const seed=i*3.1+n*7.7,cycle=26+unit(seed)*18,phase=(t*speed*.7/cycle+unit(seed+1))%1;
      blobAt(left+10+unit(seed+2)*(span-20),bridgeY+28+phase*cycle,3.5,13,0,.2*Math.sin(Math.PI*phase));
    }
  });
  ctx.restore();
}
// A twisted natural-fibre rope along any path, sample(u) -> {x,y,tx,ty} (tangent). Thickness is
// fixed in board units, so it reads the same at every display size. A taut rope is slimmer,
// lighter and tighter-twisted; a slack one is thicker, darker, looser and throws a faint shadow.
function ropeStrand(sample,length,taut=true,alpha=1){
  const w=taut?3.5:4.4,steps=16;
  const path=offset=>{
    ctx.beginPath();
    for(let i=0;i<=steps;i++){const p=sample(i/steps);const x=p.x-p.ty*offset,y=p.y+p.tx*offset;i?ctx.lineTo(x,y):ctx.moveTo(x,y);}
  };
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  if(!taut){ctx.globalAlpha=.22*alpha;ctx.strokeStyle='#020d12';ctx.lineWidth=w+1;ctx.save();ctx.translate(0,3.5);path(0);ctx.stroke();ctx.restore();}
  ctx.globalAlpha=.92*alpha;ctx.strokeStyle='#0b1e26';ctx.lineWidth=w+2.6;path(0);ctx.stroke();      // edge against the water
  ctx.globalAlpha=alpha;ctx.strokeStyle=taut?'#d3ba8a':'#b59a6d';ctx.lineWidth=w;path(0);ctx.stroke();   // the fibre
  const n=Math.max(2,Math.floor(length/(taut?3.4:4.8))),lean=taut?.95:.7;
  ctx.globalAlpha=.62*alpha;ctx.strokeStyle=taut?'#6a4a34':'#54402f';ctx.lineWidth=.95;ctx.beginPath();   // the twist
  for(let i=1;i<n;i++){
    const p=sample(i/n),a=Math.atan2(p.ty,p.tx)+lean,h=w*.55;
    ctx.moveTo(p.x-Math.cos(a)*h,p.y-Math.sin(a)*h);ctx.lineTo(p.x+Math.cos(a)*h,p.y+Math.sin(a)*h);
  }
  ctx.stroke();
  ctx.globalAlpha=(taut?.5:.22)*alpha;ctx.strokeStyle='#f3e6c4';ctx.lineWidth=.9;path(-w*.24);ctx.stroke();   // light along one edge
  ctx.restore();
}
const lineSample=(ax,ay,bx,by)=>{const dx=bx-ax,dy=by-ay,d=Math.max(1e-6,Math.hypot(dx,dy));return u=>({x:ax+dx*u,y:ay+dy*u,tx:dx/d,ty:dy/d});};
const curveSample=(ax,ay,bx,by,cx,cy)=>u=>{
  const tx=2*(1-u)*(bx-ax)+2*u*(cx-bx),ty=2*(1-u)*(by-ay)+2*u*(cy-by),d=Math.max(1e-6,Math.hypot(tx,ty));
  return {x:(1-u)*(1-u)*ax+2*u*(1-u)*bx+u*u*cx,y:(1-u)*(1-u)*ay+2*u*(1-u)*by+u*u*cy,tx:tx/d,ty:ty/d};
};
// A rope's post on the bank: dark iron plate, brass rim, eye.
function drawPost(x,y){
  circle(x+1,y+2.2,8.6,'#041218b0');
  const plate=ctx.createRadialGradient(x-2.2,y-2.6,.5,x,y,8);
  plate.addColorStop(0,'#867558');plate.addColorStop(.55,'#4b4136');plate.addColorStop(1,'#292522');
  circle(x,y,7.6,plate);
  ctx.strokeStyle=brass.mid;ctx.lineWidth=1.3;ctx.beginPath();ctx.arc(x,y,6.2,0,Math.PI*2);ctx.stroke();
  circle(x,y,2.9,'#1b1816');circle(x-.8,y-1,1.1,brass.light);
}
// The ring where a rope is lashed to its raft.
function drawEye(x,y){
  circle(x+.6,y+1.4,5.8,'#04121899');
  ctx.strokeStyle=brass.light;ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,3.5,0,Math.PI*2);ctx.stroke();
  ctx.strokeStyle=brass.dark;ctx.lineWidth=.8;ctx.beginPath();ctx.arc(x,y,4.5,Math.PI*.15,Math.PI*.85);ctx.stroke();
  circle(x,y,1.6,'#1b1816');
}
const ropeEnd=end=>{if(crafted())drawEye(end.x,end.y);else{circle(end.x,end.y,5,'#594742');circle(end.x,end.y,2.5,ropeColor);}};
// The raft's number or letter: a small antique-brass medallion whose inner ring carries the
// raft's colour, so the number is never the only cue.
function brassMarker(x,y,label,color,alpha=1){
  ctx.save();ctx.globalAlpha=alpha;
  circle(x+.5,y+1.8,11.4,'#04121a99');
  const rim=ctx.createLinearGradient(x-10,y-10,x+10,y+10);
  rim.addColorStop(0,brass.light);rim.addColorStop(.5,brass.mid);rim.addColorStop(1,brass.dark);
  circle(x,y,10.4,rim);circle(x,y,8.2,'#112126');
  ctx.strokeStyle=markerTone(color);ctx.lineWidth=1.3;ctx.beginPath();ctx.arc(x,y,7.1,0,Math.PI*2);ctx.stroke();
  if(label!==''&&label!=null){
    ctx.font='700 13px '+serifFont;ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle=ivory;ctx.fillText(String(label),x,y+.8);
  }else circle(x,y,2.6,markerTone(color));
  ctx.restore();
}
// A docking outline: hairline frame plus corner brackets in the raft's muted colour. The gap
// that can take a raft now is brighter and breathes; a waiting one stays quiet.
function gapOutline(left,top,w,h,color,ready,pulse){
  const c=markerTone(color);
  ctx.save();
  ctx.fillStyle=c;ctx.globalAlpha=ready?.07+.05*pulse:.035;ctx.beginPath();ctx.roundRect(left,top,w,h,5);ctx.fill();
  ctx.strokeStyle=c;ctx.globalAlpha=ready?.42:.22;ctx.lineWidth=1;ctx.beginPath();ctx.roundRect(left,top,w,h,5);ctx.stroke();
  const L=ready?16:10,r=4;
  ctx.globalAlpha=ready?.6+.35*pulse:.5;ctx.lineWidth=ready?2:1.5;ctx.lineCap='round';
  for(const sx of [0,1])for(const sy of [0,1]){
    const x=left+sx*w,y=top+sy*h,dx=sx?-1:1,dy=sy?-1:1;
    ctx.beginPath();ctx.moveTo(x+dx*L,y);ctx.lineTo(x+dx*r,y);ctx.arcTo(x,y,x,y+dy*r,r);ctx.lineTo(x,y+dy*L);ctx.stroke();
  }
  ctx.restore();
}
// Wooden platforms on the banks: dusk-toned planks with grain, nail heads, an iron strap and
// banded posts, and a soft shadow on the water below. Same footprint as the plain pier.
function drawPierDeckPlain(edge){
  const shade=ctx.createLinearGradient(0,484,0,498);
  shade.addColorStop(0,'rgba(2,10,14,.5)');shade.addColorStop(1,'rgba(2,10,14,0)');
  ctx.fillStyle=shade;ctx.fillRect(6,484,edge-6,14);
  rect(6,469,edge-6,21,4,'#3c2a20');
  const deck=ctx.createLinearGradient(0,466,0,486);
  deck.addColorStop(0,'#94704f');deck.addColorStop(.55,'#775a40');deck.addColorStop(1,'#573f2e');
  rect(6,466,edge-6,20,4,deck);
  let n=0;
  for(let x=6;x<edge-4;x+=11,n++){
    const w=Math.min(11,edge-4-x),tone=unit(n*1.7+3);
    ctx.fillStyle=tone>.5?'rgba(255,215,160,.07)':'rgba(10,5,2,.1)';ctx.fillRect(x,467,w-1,18);
    ctx.strokeStyle='rgba(40,26,18,.4)';ctx.lineWidth=.6;
    for(const gy of [470+unit(n+1)*3,477+unit(n+2)*4]){ctx.beginPath();ctx.moveTo(x+1,gy);ctx.lineTo(x+w-2,gy+unit(n+5)-.5);ctx.stroke();}
    line(x+w-.5,467,x+w-.5,485,'#2a1c14',1);
    circle(x+4,470,.9,'#1b130e');circle(x+4,482,.9,'#1b130e');
  }
  ctx.fillStyle='rgba(235,200,150,.5)';ctx.fillRect(7,466,edge-8,1);
  rect(edge-8,466,5,20,1.5,'#2b2a29');                                   // iron end strap
  circle(edge-5.5,470,1.1,brass.mid);circle(edge-5.5,482,1.1,brass.mid);
  for(const y of [465,487]){
    circle(edge-8.5,y+1.4,5.6,'#04121866');
    circle(edge-9,y,5.3,'#3b2d25');circle(edge-9,y-1,3.5,'#8f7557');
    ctx.strokeStyle=brass.dark;ctx.lineWidth=.9;ctx.beginPath();ctx.arc(edge-9,y,4.6,0,Math.PI*2);ctx.stroke();
  }
}
// The permanent landings are cut from the movable rafts' own artwork (their planks, grain,
// nails, weathering and end batten), at the same size and height, so the finished bridge is one
// material and one construction: plank seams run the same way and line up across every joint.
// The deck starts at pierStart, beyond the lantern post, and runs under the raft's end to `edge`.
// Before the rafts arrive it is still the static, dry part: no wet rim, no motion, no ripples.
const pierStart=30,pierSprites={};
// The deck's outer end: x 30 unless a board sets level.pierStart (the art holds a deck of at most about 171 units).
const pierStartOf=()=>level?.pierStart??pierStart;
function pierSprite(edge){
  const tone=level.tone||'dusk',start=pierStartOf(),key=edge+'|'+tone+'|'+start;
  if(pierSprites[key])return pierSprites[key];
  const art=workshopArt.raft,S=2,w=edge-start,h=56,perUnit=2063/176;
  const body=document.createElement('canvas');body.width=Math.ceil(w*S);body.height=h*S;
  const g=body.getContext('2d');g.imageSmoothingQuality='high';
  g.drawImage(art,55,133,w*perUnit,462,0,0,w*S,h*S);           // the raft's own left end, planks and batten
  g.globalCompositeOperation='source-atop';
  g.fillStyle=toneTint[tone];g.fillRect(0,0,body.width,body.height);            // the same light as the rafts
  // Dry edges and the sawn inner end (under the raft once it docks).
  const top=g.createLinearGradient(0,0,0,3.5*S);top.addColorStop(0,'rgba(8,16,18,.42)');top.addColorStop(1,'rgba(8,16,18,0)');
  g.fillStyle=top;g.fillRect(0,0,body.width,3.5*S);
  const bottom=g.createLinearGradient(0,(h-4)*S,0,h*S);bottom.addColorStop(0,'rgba(8,16,18,0)');bottom.addColorStop(1,'rgba(8,16,18,.5)');
  g.fillStyle=bottom;g.fillRect(0,(h-4)*S,body.width,4*S);
  const inner=g.createLinearGradient((w-2.5)*S,0,w*S,0);inner.addColorStop(0,'rgba(8,16,18,0)');inner.addColorStop(1,'rgba(8,16,18,.5)');
  g.fillStyle=inner;g.fillRect((w-2.5)*S,0,2.5*S,body.height);
  return pierSprites[key]={body,w,h};
}
let pierFlipped=false;
function drawPierDusk(edge){
  if(!imageReady(workshopArt.raft))return drawPierDeckPlain(edge);
  drawPierBody(edge);
}
function drawPierBody(edge){
  const sp=pierSprite(edge),x0=pierStartOf(),y0=bridgeY-28;
  // Where the deck rests on the quay: a short shadow on the stone at its outer end.
  const lip=ctx.createLinearGradient(x0-7,0,x0,0);lip.addColorStop(0,'rgba(2,10,14,0)');lip.addColorStop(1,'rgba(2,10,14,.42)');
  ctx.fillStyle=lip;ctx.fillRect(x0-7,y0+2,7,sp.h-2);
  // Its shadow on the stone and the water beneath, softer than a raft's (it sits still).
  const scale=canvas.width/width;
  ctx.save();ctx.shadowColor='rgba(2,13,19,.5)';ctx.shadowBlur=6*scale;ctx.shadowOffsetY=4*scale;
  ctx.drawImage(sp.body,x0,y0,sp.w,sp.h);ctx.restore();
  ctx.drawImage(sp.body,x0,y0,sp.w,sp.h);
}
// Once every raft is docked the platforms read as one structure: a shadowed joint with iron
// lashing plates where they meet, and a soft shadow where the deck ends meet the bank piers.
function drawBridgeFinish(){
  if(!rafts.every(raft=>raft.phase==='docked'))return;
  const sorted=[...rafts].sort((a,b)=>a.target-b.target);
  const settled=Math.max(...rafts.map(raft=>raft.settledAt??-9)),fade=reducedMotion?1:Math.max(0,Math.min(1,(elapsed-settled)/.6));
  // Every joint: pier to raft at each end, and raft to raft between them.
  const first=sorted[0],last=sorted.at(-1),joints=[first.target-first.halfWidth];
  // Where a board lays a span between two rafts (the Locks), the span carries those joints itself (drawLocksSpan).
  if(!level.span)for(let i=0;i<sorted.length-1;i++)joints.push((sorted[i].target+sorted[i].halfWidth+sorted[i+1].target-sorted[i+1].halfWidth)/2);
  joints.push(last.target+last.halfWidth);
  ctx.save();ctx.globalAlpha=fade;
  joints.forEach((jx,n)=>bridgeJoint(jx,n===0||n===joints.length-1));
  ctx.restore();
}
// A shadowed seam with an iron lashing plate across it at each end of the deck.
function bridgeJoint(jx,outer,y0=bridgeY){
  const g=ctx.createLinearGradient(jx-4,0,jx+4,0);
  g.addColorStop(0,'rgba(3,10,14,0)');g.addColorStop(.5,'rgba(3,10,14,'+(outer?.3:.4)+')');g.addColorStop(1,'rgba(3,10,14,0)');
  ctx.fillStyle=g;ctx.fillRect(jx-4,y0-24,8,48);
  for(const y of [y0-17,y0+17]){
    rect(jx-6.5,y-2.6,13,5.2,1.6,'#2d2b28');
    ctx.strokeStyle=brass.dark;ctx.lineWidth=.7;ctx.beginPath();ctx.roundRect(jx-6.5,y-2.6,13,5.2,1.6);ctx.stroke();
    circle(jx-3.2,y,1.1,brass.light);circle(jx+3.2,y,1.1,brass.light);
  }
}
// --- Locks: the span between the locks -------------------------------------------------------------
// The short deck from lock A to lock B (level.span), cut from the middle of the rafts' own planks as the landings are cut from their
// ends: the same planks, grain, light and depth (56 units, like every deck of the crossing). Once both rafts are in it comes down onto
// their ends (it slides in from just upstream as it fades up), and its two seams get the bridge's iron lashing plates.
const spanSprites={};
function locksSpanSprite(w){
  const tone=level.tone||'dusk',key=w+'|'+tone;
  if(spanSprites[key])return spanSprites[key];
  const art=workshopArt.raft,S=2,h=56,perUnit=2063/176;
  const body=document.createElement('canvas');body.width=Math.ceil(w*S);body.height=h*S;
  const g=body.getContext('2d');g.imageSmoothingQuality='high';
  g.drawImage(art,55+(88-w/2)*perUnit,133,w*perUnit,462,0,0,w*S,h*S);        // the middle of a raft: planks only
  g.globalCompositeOperation='source-atop';
  g.fillStyle=toneTint[tone];g.fillRect(0,0,body.width,body.height);
  const top=g.createLinearGradient(0,0,0,3.5*S);top.addColorStop(0,'rgba(8,16,18,.42)');top.addColorStop(1,'rgba(8,16,18,0)');
  g.fillStyle=top;g.fillRect(0,0,body.width,3.5*S);
  const bottom=g.createLinearGradient(0,(h-4)*S,0,h*S);bottom.addColorStop(0,'rgba(8,16,18,0)');bottom.addColorStop(1,'rgba(8,16,18,.5)');
  g.fillStyle=bottom;g.fillRect(0,(h-4)*S,body.width,4*S);
  for(const [x0,x1] of [[0,2.5],[w,w-2.5]]){                                  // both sawn ends rest on a raft
    const end=g.createLinearGradient(x0*S,0,x1*S,0);end.addColorStop(0,'rgba(8,16,18,.45)');end.addColorStop(1,'rgba(8,16,18,0)');
    g.fillStyle=end;g.fillRect(Math.min(x0,x1)*S,0,2.5*S,body.height);
  }
  return spanSprites[key]={body,w,h};
}
// How far the span has come down: 0 before the win, 1 once it rests on both rafts.
const spanDown=()=>outcome==='won'&&level.span?(reducedMotion?1:ramp(crossed/.3)):0;
function drawLocksSpan(){
  const down=spanDown();
  if(down<=0)return;
  const [a,b]=level.span,lift=(1-down)*26,y0=bridgeY-28-lift;
  ctx.save();ctx.globalAlpha=down;
  if(imageReady(workshopArt.raft)){
    const sp=locksSpanSprite(b-a),scale=canvas.width/width;
    ctx.save();ctx.shadowColor='rgba(2,13,19,.55)';ctx.shadowBlur=6*scale;ctx.shadowOffsetY=(4+lift*.4)*scale;
    ctx.drawImage(sp.body,a,y0,sp.w,sp.h);ctx.restore();
    ctx.drawImage(sp.body,a,y0,sp.w,sp.h);
  }else{
    rect(a,470-lift,b-a,23,3,'#15242b9c');
    const deck=ctx.createLinearGradient(0,466-lift,0,486-lift);
    deck.addColorStop(0,'#bd9067');deck.addColorStop(.57,'#987052');deck.addColorStop(1,'#75513e');
    rect(a,466-lift,b-a,20,3,deck);
    for(let x=a+7;x<b-1;x+=10)line(x,468-lift,x,484-lift,'#523d34',1.1);
  }
  for(const x of [a,b])bridgeJoint(x,false,bridgeY-lift);
  ctx.restore();
}
function drawRaft(raft){
  const span=raft.halfWidth;
  const settle=raft.settledAt!=null&&!reducedMotion?elapsed-raft.settledAt:1;
  const bob=settle<(crafted()?1.3:.8)?Math.exp(-settle*(crafted()?4.2:5.5)):0;
  const sway=raftSway(raft,rafts.indexOf(raft));
  ctx.save();ctx.translate(raft.x,raft.y+3.2*bob*Math.sin(settle*17)+sway.dy);ctx.rotate(raft.rotation+.022*bob*Math.sin(settle*13+1)+sway.rot);
  const painted=crafted()&&imageReady(workshopArt.raft);
  if(!painted)rect(-span-3,-22,span*2+6,57,14,'#102d385f');
  if(painted){
    // Wood on water: a banded, gently distorted reflection, a soft contact shadow, the art,
    // and a faint lap of water along its edge (all in the raft's own frame).
    const sp=raftSprite(span),docked=raft.phase==='docked';
    const x0=-span-1,y0=-28;
    ctx.imageSmoothingQuality='high';
    const bands=6,bandH=sp.h/bands;
    ctx.globalAlpha=docked?.1:.16;
    for(let b=0;b<bands;b++){
      const wob=reducedMotion?0:1.3*Math.sin(elapsed*1.3+b*1.1+raft.x*.03);
      ctx.drawImage(sp.reflection,0,b*bandH*2,sp.w*2,bandH*2,x0+wob,y0+6+b*bandH,sp.w,bandH);
    }
    ctx.globalAlpha=docked?.5:.6;
    ctx.drawImage(sp.shadow,x0-sp.pad+1.5,y0-sp.pad+4.5,sp.w+2*sp.pad,sp.h+2*sp.pad);
    ctx.globalAlpha=1;
    ctx.drawImage(sp.body,x0,y0,sp.w,sp.h);
    if(!reducedMotion){
      ctx.globalAlpha=.1+.05*Math.sin(elapsed*1.9+raft.x*.05);ctx.strokeStyle='#cdeee8';ctx.lineWidth=.9;
      ctx.setLineDash([16,11]);ctx.lineDashOffset=-elapsed*7;
      ctx.beginPath();ctx.roundRect(x0-1,y0-1,sp.w+2,sp.h+2,10);ctx.stroke();
      ctx.setLineDash([]);ctx.globalAlpha=1;
    }
  }else if(false){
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
  if(crafted())return brassMarker(x,y,number,color,alpha);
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
  if(crafted()){
    ctx.save();
    ctx.font='italic 600 14px '+serifFont;
    const w=(ctx.measureText(words)?.width||words.length*8)+34,y=bridgeY+42,cx=Math.max(62+w/2,Math.min(418-w/2,x));
    ctx.globalAlpha=.5;ctx.strokeStyle=brass.mid;ctx.lineWidth=1;ctx.setLineDash([2,4]);
    ctx.beginPath();ctx.moveTo(x,bridgeY+24);ctx.lineTo(x,y-12);ctx.stroke();ctx.setLineDash([]);
    ctx.globalAlpha=1;ctx.fillStyle='rgba(7,20,26,.84)';ctx.beginPath();ctx.roundRect(cx-w/2,y-12,w,24,12);ctx.fill();
    ctx.strokeStyle=brass.mid;ctx.globalAlpha=.75;ctx.lineWidth=1;ctx.stroke();ctx.globalAlpha=1;
    circle(cx-w/2+12,y,3,markerTone(color));
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#e8dcc2';ctx.fillText(words,cx+6,y+.8);
    ctx.restore();return;
  }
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
    if(crafted())gapOutline(left,top,span,44,color,ready,pulse);
    else{
    ctx.globalAlpha=ready?.13+.1*pulse:.06;rect(left,top,span,44,6,color);
    ctx.globalAlpha=ready?.95:.55;ctx.strokeStyle=color;ctx.lineWidth=ready?2.6:1.8;
    ctx.setLineDash(ready?[9,5]:[4,6]);
    ctx.beginPath();ctx.roundRect(left,top,span,44,6);ctx.stroke();ctx.setLineDash([]);
    }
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
const workshopBridgeLanterns=[102,184,270,347];
// The bridge lanterns of the board in play (the Mill stands them over its own gap).
const bridgeLampXs=()=>level?.lanterns??workshopBridgeLanterns;
const workshopLanternSprites=[[111,78,175,337],[479,78,175,337]];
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
// --- Bakery (level.crafted) -------------------------------------------------------------------
// The Bakery is drawn with the Workshop's components, in the Workshop's order and at its dusk: water plate,
// shore shadow, glints and ripples, then the Bakery's own painted banks (bakery-banks.webp, from
// art/bakery/bakery-banks-v3.png, placed whole at (0,0), never stretched or remapped), then piers, depth,
// mist, rafts and ropes on top, so every raft and both bridge landings stay fully in view.
// Before the win the street lantern on the left bank is the only light; the bakery door is shut and
// its window, wall lantern and chimney are dark, as painted. Features are measured on the art, in
// board units.
const bakeryStreetLamp={x:46.9,y:396};                 // as bankLantern: the glass is at x+.6, y-1
const bakeryGlints=[                                   // the street lamp on the water (Workshop sprites)
  {sprite:'bankUpper',x:81,y:375,width:54,height:90,alpha:.9},
  {sprite:'bankLower',x:81,y:500,width:52,height:90,alpha:.9},
];
const bakeryWallLamp={x:398.8,y:235,glass:[391.6,226,14.4,17.5]};   // the lantern beside the door: centre, panes
const bakerySmoke={x:464,y:21.5};                      // the chimney's flue
// The arched door leaf. Its hinges are on the right (the ring pull is on the left) and its foot follows
// the facade's slope along the step. The flour sack stands in front of its lower right corner.
const bakeryDoor=[[422.3,331.5],[422.3,273],[423,267],[425,263],[428,260],[431.5,258],[435,257.5],[438.5,258.2],
  [442.5,260.5],[446.5,264.5],[449.5,270],[451.5,277],[452.2,283],[452.2,350.5]];
const bakeryHinge={x:452.2,skew:.6,swing:.32};         // swing: how far it opens, in half turns
const bakeryThreshold={x:437,y:341};                   // the middle of the step, where the doorway's light falls
// What stands in front of the door and beside the baker's lane, drawn again from the art over the opening
// door and over him: the flour sack with the barrel, and the table.
const bakeryFront=[
  [[444,343],[452,338],[463,338],[470,342],[473,350],[476,357],[480,358],[480,409],[470,409],[460,402],[455,392],[446,393],[436,389],[434,382],[437,370],[440,358],[442,350]],
  [[425,397],[435,390],[480,402],[480,448],[458,463],[450,463],[449,440],[436,434],[428,437],[427,410],[424,405]],
];
// The window's nine panes: the dark glass inside this quad, told from the painted frame by colour.
const bakeryWindowQuad=[[429,173],[463,186],[463,239],[429,226]];
// Vines and shrubs on the Bakery's banks, isolated by colour inside these areas (see buildIvy).
const bakeryIvyAreas=[
  {x0:50,y0:0,x1:83,y1:108,amp:1.1},{x0:0,y0:265,x1:25,y1:450,amp:.9},{x0:32,y0:547,x1:60,y1:590,amp:1},
  {x0:372,y0:0,x1:415,y1:55,amp:1.1},{x0:387,y0:155,x1:415,y1:280,amp:.9},{x0:464,y0:186,x1:480,y1:245,amp:1},
  {x0:453,y0:245,x1:480,y1:325,amp:1},{x0:430,y0:480,x1:480,y1:565,amp:1.2}
];
function bakeryReady(){
  if(bakeryLayers)return bakeryLayers;
  const banks=bakeryArt.banks,water=workshopArt.water;
  if(!imageReady(banks)||!imageReady(water))return null;
  const c=document.createElement('canvas');c.width=banks.naturalWidth;c.height=banks.naturalHeight;
  c.getContext('2d').drawImage(banks,0,0);
  const glass=bakeryGlass(c);                            // read from the painted colours, before the grade
  duskGrade(c);
  bakeryLayers={banks:c,water:seamlessWater(water),shade:waterlineShade(c),shore:overhang(measureShore(c),bakerySign),
    ivy:buildIvy(c,bakeryIvyAreas),glass};
  return bakeryLayers;
}
// --- Mill (level.crafted, level.set 'mill') --------------------------------------------------------
// The Mill is drawn with the same components as the Bakery: the Workshop's water plate, shore shadow,
// glints and ripples, then its own painted banks (mill-banks.webp, from art/mill/mill-banks-v2.png,
// placed whole at (0,0), never stretched or remapped), then piers, depth, mist, rafts and ropes.
const millIvyAreas=[
  {x0:48,y0:0,x1:90,y1:108,amp:1.1},{x0:0,y0:300,x1:30,y1:465,amp:.9},{x0:34,y0:545,x1:62,y1:596,amp:1},
  {x0:350,y0:0,x1:412,y1:62,amp:1.1},{x0:380,y0:62,x1:408,y1:160,amp:.9},{x0:425,y0:478,x1:480,y1:570,amp:1.2}
];
function millReady(){
  if(millLayers)return millLayers;
  const banks=millArt.banks,water=workshopArt.water;
  if(!imageReady(banks)||!imageReady(water))return null;
  const c=document.createElement('canvas');c.width=banks.naturalWidth;c.height=banks.naturalHeight;
  c.getContext('2d').drawImage(banks,0,0);
  const glass=millWindows.map(quad=>bakeryGlass(c,quad));   // read from the painted colours, before the grade
  duskGrade(c);
  millLayers={banks:c,water:seamlessWater(water),shade:waterlineShade(c),shore:measureShore(c),ivy:buildIvy(c,millIvyAreas),
    glass};
  return millLayers;
}
// The mill's door, its two windows and the stone recess that holds the waterwheel, in board units, read off
// mill-banks.webp. The door is hinged on its right and swings in; the doorway's light falls on the cobbles at the sill.
const millDoor=[[446,274],[473,290],[473,372],[467,373],[446,353]];
const millHinge={x:473,skew:.75,swing:.3};
const millThreshold={x:462,y:362};
const millWindows=[[[469,165],[480,166.5],[480,198.5],[469,197]]];
const millDoorSpec={door:millDoor,hinge:millHinge,box:[444,262,32,112],room:[461,336,48],floor:[336,376],arch:[274,312],archH:52,reveal:[446,458]};
// The waterwheel, its axle and the chamber's water are painted into mill-banks.webp (art/mill/mill-banks-final.png) and are static on
// purpose: nothing separate is drawn, turned, shadowed or sounded for them.
const millWheelTop=.95,millWheelSpins=false;
// --- Sluice (level.crafted, level.set 'sluice') ----------------------------------------------------
// The control house is on the right bank of sluice-banks.webp (from art/sluice/sluice-banks-v1.png, placed whole at (0,0), never
// stretched). The same components again: the Workshop's water, shore shadow and glints, the banks, piers, depth, mist, rafts and
// ropes, then on a win the lanterns, the keeper, the door, the windows and the light on the cobbles. The painted winch and gears are
// static; nothing separate is drawn for them. Door, windows and sill are read off the art, in board units.
const sluiceIvyAreas=[
  {x0:48,y0:0,x1:92,y1:120,amp:1.1},{x0:0,y0:260,x1:30,y1:480,amp:.9},{x0:34,y0:545,x1:62,y1:596,amp:1},
  {x0:352,y0:0,x1:412,y1:62,amp:1.1},{x0:372,y0:62,x1:410,y1:150,amp:.9},{x0:432,y0:28,x1:470,y1:130,amp:.9},{x0:425,y0:478,x1:480,y1:570,amp:1.2}
];
const sluiceDoor=[[441,240],[447,233],[455,231],[462,236],[466,246],[466,336],[441,322]];
const sluiceHinge={x:466,skew:.5,swing:.3};
const sluiceThreshold={x:458,y:326};
const sluiceWindows=[[[420,91],[429,92],[429,109],[420,107]],[[442.5,159],[453,163],[453,189],[442.5,181]]];
const sluiceDoorSpec={door:sluiceDoor,hinge:sluiceHinge,box:[439,229,30,112],room:[453,298,46],floor:[296,342],arch:[232,270],archH:44,reveal:[441,452]};
function sluiceReady(){
  if(sluiceLayers)return sluiceLayers;
  const banks=sluiceArt.banks,water=workshopArt.water;
  if(!imageReady(banks)||!imageReady(water))return null;
  const c=document.createElement('canvas');c.width=banks.naturalWidth;c.height=banks.naturalHeight;
  c.getContext('2d').drawImage(banks,0,0);
  const glass=sluiceWindows.map(quad=>bakeryGlass(c,quad));   // read from the painted colours, before the grade
  duskGrade(c);
  sluiceLayers={banks:c,water:seamlessWater(water),shade:waterlineShade(c),shore:measureShore(c),ivy:buildIvy(c,sluiceIvyAreas),glass};
  return sluiceLayers;
}
// --- Locks (level.crafted, level.set 'locks') -----------------------------------------------------
// The Twin Locks' banks (locks-banks.webp, lossless from art/locks/locks-banks-v1.png, placed whole at (0,0), never stretched or
// cropped): a timber platform across the top carrying the six rope posts, quays with a stair, a wall lantern, a winch and a door.
// The same components as the Sluice: the Workshop's water, shore shadow and glints, the banks, piers, depth, mist, rafts and ropes.
// The painted winch on the right quay is static; the gate's own mechanisms stand on the coping beside it (drawLocksHead).
const locksIvyAreas=[
  {x0:30,y0:0,x1:56,y1:36,amp:1.1},{x0:18,y0:106,x1:42,y1:146,amp:.9},{x0:0,y0:286,x1:28,y1:312,amp:.8},
  {x0:436,y0:96,x1:468,y1:192,amp:.9},{x0:452,y0:318,x1:480,y1:368,amp:1},{x0:462,y0:462,x1:480,y1:496,amp:1}
];
// The wall lantern's light on the water, the street lamp's sprites a little further out (the lantern hangs 31 units from the edge).
const locksGlints=[
  {sprite:'bankUpper',x:68,y:369,width:54,height:90,alpha:.8},
  {sprite:'bankLower',x:68,y:500,width:52,height:90,alpha:.8},
];
function locksReady(){
  if(locksLayers)return locksLayers;
  const banks=locksArt.banks,water=workshopArt.water;
  if(!imageReady(banks)||!imageReady(water))return null;
  const c=document.createElement('canvas');c.width=banks.naturalWidth;c.height=banks.naturalHeight;
  c.getContext('2d').drawImage(banks,0,0);
  const shutters=locksShutters.map(quad=>shutterSeams(c,quad));   // read from the painted colours, before the grade
  duskGrade(c);
  locksLayers={banks:c,water:seamlessWater(water),shade:waterlineShade(c),shore:measureShore(c),ivy:buildIvy(c,locksIvyAreas),shutters};
  return locksLayers;
}
// The lock-keeper's house and the village around the Locks, read off locks-banks.webp in board units. The door is hinged on its left
// (the strap hinges) and swings in as the keeper comes to it; every window is painted with its shutters closed, so when the houses
// wake their lamplight shows only where it would: in the seams between the shutter boards and round their edges, with a little
// warmth on the wall beside each. Listed in the order they light, from the keeper's house outwards.
const locksDoor=[[445,375],[449,370],[455,367.5],[462,367.5],[468,371],[472,376],[474,382],[474,466],[445,456]];
const locksHinge={x:445,skew:-.32,swing:.37};
const locksThreshold={x:455,y:458};
const locksDoorSpec={door:locksDoor,hinge:locksHinge,box:[443,365,33,103],room:[462,440,50],floor:[436,466],arch:[365,394],archH:30,reveal:[445,452]};
const locksShutters=[
  [[468,265],[480,272],[480,313],[468,306]],
  [[457.5,60],[473,71],[473,117],[457.5,106]],
  [[0,405],[14,397.5],[14,452],[0,460]],
  [[5,77],[26,65],[26,111],[5,123]]
];
// The light behind a shutter, at the art's resolution: the seams and edge gaps are the pixels darker than the boards around them,
// cut to the shutter's outline; they are filled once with the warm light of a room, brightest low and in the middle.
function shutterSeams(banks,quad){
  const k=banks.width/width,xs=quad.map(p=>p[0]),ys=quad.map(p=>p[1]);
  const x0=Math.max(0,Math.floor(Math.min(...xs)*k)),y0=Math.max(0,Math.floor(Math.min(...ys)*k));
  const w=Math.min(banks.width,Math.ceil(Math.max(...xs)*k))-x0,h=Math.min(banks.height,Math.ceil(Math.max(...ys)*k))-y0;
  let source;
  try{source=banks.getContext('2d').getImageData(x0,y0,w,h).data;}catch{return null;}
  const lum=new Float32Array(w*h);
  for(let i=0;i<w*h;i++)lum[i]=.3*source[i*4]+.59*source[i*4+1]+.11*source[i*4+2];
  // A gap is darker than the boards either side of it (compared along the row), and it runs up and down the shutter: averaging
  // along the column keeps the long vertical gaps and the edge gaps, and lets the short dark edges of the iron straps fall away.
  const clamp=v=>Math.max(0,Math.min(1,v)),r=3,dark=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let sum=0,n=0;
    for(let dx=-r;dx<=r;dx++){const X=x+dx;if(X>=0&&X<w){sum+=lum[y*w+X];n++;}}
    const i=y*w+x;dark[i]=clamp((sum/n-lum[i]-3)/10)*clamp((44-lum[i])/20);
  }
  const out=document.createElement('canvas');out.width=w;out.height=h;
  const g=out.getContext('2d'),image=g.createImageData(w,h),d=image.data,v=4;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let sum=0,n=0;
    for(let dy=-v;dy<=v;dy++){const Y=y+dy;if(Y>=0&&Y<h){sum+=dark[Y*w+x];n++;}}
    const i=y*w+x,seam=Math.min(dark[i],clamp(sum/n*1.6));
    d[i*4]=255;d[i*4+1]=178;d[i*4+2]=92;d[i*4+3]=255*seam;
  }
  g.putImageData(image,0,0);
  g.globalCompositeOperation='source-atop';
  const room=g.createRadialGradient(w*.5,h*.62,1,w*.5,h*.55,Math.max(w,h)*.7);
  room.addColorStop(0,'#ffe2a6');room.addColorStop(.5,'#ffb35e');room.addColorStop(1,'#c9662a');
  g.fillStyle=room;g.fillRect(0,0,w,h);
  g.globalCompositeOperation='destination-in';g.setTransform(k,0,0,k,-x0,-y0);
  tracePath(g,quad);g.fill();
  // The same light spread a few pixels (a box blur, once): the glow round the slits that keeps them legible on a phone.
  const pad=8,gw=w+2*pad,gh=h+2*pad,glow=document.createElement('canvas');glow.width=gw;glow.height=gh;
  const gg=glow.getContext('2d');gg.drawImage(out,pad,pad);
  let px;try{px=gg.getImageData(0,0,gw,gh);}catch{return {canvas:out,x:x0/k,y:y0/k,w:w/k,h:h/k};}
  const src=px.data,tmp=new Float32Array(gw*gh*4),b=4;
  for(let pass=0;pass<2;pass++)for(let y=0;y<gh;y++)for(let x=0;x<gw;x++)for(let c=0;c<4;c++){
    let sum=0;
    for(let t=-b;t<=b;t++){const X=pass?x:x+t,Y=pass?y+t:y;if(X>=0&&Y>=0&&X<gw&&Y<gh)sum+=pass?tmp[(Y*gw+X)*4+c]:src[(Y*gw+X)*4+c];}
    if(pass)src[(y*gw+x)*4+c]=sum/(2*b+1);else tmp[(y*gw+x)*4+c]=sum/(2*b+1);
  }
  gg.putImageData(px,0,0);
  return {canvas:out,glow,x:x0/k,y:y0/k,w:w/k,h:h/k,pad:pad/k};
}
// One shuttered window waking: light through its seams, and a soft warmth on the stone round it.
function drawShutterLight(lit,seams,quad,i){
  if(!seams||lit<=0)return;
  const a=ease(Math.min(1,lit)),live=1+.07*flicker(21+i,.8);
  const cx=quad.reduce((s,p)=>s+p[0],0)/4,cy=quad.reduce((s,p)=>s+p[1],0)/4;
  lightOnBanks('lk-shutter-'+i,cx,cy,36,c=>{
    const g=c.createRadialGradient(cx,cy,4,cx,cy,34);
    g.addColorStop(0,'#ffb86a90');g.addColorStop(.45,'#ff9a4430');g.addColorStop(1,'#ff9a4400');
    c.fillStyle=g;c.fillRect(cx-36,cy-36,72,72);
  },'soft-light',.8*a*live);
  ctx.save();
  ctx.globalCompositeOperation='screen';
  if(seams.glow){ctx.globalAlpha=Math.min(1,.9*a*live);ctx.drawImage(seams.glow,seams.x-seams.pad,seams.y-seams.pad,seams.w+2*seams.pad,seams.h+2*seams.pad);}
  ctx.globalAlpha=Math.min(1,.8*a*live);
  ctx.drawImage(seams.canvas,seams.x,seams.y,seams.w,seams.h);
  ctx.restore();
}
// The restored Locks, in order: the lanterns light as the keeper passes (drawWorkshopBridgeLanterns), the door swings in as he
// reaches it and its light falls on the step, then the shutters warm one after another (awake, see advanceParade).
function drawLocksHouse(){
  if(level.set!=='locks'||outcome!=='won')return;
  const open=locksDoorOpen();
  drawMillDoor(open,locksDoorSpec,locksLayers?.banks);
  drawBakeryDoorSpill(open,locksThreshold);
  const seams=locksLayers?.shutters;
  if(seams)seams.forEach((s,i)=>drawShutterLight(ramp(awake*1.7-i*.24),s,locksShutters[i],i));
}
// The restored house, in order: the bridge lanterns light as the keeper crosses (drawGatePayoff), the door swings in as he reaches it,
// light falls on the cobbles, then the windows warm.
function drawSluiceHouse(){
  if(level.set!=='sluice'||outcome!=='won')return;
  const open=bakeryDoorOpen();
  drawMillDoor(open,sluiceDoorSpec,sluiceLayers?.banks);
  drawBakeryDoorSpill(open,sluiceThreshold);
  const glass=sluiceLayers?.glass;
  if(glass)glass.forEach((g,i)=>drawBakeryWindow(ramp(awake*1.5-i*.4),g,sluiceWindows[i],'sl'+i));
}
// The bakery's sign hangs out over the water on these rows: the wall below it is the shore there.
const bakerySign={side:'right',y0:139,y1:198};
function overhang(shore,{side,y0,y1}){
  if(!shore)return shore;
  const edge=shore[side];
  for(let y=y0+1;y<y1;y++)edge[y]=mix(edge[y0],edge[y1],(y-y0)/(y1-y0));
  shore.stones=shore.stones.filter(stone=>stone.side!==(side==='right'?1:0)||stone.y<y0||stone.y>y1);
  return shore;
}
// The banks were painted in a warmer, brighter light than the Workshop's. This brings them to the same
// dusk once, at load: shadows and mid-tones a little darker and cooler, the painted lamplight left as it is.
function duskGrade(banks){
  const g=banks.getContext('2d');
  let image;
  try{image=g.getImageData(0,0,banks.width,banks.height);}catch{return;}
  const d=image.data;
  for(let i=0;i<d.length;i+=4){
    if(!d[i+3])continue;
    const r=d[i],gr=d[i+1],b=d[i+2],lum=.3*r+.59*gr+.11*b,t=Math.max(0,Math.min(1,(lum-140)/85));
    const w=.9*(1-t*t*(3-2*t));
    d[i]=r-r*.18*w;d[i+1]=gr-gr*.1*w;d[i+2]=b-b*.02*w;
  }
  g.putImageData(image,0,0);
}
const tracePath=(c,points)=>{c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();};
// The window glass as a mask at the art's resolution: dark, grey-blue pixels inside the quad, so the
// painted mullions, frame and sill stay exactly as painted when the room behind lights up.
function bakeryGlass(banks,quad=bakeryWindowQuad){
  const k=banks.width/width,xs=quad.map(p=>p[0]),ys=quad.map(p=>p[1]);
  const x0=Math.floor(Math.min(...xs)*k),y0=Math.floor(Math.min(...ys)*k);
  const w=Math.ceil(Math.max(...xs)*k)-x0,h=Math.ceil(Math.max(...ys)*k)-y0;
  let source;
  try{source=banks.getContext('2d').getImageData(x0,y0,w,h).data;}catch{return null;}
  const out=document.createElement('canvas');out.width=w;out.height=h;
  const g=out.getContext('2d'),image=g.createImageData(w,h),d=image.data;
  const clamp=v=>Math.max(0,Math.min(1,v));
  for(let i=0;i<w*h;i++){
    const r=source[i*4],gr=source[i*4+1],b=source[i*4+2],lum=.3*r+.59*gr+.11*b;
    d[i*4]=d[i*4+1]=d[i*4+2]=255;d[i*4+3]=255*clamp((78-lum)/22)*clamp((b-r*.78+8)/14);
  }
  g.putImageData(image,0,0);
  g.globalCompositeOperation='destination-in';g.setTransform(k,0,0,k,-x0,-y0);
  tracePath(g,quad);g.fill();
  return {canvas:out,x:x0/k,y:y0/k,w:w/k,h:h/k};
}
// Water: the street lamp's broken trace just inside the river, then the bridge lamps' as they light.
function drawBakeryGlints(){
  if(!imageReady(workshopArt.glints))return;
  const won=outcome==='won'&&level.crafted,walker=won?lanternWalker():0;
  const firstBridgeLight=won?lanternLevel(bridgeLampXs()[0],walker):0;
  for(const piece of level.set==='locks'?locksGlints:bakeryGlints){
    const strength=piece.sprite==='bankLower'?1-.7*firstBridgeLight:1;
    drawGlintSprite({...piece,alpha:piece.alpha*strength*(1+.03*flicker(0,.8))});
  }
  if(!won)return;
  bridgeLampXs().forEach((x,i)=>{
    const glint=workshopGlints.bridge[i];
    drawGlintSprite({...glint,x,y:workshopGlints.bridgeTop,alpha:glint.alpha*lanternLevel(x,walker)*(1+.06*flicker(i+1))});
  });
}
// The banks, then the Workshop's foliage sway and street-lamp treatment.
function drawBakeryBanks(layers){
  ctx.drawImage(layers.banks,0,0,width,height);
  drawIvy(layers.ivy);
  drawBankLanternGlow(level.bankLamp??bakeryStreetLamp);
}
// The door follows the baker: it swings in over his last steps to it (the door sound plays there too).
function bakeryDoorOpen(){
  if(outcome!=='won')return 0;
  if(reducedMotion)return 1;
  const total=carpenterBridge+carpenterQuay,s=crossed*carpenterBridge+(crossed>=1?entered*carpenterQuay:0);
  return ramp((s-(total-40))/24);
}
// The leaf swings in on its right hinge and stops ajar. Behind it there is no painted room yet, only
// the light of one: warm and low from deep inside, the reveal and the arch in shade.
function drawBakeryDoor(open){
  const banks=bakeryLayers?.banks;
  if(open<=0||!banks)return;
  const {x:hx,skew:s,swing}=bakeryHinge,fold=Math.cos(ease(open)*Math.PI*swing),live=1+.05*flicker(7,.9);
  ctx.save();tracePath(ctx,bakeryDoor);ctx.clip();
  ctx.globalAlpha=Math.min(1,open*4);
  ctx.fillStyle='#160a04';ctx.fillRect(415,255,40,100);
  const room=ctx.createRadialGradient(431,324,2,433,317,46*live);
  room.addColorStop(0,'#f6c47c');room.addColorStop(.22,'#dc8a3e');room.addColorStop(.55,'#7a3a16');room.addColorStop(1,'#1a0b0400');
  ctx.fillStyle=room;ctx.fillRect(415,255,40,100);
  const floor=ctx.createLinearGradient(0,322,0,351);                 // the floor catches it nearest the sill
  floor.addColorStop(0,'#ffb46200');floor.addColorStop(1,'#ffb46255');
  ctx.fillStyle=floor;ctx.fillRect(415,322,40,30);
  const arch=ctx.createLinearGradient(0,257,0,289);                   // the arch and lintel in shade
  arch.addColorStop(0,'#0c0603e6');arch.addColorStop(1,'#0c060300');
  ctx.fillStyle=arch;ctx.fillRect(415,255,40,40);
  const reveal=ctx.createLinearGradient(422.3,0,429,0);               // the thick wall's reveal
  reveal.addColorStop(0,'#0c0603d0');reveal.addColorStop(1,'#0c060300');
  ctx.fillStyle=reveal;ctx.fillRect(415,255,14,100);
  ctx.globalAlpha=1;
  // The painted leaf, folding toward its hinge and turning out of the street light as it goes.
  ctx.save();
  ctx.transform(fold,-s*(1-fold),0,1,hx*(1-fold),s*(1-fold)*hx);
  tracePath(ctx,bakeryDoor);ctx.clip();
  ctx.drawImage(banks,0,0,width,height);
  ctx.globalAlpha=.45*(1-fold);ctx.fillStyle='#000';ctx.fillRect(415,255,40,100);
  ctx.globalAlpha=.9;line(422.3,273,422.3,331.5,'#21130a',1.4/Math.max(.3,fold));
  ctx.restore();
  ctx.restore();
}
// Light leaving the doorway onto the step and the cobbles; stone only, texture kept (the Workshop's spill).
function drawBakeryDoorSpill(open,spot=bakeryThreshold){
  if(open<=0)return;
  const {x,y}=spot,live=1+.04*flicker(5,.7),e=ease(open);
  const pool=(c,r)=>{
    c.save();c.translate(x-5,y+22);c.scale(1,1.3);
    const g=c.createRadialGradient(0,-14,2,0,0,r);
    g.addColorStop(0,'#ffc880f0');g.addColorStop(.4,'#ffa84e80');g.addColorStop(1,'#ff903c00');
    c.fillStyle=g;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill();c.restore();};
  lightOnBanks('bk-door-soft',x-5,y+22,62,c=>pool(c,42),'soft-light',e*live);
  lightOnBanks('bk-door-add',x-5,y+22,62,c=>pool(c,36),'lighter',.2*e*live);
  if(awake<=0)return;                    // someone is inside: a longer, fainter wash toward the bridge
  const wash=(c,r)=>{
    c.save();c.translate(x-18,y+48);c.rotate(1.1);c.scale(1.9,.62);
    const g=c.createRadialGradient(0,0,2,0,0,r);
    g.addColorStop(0,'#ffc77890');g.addColorStop(.5,'#ffb05a30');g.addColorStop(1,'#ffb05a00');
    c.fillStyle=g;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill();c.restore();};
  lightOnBanks('bk-door-wash',x-18,y+48,80,c=>wash(c,40),'soft-light',ease(awake)*.7*live);
}
// The window: the room's light behind the painted glass, warmest near a lamp left of centre, panes
// burning a little unevenly and a figure passing now and then (as the Workshop window), cut to the glass
// mask so every painted bar stays in front. Light then lies softly on the wall and sill around it.
function drawBakeryWindow(lit,glass=bakeryLayers?.glass,quad=bakeryWindowQuad,key='bk'){
  if(!glass||lit<=0)return;
  const a=Math.min(1,ease(lit)),S=2,pw=Math.ceil(glass.w*S),ph=Math.ceil(glass.h*S);
  const cv=lightScratch[key+'-glass']||(lightScratch[key+'-glass']=document.createElement('canvas'));
  if(cv.width!==pw||cv.height!==ph){cv.width=pw;cv.height=ph;}
  const c=cv.getContext('2d');
  c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='source-over';c.globalAlpha=1;c.clearRect(0,0,pw,ph);
  c.setTransform(S,0,0,S,-glass.x*S,-glass.y*S);
  const [[ox,oy],[rx,ry],,[,by]]=quad,W=rx-ox,H=by-oy,skew=(ry-oy)/W;
  c.translate(ox,oy);c.transform(1,skew,0,1,0,0);                       // the facade's own plane
  const room=c.createRadialGradient(W*.38,H*.42,1,W*.5,H*.5,H*.72);
  room.addColorStop(0,'#f1bd72');room.addColorStop(.3,'#cf8a42');room.addColorStop(.68,'#7a3f1c');room.addColorStop(1,'#2a1307');
  c.fillStyle=room;c.fillRect(0,0,W,H);
  const lamp=c.createRadialGradient(W*.38,H*.34,0,W*.38,H*.34,H*.22);
  lamp.addColorStop(0,'#ffe1a080');lamp.addColorStop(1,'#ffe1a000');
  c.fillStyle=lamp;c.fillRect(0,0,W,H*.7);
  for(let r=0;r<3;r++)for(let col=0;col<3;col++){                       // nine panes, never in step
    const i=r*3+col,live=reducedMotion?0:.035*Math.sin(elapsed*(.7+i*.23)+i*2.1);
    c.globalAlpha=Math.max(0,.08+unit(i+31)*.16+live);c.fillStyle='#1c0d05';
    c.fillRect(col*W/3,r*H/3,W/3,H/3);
  }
  if(!reducedMotion&&lit>=1){                                            // someone moves about inside
    const period=7.5,since=elapsed-awakeSince(),cycle=Math.floor(since/period),t=(since/period-cycle)*period;
    if(cycle>=0&&unit(cycle+3)>.35&&t<2.6){
      const u=t/2.6,dir=unit(cycle+9)>.5?1:-1,px=W*(dir>0?mix(-.15,1.15,u):mix(1.15,-.15,u));
      c.globalAlpha=.3*Math.sin(Math.PI*u)**.7;c.fillStyle='#24110a';
      c.beginPath();c.ellipse(px,H*.5,3.4,4,0,0,Math.PI*2);c.fill();
      c.beginPath();c.ellipse(px,H*.8,6.4,10,0,0,Math.PI*2);c.fill();
    }
  }
  c.globalAlpha=.08;c.fillStyle='#cfe4e6';                               // old glass: a faint cool streak
  c.beginPath();c.moveTo(W*.08,0);c.lineTo(W*.26,0);c.lineTo(W*.04,H*.5);c.lineTo(0,H*.5);c.closePath();c.fill();
  c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='destination-in';
  c.drawImage(glass.canvas,0,0,pw,ph);
  ctx.save();ctx.globalAlpha=a*.94;ctx.drawImage(cv,glass.x,glass.y,glass.w,glass.h);ctx.restore();
  const cx=ox+W/2,cy=oy+H/2+skew*W/2,live=1+.03*flicker(9,.6);
  const spill=(g,r)=>{const grad=g.createRadialGradient(cx,cy,3,cx,cy,r);
    grad.addColorStop(0,'#ffbe6ac0');grad.addColorStop(.45,'#ffa44e70');grad.addColorStop(1,'#ff903c00');
    g.fillStyle=grad;g.fillRect(cx-r,cy-r,r*2,r*2);};
  lightOnBanks(key+'-win-wall',cx,cy+8,46,g=>spill(g,44),'soft-light',a*live);
  lightOnBanks(key+'-win-add',cx,cy+8,28,g=>spill(g,26),'lighter',.08*a*live);
}
// The wall lantern beside the door, painted dark: once lit, deep gold glass around one small flame
// (the Workshop's lamp treatment), its metal left dark, and soft warmth on the stone around it.
function drawBakeryWallLantern(lit){
  if(lit<=0)return;
  const {x,y}=bakeryWallLamp,fl=flicker(3,.8);
  ctx.save();ctx.globalAlpha=lit;
  ctx.beginPath();ctx.rect(...bakeryWallLamp.glass);ctx.clip();          // the glass panes only
  ctx.globalCompositeOperation='screen';
  const glass=ctx.createRadialGradient(x-1,y+1.5,0,x-1,y,10);
  glass.addColorStop(0,'#e48a32e0');glass.addColorStop(.55,'#b8601ea0');glass.addColorStop(1,'#8a40122a');
  ctx.fillStyle=glass;ctx.fillRect(x-12,y-12,24,24);
  ctx.globalCompositeOperation='lighter';
  const flame=ctx.createRadialGradient(x-1,y+2,0,x-1,y+2,4.4*(1+.05*fl));
  flame.addColorStop(0,'#ffd88ab0');flame.addColorStop(.5,'#ffa04a48');flame.addColorStop(1,'#ff903000');
  ctx.fillStyle=flame;ctx.beginPath();ctx.ellipse(x-1,y+2,4.4,6.4,0,0,Math.PI*2);ctx.fill();
  ctx.restore();
  const wash=(c,r)=>{const g=c.createRadialGradient(x,y+3,2,x,y+3,r);
    g.addColorStop(0,'#ffbe6af0');g.addColorStop(.4,'#ffa44e80');g.addColorStop(1,'#ff903c00');
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2+6);};
  lightOnBanks('bk-lamp',x,y+3,36,c=>wash(c,34),'soft-light',.9*lit*(1+.04*fl));
  lightOnBanks('bk-lamp-add',x,y+3,22,c=>wash(c,20),'lighter',.08*lit*(1+.05*fl));
}
// The props in front (bakeryFront) drawn again from the art inside `region` only (the door opening, or the
// baker's box while he is behind one of them), with the doorway's light and any rope post on them on top.
function drawBakeryFront(region){
  const banks=bakeryLayers?.banks;
  if(outcome!=='won'||!banks)return;
  ctx.save();
  ctx.beginPath();for(const shape of bakeryFront)shape.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.clip();region();ctx.clip();
  ctx.drawImage(banks,0,0,width,height);
  drawDepth(bakeryStreetLamp);                          // the same air over them
  drawBakeryDoorSpill(bakeryDoorOpen());
  for(const rope of ropes)if(bakeryFront.some(shape=>insideShape(shape,rope.x,rope.y)))drawRope(rope);
  ctx.restore();
}
const insideShape=(shape,x,y)=>{
  let hit=false;
  for(let i=0,j=shape.length-1;i<shape.length;j=i++){
    const [xi,yi]=shape[i],[xj,yj]=shape[j];
    if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)hit=!hit;
  }
  return hit;
};
// While the baker walks behind a prop (his feet above its foot), the prop is drawn again over his box.
function drawBakerBehindProps(){
  if(entered>=1||!imageReady(walkerArt()))return;
  const s=crossed*carpenterBridge+(crossed>=1?entered*carpenterQuay:0),{x,y}=carpenterAt(s);
  const k=carpenterScale*(1-.1*Math.max(0,Math.min(1,(484-y)/112))),[w,h]=carpenterCell,half=14*k;   // the figure, not its cell
  const foot=Math.max(...bakeryFront.flatMap(shape=>shape.filter(([px])=>Math.abs(px-x)<half).map(p=>p[1])),-1);
  if(y>=foot)return;
  drawBakeryFront(()=>{ctx.beginPath();ctx.rect(x-w*k/2,y-88*k,w*k,h*k);});
}
// The restored bakery, in order: the bridge lanterns light as the baker passes, the door swings in as
// he reaches it, then the wall lantern and the window light, warm light lies on the cobbles and smoke
// rises from the chimney. Reduced motion shows it all finished and still.
function drawBakeryCrafted(){
  const open=bakeryDoorOpen();
  drawBridgeLanterns();
  drawBakeryDoor(open);
  drawBakeryDoorSpill(open);
  if(open>0)drawBakeryFront(()=>tracePath(ctx,bakeryDoor));   // the sack stays in front of the opening
  drawBakeryWallLantern(ramp(awake*1.6));
  drawBakeryWindow(awake);
  drawChimneySmoke(bakerySmoke);
}

// Bakery payoff: once the baker arrives the door opens. The table and its bread are the
// painted ones in the bank art; nothing is drawn over them.
function drawBakeryPayoff(){
  if(level.payoff!=='bakery'||outcome!=='won')return;
  if(level.crafted)return drawBakeryCrafted();
  drawOpenDoor(restored);
}
// The wheel is part of the painted banks and does not move; nothing calls Sfx.mill or Sfx.paddle.
function spinMillWheel(dt){}
// --- Mill: the door ---------------------------------------------------------------------------------
// As the Bakery's: the leaf swings in on its right hinge as the miller reaches it, stops ajar, and behind it is
// only the light of a room (warm and low from deep inside, the reveal and the lintel in shade).
function drawMillDoor(open,spec=millDoorSpec,banks=millLayers?.banks){
  if(open<=0||!banks)return;
  const {x:hx,skew:s,swing}=spec.hinge,fold=Math.cos(ease(open)*Math.PI*swing),live=1+.05*flicker(7,.9),[X,Y,W,H]=spec.box,[rx,ry,rr]=spec.room,[f0,f1]=spec.floor,[a0,a1]=spec.arch,[v0,v1]=spec.reveal;
  ctx.save();tracePath(ctx,spec.door);ctx.clip();
  ctx.globalAlpha=Math.min(1,open*4);
  ctx.fillStyle='#160a04';ctx.fillRect(X,Y,W,H);
  const room=ctx.createRadialGradient(rx,ry,2,rx+1,ry-6,rr*live);
  room.addColorStop(0,'#f6c47c');room.addColorStop(.22,'#dc8a3e');room.addColorStop(.55,'#7a3a16');room.addColorStop(1,'#1a0b0400');
  ctx.fillStyle=room;ctx.fillRect(X,Y,W,H);
  const floor=ctx.createLinearGradient(0,f0,0,f1);
  floor.addColorStop(0,'#ffb46200');floor.addColorStop(1,'#ffb46255');
  ctx.fillStyle=floor;ctx.fillRect(X,f0,W,f1-f0);
  const arch=ctx.createLinearGradient(0,a0,0,a1);
  arch.addColorStop(0,'#0c0603e6');arch.addColorStop(1,'#0c060300');
  ctx.fillStyle=arch;ctx.fillRect(X,Y,W,spec.archH);
  const reveal=ctx.createLinearGradient(v0,0,v1,0);
  reveal.addColorStop(0,'#0c0603d0');reveal.addColorStop(1,'#0c060300');
  ctx.fillStyle=reveal;ctx.fillRect(v0,Y,v1-v0,H);
  ctx.globalAlpha=1;
  ctx.save();
  ctx.transform(fold,-s*(1-fold),0,1,hx*(1-fold),s*(1-fold)*hx);
  tracePath(ctx,spec.door);ctx.clip();
  ctx.drawImage(banks,0,0,width,height);
  ctx.globalAlpha=.45*(1-fold);ctx.fillStyle='#000';ctx.fillRect(X,Y,W,H);
  ctx.restore();
  ctx.restore();
}
// The restored mill, in order: the bridge lanterns light as the miller passes, the door swings in as he reaches it,
// light falls from it onto the cobbles, then the windows warm, and the wheel takes the water (spinMillWheel).
function drawMillPayoff(){
  if(level.payoff!=='mill'||outcome!=='won')return;
  const open=bakeryDoorOpen();
  drawBridgeLanterns();
  drawMillDoor(open);
  drawBakeryDoorSpill(open,millThreshold);
  const glass=millLayers?.glass;
  if(glass)glass.forEach((g,i)=>drawBakeryWindow(ramp(awake*1.5-i*.35),g,millWindows[i],'mill'+i));
}
function drawPayoff(){
  drawBakeryPayoff();drawMillPayoff();drawWorkshopPayoff();drawGatePayoff();drawSluiceHouse();drawLocksHouse();
}
// Sluice and Locks payoff: the gate winds open (drawSluiceGate) and the river itself shows the restored flow (no drawn
// arrows); the bridge lanterns light as the villagers pass, and on Locks the span comes down between the two rafts so
// the crossing is whole. Reduced motion shows it finished and still.
function drawGatePayoff(){
  if(!['sluice','locks'].includes(level.payoff)||outcome!=='won')return;
  ctx.globalAlpha=1;
  if(level.span)drawLocksSpan();
  drawBridgeLanterns();
}
function drawWorkshopPayoff(){
  if(level.payoff!=='workshop'||outcome!=='won')return;
  if(level.dusk)drawWorkshopDoorSpill();
  drawBridgeLanterns();
  if(level.dusk)drawDoorOpening(restored);else drawOpenDoor(restored);
}
// The door lights the right quay once the carpenter gets there.
function drawWorkshopDoorSpill(){
  if(restored<=0)return;
  const d=workshopDoor,x=onHouse(d.x,d.y)+d.w/2,y=d.y+d.h+d.skew*d.w/2;
  const live=1+.04*flicker(5,.7),e=ease(restored);
  // Light leaving the opening and lying on the paving in front of it: textured, stone only.
  const pool=(c,r)=>{
    c.save();c.translate(x-5,y+26);c.scale(1,1.45);
    const g=c.createRadialGradient(0,-14,2,0,0,r);
    g.addColorStop(0,'#ffc880f0');g.addColorStop(.4,'#ffa84e80');g.addColorStop(1,'#ff903c00');
    c.fillStyle=g;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill();c.restore();};
  lightOnBanks('door-soft',x-5,y+26,66,c=>pool(c,44),'soft-light',1*e*live);
  lightOnBanks('door-add',x-5,y+26,66,c=>pool(c,40),'lighter',.24*e*live);
  // Once someone is inside, a longer, fainter wash lies across the paving toward the bridge.
  if(awake<=0)return;
  const wash=(c,r)=>{
    c.save();c.translate(x-12,y+40);c.rotate(.5);c.scale(1.9,.62);
    const g=c.createRadialGradient(0,0,2,0,0,r);
    g.addColorStop(0,'#ffc77890');g.addColorStop(.5,'#ffb05a30');g.addColorStop(1,'#ffb05a00');
    c.fillStyle=g;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill();c.restore();};
  lightOnBanks('door-wash',x-12,y+40,80,c=>wash(c,40),'soft-light',ease(awake)*.7*live);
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
  // The lamp is deeper inside: walls, ceiling and the reveal fall into shade around it, so the
  // light reads as coming from the room and not from the timber.
  const room=ctx.createRadialGradient(d.w*.6,d.h*.62,d.h*.06,d.w*.55,d.h*.58,d.h*.64);
  room.addColorStop(0,'#1a0b0300');room.addColorStop(.5,'#1a0b0340');room.addColorStop(1,'#110703e0');
  ctx.fillStyle=room;ctx.fillRect(0,0,d.w,d.h);
  const jamb=ctx.createLinearGradient(0,0,d.w*.4,0);jamb.addColorStop(0,'#0c0603d0');jamb.addColorStop(1,'#0c060300');
  ctx.fillStyle=jamb;ctx.fillRect(0,0,d.w*.4,d.h);
  const lintel=ctx.createLinearGradient(0,0,0,d.h*.26);lintel.addColorStop(0,'#0c0603c0');lintel.addColorStop(1,'#0c060300');
  ctx.fillStyle=lintel;ctx.fillRect(0,0,d.w,d.h*.26);
  ctx.restore();
  ctx.save();ctx.transform(fold,d.skew*(fold-1),0,1,x0*(1-fold),-d.skew*(fold-1)*x0);
  ctx.drawImage(workshopLayers.banks,0,0,width,height);
  ctx.restore();
  ctx.translate(x0,d.y);ctx.transform(1,d.skew,0,1,0,0);
  ctx.globalAlpha=.5*(1-fold);ctx.fillStyle='#000';ctx.fillRect(0,0,fold*d.w,d.h);
  ctx.globalAlpha=1;line(fold*d.w,0,fold*d.w,d.h,'#2a170d',1.2);
  ctx.restore();
}
function drawBridgeLanterns(){
  const walker=lanternWalker();
  if(crafted()){
    drawWorkshopBridgeLanterns(walker);
    return;
  }
  bridgeLanterns.forEach(x=>{
    const lit=lanternLevel(x,walker);
    rect(x-2,443,4,14,1.5,'#3b2f28');
    if(lit>0){
      ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=lit;
      const glow=ctx.createRadialGradient(x,441,1,x,441,30);
      glow.addColorStop(0,'#ffd07ab0');glow.addColorStop(.35,'#ffb85c40');glow.addColorStop(1,'#ffb85c00');
      circle(x,441,30,glow);ctx.restore();
    }
    circle(x,441,4.6,'#2c2420');circle(x,441,3.4,lit>.5?'#fff1c4':'#7b654f');
  });
}
function drawWorkshopBridgeLanterns(walker){
  const art=workshopArt.lanterns;
  bridgeLampXs().forEach((x,i)=>{
    // A lantern on the Locks' span comes down with it (it is lit only once the span is down: the walkers reach it later).
    const onSpan=level.span&&x>level.span[0]&&x<level.span[1],down=onSpan?spanDown():1,base=bridgeY-15-(1-down)*26;
    if(down<=0)return;
    const lit=lanternLevel(x,walker);
    const ignition=lanternLitAt[i];
    const flare=ignition==null?0:Math.exp(-(elapsed-ignition)*5);
    ctx.save();if(down<1)ctx.globalAlpha=down;
    ctx.translate(x,base);
    ctx.scale(1,.55);
    const shade=ctx.createRadialGradient(0,0,1,0,0,9);
    shade.addColorStop(0,'#160e0db3');shade.addColorStop(1,'#160e0d00');
    circle(0,0,9,shade);
    ctx.restore();
    if(lit>0){
      ctx.save();
      ctx.beginPath();ctx.rect(69,bridgeY-26,345,54);ctx.clip();
      ctx.globalCompositeOperation='screen';
      ctx.globalAlpha=Math.min(1,(lit+.1*flare)*(1+.06*flicker(i+1)));
      ctx.translate(x,base+5);ctx.scale(1.24,.78);
      const pool=ctx.createRadialGradient(0,0,1,0,0,25);
      pool.addColorStop(0,'#ffad39ce');pool.addColorStop(.38,'#ed781380');pool.addColorStop(1,'#e9863000');
      circle(0,0,25,pool);
      ctx.restore();
    }
    if(!imageReady(art)){
      drawLanternHead(x,base-12,lit,1.05);
      return;
    }
    ctx.save();if(down<1)ctx.globalAlpha=down;
    if(lit<1)ctx.drawImage(art,...workshopLanternSprites[0],x-8,base-30,16,31);
    if(lit>0){
      ctx.globalAlpha=lit;
      ctx.drawImage(art,...workshopLanternSprites[1],x-8,base-30,16,31);
      // Keep the bronze cap and foot dark around the hot glass.
      const glass=base-12;
      ctx.globalCompositeOperation='screen';
      const halo=ctx.createRadialGradient(x,glass,1,x,glass,22);
      halo.addColorStop(0,'#ffaf2caa');halo.addColorStop(.4,'#ff870039');halo.addColorStop(1,'#ff790000');
      circle(x,glass,22,halo);
      ctx.translate(x,glass);ctx.scale(.72*(1+.05*flicker(i+1,1.3)),1+.04*flicker(i+1,.8));
      const core=ctx.createRadialGradient(0,0,1,0,0,5.8);
      core.addColorStop(0,'#fffac2');core.addColorStop(.55,'#ffce50');core.addColorStop(1,'#ff950000');
      circle(0,0,5.8,core);
    }
    ctx.restore();
  });
}
// level.lanternRamp: over how many units of the leader's walk a lantern comes up (the Locks' finale lights them more slowly).
const lanternLevel=(x,walker=lanternWalker())=>reducedMotion?1:ramp((walker-x+10)/(level?.lanternRamp??26));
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
  if(crafted()){
    ropeStrand(curveSample(x,y,mx,my,tx,ty),length,false,alpha);
    const angle=Math.atan2(ty-my,tx-mx);ctx.globalAlpha=alpha*.8;
    for(const spread of [-.6,0,.6])line(tx,ty,tx+Math.cos(angle+spread)*3.6,ty+Math.sin(angle+spread)*3.6,'#e9d6ad',1);
    ctx.globalAlpha=1;return;
  }
  ctx.globalAlpha=alpha;ctx.lineCap='round';
  for(const [color,size] of [['#122a34',6],[ropeColor,3.4]]){
    ctx.strokeStyle=color;ctx.lineWidth=size;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(mx,my,tx,ty);ctx.stroke();
  }
  const angle=Math.atan2(ty-my,tx-mx);
  for(const spread of [-.6,0,.6])line(tx,ty,tx+Math.cos(angle+spread)*4.5,ty+Math.sin(angle+spread)*4.5,'#f6e2bb',1.2);
  ctx.globalAlpha=1;
}
// The rope left on a raft takes the load: a quick, decaying vibration along it.
// After the recoil: what is left of a cut rope settles. The piece on the post hangs and
// droops; the piece on the raft trails behind it, sinks and fades.
function drawCutSettle(rope,end){
  const t=Math.max(0,elapsed-rope.cutAt-.4),d=Math.max(1,Math.hypot(rope.stub.x-rope.x,rope.stub.y-rope.y));
  const ux=(rope.stub.x-rope.x)/d,uy=(rope.stub.y-rope.y)/d,droop=4.5*(1-Math.exp(-t*3.2))+(reducedMotion?0:.8*Math.exp(-t*3)*Math.sin(t*9));
  const len=11,tx=rope.x+ux*len,ty=rope.y+uy*len+droop;
  ropeStrand(curveSample(rope.x,rope.y,rope.x+ux*len*.55,rope.y+uy*len*.55+droop*.3,tx,ty),len,false);
  ctx.globalAlpha=.8;for(const spread of [-.6,0,.6])line(tx,ty,tx+Math.cos(Math.atan2(uy,ux)+spread)*3.2,ty+3,'#e9d6ad',1);
  ctx.globalAlpha=1;
  const age=elapsed-rope.cutAt-.42;
  if(!reducedMotion&&age>0&&age<1.3){
    const fade=1-age/1.3,rx=rope.x-end.x,ry=rope.y-end.y,rl=Math.max(1,Math.hypot(rx,ry)),sink=6*(1-Math.exp(-age*2.2)),L=Math.max(4,9-age*4);
    const ex=end.x+rx/rl*L,ey=end.y+ry/rl*L+sink;
    ropeStrand(curveSample(end.x,end.y,end.x+rx/rl*L*.5,end.y+ry/rl*L*.5+sink*.4,ex,ey),L,false,fade);
  }
}
function drawTwang(rope,end,t){
  const dx=end.x-rope.x,dy=end.y-rope.y,d=Math.max(1,Math.hypot(dx,dy)),nx=-dy/d,ny=dx/d;
  const amplitude=9*Math.exp(-t*6)*Math.sin(t*30);
  if(crafted()){
    ropeStrand(u=>{const off=amplitude*Math.sin(Math.PI*u);return {x:rope.x+dx*u+nx*off,y:rope.y+dy*u+ny*off,tx:dx/d,ty:dy/d};},d,true);
    return;
  }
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
    if(k<0||k>1)continue;
    if(effect.kind==='lap'){                                  // a raft seating: water pushed out along its sides
      for(const side of [-1,1])for(let i=0;i<9;i++){
        const x=effect.x-effect.half+effect.half*2*(i+.5)/9,off=26+11*ease(k)+(i%3)*2;
        blobAt(x,bridgeY+side*off,15,6,-Math.PI/2,.3*(1-k)*(.7+.3*Math.sin(i*2.1)));
      }
      continue;
    }
    if(effect.kind==='plip'){                                 // a rope end dropping into the river
      const rr=2+10*ease(k);
      blobAt(effect.x,effect.y,9,5,-Math.PI/2,.35*(1-k)**2);
      ctx.globalAlpha=.4*(1-k)**1.5;ctx.strokeStyle='#d9f4ec';ctx.lineWidth=.8;
      ctx.beginPath();ctx.ellipse(effect.x,effect.y,rr,rr*.5,0,0,Math.PI*2);ctx.stroke();
      continue;
    }
    if(effect.kind!=='ripple')continue;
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
  // The Workshop uses its own reflection sprites below the scenery.
  if(level.dusk||outcome!=='won'||level.payoff!=='workshop')return;
  // Lantern light broken into warm streaks on the water below the bridge.
  const walker=lanternWalker();
  bridgeLanterns.forEach((x,i)=>{
    const lit=lanternLevel(x,walker);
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
// --- Sluice gate (V5.2, level.set 'sluice'; the Locks' since V6.1, see locksHead) ------------------------
// Each arm is a timber leaf made from the rafts' own planks (workshop-raft.webp, toned as the rafts and the
// bridge decks are), strapped and shod with dark iron. It slides out of a slot in the quay wall beneath an
// oak headstock standing on the coping, which carries the iron hand-wheel that winds it (turning with the
// gate) and a small enclosed signal lantern (the bridge lanterns' own unlit sprite) whose light gives the
// state. Only the drawing is new: the leaf covers exactly the collision band (gate.y-8 to gate.y+8, from its
// post to its tip) and the tip's iron shoe spans -9..9 as the old cap did, so the contact water still meets it.
const sluiceSignal={
  Closed:{core:'#ffb59a',glow:'#e8402c'},
  Closing:{core:'#ffd2a0',glow:'#ff7a1e'},   // blinks: the warning before it shuts
  Opening:{core:'#fff3c0',glow:'#f7bd2e'},
  Open:{core:'#e2ffd8',glow:'#3fcf6a'}
};
const sluiceHead={inner:65.5,w:20,top:-21,depth:37,face:6};   // left bank; the right one is mirrored about the gate's x
// The Locks (the same leaves, lanterns and wheels): the winch painted on the right quay stands on the gate's line, so each mechanism is
// split along the coping. At the wall face a jamb (an iron-banded oak post, 5.5 wide) holds the slot the leaf runs out of; just
// upstream of it a headstock block carries the hand-wheel (radius 7) and the signal lantern. Both stand on the coping stones at
// x 44-60 and 420-436 (y 245-317 with the gate at 305), clear of the river and of the winch (x 426 and beyond, y 278-330).
// The leaves are clipped at the wall (gate.shore); the 22 units of each that run on into the wall when it is shut are never seen.
const locksHead={w:16,top:-60,depth:31,face:5,jamb:{w:5.5,top:-29,bottom:12},wheel:{dy:-36,r:7}};
const leafHidden=()=>level.set==='locks'?Math.max(0,level.gate.shore[0]-(level.gate.x-reachOf())):0;
const sluiceLeafArt={},sluiceHeadArt={};
function sluiceLeafSprite(){
  const S=3,L=reachOf(),H=18,top=6.5;   // rows 1..17 are the leaf: its top 1..6.5, its downstream face 6.5..17
  if(sluiceLeafArt[L])return sluiceLeafArt[L];
  const art=workshopArt.raft;
  if(!imageReady(art))return null;
  const c=document.createElement('canvas');c.width=Math.ceil(L*S);c.height=H*S;
  const g=c.getContext('2d');g.imageSmoothingQuality='high';g.scale(S,S);
  g.drawImage(art,420,270,1330,88,0,1,L,top-1);          // one plank seen from above
  g.drawImage(art,420,168,1330,192,0,top,L,17-top);      // two planks and their seam, facing downstream
  g.globalCompositeOperation='source-atop';
  g.fillStyle=toneTint[level.tone||'dusk'];g.fillRect(0,0,L,H);
  g.fillStyle='rgba(255,224,176,.1)';g.fillRect(0,1,L,top-1);
  const face=g.createLinearGradient(0,top,0,17);
  face.addColorStop(0,'rgba(18,11,8,.5)');face.addColorStop(.6,'rgba(10,12,14,.6)');face.addColorStop(1,'rgba(4,18,22,.78)');
  g.fillStyle=face;g.fillRect(0,top,L,17-top);
  g.globalCompositeOperation='source-over';
  g.fillStyle='rgba(236,204,150,.4)';g.fillRect(0,1,L,.45);              // upstream arris
  g.fillStyle='rgba(236,204,150,.3)';g.fillRect(0,top-.4,L,.4);          // the edge between top and face
  g.fillStyle='rgba(8,6,5,.5)';g.fillRect(0,top,L,.5);
  // The iron rack the hand-wheel's pinion drives, along the top's middle.
  g.fillStyle='rgba(10,8,7,.55)';g.fillRect(2,3.15,L-8,1.5);
  g.fillStyle='#3b342f';g.fillRect(2,2.9,L-8,1.3);
  for(let x=3;x<L-7;x+=1.6){g.fillStyle='rgba(176,156,126,.5)';g.fillRect(x,2.95,.55,.5);}
  // Iron straps over the top and down the face, riveted; they slide with the leaf.
  for(let d=12;d<L-6;d+=36){                              // every 36 from the tip (four on the Sluice's 140)
    const x=L-d;
    g.fillStyle='#37302b';g.fillRect(x-1.8,1,3.6,top-1);
    g.fillStyle='#211d1b';g.fillRect(x-1.8,top,3.6,17-top);
    g.fillStyle='rgba(196,172,134,.38)';g.fillRect(x-1.8,1,.45,16);
    g.fillStyle='rgba(0,0,0,.4)';g.fillRect(x+1.35,1,.45,16);
    for(const y of [3.6,9.6,14.2]){
      g.fillStyle='#16130f';g.beginPath();g.arc(x+.15,y+.2,.78,0,Math.PI*2);g.fill();
      g.fillStyle='#857360';g.beginPath();g.arc(x,y,.62,0,Math.PI*2);g.fill();
    }
  }
  // The leading edge: an iron shoe, its top lit like the timber's.
  const shoe=g.createLinearGradient(L-4.4,0,L,0);
  shoe.addColorStop(0,'#26211e');shoe.addColorStop(.45,'#4a4039');shoe.addColorStop(1,'#1c1816');
  g.fillStyle=shoe;g.beginPath();g.roundRect(L-4.4,0,4.4,18,1);g.fill();
  g.fillStyle='#625548';g.beginPath();g.roundRect(L-4.4,0,4.4,top,1);g.fill();
  g.fillStyle='rgba(222,196,152,.45)';g.fillRect(L-4.2,.2,3.9,.45);
  g.fillStyle='rgba(0,0,0,.45)';g.fillRect(L-4.4,top,4.4,.5);
  for(const y of [3.2,10,14.6]){
    g.fillStyle='#15120f';g.beginPath();g.arc(L-2.05,y+.2,.8,0,Math.PI*2);g.fill();
    g.fillStyle='#93806a';g.beginPath();g.arc(L-2.2,y,.62,0,Math.PI*2);g.fill();
  }
  return sluiceLeafArt[L]={canvas:c,L,H};
}
// The headstock: two planks laid along the river's edge on squared sills, bound by iron, seen from above
// with its downstream face below it. (The Locks' blocks and jambs are cut the same way at their own sizes.)
function sluiceHeadSprite({w,depth,face}=sluiceHead){
  const key=w+'|'+depth+'|'+face;
  if(sluiceHeadArt[key])return sluiceHeadArt[key];
  const art=workshopArt.raft;
  if(!imageReady(art))return null;
  const S=3,H=depth+face;
  const c=document.createElement('canvas');c.width=Math.ceil(w*S);c.height=Math.ceil(H*S);
  const g=c.getContext('2d');g.imageSmoothingQuality='high';g.scale(S,S);
  g.save();g.translate(w,0);g.rotate(Math.PI/2);
  g.drawImage(art,1000,168,700,192,0,0,depth,w);       // planks running along the bank
  g.restore();
  g.drawImage(art,1000,372,330,92,0,depth,w,face);     // the sills' ends, facing downstream
  g.globalCompositeOperation='source-atop';
  g.fillStyle=toneTint[level.tone||'dusk'];g.fillRect(0,0,w,H);
  const shade=g.createLinearGradient(0,depth,0,H);shade.addColorStop(0,'rgba(14,9,7,.5)');shade.addColorStop(1,'rgba(6,12,14,.66)');
  g.fillStyle=shade;g.fillRect(0,depth,w,face);
  g.globalCompositeOperation='source-over';
  g.fillStyle='rgba(236,204,150,.34)';g.fillRect(0,depth-.45,w,.45);
  g.fillStyle='rgba(8,6,5,.5)';g.fillRect(0,depth,w,.5);
  // Iron bands across both ends, wrapping the face, and a riveted plate where the spindle goes down.
  for(const y of [3.2,depth-5.2]){
    g.fillStyle='#2c2724';g.fillRect(0,y,w,2.8);
    g.fillStyle='rgba(196,172,134,.34)';g.fillRect(0,y,w,.45);
    for(const x of [2.2,w-2.2]){g.fillStyle='#8a7764';g.beginPath();g.arc(x,y+1.4,.6,0,Math.PI*2);g.fill();}
  }
  g.fillStyle='#211d1b';g.fillRect(w-3,depth,2.4,face);g.fillRect(.6,depth,2.4,face);
  // Weathered edges: darker toward the sides, a lit upstream arris.
  for(const [x0,x1] of [[0,2.2],[w,w-2.2]]){
    const edge=g.createLinearGradient(x0,0,x1,0);edge.addColorStop(0,'rgba(10,7,5,.5)');edge.addColorStop(1,'rgba(10,7,5,0)');
    g.fillStyle=edge;g.fillRect(Math.min(x0,x1),0,2.2,depth);
  }
  g.fillStyle='rgba(236,204,150,.38)';g.fillRect(.4,0,w-.8,.45);
  return sluiceHeadArt[key]={canvas:c,w,H};
}
function drawSluiceLeaf(side,span){
  if(span-leafHidden()<.3)return;
  const gate=level.gate,L=reachOf(),post=gate.x+side*L,tip=post-side*span,y0=gate.y-9,sp=sluiceLeafSprite();
  ctx.save();
  ctx.beginPath();
  if(side<0)ctx.rect(post,y0-4,span+8,32);else ctx.rect(tip-8,y0-4,span+8,32);
  ctx.clip();
  if(level.set==='locks'){const [l,r]=gate.shore;ctx.beginPath();ctx.rect(l,y0-4,r-l,32);ctx.clip();}   // out of the wall's slot
  const left=Math.min(post,tip);
  // Its shade on the water downstream.
  const shade=ctx.createLinearGradient(0,gate.y+6,0,gate.y+17);
  shade.addColorStop(0,'rgba(2,12,16,.55)');shade.addColorStop(1,'rgba(2,12,16,0)');
  ctx.fillStyle=shade;ctx.fillRect(left,gate.y+6,span,11);
  ctx.translate(tip,0);ctx.scale(-side,1);
  if(sp)ctx.drawImage(sp.canvas,-L,y0,L,sp.H);
  else{rect(-L,y0+1,L,16,2,'#5b4130');rect(-4.4,y0,4.4,18,1,'#2c2623');}
  // Water lapping along the foot of the face.
  if(!reducedMotion){
    ctx.globalAlpha=.22+.08*Math.sin(elapsed*1.7+side);ctx.strokeStyle=contactTeal;ctx.lineWidth=.8;
    ctx.setLineDash([9,7]);ctx.lineDashOffset=elapsed*5*side;
    ctx.beginPath();ctx.moveTo(-L,gate.y+8.4);ctx.lineTo(-5,gate.y+8.4);ctx.stroke();
    ctx.setLineDash([]);ctx.globalAlpha=1;
  }
  ctx.restore();
}
// The iron hand-wheel on the headstock, seen from above (squashed by the view): it turns as the leaf moves.
function drawSluiceWheel(x,y,turn,r=8.8){
  const squash=.78;
  ctx.save();ctx.translate(x,y);
  ctx.fillStyle='rgba(4,8,10,.38)';ctx.beginPath();ctx.ellipse(1.1,1.9,r+.6,(r+.6)*squash,0,0,Math.PI*2);ctx.fill();
  ctx.scale(1,squash);
  for(let i=0;i<4;i++){
    const a=turn+i*Math.PI/2,cx=Math.cos(a),sy=Math.sin(a);
    line(cx*1.8,sy*1.8,cx*(r-.6),sy*(r-.6),'#1a1716',2.2);
    line(cx*1.8,sy*1.8,cx*(r-.6),sy*(r-.6),'#6a5b4d',.8);
  }
  ctx.lineWidth=2.6;ctx.strokeStyle='#1c1917';ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();
  ctx.lineWidth=1.2;ctx.strokeStyle='#4f443b';ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();
  ctx.lineWidth=.6;ctx.strokeStyle='#a48f74';ctx.beginPath();ctx.arc(0,0,r+.2,Math.PI*1.05,Math.PI*1.6);ctx.stroke();
  circle(0,0,2.5,'#1b1816');circle(0,0,1.7,'#5a4c3f');circle(-.4,-.5,.6,brass.light);
  const hx=Math.cos(turn)*r,hy=Math.sin(turn)*r;   // the turning handle, a worn wooden knob
  circle(hx,hy,1.7,'#1b1512');circle(hx,hy,1.25,'#7c5a3c');circle(hx-.35,hy-.4,.45,'#c49a6c');
  ctx.restore();
}
// The signal lantern standing on the headstock: dark bronze and glass, lit from inside in the state's colour.
const sluiceLanternSize={w:13,h:25};
function drawSluiceLantern(x,foot,label,warm,key){
  const art=workshopArt.lanterns,{w,h}=sluiceLanternSize,top=foot-h,sprite=workshopLanternSprites;
  // Glass, in the sprite's own proportions (x 30..150 of 175, y 150..270 of 337).
  const gx=x-w/2+w*30/175,gy=top+h*150/337,gw=w*120/175,gh=h*120/337,cx=gx+gw*.42,cy=gy+gh*.55;
  ctx.fillStyle='rgba(4,8,10,.42)';ctx.beginPath();ctx.ellipse(x+1,foot-.4,w*.5,1.7,0,0,Math.PI*2);ctx.fill();
  if(!imageReady(art)){drawLanternHead(x,foot-8,warm,.9);return;}
  ctx.drawImage(art,...sprite[0],x-w/2,top,w,h);
  const signal=sluiceSignal[label]??sluiceSignal.Closed;
  const beat=.5+.5*Math.cos(elapsed*Math.PI*2*1.6),pulse=label==='Closing'&&!reducedMotion?.12+.88*beat*beat:1;
  const live=(1+.05*flicker(key+3,1.2))*pulse*(1-warm);
  if(live>0){
    ctx.save();
    ctx.beginPath();ctx.rect(gx,gy,gw,gh);ctx.clip();
    ctx.globalAlpha=Math.min(1,live);
    const inside=ctx.createRadialGradient(cx,cy,.4,cx,cy,gh*.9);
    inside.addColorStop(0,signal.core);inside.addColorStop(.35,signal.glow);inside.addColorStop(1,signal.glow+'a0');
    ctx.fillStyle=inside;ctx.fillRect(gx,gy,gw,gh);
    ctx.globalAlpha=Math.min(1,live)*.55;ctx.drawImage(art,...sprite[0],x-w/2,top,w,h);   // the glazing bars stay in front
    ctx.restore();
    ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=.6*Math.min(1,live);
    const halo=ctx.createRadialGradient(cx,cy,1,cx,cy,14);
    halo.addColorStop(0,signal.glow+'b0');halo.addColorStop(.45,signal.glow+'34');halo.addColorStop(1,signal.glow+'00');
    circle(cx,cy,14,halo);
    ctx.globalAlpha=.2*Math.min(1,live);ctx.fillStyle=signal.glow;   // a little of it on the headstock below
    ctx.beginPath();ctx.ellipse(x,foot+2.5,7,2.6,0,0,Math.PI*2);ctx.fill();
    ctx.restore();
  }
  if(warm>0){   // restored: the lantern burns warm, like the bridge lanterns
    ctx.save();ctx.globalAlpha=warm;
    ctx.drawImage(art,...sprite[1],x-w/2,top,w,h);
    ctx.globalCompositeOperation='screen';ctx.globalAlpha=warm*(.8+.06*flicker(key+5,1.3));
    const halo=ctx.createRadialGradient(cx,cy,1,cx,cy,15);
    halo.addColorStop(0,'#ffaf2c9a');halo.addColorStop(.4,'#ff870030');halo.addColorStop(1,'#ff790000');
    circle(cx,cy,15,halo);
    ctx.restore();
  }
}
function drawSluiceHead(side,opening,label,warm){
  const gate=level.gate,{inner,w,top,depth,face}=sluiceHead;
  const near=side<0?inner:2*gate.x-inner,x0=side<0?near-w:near,y0=gate.y+top,sp=sluiceHeadSprite();
  // Cast on the coping and the water's edge, down and away from the lamp on the left bank.
  ctx.save();
  const scale=canvas.width/width;
  ctx.shadowColor='rgba(2,10,14,.55)';ctx.shadowBlur=5*scale;ctx.shadowOffsetX=1.5*scale;ctx.shadowOffsetY=3.5*scale;
  if(sp)ctx.drawImage(sp.canvas,x0,y0,w,sp.H);else rect(x0,y0,w,depth+face,2,'#4d3a2c');
  ctx.restore();
  // The slot the leaf runs through: a dark gap in the headstock's river-side edge.
  const slot=ctx.createLinearGradient(near-side*3,0,near,0);
  slot.addColorStop(0,'rgba(6,8,9,0)');slot.addColorStop(1,'rgba(6,8,9,.7)');
  ctx.fillStyle=slot;ctx.fillRect(Math.min(near,near-side*3),gate.y-8,3,16);
  const cx=x0+w/2;
  drawSluiceWheel(cx,gate.y+2.5,side*opening*Math.PI*2.6-side*.7);
  drawSluiceLantern(cx,y0+4.6,label,warm,side<0?1:2);
}
// How far the Sluice's leaves are drawn open: the cycle's, except that on a win the gate winds fully open and
// stays open (the sluice is working again). Its contact water follows this too (gateContactState).
function sluiceOpening(){
  const {opening}=gateState();
  return outcome==='won'?Math.max(opening,reducedMotion?1:ramp(crossed*2.5)):opening;
}
// The Locks' mechanism on one bank (see locksHead): the jamb at the wall face with the leaf's slot, then the headstock block just
// upstream of it on the coping, with its hand-wheel and its lantern. Mirrored on the right bank.
function drawLocksHead(side,opening,label,warm){
  const gate=level.gate,{w,top,depth,face,jamb,wheel}=locksHead,inner=gate.shore[side<0?0:1];
  const x0=side<0?inner-w:inner,jx=side<0?inner-jamb.w:inner,y0=gate.y+top;
  const post={w:jamb.w,depth:jamb.bottom-jamb.top-face,face};
  const block=sluiceHeadSprite({w,depth,face}),stile=sluiceHeadSprite(post);
  ctx.save();
  const scale=canvas.width/width;
  ctx.shadowColor='rgba(2,10,14,.55)';ctx.shadowBlur=5*scale;ctx.shadowOffsetX=1.5*scale;ctx.shadowOffsetY=3.5*scale;
  if(stile)ctx.drawImage(stile.canvas,jx,gate.y+jamb.top,jamb.w,stile.H);else rect(jx,gate.y+jamb.top,jamb.w,jamb.bottom-jamb.top,1.5,'#4d3a2c');
  if(block)ctx.drawImage(block.canvas,x0,y0,w,block.H);else rect(x0,y0,w,depth+face,2,'#4d3a2c');
  ctx.restore();
  const slot=ctx.createLinearGradient(inner-side*3,0,inner,0);
  slot.addColorStop(0,'rgba(6,8,9,0)');slot.addColorStop(1,'rgba(6,8,9,.7)');
  ctx.fillStyle=slot;ctx.fillRect(Math.min(inner,inner-side*3),gate.y-8,3,16);
  const cx=x0+w/2;
  drawSluiceWheel(cx,gate.y+wheel.dy,side*opening*Math.PI*2.6-side*.7,wheel.r);
  drawSluiceLantern(cx,y0+4.6,label,warm,side<0?1:2);
}
function drawSluiceGate(){
  const won=outcome==='won',opening=sluiceOpening();
  const label=won?'Open':gateState().label,span=gateArmHalfWidth(opening)*2,warm=won?restored:0;
  for(const side of [-1,1])drawSluiceLeaf(side,span);
  for(const side of [-1,1])(level.set==='locks'?drawLocksHead:drawSluiceHead)(side,opening,label,warm);
}
function drawSluice(){
  if(leafGate())drawSluiceGate();
}
function drawLandmark(){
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
  if(crafted())drawPost(rope.x,rope.y);
  else{
  circle(rope.x+1,rope.y+2,9,'#141e22b8');
  circle(rope.x,rope.y,7,'#403a34');circle(rope.x-1,rope.y-1,5.3,'#bb966a');
  circle(rope.x-1,rope.y-1,2.8,'#3f3730');circle(rope.x-2,rope.y-3,1.1,'#f0d3a6');
  }
  if(rope.cut&&rope.cutPoint&&!reducedMotion&&elapsed-rope.cutAt<.5)return drawRecoil(rope);
  if(rope.cut&&crafted())return drawCutSettle(rope,end);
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
      if(crafted()){
        ropeStrand(curveSample(rope.x,rope.y,bend.x,bend.y,end.x,end.y),Math.hypot(end.x-rope.x,end.y-rope.y)*1.1,false);
        ropeEnd(end);return;
      }
      for(const [color,size] of [['#122a34',7],[ropeColor,4]]){
        ctx.strokeStyle=color;ctx.lineWidth=size;ctx.beginPath();
        ctx.moveTo(rope.x,rope.y);ctx.quadraticCurveTo(bend.x,bend.y,end.x,end.y);ctx.stroke();
      }
      ropeEnd(end);
      return;
    }
  }
  const twang=level.polished&&rope.working&&rope.loadAt!=null&&!reducedMotion?elapsed-rope.loadAt:1;
  if(twang<.6){
    drawTwang(rope,end,twang);
    ropeEnd(end);
    return;
  }
  if(crafted()){
    ropeStrand(lineSample(rope.x,rope.y,end.x,end.y),Math.hypot(end.x-rope.x,end.y-rope.y),true);
    ropeEnd(end);return;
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
  ropeEnd(end);
}
// Until a board's walker sprite has loaded, a small drawn figure crosses in its place. (The Locks' finale draws only its
// four sprite walkers, see drawParade; since V6.2 no board draws more than this one stand-in.)
function drawVillager(){
  const x=mix(70,level.walkTo??420,ease(crossed)),y=471+Math.sin(crossed*38)*2;
  if(x<40)return;
  circle(x,y+7,10,'#694534');rect(x-7,y-6,14,19,5,'#deaf63');
  circle(x,y-8,7,'#f0bc8b');rect(x-8,y-14,16,5,2,'#714c46');
  rect(x+5,y+4,10,8,2,'#a95246');
}
// --- Workshop carpenter ------------------------------------------------------------
// A walking carpenter from art/workshop/workshop-carpenter.webp (made locally by
// scripts/make-carpenter-sprites.py): 12 frames per row, row 0 walking east along the
// deck, row 1 walking away up the quay. The frame follows the distance walked, so the
// feet do not slide. He crosses the bridge, climbs the quay past the bench and steps into
// the lit doorway; the result panel waits for him. Reduced motion skips the walk.
const carpenterArt=document.createElement('img');
carpenterArt.src='./art/workshop/workshop-carpenter.webp?v=v22';
// The Bakery's baker: the same procedural sprite architecture, own palette (make-carpenter-sprites.py, VARIANT=baker).
const bakerArt=document.createElement('img');
bakerArt.src='./art/bakery/bakery-baker.webp?v=v31';
// The Mill's miller: the same sprite architecture again (make-carpenter-sprites.py, VARIANT=miller).
const millerArt=document.createElement('img');
millerArt.src='./art/mill/mill-miller.webp?v=v1';
const keeperArt=document.createElement('img');
keeperArt.src='./art/sluice/sluice-keeper.webp?v=v1';   // the sluice keeper (make-carpenter-sprites.py, VARIANT=keeper)
const walkerArt=()=>level?.walker==='keeper'?keeperArt:level?.walker==='miller'?millerArt:level?.walker==='baker'?bakerArt:carpenterArt;
// Each level with an entrance supplies its own route (level.route); the Workshop's is the default.
const workshopRoute=[[62,484],[428,484],[424,462],[420,420],[421,392],[432,379],[443,372]];
let carpenterPath=workshopRoute,carpenterLengths,carpenterBridge,carpenterQuay,carpenterQuayPace=85;
function setCarpenterRoute(){
  carpenterPath=(typeof level!=='undefined'&&level?.route)||workshopRoute;
  carpenterQuayPace=(typeof level!=='undefined'&&level?.quayPace)||85;
  carpenterLengths=carpenterPath.slice(1).map((p,i)=>Math.hypot(p[0]-carpenterPath[i][0],p[1]-carpenterPath[i][1]));
  carpenterBridge=carpenterLengths[0];
  carpenterQuay=carpenterLengths.slice(1).reduce((a,b)=>a+b,0);
  carpenterScale=(typeof level!=='undefined'&&level?.walkerScale)||.73;
  carpenterCycle=67.5*1.35*carpenterScale/.73;      // a longer figure takes a longer stride
}
// The figure is 1.35x its earlier size (about 55% of the doorway's height became about 79% at
// the entrance), so one stride is 1.35x longer too: the feet still land where they plant.
// carpenterCell is in design units; the atlas holds carpenterRes pixels per unit.
let carpenterScale=.73, carpenterCycle=67.5*1.35;
const carpenterRes=2;
const carpenterFrames=12, carpenterCell=[72,96], carpenterBridgePace=100;
setCarpenterRoute();
function walkCarpenterBridge(dt){
  const s=crossed*carpenterBridge,pace=carpenterBridgePace*Math.min(1,.4+s/24);
  return Math.min(1,crossed+dt*pace/carpenterBridge);
}
function walkCarpenterQuay(dt){
  return Math.min(1,entered+dt*carpenterQuayPace/carpenterQuay);
}
function carpenterAt(distance){
  let i=0,rest=Math.max(0,distance);
  while(i<carpenterLengths.length-1&&rest>carpenterLengths[i]){rest-=carpenterLengths[i];i++;}
  const u=Math.min(1,rest/carpenterLengths[i]),a=carpenterPath[i],b=carpenterPath[i+1];
  return {x:mix(a[0],b[0],u),y:mix(a[1],b[1],u)};
}
const carpenterLayer=document.createElement('canvas');
carpenterLayer.width=carpenterCell[0]*carpenterRes;carpenterLayer.height=carpenterCell[1]*carpenterRes;
const carpenterPaint=carpenterLayer.getContext('2d');
function paintCarpenter(row,frame,warm,fromRight,dark,art=walkerArt()){
  const [w,h]=carpenterCell,c=carpenterPaint;
  c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='source-over';c.clearRect(0,0,w*carpenterRes,h*carpenterRes);
  c.setTransform(carpenterRes,0,0,carpenterRes,0,0);
  c.drawImage(art,frame*w*carpenterRes,row*h*carpenterRes,w*carpenterRes,h*carpenterRes,0,0,w,h);
  c.globalCompositeOperation='source-atop';
  if(warm>.01){
    const glow=c.createLinearGradient(fromRight?w:0,0,fromRight?0:w,0);
    glow.addColorStop(0,'rgba(255,178,88,'+.46*warm+')');glow.addColorStop(1,'rgba(255,150,70,'+.12*warm+')');
    c.fillStyle=glow;c.fillRect(0,0,w,h);
  }
  if(dark>.01){c.fillStyle='rgba(18,9,4,'+dark+')';c.fillRect(0,0,w,h);}
  c.globalCompositeOperation='source-over';
}
// Warm light on him from each lit bridge lantern and from the open doorway.
function carpenterLight(x,y){
  let warm=0,side=0;
  const walker=lanternWalker();
  const add=(lx,ly,radius,level)=>{
    const near=Math.max(0,1-Math.hypot(x-lx,(y-ly)*.8)/radius)**1.5*level;
    warm+=near;side+=(lx-x)*near;
  };
  bridgeLampXs().forEach(lx=>add(lx,448,70,lanternLevel(lx,walker)));
  add(...(level.doorSpot??[447,378]),78,ease(level.parade?locksDoorOpen():restored));
  return {warm:Math.min(1,warm),side};
}
// Footsteps follow the walking animation: the sprite plants a foot at frames 3 and 9 of its
// twelve, so a step lands every half cycle of distance walked. Wood on the bridge, stone on
// the quay, and the door opens as he reaches it. Quiet, and a little quieter at the door.
function carpenterSteps(){
  if(reducedMotion||entered>=1)return;
  const total=carpenterBridge+carpenterQuay,s=crossed*carpenterBridge+(crossed>=1?entered*carpenterQuay:0);
  const {x}=carpenterAt(s),n=Math.floor((s/carpenterCycle-.25)*2);
  while(stepSeen<n){
    stepSeen++;
    if(s<3)continue;
    fx('step',s<carpenterBridge?'wood':'stone',stepSeen&1,Math.min(1,s/20)*(total-s<14?.6:1),panOf(x)*.7);
  }
  if(!doorHeard&&total-s<=38){doorHeard=true;fx('door',.4);}
}
function drawCarpenter(){
  if(entered>=1)return;
  const total=carpenterBridge+carpenterQuay;
  const s=crossed*carpenterBridge+(crossed>=1?entered*carpenterQuay:0);
  const {x,y}=carpenterAt(s);
  const frame=Math.floor(s/carpenterCycle*carpenterFrames)%carpenterFrames,phase=s/carpenterCycle*Math.PI*2;
  const k=carpenterScale*(1-.1*Math.max(0,Math.min(1,(484-y)/112)));
  const door=Math.max(0,Math.min(1,(total-s)/14));          // 1 until the last steps into the doorway
  const alpha=Math.min(1,s/12)*(door<1?ease(door):1),dark=door<1?(1-door)*.65:0;
  const {warm,side}=carpenterLight(x,y);
  // Ground contact: a soft shadow under the feet that leans away from the nearest light.
  const turn=ramp((s-(carpenterBridge-5))/16);
  const lean=warm>.02?-Math.sign(side)*Math.min(4,Math.abs(side)*.08):1.2;
  const spread=(6+4*(1-turn)*Math.abs(Math.sin(phase)))*k/.46;
  ctx.save();
  ctx.globalAlpha=.42*alpha;
  ctx.translate(x+lean,y+.6);ctx.scale(spread,2.6*k/.46);
  const pool=ctx.createRadialGradient(0,0,0,0,0,1);
  pool.addColorStop(0,'#04101a');pool.addColorStop(.6,'#04101acc');pool.addColorStop(1,'#04101a00');
  circle(0,0,1,pool);
  ctx.restore();
  ctx.save();
  ctx.imageSmoothingQuality='high';
  const [w,h]=carpenterCell;
  for(const [row,part] of [[0,1-turn],[1,turn]]){
    if(part<=0.001)continue;
    ctx.globalAlpha=alpha*part;
    paintCarpenter(row,frame,warm,side<0,dark);
    ctx.drawImage(carpenterLayer,x-w/2*k,y-88*k,w*k,h*k);
  }
  ctx.restore();
}
// --- Locks: the finale (level.parade) -------------------------------------------------------------
// The chapter ends with the four people the crossings brought back, in their own sprites (make-carpenter-sprites.py): the keeper
// leads, and the carpenter, the baker and the miller follow at uneven gaps along one route (level.parade.route): in from beyond the
// left quay, over the landing, lock A, the span, lock B and the right landing, then onto the right quay and in at the lock-keeper's
// door. Each keeps to a lane across the deck that closes as they leave it. As on the other boards the frame follows the distance
// walked (the feet plant), each casts a soft shadow that leans from the nearest light, and each step sounds on wood or stone.
// The lanterns light as the keeper reaches them, the door swings in as he comes to it and stays open, the walkers fade into the
// lit doorway one by one, and once he is in the shuttered windows warm one after another. The card waits for all of it.
const paradeArt={keeper:keeperArt,carpenter:carpenterArt,baker:bakerArt,miller:millerArt};
const paradePlans=new Map();
function paradePlan(){
  const p=level.parade;
  if(!paradePlans.has(p)){
    const lengths=p.route.slice(1).map((q,i)=>Math.hypot(q[0]-p.route[i][0],q[1]-p.route[i][1]));
    const total=lengths.reduce((a,b)=>a+b,0);
    paradePlans.set(p,{lengths,total,deck:lengths[0],end:total+Math.max(...p.walkers.map(w=>w.gap))});
  }
  return paradePlans.get(p);
}
// How far the lead walker has to go for the last one to be in (0 on boards without a parade).
const paradeEnd=()=>level?.parade?paradePlan().end:0;
function paradePoint(s){
  const {route}=level.parade,{lengths}=paradePlan();
  let i=0,rest=Math.max(0,s);
  while(i<lengths.length-1&&rest>lengths[i]){rest-=lengths[i];i++;}
  const u=Math.min(1,rest/lengths[i]),a=route[i],b=route[i+1];
  return {x:mix(a[0],b[0],u),y:mix(a[1],b[1],u)};
}
// The keeper's place along the deck: each lantern lights as he reaches it.
const paradeLead=()=>paradePoint(parade).x;
// A longer figure takes a longer stride (as carpenterCycle).
const walkerCycle=scale=>67.5*1.35*scale/.73;
// One walker, or null when not yet in sight of the route's start or already indoors.
function paradeWalker(walker){
  const {total,deck}=paradePlan(),s=parade-walker.gap;
  if(s<=0||s>=total-1e-6)return null;
  const {x,y}=paradePoint(s);
  return {s,x,y:y+walker.lane*(1-ramp((s-(deck-40))/40))};
}
// The door follows the keeper: it swings in over his last steps to it, and stays open for the others.
function locksDoorOpen(){
  if(outcome!=='won'||!level.parade)return 0;
  if(reducedMotion)return 1;
  return ramp((parade-(paradePlan().total-40))/24);
}
// The finale's clock: the gate's lanterns turn to candlelight once the crossing is down (as on the Sluice), the walkers come
// on at one pace, the house wakes once the keeper is in, and the card follows the last walker in and the lit windows.
function advanceParade(dt){
  const plan=paradePlan();
  if(crossed===1)restored=Math.min(1,restored+dt*1.4);
  parade=Math.min(plan.end,parade+dt*level.parade.pace);
  entered=level.parade.walkers.filter(walker=>parade-walker.gap>=plan.total-1e-6).length/level.parade.walkers.length;
  paradeFootsteps();
  if(!doorHeard&&plan.total-parade<=38){doorHeard=true;fx('door',.45);}
  if(parade>=plan.total){
    awake=Math.min(1,awake+dt/2.6);
    if(!reopened){reopened=true;fx('reopen');}
    if(awake>=.35&&!cueHeard){cueHeard=true;fx('restored');}
  }
  if(!paradeDone&&parade>=plan.end&&awake>=1&&restored>=1){
    paradeDone=true;
    if(level.payoffHold&&!reducedMotion)payoffWait=level.payoffHold;else presentPayoffResult();
  }else if(payoffWait>0){
    payoffWait-=dt;
    if(payoffWait<=0){payoffWait=0;presentPayoffResult();}
  }
}
// Footsteps for each walker on the board: the sprite plants a foot at frames 3 and 9 of twelve, so a step lands every half
// stride. Wood on the deck, stone on the quays, the keeper's a little louder and every step quieter at the door.
function paradeFootsteps(){
  if(reducedMotion)return;
  const {total}=paradePlan();
  level.parade.walkers.forEach((walker,i)=>{
    const s=Math.min(total,parade-walker.gap);
    if(s<=0)return;
    const n=Math.floor((s/walkerCycle(walker.scale)-.25)*2);
    paradeSeen[i]??=-1;
    while(paradeSeen[i]<n){
      paradeSeen[i]++;
      const {x}=paradePoint(s);
      if(x<-4||s>=total)continue;                                  // still off the board, or indoors
      const deck=x>=pierStartOf()&&x<=width-pierStartOf();
      fx('step',deck?'wood':'stone',paradeSeen[i]&1,(i?.55:.8)*(total-s<14?.6:1),panOf(x)*.7);
    }
  });
}
function drawParade(){
  const {total}=paradePlan(),[w,h]=carpenterCell;
  const walkers=level.parade.walkers.map(walker=>({walker,at:paradeWalker(walker)}))
    .filter(({walker,at})=>at&&imageReady(paradeArt[walker.art]))
    .sort((a,b)=>a.at.y-b.at.y);                                    // the one further up the deck behind
  for(const {walker,at:{s,x,y}} of walkers){
    const cycle=walkerCycle(walker.scale);
    const frame=Math.floor(s/cycle*carpenterFrames)%carpenterFrames,phase=s/cycle*Math.PI*2;
    const k=walker.scale*(1-.1*Math.max(0,Math.min(1,(484-y)/112)));
    const door=Math.max(0,Math.min(1,(total-s)/14));               // 1 until the last steps into the doorway
    const alpha=door<1?ease(door):1,dark=door<1?(1-door)*.65:0;
    const {warm,side}=carpenterLight(x,y);
    // Ground contact: a soft shadow under the feet that leans away from the nearest light.
    const lean=warm>.02?-Math.sign(side)*Math.min(4,Math.abs(side)*.08):1.2;
    const spread=(6+4*Math.abs(Math.sin(phase)))*k/.46;
    ctx.save();
    ctx.globalAlpha=.42*alpha;
    ctx.translate(x+lean,y+.6);ctx.scale(spread,2.6*k/.46);
    const pool=ctx.createRadialGradient(0,0,0,0,0,1);
    pool.addColorStop(0,'#04101a');pool.addColorStop(.6,'#04101acc');pool.addColorStop(1,'#04101a00');
    circle(0,0,1,pool);
    ctx.restore();
    ctx.save();
    ctx.imageSmoothingQuality='high';ctx.globalAlpha=alpha;
    paintCarpenter(0,frame,warm,side<0,dark,paradeArt[walker.art]);
    ctx.drawImage(carpenterLayer,x-w/2*k,y-88*k,w*k,h*k);
    ctx.restore();
  }
}
// Every frame starts from the same drawing state, whatever the last frame, or the last board, left behind (a board that never sets
// lineCap used to draw with whatever the board before it had last used). Round caps are what the Opening, Workshop, Bakery and
// Mill frames end with, so their frames are unchanged; the Sluice now always looks as it did when reached from the Mill.
function resetDrawingState(){
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.filter='none';
  ctx.shadowColor='rgba(0,0,0,0)';ctx.shadowBlur=0;ctx.shadowOffsetX=0;ctx.shadowOffsetY=0;
  ctx.lineCap='round';ctx.lineJoin='miter';ctx.miterLimit=10;ctx.setLineDash([]);ctx.lineDashOffset=0;
}
// Dense screens: the canvas backing store follows the screen (up to 2x the 480x600 board) so
// vector drawing and the high-resolution painted art stay sharp. Every coordinate in the game
// stays in board units (the transform does the scaling), so puzzle geometry and pointer
// positions are untouched. Small low-resolution art is simply drawn smaller, not enlarged.
let frameCount=0;
function fitCanvas(){
  const css=canvas.getBoundingClientRect?.().width;
  if(!css)return;
  const target=Math.max(1,Math.min(2,css*(globalThis.devicePixelRatio||1)/width));
  const w=Math.round(width*target),h=Math.round(height*target);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
}
function draw(){
  if(frameCount++%30===0)fitCanvas();
  ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
  resetDrawingState();
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  drawWorld();drawMoorings();drawLandmark();drawSluice();
  rafts.forEach(drawRaft);
  if(crafted())drawBridgeFinish();
  ropes.forEach(drawRope);
  if(level.polished)drawTopEffects();
  drawPayoff();
  if(outcome==='won'){
    if(level.parade)drawParade();
    else if(level.entrance&&imageReady(walkerArt()))drawCarpenter();
    else drawVillager();
    if(level.crafted&&!level.dusk&&level.entrance&&!level.set)drawBakerBehindProps();   // the table and sack stay in front of him
  }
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
replayAction?.addEventListener('click',()=>startLevel(stage));
next.addEventListener('click',()=>startLevel(stage===levels.length-1?0:stage+1));
startLevel(!tutorialDone&&!returning?TUTORIAL:Math.min(cleared,levels.length-1));
if(stage===levels.length-1&&cleared>=levels.length)showChapterComplete();
draw();
// --- Contextual guidance ----------------------------------------------------------
// One short line at a time, shown when it is relevant and faded out once it has been read.
// The longer status text stays in the live region for screen readers.
let guideKey='',guideAt=0;
function guideFor(){
  if(outcome==='lost'||!ropes?.length)return null;
  if(outcome==='won'){
    if(readout.dataset.result)return null;
    return {key:'won',text:level.payoff==='workshop'?'Watch the workshop come back to life.':'Watch the village come back to life.',stay:true};
  }
  if(!ropes.some(rope=>rope.cut))return {key:'start',text:level.coach?.text??'Swipe to cut the ropes.',stay:true};
  const docked=rafts.filter(raft=>raft.phase==='docked').length,left=rafts.length-docked;
  if(docked===0)return {key:'drift',text:'Let the current carry the raft.'};
  if(left===1)return {key:'last',text:'One more raft to reconnect the bridge.'};
  if(left>1)return {key:'more'+left,text:'Guide the remaining rafts into place.'};
  return null;
}
// The line sits a short, fixed distance (20 px) under the board, wherever the board ends up.
function placeGuide(){
  const app=document.getElementById('app');
  if(!app||!guideEl)return;
  const board=canvas.getBoundingClientRect(),frame=app.getBoundingClientRect();
  if(board.height)guideEl.style.top=Math.round(board.bottom-frame.top+20)+'px';
}
globalThis.addEventListener?.('resize',placeGuide);
let placeTick=0;
function updateGuide(){
  if(!guideEl)return;
  if(++placeTick%30===0)placeGuide();
  const guide=guideFor(),now=performance.now()/1000;
  if(!guide){guideKey='';guideEl.dataset.show='false';return;}
  if(guide.key!==guideKey){guideKey=guide.key;guideAt=now;guideEl.textContent=guide.text;placeGuide();}
  guideEl.dataset.show=String(guide.stay||now-guideAt<4.5);
}
let lastFrame;
function frame(ms){
  const dt=Math.min(.12,Math.max(0,(ms-(lastFrame??ms))/1000));
  lastFrame=ms;advance(dt);draw();updateGuide();requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
