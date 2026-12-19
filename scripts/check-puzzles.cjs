const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {resolve} = require('node:path');
const {createContext, runInContext} = require('node:vm');

const drawing = new Proxy({
  createImageData:(width,height)=>({data:new Uint8ClampedArray(width*height*4)})
}, {get:(target,key)=>target[key]??(()=>({addColorStop(){}}))});
class Element {
  constructor() {
    this.events = {};
    this.children = [];
    this.dataset = {};
    this.classList = {remove(){},toggle(){}};
    this.style = new Map();
    this.style.setProperty = this.style.set.bind(this.style);
  }
  addEventListener(name, action) { this.events[name] = action; }
  getContext() { return drawing; }
  getBoundingClientRect() { return {left:0, top:0, width:480, height:600}; }
  setAttribute() {}
  append(...children) { for(const child of children){child.parentElement=this;this.children.push(child);} }
  replaceChildren() {}
  setPointerCapture() {}
  hasPointerCapture() { return false; }
  focus() {}
}
const elements = new Map();
const document = {
  createElement:()=>new Element(),
  querySelector:selector=>{
    if(!elements.has(selector))elements.set(selector,new Element());
    return elements.get(selector);
  }
};
const data = new Map();
const createGame = (storage, gameDocument, reducedMotion=false) => {
  const context = createContext({
    document:gameDocument,
    requestAnimationFrame(){},
    matchMedia:()=>({matches:reducedMotion}),
    localStorage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)}
  });
  const run = script=>runInContext(script,context);
  for(const file of ['river.js','game.js'])run(readFileSync(resolve(__dirname,'../dist',file),'utf8'));
  return run;
};
const run = createGame(data, document);
const frames = (count,rate=60)=>run(`for(let i=0;i<${count};i++)advance(1/${rate});draw();`);
// Runs until the result card is offered (the walker crosses, goes in, the lit scene holds); returns seconds.
const untilCard = (max=30)=>{let n=0;while(run('next.hidden')&&n<max*60){frames(1);n++;}return n/60;};
const cut = (...indices)=>run(`${JSON.stringify(indices)}.forEach(i=>cut(i))`);
const enter = stage=>run(`startLevel(${stage})`);
const restart = ()=>elements.get('#reset').events.click();
const next = ()=>elements.get('#next').events.click();
const status = expected=>assert.equal(run('outcome'),expected,run('message.textContent'));
function swipe(x,from,to){
  const events=elements.get('canvas').events;
  events.pointerdown({clientX:x,clientY:from,pointerId:1,button:0});
  events.pointermove({clientX:x,clientY:to,pointerId:1});
  events.pointerup({clientX:x,clientY:to,pointerId:1});
}

// --- The opening ---------------------------------------------------------------
// A fresh save starts at the short Workshop opening, outside the five-board list.
assert.equal(run('stage'),-1);
assert.equal(run('level.name'),'Opening');
assert.equal(run('levels.length'),5);
assert.equal(run('levelButtons.length'),5);
assert.equal(run('levelButtons.every((button,i)=>button.disabled===(i>0))'),true);
assert.equal(run('rafts.length'),1);
assert.equal(run('ropes.length'),1);
assert.equal(run('buttons.length'),1);
assert.equal(run('progress.textContent'),'Bridge restored: 0/1');
assert.equal(elements.get('#next').textContent,'Continue');
// The swipe coach is shown on the opening's actual rope.
const coachOnRope = (coachElement, game) => {
  const [x,y]=game('(()=>{const r=ropes[0],e=endpoint(r),b=ropeBend(r,e);return [(r.x+2*b.x+e.x)/4/width*100,(r.y+2*b.y+e.y)/4/height*100];})()');
  return Math.abs(parseFloat(coachElement.style.get('--swipe-x'))-x)<.01&&
    Math.abs(parseFloat(coachElement.style.get('--swipe-y'))-y)<.01;
};
assert.equal(elements.get('#swipe-coach').hidden,false);
assert.ok(coachOnRope(elements.get('#swipe-coach'),run),'the coach should sit on the opening rope');
assert.match(elements.get('#swipe-coach-text').textContent,/rope/);
// Untouched, the raft stays moored as long as the player likes.
frames(600);
assert.equal(run('rafts[0].x===level.rafts[0].x&&rafts[0].y===level.rafts[0].y'),true);
// A swipe that misses the rope keeps the coach up.
swipe(300,60,140);
assert.equal(run('ropes[0].cut'),false);
assert.equal(elements.get('#swipe-coach').hidden,false);
// One swipe across the rope, where the coach points, releases the raft into the current.
const coachX=parseFloat(elements.get('#swipe-coach').style.get('--swipe-x'))*4.8;
const coachY=parseFloat(elements.get('#swipe-coach').style.get('--swipe-y'))*6;
swipe(coachX,coachY-40,coachY+40);
assert.equal(run('ropes[0].cut'),true);
assert.equal(elements.get('#swipe-coach').hidden,true);
assert.equal(run('message.textContent'),'The raft is free in the current.');
assert.equal(data.get('after-the-flood-first-cut'),undefined,'saved only once the opening is complete');
// The payoff waits for the real docking event: nothing restored until the raft seats.
let steps=0;
while(run('rafts[0].phase')!=='docked'&&steps<400){
  assert.equal(run('outcome'),'');
  assert.equal(run('crossed+restored'),0);
  assert.equal(elements.get('#readout').parentElement,elements.get('#readout-slot'));
  frames(1);steps++;
}
assert.equal(run('rafts[0].phase'),'docked');
assert.ok(steps>100&&steps<240,'the raft should drift for a couple of seconds: '+steps);
assert.ok(run('Math.abs(rafts[0].contact.x-rafts[0].target)')<4,'the raft should cross well inside the mooring');
status('won');
assert.equal(run('progress.textContent'),'Bridge restored: 1/1');
assert.match(run('message.textContent'),/carpenter is crossing/);
assert.equal(data.get('after-the-flood-tutorial'),'1');
assert.equal(data.get('after-the-flood-first-cut'),'1');
assert.equal(data.get('after-the-flood-cleared'),undefined,'the opening is not one of the five boards');
assert.equal(run('cleared'),0);
// The carpenter crosses first; the workshop light comes on when they reach the door.
assert.equal(elements.get('#next').hidden,true);
frames(60);
assert.ok(run('crossed>0&&crossed<1&&restored===0'));
assert.equal(elements.get('#readout').parentElement,elements.get('#readout-slot'));
frames(60);
assert.equal(run('crossed'),1);
assert.ok(run('restored>0'),'the light starts warming once the carpenter arrives');
frames(60);
assert.equal(run('restored'),1);
assert.ok(elements.get('#readout').dataset.result,'the result card is shown in the dock');
assert.equal(elements.get('#result-title').textContent,'The workshop is lit');
assert.match(run('message.textContent'),/order you cut/);
assert.equal(elements.get('#reset').title,'Replay');
assert.equal(elements.get('#next').hidden,false);
assert.equal(elements.get('#next').textContent,'Continue');
// The one-cut win does not depend on when the rope is cut, the frame rate, or the input.
for(const [wait,rate,input] of [[0,60,'swipe'],[95,30,'button'],[430,144,'swipe'],[7,120,'button'],[1000,24,'button']]){
  restart();
  assert.equal(run('stage'),-1);
  frames(wait,rate);
  if(input==='button')run('buttons[0].events.click()');
  else swipe(coachX,coachY-40,coachY+40);
  assert.equal(run('ropes[0].cut'),true);
  frames(Math.ceil(3.2*rate),rate);
  status('won');
  assert.ok(run('Math.abs(rafts[0].contact.x-rafts[0].target)')<4);
}
frames(240);
assert.equal(run('restored'),1);
// Continue opens the existing Workshop board as the first challenge, with a cut-order hint.
next();
assert.equal(run('stage'),0);
assert.equal(run('level.name'),'Workshop');
assert.equal(run('outcome'),'');
assert.equal(run('rafts.length'),2);
assert.equal(run('ropes.length'),7);
assert.match(run('message.textContent'),/left raft into gap 1 first/);
assert.match(run('hint.textContent'),/order you cut/);
assert.equal(elements.get('#next').hidden,true);
assert.equal(elements.get('#next').textContent,'Continue to Bakery');
// Each raft and its gap share a number; gap 2 waits on raft 1.
assert.equal(run('waitingFor(rafts[1]).join()'),'0');
assert.equal(run('waitingFor(rafts[0]).length'),0);
assert.equal(run('ropes.some(workingRope)'),false,'nothing glows while every raft is moored');
assert.equal(elements.get('#readout').parentElement,elements.get('#readout-slot'));
assert.equal(run('levelButtons[1].disabled'),true);
// The swipe was learned in the opening, so the Workshop opens without the coach.
assert.equal(elements.get('#swipe-coach').hidden,true);

// The Workshop current carries crests diagonally near the left bank and mostly downstream midriver.
assert.ok(run(`(()=>{
  const nearBank={x:150,y:150},midriver={x:285,y:150};
  advectRiverPoint(nearBank,riverSideFlow,level.current.y,.16);
  advectRiverPoint(midriver,riverSideFlow,level.current.y,.16);
  return nearBank.x>173&&midriver.x<290&&nearBank.y===174&&midriver.y===174;
})()`));
// Detached contact foam rides that same local flow, so it bends at the Workshop bend
// while midriver foam runs almost straight down.
assert.ok(run(`(()=>{
  foam.length=0;
  foam.push({x:150,y:150,r:1,drift:.4,life:0,max:9,a:.5});
  foam.push({x:285,y:150,r:1,drift:.4,life:0,max:9,a:.5});
  const [bend,mid]=foam, bx=bend.x, mx=mid.x, by=bend.y;
  for(let i=0;i<30;i++)moveFoam(1/60);
  const across=bend.x-bx, straight=mid.x-mx;
  return across>25 && across>straight*4 && straight<8 && bend.y-by>25 && foam.length===2;
})()`),'detached foam should bend with the Workshop current near the left bank');

enter(1);
assert.equal(run('stage'),0);
frames(600);
assert.equal(run('rafts.every((raft,i)=>raft.x===level.rafts[i].x&&raft.y===level.rafts[i].y)'),true);
swipe(240,80,125);
assert.equal(run('ropes.some(rope=>rope.cut)'),false);
swipe(66,228,320);
assert.equal(elements.get('#swipe-coach').hidden,true);
assert.equal(data.get('after-the-flood-first-cut'),'1');
assert.equal(run('ropes.filter(rope=>rope.cut).length'),2);
// The rope left on the left raft is named and drawn as the one doing the swinging: it has
// slack, so it glows once it draws tight partway down.
assert.equal(run('message.textContent'),'Only its lower rope holds the left raft now. It swings around that rope.');
frames(10);
assert.equal(run('workingRope(ropes[2])'),false,'the slack lower rope does not glow yet');
frames(30);
assert.equal(run('workingRope(ropes[2])'),true);
assert.equal(run('[3,4,5,6].some(i=>workingRope(ropes[i]))'),false);
frames(110,30);
assert.equal(run('rafts[0].phase'),'docked');
assert.equal(run('message.textContent'),'The left raft is in gap 1. Gap 2 is open: the right raft can seat now.');
assert.equal(run('waitingFor(rafts[1]).length'),0);
assert.equal(run('workingRope(ropes[2])'),false,'a docked raft no longer swings');
// One stroke across the right raft's three upper ropes leaves its bottom rope, which swings
// it into gap 2 as the left raft's lower rope did.
swipe(370,100,230);
assert.equal(run('ropes.map(rope=>rope.cut?1:0).join("")'),'1101110');
assert.equal(run('message.textContent'),'Only its bottom rope holds the right raft now. It swings around that rope.');
run('for(let i=0;i<300&&!outcome;i++)advance(1/60)');
status('won');
frames(70);   // as long after the win as the earlier loose-raft solution left it
assert.equal(data.get('after-the-flood-cleared'),'1');
// Payoff: the carpenter lights the bridge lanterns and opens the workshop before the
// panel offers Continue to Bakery; the newly unlocked Bakery tab is highlighted.
assert.match(run('message.textContent'),/carpenter is crossing/);
assert.equal(run('crossed>0&&crossed<1&&restored===0'),true);
assert.equal(elements.get('#readout').parentElement,elements.get('#readout-slot'));
assert.equal(elements.get('#next').hidden,true);
assert.equal(run('levelButtons[1].disabled'),false);
assert.equal(run('levelButtons[1].dataset.fresh'),'true');
const walk=untilCard(20);
assert.ok(walk>5&&walk<14,'the carpenter crosses, goes in, and the lit bridge holds: '+walk+' s');
assert.equal(run('crossed+restored+entered'),3,'the carpenter reached the door');
assert.equal(run('level.walker'),undefined,'the Workshop keeps the carpenter');
assert.ok(elements.get('#readout').dataset.result,'the result card is shown in the dock');
assert.equal(elements.get('#result-title').textContent,'Workshop restored');
assert.match(run('message.textContent'),/Life returns to the village/);
assert.equal(elements.get('#reset').title,'Replay');
assert.equal(elements.get('#next').hidden,false);
assert.equal(elements.get('#next').textContent,'Continue to Bakery');

restart();
cut(0,1,2);
frames(300);
status('lost');
assert.equal(run('message.textContent'),'The left raft passed right of gap 1. Its lower rope was gone, so nothing steered it in.');
assert.equal(elements.get('#reset').title,'Try again');
// The retry recalls the cause once, then the board reads as usual.
restart();
assert.equal(run('message.textContent'),'Try again. Last time, the left raft passed right of gap 1.');
restart();
assert.match(run('message.textContent'),/left raft into gap 1 first/);
// Left on one upper rope, the right raft hangs on it against the right quay wall.
for(const last of [3,4,5]){
  restart();
  cut(...[3,4,5,6].filter(index=>index!==last));
  frames(360);
  assert.equal(run('message.textContent'),`The right raft is hanging on ${run(`ropes[${last}].say`)}, ${run('sideOf(rafts[1],rafts[1].x)')} gap 2.`);
  assert.ok(run('rafts[1].y-level.rafts[1].y')>35);
  assert.ok(run(`Math.hypot(ropes[${last}].x-endpoint(ropes[${last}]).x,ropes[${last}].y-endpoint(ropes[${last}]).y)-ropes[${last}].length<.5`));
}
// Left on its bottom rope before gap 2 is open, the right raft swings past the bridge and
// stays there: the player is told to restart.
restart();
cut(3,4,5);
frames(360);
status('');
assert.equal(run('message.textContent'),'The right raft is stuck below the bridge on its bottom rope and can\'t reach gap 2. Restart to try again.');
// The bottom rope steers the right raft in: without it the raft passes left of gap 2.
restart();
cut(0,1);
frames(240);
cut(3,4,5,6);
frames(330);
status('lost');
assert.equal(run('message.textContent'),'The right raft passed left of gap 2. Its bottom rope was gone, so nothing steered it in.');
// Hanging on an upper rope for a while costs nothing: cut it and the bottom rope still swings it in.
restart();
cut(0,1);
frames(240);
cut(4,5);
frames(360);
cut(3);
frames(360);
status('won');

next();
assert.equal(run('stage'),1);
assert.match(run('message.textContent'),/committed to its path/);
// Bakery has no docking order: colour-matched markers, no numbers, both gaps open.
assert.equal(run('[0,1].map(markerLabel).join()'),',');
assert.equal(run('rafts.every(raft=>!waitingFor(raft).length)'),true);
cut(0,1,2,3);
assert.equal(run('message.textContent'),'The left raft is loose. From here the current alone sets its path.');
frames(310);
status('lost');
assert.equal(run('message.textContent'),'The left raft passed right of the left gap. Its bottom rope was gone, so nothing steered it in.');
restart();
assert.equal(run('message.textContent'),'Try again. Last time, the left raft passed right of the left gap.');
// The Bakery trap: with its third rope gone, the bottom rope swings the right raft
// past the bridge. It stays tied (no loss yet) and the player is told to restart.
cut(4,5,6);
assert.equal(run('message.textContent'),'Only its bottom rope holds the right raft now. It swings around that rope.');
frames(130);
assert.equal(run('message.textContent'),'The right raft passed left of the right gap. Its third rope was gone, so nothing steered it in.');
frames(100);
status('');
assert.ok(run('rafts[1].y>bridgeY'));
assert.equal(run('message.textContent'),'The right raft is stuck below the bridge on its bottom rope and can\'t reach the right gap. Restart to try again.');
cut(7);
frames(120);
status('lost');
assert.match(run('message.textContent'),/third rope was gone/);
restart();
cut(0,1,4,5);
// Ropes left on a raft are named, and glow while they swing it: the left raft hangs on its
// third rope at once, while the right raft drifts until its third rope (the guide) takes it
// near the bridge. Slack ropes do not glow.
assert.equal(run('message.textContent'),'The right raft swings on its lower ropes.');
frames(10);
assert.equal(run('[2,3,6,7].map(i=>workingRope(ropes[i])?1:0).join("")'),'1000');
frames(80);
assert.equal(run('[2,3,6,7].map(i=>workingRope(ropes[i])?1:0).join("")'),'1010');
frames(70);
assert.ok(run('rafts[0].y-level.rafts[0].y')>15);
assert.ok(run('rafts[1].y-level.rafts[1].y')>15);
assert.equal(run('message.textContent'),'The right raft is in the right gap. The left raft is still out.');
cut(2,7);
assert.equal(run('message.textContent'),'Only its bottom rope holds the left raft now. It swings around that rope.');
run("for(let i=0;i<300&&!outcome;i++)advance(1/60)");
status('won');
// Bakery payoff: lights, open door, bread and steam come before Continue to Mill.
assert.match(run('message.textContent'),/baker is crossing to open the bakery/);
assert.equal(run('level.walker'),'baker');
assert.equal(run('walkerArt()===bakerArt'),true,'the Bakery walks the baker, not the carpenter');
assert.equal(run('level.crafted&&level.entrance'),true);
assert.equal(elements.get('#readout').parentElement,elements.get('#readout-slot'));
assert.equal(data.get('after-the-flood-cleared'),'2');
assert.equal(run('levelButtons[2].dataset.fresh'),'true');
const walked=untilCard(20);
assert.ok(walked>4&&walked<14,'the baker crosses, goes in, and the lit bridge holds: '+walked+' s');
assert.equal(run('crossed+restored+entered'),3,'the baker reached the door');
assert.ok(elements.get('#readout').dataset.result,'the result card is shown in the dock');
assert.equal(elements.get('#result-title').textContent,'The bakery is open');
assert.equal(elements.get('#next').hidden,false);
assert.equal(elements.get('#next').textContent,'Continue to Mill');
next();
assert.equal(run('levelButtons[2].dataset.fresh'),'false');
assert.equal(run('stage'),2);
// Mill: the outer rafts are stage 1, the middle section stage 2 and waits on both.
assert.equal(run('[0,1,2].map(markerLabel).join()'),'1,1,2');
assert.equal(run('waitLabel(rafts[2])'),'after both 1s');
assert.match(run('message.textContent'),/opens once both of them are docked/);
cut(6,7,8,9);
assert.equal(run('message.textContent'),'The middle section is loose, but the middle gap only takes it once the left raft and the right raft have docked.');
frames(360);
status('lost');
assert.equal(run('message.textContent'),'The middle section reached the middle gap before the left raft and the right raft had docked, so it could not seat.');
restart();
assert.match(run('message.textContent'),/^Try again\. Last time, the middle section reached the middle gap/);
// One support docked: the middle gap says what it still needs.
cut(0,1);
frames(150);
assert.equal(run('rafts[0].phase'),'docked');
assert.equal(run('message.textContent'),'The left raft is in the left gap. The middle gap still needs the right raft.');
assert.equal(run('waitLabel(rafts[2])'),'after 1 more');
cut(3,4);
frames(180);
assert.equal(run('message.textContent'),'The right raft is in the right gap. The middle gap is open: the middle section can seat now.');
assert.equal(run('waitingFor(rafts[2]).length'),0);
for(const last of [6,7,8,9]){
  restart();
  cut(0,1,3,4);
  frames(360);
  assert.equal(run('progress.textContent'),'Bridge restored: 2/3');
  cut(...[6,7,8,9].filter(index=>index!==last));
  frames(360);
  assert.ok(run('rafts[2].y-level.rafts[2].y')>60);
  assert.ok(run('Math.abs(rafts[2].x-rafts[2].target)')>50);
  cut(last);
  frames(360);
  status('lost');
  assert.match(run('message.textContent'),/^The middle section passed (left|right) of the middle gap\. It was let go after hanging on a (left|right)-bank rope\.$/);
}
restart();
cut(0,1,3,4);
frames(360);
// A single real-time swipe across the four ropes while the top raft is centered.
const millSwipe=elements.get('canvas').events;
// One stroke that crosses each of the four ropes (left bank first, then the right), as a finger would.
const millPath=JSON.parse(run(`JSON.stringify([6,7,9,8].flatMap(i=>{
  const r=ropes[i],e=endpoint(r),len=Math.hypot(e.x-r.x,e.y-r.y),mx=r.x+(e.x-r.x)*.45,my=r.y+(e.y-r.y)*.45,nx=-(e.y-r.y)/len,ny=(e.x-r.x)/len;
  return [[mx-nx*10,my-ny*10],[mx+nx*10,my+ny*10]];}))`));
const millPointer={pointerId:3,button:0};
millSwipe.pointerdown({...millPointer,clientX:millPath[0][0],clientY:millPath[0][1]});
for(const [x,y] of millPath.slice(1)){
  millSwipe.pointermove({...millPointer,clientX:x,clientY:y});
  frames(2);
}
millSwipe.pointerup({...millPointer,clientX:millPath.at(-1)[0],clientY:millPath.at(-1)[1]});
assert.equal(run('ropes.slice(6).every(rope=>rope.cut)'),true);
run("for(let i=0;i<330&&!outcome;i++)advance(1/60)");
status('won');
assert.equal(data.get('after-the-flood-cleared'),'3');
// Mill payoff: the lanterns light as the miller crosses and walks to the mill door before Continue to Sluice.
// The waterwheel is painted into the banks and static: nothing turns.
assert.match(run('message.textContent'),/miller can walk to the old watermill/);
assert.equal(elements.get('#readout').parentElement,elements.get('#readout-slot'));
assert.equal(run('level.wheel'),undefined);
assert.equal(run('walkerArt()===millerArt'),true,'the Mill walks the miller');
frames(240);
assert.ok(run('entered')>0,'the walker is on the way from the bridge to the mill door');
untilCard();
assert.equal(run('crossed+restored'),2);
assert.equal(elements.get('#result-title').textContent,'The watermill is running');
assert.ok(elements.get('#readout').dataset.result,'the result card is shown in the dock');
assert.equal(elements.get('#next').hidden,false);
assert.equal(elements.get('#next').textContent,'Continue to Sluice');
assert.equal(run('levelButtons[3].dataset.fresh'),'true');
next();
assert.equal(run('stage'),3);
assert.equal(elements.get('#gate-indicator').textContent,'Gate closed');
function releaseSluice(){
  const events=elements.get('canvas').events;
  events.pointerdown({clientX:65,clientY:112,pointerId:2,button:0});
  events.pointermove({clientX:415,clientY:112,pointerId:2});
  events.pointerup({clientX:415,clientY:112,pointerId:2});
  assert.equal(run('ropes.every(rope=>rope.cut)'),true);
}
// An early release hits the fully closed gate, even on a centered trajectory. The loss
// says how early, from the gate state recorded when the raft got there.
releaseSluice();
frames(66);
status('lost');
assert.equal(run('rafts[0].againstGate'),true);
// Without a timing strip, the Sluice's losses end with what to watch: its lanterns. The retry recalls only the cause.
assert.equal(run('message.textContent'),'The raft reached the closed gate a moment before it began to open. It takes about a second to get there, so let it go once the lanterns turn amber.');
assert.ok(elements.get('#readout').dataset.result,'the result card is shown in the dock');

restart();
assert.equal(run('message.textContent'),'Try again. Last time, the raft reached the closed gate a moment before it began to open.');
frames(228);
releaseSluice();
frames(80);
status('lost');
assert.equal(run('gateState().label'),'Closed');
assert.equal(run('message.textContent'),'The raft reached the gate a moment after it had closed. Let it go once the lanterns turn amber, or early in the green.');

// A raft with one rope attached remains playable while the gate is closed: on the Sluice's own banks the short rope
// holds it well upstream of the gate, hanging from the right rope. Letting go then sends it into the closed gate.
restart();
cut(0);
frames(330);
status('');
assert.equal(run('gateState().label'),'Closed');
assert.equal(run('rafts[0].againstGate'),false);
assert.ok(run('rafts[0].y')<run('level.gate.y')-40,'held clear of the gate');
assert.equal(run('Boolean(buttons[1].disabled)'),false);
assert.equal(run('message.textContent'),'The raft is hanging on its right rope, right of the dock.');
run('buttons[1].events.click()');
frames(40);
status('lost');
assert.equal(run('rafts[0].againstGate'),true);
assert.match(run('message.textContent'),/^The raft reached the gate [\d.]+ s after it had closed\. Let it go once the lanterns turn amber, or early in the green\.$/);

// Both arms retract fully, so a raft released at either bank keeps drifting there.
for(const first of [0,1]){
  restart();
  cut(first);
  frames(165);
  assert.equal(run('gateState().label'),'Open');
  const releaseX=run('rafts[0].x');
  assert.ok(Math.abs(releaseX-203)>60,'hanging off to one side');
  cut(1-first);
  frames(45);
  status('');
  assert.ok(run('rafts[0].y-level.gate.y')>10);
  assert.ok(Math.abs(run('rafts[0].x')-releaseX)<10);
  frames(150);
  status('lost');
  assert.match(run('message.textContent'),/^The raft passed (left|right) of the dock\. It was let go after hanging on its (left|right) rope\.$/);
}

restart();
frames(950); // Wait through two full gate cycles.
assert.equal(run('rafts[0].y'),149);
assert.equal(elements.get('#gate-indicator').textContent,'Gate opening');
releaseSluice();
frames(330);
status('won');
assert.equal(elements.get('#gate-indicator').textContent,'Gate crossed');
assert.equal(data.get('after-the-flood-cleared'),'4');
// The sluice keeper crosses the bridge, goes in at the control house door, and the card waits for him.
assert.equal(run('walkerArt()===keeperArt'),true,'the Sluice walks the keeper');
frames(240);
assert.ok(run('entered')>0,'the keeper is on the way from the bridge to the door');
untilCard();
assert.equal(run('restored'),1);
assert.equal(run('crossed+entered'),2);
assert.equal(elements.get('#result-title').textContent,'The sluice is working');
assert.equal(elements.get('#next').textContent,'Continue to Locks');
assert.equal(elements.get('#next').hidden,false);

next();
assert.equal(run('stage'),4);
assert.equal(run('rafts.length'),2);
assert.equal(run('ropes.length'),6);
assert.equal(elements.get('#gate-indicator').textContent,'Gate closed');
assert.equal(run('progress.textContent'),'Bridge restored: 0/2');
// One horizontal swipe releases a single raft by cutting its three ropes together.
function releaseLock(from,to){
  const events=elements.get('canvas').events;
  events.pointerdown({clientX:from,clientY:108,pointerId:5,button:0});
  events.pointermove({clientX:to,clientY:108,pointerId:5});
  events.pointerup({clientX:to,clientY:108,pointerId:5});
}
// Off-course miss: leave the upper raft on one rope so it swings off its mooring, then cut it.
cut(1,2);
frames(240);
assert.ok(run('level.rafts[0].x-rafts[0].x')>14);
frames(318); // Release off-center during the next opening, clear of the gate.
cut(0);
frames(480);
status('lost');
assert.equal(run('message.textContent'),'The left raft passed left of lock A. It was let go after hanging on its left rope.');
assert.equal(elements.get('#readout').dataset.result,'lost');
assert.ok(elements.get('#readout').dataset.result,'the result card is shown in the dock');
assert.equal(elements.get('#reset').title,'Try again');

// Winning route: the player chooses an order. Release one raft, dock it, then the other.
restart();
assert.equal(elements.get('#result-title').hidden,true);
assert.equal(elements.get('#readout').dataset.result,undefined);
assert.equal(elements.get('#readout').parentElement,elements.get('#readout-slot'));
assert.equal(elements.get('#reset').title,'Restart');
frames(80);
releaseLock(95,250);
assert.equal(run('ropes.slice(0,3).every(rope=>rope.cut)'),true);
assert.equal(run('ropes.slice(3).some(rope=>rope.cut)'),false);
frames(300);
assert.equal(run('rafts[0].phase'),'docked');
assert.equal(run('progress.textContent'),'Bridge restored: 1/2');
frames(100);
releaseLock(240,395);
assert.equal(run('ropes.slice(3).every(rope=>rope.cut)'),true);
frames(360);
status('won');
assert.equal(data.get('after-the-flood-cleared'),'5');
// The finale: the four walk over the crossing and in, the house wakes, the lit village holds (payoffHold), then the card.
assert.equal(run('paradeDone'),false,'the card waits for the finale');
untilCard();
assert.equal(run('paradeDone&&entered===1&&awake===1'),true,'the card follows the last walker in and the lit village');
assert.equal(elements.get('#result-title').textContent,'The village is whole again.');
assert.equal(elements.get('#status').textContent,'Five crossings restored. One village reunited.');
assert.equal(elements.get('#readout').dataset.result,'won');
assert.ok(elements.get('#readout').dataset.result,'the result card is shown in the dock');
assert.equal(elements.get('#app').dataset.finale,'true','the dock grows to hold the whole card');
assert.equal(elements.get('#return-chapter').hidden,false);
assert.equal(elements.get('#reset').title,'Replay Locks');
assert.equal(elements.get('#replay-action').textContent,'Replay Locks');
assert.equal(elements.get('#next').hidden,false);
assert.equal(elements.get('#next').textContent,'Replay from Workshop');
assert.equal(elements.get('#chapter-list').hidden,false);
assert.equal(elements.get('#guide').dataset.show,'false','no swipe line under the finished chapter');
restart();
assert.equal(elements.get('#app').dataset.finale,undefined,'a replay puts the dock back');
assert.equal(elements.get('#return-chapter').hidden,true);

// Progress saved before the demo existed should introduce swiping on the resumed board.
const resumedElements = new Map();
const resumedDocument = {
  ...document,
  querySelector(selector){
    if(!resumedElements.has(selector))resumedElements.set(selector,new Element());
    return resumedElements.get(selector);
  }
};
const resumedData = new Map([['after-the-flood-cleared','3']]);
const resume = createGame(resumedData,resumedDocument);
const coach = resumedElements.get('#swipe-coach');
const toggle = resumedElements.get('#swipe-toggle');
// A save from before the opening existed resumes its board, Sluice, with its unlocks.
assert.equal(resume('stage'),3);
assert.equal(resume('level.name'),'Sluice');
assert.equal(resume('levelButtons.map(button=>button.disabled).join()'),'false,false,false,false,true');
assert.equal(resume('levelButtons.every(button=>button.dataset.fresh==="false")'),true);
assert.equal(resumedData.get('after-the-flood-tutorial'),undefined);
assert.equal(coach.hidden,false);
assert.ok(parseFloat(coach.style.get('--swipe-y'))<25);
resume('cut(0)');
assert.equal(coach.hidden,true);
assert.equal(resumedData.get('after-the-flood-first-cut'),'1');
const reloaded = createGame(resumedData,resumedDocument);
assert.equal(reloaded('level.name'),'Sluice');
assert.equal(coach.hidden,true);
toggle.events.click();
assert.equal(coach.hidden,false);
toggle.events.click();
assert.equal(coach.hidden,true);
// The Sluice board still plays from a resumed save.
reloaded('for(let i=0;i<950;i++)advance(1/60)');
reloaded('cut(0);cut(1)');
reloaded('for(let i=0;i<330;i++)advance(1/60)');
assert.equal(reloaded('outcome'),'won');
assert.equal(resumedData.get('after-the-flood-cleared'),'4');
// A returning player can replay the opening; it leaves their unlocks alone.
resumedElements.get('#replay-intro').events.click();
assert.equal(reloaded('stage'),-1);
assert.equal(coach.hidden,false,'the opening always shows the coach on its rope');
reloaded('buttons[0].events.click()');
reloaded('for(let i=0;i<500;i++)advance(1/60)');
assert.equal(reloaded('outcome+":"+restored'),'won:1');
assert.equal(resumedData.get('after-the-flood-cleared'),'4');
assert.equal(resumedData.get('after-the-flood-tutorial'),'1');
resumedElements.get('#next').events.click();
assert.equal(reloaded('level.name'),'Workshop');
assert.equal(reloaded('levelButtons.map(button=>button.disabled).join()'),'false,false,false,false,false');
// With the opening done, a reload resumes the furthest board again.
assert.equal(createGame(resumedData,resumedDocument)('level.name'),'Locks');

const isolated = () => {
  const own = new Map();
  return {elements:own, document:{...document, querySelector(selector){
    if(!own.has(selector))own.set(selector,new Element());
    return own.get(selector);
  }}};
};
// An earlier save that only cut a rope (no board cleared yet) resumes at the Workshop.
{
  const {document:doc} = isolated();
  const game = createGame(new Map([['after-the-flood-first-cut','1']]),doc);
  assert.equal(game('stage'),0);
  assert.equal(game('level.name'),'Workshop');
}
// Leaving mid-opening (rope cut, raft not yet docked) starts the opening again next time.
{
  const store = new Map();
  const {document:doc} = isolated();
  const game = createGame(store,doc);
  game('cut(0);for(let i=0;i<60;i++)advance(1/60)');
  assert.equal(game('outcome'),'');
  assert.equal(store.size,0);
  assert.equal(createGame(store,isolated().document)('level.name'),'Opening');
}
// Status lines describe rafts, ropes and gaps; none spells out a cut order.
const spoiler = /\bcut\b[^.]*\b(first|then|next|before|after)\b|\b(first|then|next|before|after)\b[^.]*\bcut\b/i;
function watch(game){
  const seen=[];
  const note=()=>{const text=game('message.textContent');if(seen.at(-1)!==text)seen.push(text);};
  note();
  return {seen,note,step(count){for(let i=0;i<count;i++){game('advance(1/60)');note();}}};
}

// Fresh opening -> Workshop: a failed attempt, a retry that wins, then Bakery.
{
  const store = new Map();
  const {elements:own, document:doc} = isolated();
  const game = createGame(store,doc);
  const log = watch(game);
  game('cut(0)');log.step(400);
  assert.equal(game('restored'),1);
  own.get('#next').events.click();
  assert.equal(game('level.name'),'Workshop');
  // Freeing the right raft first: told at once, and again as the cause of the loss.
  game('[3,4,5,6].forEach(i=>cut(i))');log.note();
  assert.equal(game('message.textContent'),'The right raft is loose, but gap 2 only takes it once the left raft has docked.');
  log.step(300);
  assert.equal(game('outcome'),'lost');
  assert.equal(own.get('#result-title').textContent,'A raft was lost');
  assert.equal(game('message.textContent'),'The right raft reached gap 2 before the left raft had docked, so it could not seat.');
  assert.equal(own.get('#reset').title,'Try again');
  assert.ok(own.get('#readout').dataset.result,'the result card is shown in the dock');
  own.get('#reset').events.click();log.note();
  assert.equal(game('message.textContent'),'Try again. Last time, the right raft reached gap 2 before the left raft had docked.');
  assert.equal(own.get('#readout').parentElement,own.get('#readout-slot'));
  // The retry: same physics, same winning route.
  game('cut(0);cut(1)');log.note();log.step(240);
  assert.match(game('message.textContent'),/Gap 2 is open/);
  game('cut(3);cut(4);cut(5)');log.note();
  assert.equal(game('message.textContent'),'Only its bottom rope holds the right raft now. It swings around that rope.');
  log.step(300);   // the bottom rope swings it into gap 2
  assert.equal(game('outcome'),'won');
  assert.equal(store.get('after-the-flood-cleared'),'1');
  assert.equal(own.get('#next').hidden,true,'Continue waits for the payoff');
  log.step(840);   // the carpenter crosses, goes in and the lit bridge holds (about 7-12 s)
  assert.ok(own.get('#readout').dataset.result,'the result card is shown in the dock');
  assert.equal(own.get('#next').textContent,'Continue to Bakery');
  assert.equal(game('levelButtons[1].dataset.fresh'),'true');
  own.get('#next').events.click();
  assert.equal(game('stage'),1);
  assert.equal(game('level.name'),'Bakery');
  assert.equal(game('levelButtons[1].dataset.fresh'),'false');
  for(const text of [...log.seen,game('levels[0].hint'),game('levels[0].intro')])
    assert.doesNotMatch(text,spoiler,'status should not reveal a cut order');
  // A reload resumes at Bakery with the opening and Workshop behind it.
  assert.equal(createGame(store,isolated().document)('level.name'),'Bakery');
}
// Tapping Workshop during the opening is a deliberate skip, remembered on reload.
{
  const store = new Map();
  const {elements:own, document:doc} = isolated();
  const game = createGame(store,doc);
  assert.equal(game('level.name'),'Opening');
  game('levelButtons[0].events.click()');
  assert.equal(game('level.name'),'Workshop');
  assert.equal(store.get('after-the-flood-tutorial'),'skipped');
  assert.equal(store.get('after-the-flood-first-cut'),undefined);
  assert.equal(own.get('#swipe-coach').hidden,false,'a player who skipped still gets the coach');
  assert.equal(store.get('after-the-flood-cleared'),undefined);
  const again = isolated();
  const reloaded = createGame(store,again.document);
  assert.equal(reloaded('level.name'),'Workshop');
  // The opening stays replayable, and finishing it records completion.
  again.elements.get('#replay-intro').events.click();
  assert.equal(reloaded('stage'),-1);
  reloaded('buttons[0].events.click()');
  reloaded('for(let i=0;i<500;i++)advance(1/60)');
  assert.equal(reloaded('outcome+":"+restored'),'won:1');
  assert.equal(store.get('after-the-flood-tutorial'),'1');
  // Leaving a replay through the tabs does not turn completion back into a skip.
  again.elements.get('#replay-intro').events.click();
  reloaded('levelButtons[0].events.click()');
  assert.equal(store.get('after-the-flood-tutorial'),'1');
}
// A skip after cutting the opening rope keeps that first cut, so the coach stays retired.
{
  const store = new Map();
  const game = createGame(store,isolated().document);
  game('cut(0);levelButtons[0].events.click()');
  assert.equal(store.get('after-the-flood-tutorial'),'skipped');
  assert.equal(store.get('after-the-flood-first-cut'),'1');
}
// Reduced motion: the Workshop payoff is shown finished the moment the right raft docks.
{
  const store = new Map([['after-the-flood-tutorial','1'],['after-the-flood-first-cut','1']]);
  const {elements:own, document:doc} = isolated();
  const game = createGame(store,doc,true);
  assert.equal(game('level.name'),'Workshop');
  game('cut(0);cut(1);for(let i=0;i<240;i++)advance(1/60);[3,4,5].forEach(i=>cut(i))');
  let count=0;
  while(game('outcome')===''&&count<400){game('advance(1/60)');count++;}
  assert.equal(game('outcome'),'won');
  assert.equal(game('crossed+restored'),2);
  assert.ok(own.get('#readout').dataset.result,'the result card is shown in the dock');
  assert.equal(own.get('#next').textContent,'Continue to Bakery');
  assert.equal(own.get('#next').hidden,false);
}
// Reduced motion: Bakery and Mill show their finished payoff the moment the last raft
// docks; the wheel stays still.
for(const [stage,cuts,title,nextText] of [
  [1,'cut(0);cut(1);cut(2);cut(4);cut(5)','The bakery is open','Continue to Mill'],
  [2,'cut(0);cut(1);cut(3);cut(4);for(let i=0;i<360;i++)advance(1/60);cut(6);cut(7);cut(8);cut(9)','The watermill is running','Continue to Sluice']]){
  const store = new Map([['after-the-flood-tutorial','1'],['after-the-flood-first-cut','1'],['after-the-flood-cleared',String(stage)]]);
  const {elements:own, document:doc} = isolated();
  const game = createGame(store,doc,true);
  assert.equal(game('stage'),stage);
  game(cuts);
  let count=0;
  while(game('outcome')===''&&count<600){game('advance(1/60)');count++;}
  assert.equal(game('outcome'),'won');
  assert.equal(game('crossed+restored'),2);
  assert.equal(own.get('#result-title').textContent,title);
  assert.ok(own.get('#readout').dataset.result,'the result card is shown in the dock');
  assert.equal(own.get('#next').textContent,nextText);
}
// Bakery and Mill status lines, across wins, misses and the trap, never state a cut order.
for(const [stage,plans] of [
  [1,[[[0,1,2,3],400],[[4,5,6],300],[[7],200],[[4,5],200],[[0,1],60],[[2],300]]],
  [2,[[[6,7,8,9],360],[[0,1],200],[[3,4],200],[[6,7],120],[[8,9],400]]]]){
  const {document:doc} = isolated();
  const game = createGame(new Map([['after-the-flood-tutorial','1'],['after-the-flood-cleared','5']]),doc);
  game(`startLevel(${stage})`);
  const log = watch(game);
  for(const [cuts,count] of plans){
    if(game('outcome'))game(`startLevel(${stage})`);
    game(`${JSON.stringify(cuts)}.forEach(i=>cut(i))`);log.note();log.step(count);
  }
  for(const text of [...log.seen,game('level.hint')])assert.doesNotMatch(text,spoiler,text);
}
// Workshop moorings on its bank art: every post stands at ground level (none in the river,
// none on a roof or wall) and clear of the carpenter's way, and both rafts stay wholly on the
// water while they swing, hang and dock: the solution, each rope left alone, the misses.
{
  const {document:doc} = isolated();
  const game = createGame(new Map([['after-the-flood-tutorial','1'],['after-the-flood-first-cut','1']]),doc);
  assert.equal(game('level.name'),'Workshop');
  assert.equal(game('levels.filter(board=>board.quay).map(board=>board.name).join()'),'Workshop,Mill,Sluice,Locks');
  assert.equal(game('ropes.every(rope=>rope.x<quayEdge(level.quay.left,rope.y)-5||rope.x>quayEdge(level.quay.right,rope.y))'),true,'no post stands in the river');
  assert.equal(game('ropes.every(rope=>rope.x>=36&&rope.x<=400)'),true,'every post is on the walk or the coping, not on a roof or wall');
  const clearance=game(`Math.min(...ropes.map(rope=>Math.min(...workshopRoute.slice(1).map((b,i)=>{
    const a=workshopRoute[i],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((rope.x-a[0])*dx+(rope.y-a[1])*dy)/(dx*dx+dy*dy)));
    return Math.hypot(a[0]+dx*t-rope.x,a[1]+dy*t-rope.y);}))))`);
  assert.ok(clearance>60,'posts are clear of the carpenter\'s route: '+clearance);
  game(`globalThis.offWater=()=>{let worst=-99;for(const raft of rafts){if(raft.phase!=='held')continue;
    const c=Math.cos(raft.rotation),s=Math.sin(raft.rotation);
    for(let u=-1;u<=1.001;u+=.125)for(const v of [-1,1])for(const [x,y] of [[u*(raft.halfWidth+1),v*28],[v*(raft.halfWidth+1),u*28]]){
      const px=raft.x+x*c-y*s,py=raft.y+x*s+y*c;if(py>level.quay.bottom)continue;
      worst=Math.max(worst,px-quayEdge(level.quay.right,py),quayEdge(level.quay.left,py)-px);}}return worst;}`);
  const play=(plan,count)=>game(`(()=>{const plan=${JSON.stringify(plan)};let worst=offWater();startLevel(0);
    for(let f=0;f<${count}&&!outcome;f++){if(plan[f])plan[f].forEach(i=>cut(i));advance(1/60);worst=Math.max(worst,offWater());}
    return [outcome,worst<0,rafts.map(raft=>raft.phase).join('/')].join();})()`);
  assert.equal(play({0:[0,1],240:[3,4,5]},600),'won,true,docked/docked');
  for(const last of [3,4,5])
    assert.equal(play({0:[0,1],240:[3,4,5,6].filter(i=>i!==last)},700),',true,docked/held','hanging on rope '+last);
  assert.equal(play({0:[0]},500),',true,held/held');
  assert.equal(play({0:[1]},500),',true,held/held');
  assert.equal(play({0:[0,1],240:[3,4,5,6]},600),'lost,true,docked/held');
  assert.equal(play({0:[0,1,2,3,4,5,6]},600),'lost,true,held/held');
}
// Bakery geometry, fitted to its bank art: both landings and the two docked rafts make one
// continuous deck. The lower (right) raft goes first on its guide rope, then the upper (left)
// one; cutting every rope at once loses.
{
  const {document:doc} = isolated();
  const game = createGame(new Map([['after-the-flood-tutorial','1'],['after-the-flood-cleared','5']]),doc);
  game('startLevel(1)');
  assert.equal(game('[pierEdge(),...rafts.flatMap(raft=>[raft.target-raft.halfWidth,raft.target+raft.halfWidth]),width-pierEdge()].join()'),'114,114,240,240,366,366');
  // The boards on their own painted banks narrow the quay walls to their rivers; the Workshop keeps the shared channel.
  assert.equal(game('levels.filter(board=>board.channel).map(board=>board.name+":"+board.channel).join()'),'Bakery:74,364,Mill:56,350,Sluice:56,350,Locks:61,417.5');
  const play = count=>game(`for(let i=0;i<${count}&&!outcome;i++)advance(1/60)`);
  game('cut(4);cut(5)');play(180);
  assert.equal(game('rafts.map(raft=>raft.phase).join()'),'held,docked');
  game('cut(0);cut(1);cut(2)');play(240);
  assert.equal(game('outcome'),'won');
  game('startLevel(1);for(let i=0;i<8;i++)cut(i)');play(400);
  assert.equal(game('outcome'),'lost');
}
// Mill geometry, fitted to mill-banks.webp: three decks (halfWidth 45) fill the gap between the two landings
// (68 and 338), every rope post stands on stone beyond the water's edge, the rafts stay wholly on the water
// in the solution and the misses, the way from the bridge to the mill door keeps clear of the posts and the
// props, and the space reserved for the waterwheel touches neither ropes, rafts nor the route.
{
  const {document:doc} = isolated();
  const game = createGame(new Map([['after-the-flood-tutorial','1'],['after-the-flood-first-cut','1'],['after-the-flood-cleared','5']]),doc);
  game('startLevel(2)');
  assert.equal(game('[pierEdge(),...rafts.flatMap(raft=>[raft.target-raft.halfWidth,raft.target+raft.halfWidth]),width-pierEdge(true)].join()'),'68,68,158,248,338,158,248,338');
  assert.equal(game('rafts.map(raft=>raft.halfWidth).join()'),'45,45,45');
  assert.equal(game('ropes.every(rope=>rope.x<quayEdge(level.quay.left,rope.y)-5||rope.x>quayEdge(level.quay.right,rope.y)+5)'),true,'no post stands in the river');
  assert.equal(game('ropes.filter(rope=>rope.x<240).every(rope=>rope.y>=150&&rope.x>=45&&rope.x<=65)'),true,'left posts stand on the coping, below the house');
  assert.equal(game('ropes.filter(rope=>rope.x>240).every(rope=>rope.x>=346&&rope.x<=356)'),true,'right posts stand on the coping column');
  assert.equal(game('rafts.every(raft=>{const c=Math.cos(raft.rotation),s=Math.sin(raft.rotation),h=Math.abs(c)*raft.halfWidth+Math.abs(s)*28;return raft.x-h>quayEdge(level.quay.left,raft.y)&&raft.x+h<quayEdge(level.quay.right,raft.y);})'),true,'every raft starts on the water');
  const near=(px,py,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((px-a[0])*dx+(py-a[1])*dy)/(dx*dx+dy*dy)));return Math.hypot(a[0]+dx*t-px,a[1]+dy*t-py);};
  const route=game('level.route');
  const routeClear=(px,py)=>Math.min(...route.slice(1).map((b,i)=>near(px,py,route[i],b)));
  assert.ok(Math.min(...game('ropes.map(rope=>[rope.x,rope.y])').map(([x,y])=>routeClear(x,y)))>40,'posts are clear of the route');
  // The painted millstone and sacks (x 400-438, y 282-352) are not on the route.
  const props=[[400,282],[438,282],[438,352],[400,352]];
  for(const i of props.keys()){
    const a=props[i],b=props[(i+1)%4];
    for(let t=0;t<=1;t+=.05)assert.ok(routeClear(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t)>8,'the route passes the millstone and sacks');
  }
  assert.equal(JSON.stringify(route[0]),'[34,484]');
  assert.equal(JSON.stringify(route.at(-1)),'[457,367]');
  // The waterwheel's reserved space [x0,y0,x1,y1]: on the mill side, clear of ropes, rafts' water and the walk.
  const [x0,y0,x1,y1]=game('level.wheelPlan.reserve');
  assert.ok(game('ropes.every(rope=>Math.hypot(Math.max(x0,Math.min(x1,rope.x))-rope.x,Math.max(y0,Math.min(y1,rope.y))-rope.y)>14)'.replace(/x0|x1|y0|y1/g,m=>({x0,x1,y0,y1})[m])),true,'wheel clear of the posts');
  assert.ok(x0>game('Math.max(...level.quay.right.slice(6,28))')+24,'wheel clear of the river');
  assert.ok(Math.min(...[[x0,y1],[x1,y1]].map(([x,y])=>routeClear(x,y)))>100,'wheel clear of the walk');
  const play=(plan,count)=>game(`(()=>{const plan=${JSON.stringify(plan)};
    const wet=()=>{let worst=-99;for(const raft of rafts){if(raft.phase!=='held')continue;const c=Math.cos(raft.rotation),s=Math.sin(raft.rotation);
      for(let u=-1;u<=1.001;u+=.125)for(const v of [-1,1])for(const [x,y] of [[u*(raft.halfWidth+1),v*28],[v*(raft.halfWidth+1),u*28]]){
        const px=raft.x+x*c-y*s,py=raft.y+x*s+y*c;if(py>level.quay.bottom)continue;
        worst=Math.max(worst,px-quayEdge(level.quay.right,py),quayEdge(level.quay.left,py)-px);}}return worst;};
    startLevel(2);let worst=wet();
    for(let f=0;f<${count}&&!outcome;f++){if(plan[f])plan[f].forEach(i=>cut(i));advance(1/60);worst=Math.max(worst,wet());}
    return [outcome,worst<0,rafts.map(raft=>raft.phase).join('/')].join();})()`);
  assert.equal(play({0:[0,1,3,4],240:[6,7,8,9]},700),'won,true,docked/docked/docked');
  assert.equal(play({0:[0,1],150:[3,4],330:[6,7,8,9]},800),'won,true,docked/docked/docked');
  assert.equal(play({0:[6,7,8,9]},500),'lost,true,held/held/held');
  assert.equal(play({0:[0,1,3,4],240:[6,7,8]},700),',true,docked/docked/held');
  assert.equal(play({0:[2]},400),',true,held/held/held');
  assert.equal(play({0:[5]},400),',true,held/held/held');
}
// Reduced motion: the restored scene and the Continue button appear as the raft docks.
{
  const {elements:own, document:doc} = isolated();
  const game = createGame(new Map(),doc,true);
  assert.equal(game('level.name'),'Opening');
  assert.equal(own.get('#swipe-coach').hidden,false);
  game('buttons[0].events.click()');
  let count=0;
  while(game('rafts[0].phase')!=='docked'&&count<400){game('advance(1/60)');count++;}
  assert.equal(game('outcome'),'won');
  assert.equal(game('crossed'),1);
  assert.equal(game('restored'),1);
  assert.ok(own.get('#readout').dataset.result,'the result card is shown in the dock');
  assert.equal(own.get('#next').hidden,false);
  assert.equal(own.get('#next').textContent,'Continue');
  own.get('#next').events.click();
  assert.equal(game('level.name'),'Workshop');
}
// --- Sluice and Locks: the chapter finale ------------------------------------------
const gameAt = (cleared,reduced=false,extra=[]) => {
  const store = new Map([['after-the-flood-tutorial','1'],['after-the-flood-first-cut','1'],['after-the-flood-cleared',String(cleared)],...extra]);
  const own = isolated();
  const game = createGame(store,own.document,reduced);
  const watch = () => { const seen=[game('message.textContent')]; return {seen,step:(count)=>{
    for(let i=0;i<count&&!game('outcome');i++){game('advance(1/60)');const m=game('message.textContent');if(m!==seen.at(-1))seen.push(m);} }}; };
  return {store,own,game,watch,
    until:(test,limit=900)=>{let n=0;while(!game(test)&&n<limit){game('advance(1/60)');n++;}return n;}};
};
// The gate's numbers and cycle are unchanged, and gateState() gives the same states the
// simulation uses at every moment of the cycle.
{
  const {game} = gameAt(5);
  assert.equal(game('JSON.stringify(levels[3].gate)'),'{"x":203,"y":305,"reach":140,"shore":[70,339],"period":7.2,"opens":1.1,"openAt":1.8,"closes":4.05,"closedAt":4.75}');
  assert.equal(game('JSON.stringify(levels[4].gate)'),'{"x":240,"y":305,"shore":[60,420],"period":6.8,"opens":1,"openAt":1.7,"closes":3.75,"closedAt":4.45}');
  for(const stage of [3,4]){
    game(`startLevel(${stage})`);
    const labels=new Set();
    for(let i=0;i<500;i++){
      game('gateTime+=1/60');
      assert.equal(game('JSON.stringify(gateState())'),game('JSON.stringify(gateStateAt(gateTime%level.gate.period))'));
      labels.add(game('gateState().label'));
    }
    assert.deepEqual([...labels].sort(),['Closed','Closing','Open','Opening']);
  }
}
// Sluice: a loose raft is told when it will reach the gate, and it gets there on time.
{
  const {game,watch,until} = gameAt(3);
  game('for(let i=0;i<30;i++)advance(1/60)');
  const releasedAt=game('gateTime');
  const w=watch();
  game('cut(0);cut(1)');
  w.seen.push(game('message.textContent'));
  const eta=Number(/about ([\d.]+) s/.exec(game('message.textContent'))[1]);
  assert.ok(eta>.9&&eta<1.3,'about a second, as the intro says');
  until('arrivals.length');
  assert.ok(Math.abs(game('gateTime')-releasedAt-eta)<.15,'the raft arrives when the line said');
  assert.ok(Math.abs(game('arrivals[0].t')-game('rafts[0].etaMark'))<.15,'the solid mark lands on the dashed one');
  w.step(400);
  assert.equal(game('outcome'),'won');
  assert.ok(w.seen.includes('The raft is through the gate.'));
  // The payoff restores the sluice before the panel: the gate stands fully open.
  assert.equal(game('readout.dataset.result'),undefined);
  until('restored===1',400);
  assert.equal(game('readout.dataset.result'),undefined,'the card waits for the keeper to go in');
  until('readout.dataset.result',2400);
  assert.equal(game('entered'),1);
  assert.equal(game('readout.dataset.result'),'won');
  assert.equal(game('resultTitle.textContent'),'The sluice is working');
  assert.equal(game('next.textContent'),'Continue to Locks');
  assert.equal(game('levelButtons[4].dataset.fresh'),'true');
}
// Sluice: the three failure kinds stay distinct, and each retry recalls the last cause.
{
  const {game,watch} = gameAt(3);
  // Released late: the closing arms catch the loose raft and the gate shuts on it.
  game('for(let i=0;i<204;i++)advance(1/60);cut(0);cut(1)');
  let w=watch();w.step(400);
  assert.equal(game('outcome'),'lost');
  assert.ok(w.seen.includes('The raft is pressed against the closing gate.'));
  assert.equal(game('message.textContent'),'The gate had been closing for 0.4 s when the raft reached it, and it shut against the raft. Let it go earlier: once the lanterns turn amber, or early in the green.');
  // Released a little earlier: through the gate, but the closing arm pushed it off the dock.
  game('reset.events.click()');
  assert.equal(game('message.textContent'),'Try again. Last time, the gate had been closing for 0.4 s when the raft reached it.');
  game('for(let i=0;i<180;i++)advance(1/60);cut(0);cut(1)');
  w=watch();w.step(600);
  assert.equal(game('outcome'),'lost');
  assert.match(game('message.textContent'),/^The raft passed (left|right) of the dock\. It got through the gate, but the closing gate pushed it aside\. Let it go a little earlier, while the lanterns are amber or newly green\.$/);
  // Still held by a rope: hanging (on the Sluice's short ropes, clear of the gate) is not a loss.
  game('reset.events.click()');
  w=watch();game('cut(0)');w.step(330);
  assert.equal(game('outcome'),'');
  assert.equal(game('message.textContent'),'The raft is hanging on its right rope, right of the dock.');
  // Successful retry on a later opening.
  game('reset.events.click()');
  game('for(let i=0;i<440;i++)advance(1/60);cut(0);cut(1)');
  w=watch();w.step(500);
  assert.equal(game('outcome'),'won');
}
// Locks: letters and colours tie each raft to its ropes and lock; feedback names each
// raft on its own, including one docking while the other is still out.
{
  const {store,own,game,watch,until} = gameAt(4);
  assert.equal(game('level.name'),'Locks');
  assert.equal(game('markerLabel(0)+markerLabel(1)'),'AB');
  assert.equal(game('ropes.map(rope=>level.letters[rope.raft]).join("")'),'AAABBB');
  assert.equal(game('buttons.map(button=>button.textContent.slice(-1)).join("")'),'AAABBB');
  const w=watch();
  game('cut(0);cut(2)');
  assert.equal(game('message.textContent'),'Only its centre rope holds the left raft now. It swings around that rope.');
  w.step(400);
  assert.equal(game('message.textContent'),'The left raft is hanging on its centre rope, in line with lock A.');
  until('gateState().label==="Opening"');
  game('cut(1)');
  assert.equal(game('message.textContent'),'The left raft is loose. It will reach the gate in about 1.1 s.');
  until('rafts[0].phase==="docked"');
  assert.equal(game('message.textContent'),'The left raft is in lock A. The right raft is still out.');
  assert.equal(game('progress.textContent'),'Bridge restored: 1/2');
  // The right raft released while the gate is shut fails on its own account.
  until('gateState().label==="Closed"');
  game('cut(3);cut(4);cut(5)');
  w.step(300);
  assert.equal(game('outcome'),'lost');
  assert.match(game('message.textContent'),/^The right raft reached the (closed gate [\d.]+ s before it began to open\. It takes about a second to get there, so let it go once the lanterns turn amber|gate [\d.]+ s after it had closed\. Let it go once the lanterns turn amber, or early in the green)\.$/);
  game('reset.events.click()');
  assert.match(game('message.textContent'),/^Try again\. Last time, the right raft reached/);
  // Retry: release each raft in its own opening.
  until('gateState().label==="Opening"');game('cut(0);cut(1);cut(2)');
  until('rafts[0].phase==="docked"');
  until('gateState().label==="Opening"');game('cut(3);cut(4);cut(5)');
  until('outcome');
  assert.equal(game('outcome'),'won');
  assert.equal(store.get('after-the-flood-cleared'),'5');
  // The finale, in order: the span is down before anyone reaches it, each lantern lights only once the keeper has passed it, the
  // door stays shut until he comes to it, the house wakes only once he is in, and the card follows the last walker in, the lit
  // village and the hold. Every walker's steps sound (wood on the deck, stone on the quays); the door, shutters and cue once each.
  assert.equal(game('readout.dataset.result'),undefined);
  assert.equal(game('level.parade.walkers.map(walker=>walker.art).join()'),'keeper,carpenter,baker,miller');
  game('globalThis.heard=[];globalThis.Sfx={step:surface=>heard.push(surface),door:()=>heard.push("door"),reopen:()=>heard.push("reopen"),restored:()=>heard.push("restored"),lantern:()=>heard.push("lantern")}');
  const order=game(`(()=>{const out={span:true,lanterns:true,door:true,wake:true,card:true,frames:0};
    while(!paradeDone&&out.frames<1500){advance(1/60);out.frames++;
      const lead=paradeLead(),plan=paradePlan();
      if(lead>=level.span[0]-20&&spanDown()<1)out.span=false;
      if(lanternLitAt.some((t,i)=>t!=null&&lead<bridgeLampXs()[i]+3))out.lanterns=false;
      if(locksDoorOpen()>0&&plan.total-parade>40)out.door=false;
      if(awake>0&&parade<plan.total)out.wake=false;
      if(readout.dataset.result)out.card=false;}
    return JSON.stringify(out);})()`);
  const seen=JSON.parse(order);
  assert.deepEqual({...seen,frames:0},{span:true,lanterns:true,door:true,wake:true,card:true,frames:0},order);
  assert.ok(seen.frames/60>8&&seen.frames/60<10.5,'the finale runs '+seen.frames/60+' s');
  assert.equal(game('[entered,awake,locksDoorOpen(),lanternLitAt.filter(t=>t!=null).length].join()'),'1,1,1,3');
  // The lit, whole village holds (payoffHold) before the chapter screen, once.
  const held=until('readout.dataset.result',400);
  assert.ok(Math.abs(held/60-game('level.payoffHold'))<.05,'held '+held/60+' s');
  const heard=JSON.parse(game('JSON.stringify(heard)'));
  const count=name=>heard.filter(sound=>sound===name).length;
  assert.ok(count('wood')>=4*5&&count('stone')>=4,'steps: '+count('wood')+' on wood, '+count('stone')+' on stone');
  assert.equal(['door','reopen','restored','lantern'].map(count).join(),'1,1,1,3');
  game('delete globalThis.Sfx');
  assert.equal(own.elements.get('#result-title').textContent,'The village is whole again.');
  assert.equal(own.elements.get('#chapter-list').hidden,false);
  assert.equal(own.elements.get('#reset').title,'Replay Locks');
  assert.equal(own.elements.get('#next').textContent,'Replay from Workshop');
  // Chapter completion survives a reload: the restored scene and its panel come back.
  const again = isolated();
  const reloaded = createGame(store,again.document);
  assert.equal(reloaded('level.name+":"+outcome+":"+restored'),'Locks:won:1');
  assert.equal(reloaded('rafts.every(raft=>raft.phase==="docked")'),true);
  assert.equal(again.elements.get('#result-title').textContent,'The village is whole again.');
  assert.equal(again.elements.get('#chapter-list').hidden,false);
  assert.equal(reloaded('[parade===paradeEnd(),entered,awake,locksDoorOpen()].join()'),'true,1,1,1','the reloaded finale is shown finished');
  assert.equal(again.elements.get('#return-chapter').hidden,false);
  assert.equal(reloaded('levelButtons.every(button=>!button.disabled&&button.dataset.cleared===String(levelButtons.indexOf(button)<5))'),true);
  // Replaying any board keeps progress: Locks itself, then the Workshop and back.
  again.elements.get('#reset').events.click();
  assert.equal(reloaded('level.name+":"+outcome'),'Locks:');
  assert.equal(again.elements.get('#chapter-list').hidden,true);
  reloaded('levelButtons[1].events.click()');
  assert.equal(reloaded('level.name'),'Bakery');
  reloaded('cut(0);cut(1);cut(2);cut(3)');
  reloaded('for(let i=0;i<600&&!outcome;i++)advance(1/60)');
  assert.equal(reloaded('outcome'),'lost');
  assert.equal(store.get('after-the-flood-cleared'),'5');
  assert.equal(reloaded('levelButtons.every(button=>!button.disabled)'),true);
  assert.equal(createGame(store,isolated().document)('level.name+":"+outcome'),'Locks:won');
  // From the chapter screen, Replay from Workshop starts the first board.
  const third = isolated();
  const fromChapter = createGame(store,third.document);
  third.elements.get('#next').events.click();
  assert.equal(fromChapter('level.name+":"+outcome'),'Workshop:');
  assert.equal(store.get('after-the-flood-cleared'),'5');
}
// Locks geometry, fitted to locks-banks.webp: all six posts stand on the upper platform's flat top (y 46-80, x 60-420), never
// on its face or in the river; the deck is one piece from quay to quay (landing, lock A, span, lock B, landing) with no landing
// over a lock; and the rafts stay wholly on the water in both release orders, with partial cuts and with mistimed releases.
{
  const {game} = gameAt(4);
  assert.equal(game('ropes.every(rope=>rope.y>=52&&rope.y<=72&&rope.x>=70&&rope.x<=410)'),true,'every post on the platform top');
  assert.equal(game('ropes.map(rope=>rope.length.toFixed(1)).join()'),'62.5,70.0,62.5,62.5,70.0,62.5','each rope as long as the gap from its post to its raft');
  assert.equal(game('[pierStartOf(),pierEdge(),...rafts.flatMap(raft=>[raft.target-raft.halfWidth,raft.target+raft.halfWidth]),...level.span,width-pierEdge(true),width-pierStartOf()].join()'),'52,116,116,220,260,364,220,260,364,428');
  assert.ok(game('pierStartOf()<level.quay.left.at(-1)&&width-pierStartOf()>level.quay.right.at(-1)'),'both landings rest on the quays');
  game(`globalThis.offWater=()=>{let worst=-99;for(const raft of rafts){if(raft.phase==='docked')continue;
    const c=Math.cos(raft.rotation),s=Math.sin(raft.rotation);
    for(let u=-1;u<=1.001;u+=.125)for(const v of [-1,1])for(const [x,y] of [[u*(raft.halfWidth+1),v*28],[v*(raft.halfWidth+1),u*28]]){
      const px=raft.x+x*c-y*s,py=raft.y+x*s+y*c,[l,r]=py>level.quay.bottom?level.channel:[quayEdge(level.quay.left,py),quayEdge(level.quay.right,py)];
      worst=Math.max(worst,px-r,l-px,101-py);}}return worst;}`);
  // plan: [condition to wait for, cuts to make then] in order; returns the outcome, whether every raft stayed on the water, the phases.
  const play=plan=>game(`(()=>{startLevel(4);let worst=offWater();
    for(const [wait,cuts] of ${JSON.stringify(plan)}){for(let f=0;f<900&&!outcome&&!eval(wait);f++){advance(1/60);worst=Math.max(worst,offWater());}cuts.forEach(i=>cut(i));}
    for(let f=0;f<600&&!outcome;f++){advance(1/60);worst=Math.max(worst,offWater());}
    return [outcome,worst<0,rafts.map(raft=>raft.phase).join('/')].join();})()`);
  const opening='gateState().label==="Opening"',closed='gateState().label==="Closed"&&gateTime>5';
  assert.equal(play([[opening,[0,1,2]],['rafts[0].phase==="docked"',[]],[opening,[3,4,5]]]),'won,true,docked/docked','A then B');
  assert.equal(play([[opening,[3,4,5]],['rafts[1].phase==="docked"',[]],[opening,[0,1,2]]]),'won,true,docked/docked','B then A');
  assert.equal(play([['true',[0,1,2,3,4,5]]]),'won,true,docked/docked','both let go together at the start of the cycle (inside the window)');
  assert.equal(play([['gateState().label==="Closing"',[0,1,2,3,4,5]]]).split(',').slice(0,2).join(),'lost,true','both let go as the gate closes');
  assert.equal(play([[closed,[3,4,5]]]).split(',').slice(0,2).join(),'lost,true','released while the gate is shut');
  for(const partial of [[0],[2],[0,1],[1,2],[0,2],[3],[5],[3,4],[4,5],[3,5]])
    assert.equal(play([['true',partial]]),',true,held/held','hanging on what is left of '+partial);
  assert.equal(play([['true',[0,2]],[opening,[1]]]).split(',')[1],'true','a raft let go after hanging stays on the water');
}
// Locks: the closing gate pushing a raft out of its lane is named as the cause.
{
  const {game,watch} = gameAt(4);
  game('for(let i=0;i<156;i++)advance(1/60);cut(0);cut(1);cut(2)');
  const w=watch();w.step(600);
  assert.equal(game('outcome'),'lost');
  assert.equal(game('message.textContent'),'The left raft passed right of lock A. It got through the gate, but the closing gate pushed it aside. Let it go a little earlier, while the lanterns are amber or newly green.');
}
// Legacy saves: a Locks save still plays Locks; a save that had already cleared all five
// boards (before the chapter screen existed) opens on the chapter screen.
{
  const {game} = gameAt(4,false,[]);
  assert.equal(game('level.name+":"+outcome'),'Locks:');
  const legacy = new Map([['after-the-flood-cleared','5']]);
  const own = isolated();
  const done = createGame(legacy,own.document);
  assert.equal(done('level.name+":"+outcome'),'Locks:won');
  assert.equal(own.elements.get('#swipe-coach').hidden,true);
  assert.equal(own.elements.get('#result-title').textContent,'The village is whole again.');
  assert.equal(legacy.get('after-the-flood-cleared'),'5');
}
// Reduced motion: Sluice and Locks show the restored scene and panel the moment the last
// raft docks; the keyboard Cut buttons still finish both boards.
for(const [stage,title,nextText] of [[3,'The sluice is working','Continue to Locks'],[4,'The village is whole again.','Replay from Workshop']]){
  const {own,game,until} = gameAt(stage,true);
  until('gateState().label==="Opening"');
  game('buttons.forEach(button=>button.events.click({detail:0}))');
  until('outcome');
  assert.equal(game('outcome'),'won');
  assert.equal(game('crossed+restored'),2);
  assert.equal(own.elements.get('#result-title').textContent,title);
  assert.equal(own.elements.get('#next').textContent,nextText);
  assert.equal(own.elements.get('#next').hidden,false);
  assert.equal(game('keyboardCut'),true);
  // The finale is shown finished: everyone indoors, the door open, the windows lit; no stand-in villagers are drawn.
  if(stage===4){
    assert.equal(game('[parade===paradeEnd(),entered,awake,locksDoorOpen()].join()'),'true,1,1,1');
    game('globalThis.standIns=0;drawVillager=()=>standIns++;draw()');
    assert.equal(game('standIns'),0);
  }
}
// Every frame starts from the same drawing state, whatever the last frame or the last board left on the canvas (V6.2).
{
  const {game} = gameAt(4);
  game("ctx.lineCap='butt';ctx.globalAlpha=.3;ctx.globalCompositeOperation='lighter';ctx.shadowBlur=4;resetDrawingState()");
  assert.equal(game('[ctx.lineCap,ctx.globalAlpha,ctx.globalCompositeOperation,ctx.shadowBlur].join()'),'round,1,source-over,0');
  assert.ok(game("String(draw).indexOf('resetDrawingState()')<String(draw).indexOf('drawWorld()')"),'draw() resets the state before it draws');
}
// Mill middle release window with the Cut controls (keyboard), kept as the baseline for
// real-phone comparison: with both supports docked, the middle seats when the second
// bank's ropes go within 300 ms of the first bank's (600 ms when the right bank goes
// first, on the Mill's own banks), and misses 50-100 ms later. Swipes are covered by the block after this one.
{
  const {game} = gameAt(2);
  const trial=(first,second,ms)=>{
    game('startLevel(2);cut(0);cut(1);cut(3);cut(4);for(let i=0;i<600&&!(rafts[0].phase==="docked"&&rafts[1].phase==="docked");i++)advance(1/60)');
    game(`${first.map(i=>`cut(${i})`).join(';')};for(let i=0;i<${Math.round(ms*.12)};i++)advance(1/120);${second.map(i=>`cut(${i})`).join(';')}`);
    game('for(let i=0;i<900&&!outcome;i++)advance(1/60)');
    return game('outcome');
  };
  assert.equal(trial([6,7],[8,9],300),'won');
  assert.equal(trial([6,7],[8,9],350),'lost');
  assert.equal(trial([8,9],[6,7],600),'won');
  assert.equal(trial([8,9],[6,7],700),'lost');
}
// Mill middle release by swipe: once both supports have docked, one continuous stroke
// across all four middle ropes frees the section as one cut would, whichever bank it
// crosses first, at a comfortable (0.8 s) or quick (0.3 s) pace. The section stays steady
// only while that stroke goes on (at most swipeHoldTime): a missed rope stays tied and the
// section swings on it once the finger lifts, and an early release still loses.
{
  const {own,game} = gameAt(2);
  const events=own.elements.get('canvas').events;
  const ready=()=>game('startLevel(2);cut(0);cut(1);cut(3);cut(4);for(let i=0;i<600&&!(rafts[0].phase==="docked"&&rafts[1].phase==="docked");i++)advance(1/60)');
  // A finger stroke along a path, one move per frame. The Mill's middle ropes lie on both banks at
  // different heights, so the stroke runs down across the two left-bank ropes (x lx), over the river and
  // up across the two right-bank ropes (x rx); `back` runs it the other way.
  const route=(lx,rx,back)=>{const forward=[[lx,116],[lx,188],[rx,152],[rx,90]];return back?forward.reverse():forward;};
  const stroke=(points,seconds,lift=true)=>{
    const count=Math.round(seconds*60),lengths=points.slice(1).map((b,i)=>Math.hypot(b[0]-points[i][0],b[1]-points[i][1])),total=lengths.reduce((a,b)=>a+b,0);
    const at=k=>{let rest=total*k/count,i=0;while(i<lengths.length-1&&rest>lengths[i]){rest-=lengths[i];i++;}
      const u=Math.min(1,rest/lengths[i]);return {x:points[i][0]+(points[i+1][0]-points[i][0])*u,y:points[i][1]+(points[i+1][1]-points[i][1])*u};};
    events.pointerdown({clientX:points[0][0],clientY:points[0][1],pointerId:7,button:0});
    for(let k=1;k<=count;k++){
      game('advance(1/60)');
      const {x,y}=at(k);events.pointermove({clientX:x,clientY:y,pointerId:7});
    }
    if(lift)events.pointerup({clientX:points.at(-1)[0],clientY:points.at(-1)[1],pointerId:7});
  };
  const middleCuts=()=>game('ropes.slice(6).map(rope=>rope.cut?1:0).join("")');
  const moved=()=>game('Math.hypot(rafts[2].x-level.rafts[2].x,rafts[2].y-level.rafts[2].y)');
  const play=()=>game('for(let i=0;i<600&&!outcome;i++)advance(1/60)');
  for(const seconds of [.8,.3])for(const back of [false,true])for(const [lx,rx] of [[100,285],[125,300]]){
    ready();stroke(route(lx,rx,back),seconds);
    assert.equal(middleCuts(),'1111',`${seconds}s stroke, back ${back}, x ${lx}/${rx}`);
    // The banks really are cut apart in time (beyond the Cut-control window above).
    const span=game('Math.max(...ropes.slice(6).map(rope=>rope.cutAt))-Math.min(...ropes.slice(6).map(rope=>rope.cutAt))');
    assert.ok(span>(seconds>.5?.35:.1),'first-to-last cut '+span);
    play();
    assert.equal(game('outcome'),'won',`${seconds}s stroke, back ${back}, x ${lx}/${rx}`);
  }
  // A partial stroke that stops mid-river: the right-bank ropes are cut, the left-bank ones
  // stay tied. The section holds while the finger is down and swings once it lifts.
  ready();stroke([[285,90],[285,152],[215,168]],.4,false);
  assert.equal(middleCuts(),'0011');
  game('for(let i=0;i<12;i++)advance(1/60)');
  assert.equal(moved(),0,'steady while the stroke goes on');
  events.pointerup({clientX:215,clientY:168,pointerId:7});
  game('for(let i=0;i<60;i++)advance(1/60)');
  assert.ok(moved()>30,'swings on the ropes left tied once the finger lifts');
  assert.equal(game('attachedLines(rafts[2]).map(rope=>rope.name).join()'),'Upper raft rope 1,Upper raft rope 2');
  play();
  assert.equal(game('outcome'),'','still hanging on its left-bank ropes');
  // Keeping the finger down does not keep the section steady for long.
  ready();stroke([[285,90],[285,152],[215,168]],.3,false);
  game('for(let i=0;i<30;i++)advance(1/60)');
  assert.equal(moved(),0);
  game(`for(let i=0;i<${Math.ceil(60*1.2)};i++)advance(1/60)`);
  assert.ok(moved()>30,'swings once swipeHoldTime has passed');
  events.pointerup({clientX:215,clientY:168,pointerId:7});
  // Released before its supports dock, the section still reaches its gap too early.
  for(const back of [false,true]){
    game('startLevel(2)');stroke(route(110,290,back),.3);
    assert.equal(middleCuts(),'1111');
    play();
    assert.equal(game('outcome'),'lost');
    assert.equal(game('message.textContent'),'The middle section reached the middle gap before the left raft and the right raft had docked, so it could not seat.');
  }
  // The Cut controls keep the old timing: the section swings as soon as one bank's ropes go.
  ready();
  game('buttons[8].events.click({detail:0});buttons[9].events.click({detail:0});for(let i=0;i<12;i++)advance(1/60)');
  assert.ok(moved()>3);
  // Only the Mill middle section has this; the other boards' rafts swing during a stroke.
  assert.equal(game('levels.flatMap((board,i)=>board.rafts.filter(raft=>raft.steadyInSwipe).map(()=>board.name)).join()'),'Mill');
  game('startLevel(1)');
  events.pointerdown({clientX:80,clientY:100,pointerId:8,button:0});
  for(let y=110;y<=290;y+=10){game('advance(1/60)');events.pointermove({clientX:80,clientY:y,pointerId:8});}
  assert.equal(game('ropes.slice(0,3).every(rope=>rope.cut)'),true);
  assert.equal(game('ropes[3].cut'),false,'the stroke stops above the left guide rope');
  game('for(let i=0;i<12;i++)advance(1/60)');
  assert.ok(game('Math.hypot(rafts[0].x-level.rafts[0].x,rafts[0].y-level.rafts[0].y)')>3,'the Bakery raft swings while the finger is still down');
  events.pointerup({clientX:80,clientY:290,pointerId:8});
}
// Mill by keyboard: once both supports dock, tick any of the middle section's attached
// ropes and cut them on the same step. Unticked ropes stay tied; the selection clears on
// restart, board change, or when a ticked rope is cut another way.
{
  const {own,game,until} = gameAt(2);
  const group=()=>game('groupCut');
  const tick=(...indices)=>{for(const i of indices){const check=group().checks.find(check=>check.index===i);check.input.checked=true;check.input.events.change();}};
  const press=()=>group().button.events.click({detail:0});
  const state=()=>game('groupCut.checks.map(check=>(check.input.checked?"x":"-")+(check.input.disabled?"d":"e")).join(" ")');
  const dockSupports=()=>{for(const i of [0,1,3,4])game(`buttons[${i}].events.click({detail:0})`);until('rafts[0].phase==="docked"&&rafts[1].phase==="docked"',900);};
  assert.equal(game('groupCut.checks.map(check=>check.index).join()'),'6,7,8,9');
  // Not before both supports have docked.
  assert.equal(state(),'-d -d -d -d');
  assert.equal(game('groupCut.button.disabled'),true);
  assert.equal(game('groupCut.note.textContent'),'Available once the left raft and the right raft have docked.');
  dockSupports();
  assert.equal(state(),'-e -e -e -e');
  assert.equal(game('groupCut.note.textContent'),'0 of 4 attached ropes selected.');
  assert.equal(game('groupCut.button.disabled'),true);
  // All four, cut on the same step: the section seats and keyboard focus lands on Continue.
  tick(6,7,8,9);
  assert.equal(game('ropes.slice(6).every(rope=>rope.selected)'),true,'selected ropes are marked on the board');
  assert.equal(game('groupCut.note.textContent'),'4 of 4 attached ropes selected.');
  assert.equal(game('groupCut.button.disabled'),false);
  press();
  assert.equal(game('new Set(ropes.slice(6).map(rope=>rope.cut&&rope.cutAt)).size===1&&ropes[6].cut'),true,'all four parted at the same moment');
  assert.equal(game('ropes.some(rope=>rope.selected)'),false);
  until('outcome',900);
  assert.equal(game('outcome'),'won');
  until('!next.hidden',900);
  assert.equal(game('keyboardCut'),true);
  // A partial selection: only the ticked ropes are cut; the others stay attached.
  game('startLevel(2)');dockSupports();
  tick(6,9);press();
  assert.equal(game('ropes.slice(6).map(rope=>rope.cut?1:0).join("")'),'1001');
  assert.equal(state(),'-d -e -e -d');
  assert.equal(game('groupCut.note.textContent'),'0 of 2 attached ropes selected.');
  game('for(let i=0;i<240;i++)advance(1/60)');
  assert.equal(game('outcome'),'');
  assert.equal(game('attachedLines(rafts[2]).map(rope=>rope.name).join()'),'Upper raft rope 2,Upper raft rope 3');
  // A ticked rope cut another way (its own Cut button, or a swipe) leaves the selection.
  game('startLevel(2)');dockSupports();
  tick(6,7,9);
  game('buttons[6].events.click({detail:0})');
  assert.equal(state(),'-d xe -e xe');
  assert.equal(game('groupCut.note.textContent'),'2 of 3 attached ropes selected.');
  const events=own.elements.get('canvas').events;
  events.pointerdown({clientX:285,clientY:90,pointerId:11,button:0});
  for(let k=1;k<=12;k++){game('advance(1/60)');events.pointermove({clientX:285,clientY:90+62*k/12,pointerId:11});}
  events.pointerup({clientX:285,clientY:152,pointerId:11});
  assert.equal(game('ropes.slice(6).map(rope=>rope.cut?1:0).join("")'),'1011');
  assert.equal(state(),'-d xe -d -d');
  assert.equal(game('ropes.filter(rope=>rope.selected).map(rope=>rope.name).join()'),'Upper raft rope 2');
  // Restart and a board change both clear the selection.
  game('startLevel(2)');dockSupports();
  tick(7,8);
  own.elements.get('#reset').events.click();
  assert.equal(game('ropes.some(rope=>rope.selected)'),false);
  assert.equal(state(),'-d -d -d -d');
  dockSupports();tick(8);
  game('startLevel(1)');
  assert.equal(game('groupCut'),null);
  game('startLevel(2)');
  assert.equal(game('ropes.some(rope=>rope.selected)')+' '+state(),'false -d -d -d -d');
  // Released early by the group, the section still reaches its gap before its supports.
  game('startLevel(2)');
  game('cut(0);cut(1);cut(3);cut(4);for(let i=0;i<30;i++)advance(1/60)');
  assert.equal(state(),'-d -d -d -d','not while the supports are still drifting in');
  // Only the Mill has the group.
  for(const stage of [0,1,3,4]){game(`startLevel(${stage})`);assert.equal(game('groupCut'),null);}
}
// Workshop polish: every effect starts from its gameplay event, and only on the Workshop.
{
  const {own,game,until} = gameAt(0);
  const events=own.elements.get('canvas').events;
  assert.equal(game('level.name'),'Workshop');
  // A swipe across the left raft's upper ropes snaps each one where the finger crossed it,
  // and the slack lower rope twangs the frame it draws tight and takes the load.
  events.pointerdown({clientX:66,clientY:228,pointerId:9,button:0});
  events.pointermove({clientX:66,clientY:320,pointerId:9});
  events.pointerup({clientX:66,clientY:320,pointerId:9});
  assert.equal(game('effects.filter(effect=>effect.kind==="snap").length'),2);
  assert.ok(game('effects.every(effect=>Math.abs(effect.x-66)<.01)'),'snaps sit where the swipe crossed the ropes');
  assert.ok(game('ropes[0].cutPoint&&ropes[1].cutPoint&&!ropes[2].cut'));
  game('advance(1/60)');
  assert.ok(game('!ropes[2].working'),'the lower rope is still slack');
  const taken=until('ropes[2].working');
  assert.ok(taken>10&&taken<60&&game('ropes[2].loadAt===elapsed'),'the lower rope twangs as it starts to pull: '+taken);
  // Contact: the seams light the frame the raft touches the crossing, not before.
  until('rafts[0].phase!=="held"||effects.some(effect=>effect.kind==="seam")');
  assert.equal(game('rafts[0].phase'),'seating');
  assert.equal(game('effects.filter(effect=>effect.kind==="seam"&&effect.at===elapsed).length'),2);
  // Seated: the settle starts the frame it docks.
  until('rafts[0].phase==="docked"');
  assert.equal(game('rafts[0].settledAt===elapsed'),true);
  game('cut(3);cut(4);cut(5)');
  until('outcome');
  assert.equal(game('outcome'),'won');
  // Each lantern lights as the carpenter reaches it, all before the workshop door glows;
  // then the lit bridge holds for payoffHold before the panel.
  assert.equal(game('lanternLitAt.length'),0);
  let lit=0;
  while(game('restored<1')){
    game('advance(1/60)');
    const count=game('lanternLitAt.filter(time=>time!=null).length');
    assert.ok(count>=lit);lit=count;
    assert.ok(game('lanternLitAt.every((time,i)=>time==null||lanternWalker()>=workshopBridgeLanterns[i]+3)'));
  }
  assert.equal(lit,game('workshopBridgeLanterns.length'),'every lantern is lit before the door opens');
  assert.equal(own.elements.get('#next').hidden,true,'the lit bridge holds before the panel');
  // The hold starts when the carpenter has gone in (entered), not when the door opens.
  until('entered>=1');
  assert.equal(own.elements.get('#next').hidden,true,'the carpenter is in; the lit bridge still holds');
  const held=until('!next.hidden');
  assert.ok(Math.abs(held/60-game('level.payoffHold'))<.05,'held '+held/60+' s');
  // Every board has the polished treatment; the opening keeps its old cut and dock feedback.
  game('startLevel(TUTORIAL);cut(0);for(let i=0;i<30;i++)advance(1/60)');
  assert.equal(game('effects.length+String(ropes[0].cutPoint)'),'0undefined');
  assert.equal(game('levels.filter(board=>board.polished).map(board=>board.name).join()'),'Workshop,Bakery,Mill,Sluice,Locks');
}
// Workshop art set: only the Workshop uses it, its images come from art/workshop, and
// the bank fit keeps the painted door and window on the board. Until the images load
// (never, in this harness) the canal art is drawn and nothing throws.
{
  const {game} = gameAt(0);
  assert.equal(game('levels.filter(board=>board.dusk).map(board=>board.name).join()'),'Workshop');
  assert.equal(game('Boolean(tutorialLevel.dusk)'),false);
  assert.equal(game('Object.values(workshopArt).map(image=>image.src).join()'),
    ['water','banks','raft','doorway','reference-glints','bridge-lanterns'].map(name=>'./art/workshop/workshop-'+name+'.webp').join());
  assert.equal(game('workshopReady()'),null);
  game('draw();cut(0);cut(1);for(let i=0;i<240;i++)advance(1/60);draw()');
  // Shifts between the listed rows are straight-line blends, and hold past the ends.
  assert.equal(game('alongRows([[0,2],[100,12]],50)'),7);
  assert.equal(game('alongRows([[0,2],[100,12]],700)'),12);
  // The door and window land fully on the board, right of the quay the fit eases.
  for(const shape of ['workshopDoor','workshopWindow']){
    const [left,right]=game(`(()=>{const s=${shape},x=onHouse(s.x,s.y);return [x,x+s.w];})()`);
    assert.ok(left>=game('workshopFit.house.at')&&right<=480,shape+' '+left+'..'+right);
  }
  // The near-bank lantern stays on the left bank, clear of the left pier's gap.
  assert.ok(game('bankLantern.x<pierEdge()&&bankLantern.y<bridgeY'));
}
// Workshop reflections: whole sprites cut from the approved reference, at the sizes and
// places they were cut for. The bank lantern's run from just above it to the pier and again
// below the pier; each bridge lamp's start below the deck and follow the lamp's own light;
// under reduced motion they are still and fully lit with the win.
{
  // Values cross from the game's own context, so compare plain copies.
  const board=gameAt(0).game;
  const plain=value=>JSON.parse(JSON.stringify(value)),g=expr=>plain(board(expr));
  const layout=JSON.parse(readFileSync(resolve(__dirname,'..','glints-layout.json'),'utf8'));
  assert.deepEqual(g('workshopGlintSprites'),layout,'sprite rectangles match glints-layout.json');
  const bank=g('workshopGlints.bank'),bridge=g('workshopGlints.bridge');
  const lantern=g('bankLantern'),deckBottom=g('bridgeY')+28;
  assert.deepEqual(bank.map(piece=>piece.sprite),['bankUpper','bankLower']);
  for(const piece of bank){
    assert.ok(piece.width>=50&&piece.width<=56&&piece.height>=85&&piece.height<=97&&piece.alpha===.9,JSON.stringify(piece));
    assert.ok(piece.x>lantern.x,'bank reflection sits on the water beside the lantern');
  }
  assert.ok(Math.abs(bank[0].y-(lantern.y-20))<=6,'starts about 20 px above the lantern');
  assert.ok(bank[0].y+bank[0].height>=g('bridgeY')-12,'reaches the pier');
  assert.ok(Math.abs(bank[1].y-500)<=4,'continues from the first open water below the pier');
  assert.deepEqual(bridge.map(b=>b.sprite),['bridge0','bridge1','bridge2','bridge3']);
  assert.deepEqual(g('workshopBridgeLanterns'),[102,184,270,347]);
  assert.equal(bridge.length,g('workshopBridgeLanterns.length'));
  for(const b of bridge)assert.ok(b.width>=54&&b.width<=60&&b.height>=96&&b.height<=112&&b.alpha>=.9&&b.alpha<=.95,JSON.stringify(b));
  assert.equal(new Set(bridge.map(b=>b.alpha)).size,bridge.length,'bridge reflections vary in strength');
  assert.ok(Math.abs(g('workshopGlints.bridgeTop')-deckBottom)<=3,'bridge reflections start below the deck');
  const watch=game=>{
    game(`workshopLayers={};workshopArt.glints={complete:true,naturalWidth:576};
      globalThis.__glints=[];drawGlintSprite=o=>__glints.push(o);`);
    return ()=>plain(game('(()=>{__glints=[];drawWorkshopGlints();return __glints.map(o=>[o.sprite,o.x,+o.alpha.toFixed(3)]);})()'));
  };
  for(const reduced of [false,true]){
    const {game,until}=gameAt(0,reduced),seen=watch(game);
    assert.deepEqual(seen(),bank.map(piece=>[piece.sprite,piece.x,piece.alpha]),'only the bank lamp before the win');
    game('cut(0);cut(1)');until('rafts[0].phase==="docked"');
    game('cut(3);cut(4);cut(5)');until('outcome');
    assert.equal(game('outcome'),'won');
    const first=seen(),lamps=g('workshopBridgeLanterns');
    assert.equal(first.length,bank.length+bridge.length);
    assert.deepEqual(first.slice(bank.length).map(([,x])=>x),lamps,'each reflection under its lamp');
    if(!reduced)until('crossed>=1');
    const lit=seen();
    assert.ok(Math.abs(lit[0][2]-bank[0].alpha)<=bank[0].alpha*.035,'the upper bank reflection keeps its intensity (within its 3% flicker)');
    assert.ok(lit[1][2]<bank[1].alpha*.4,'the lower bank reflection softens when the first bridge lamp is lit');
    if(reduced)assert.deepEqual(first.slice(bank.length).map(([,,a])=>a),bridge.map(b=>b.alpha));
    else{
      assert.ok(first.slice(bank.length).some(([,,a])=>a<.001),'bridge reflections wait for their lamps');
      lit.slice(bank.length).forEach(([,,a],i)=>assert.ok(Math.abs(a-bridge[i].alpha)<=bridge[i].alpha*.07,'lamp '+i+' fully lit after the crossing (within its flicker): '+a));
    }
  }
}
// Animated reflections vary locally while their destination rows stay anchored.
{
  for(const reduced of [false,true]){
    const {game}=gameAt(0,reduced);
    const sample=time=>JSON.parse(game(`(()=>{
      elapsed=${time};
      const draws=[],original=ctx.drawImage,alpha=ctx.globalAlpha;
      ctx.drawImage=(image,sx,sy,sw,sh,x,y,w,h)=>draws.push({x,y,w,h,alpha:ctx.globalAlpha});
      try{drawGlintSprite({sprite:'bridge0',x:102,y:503,width:56,height:96,alpha:.93});}
      finally{ctx.drawImage=original;ctx.globalAlpha=alpha;}
      return JSON.stringify(draws);
    })()`));
    const first=sample(0),later=sample(.47);
    assert.equal(first.length,reduced?1:16);
    assert.deepEqual(first.map(({y,h})=>[y,h]),later.map(({y,h})=>[y,h]));
    if(reduced)assert.deepEqual(first,later,'reduced motion uses one unchanged reflection sprite');
    else{
      const shift=first.map(({x,w},i)=>later[i].x+later[i].w/2-x-w/2);
      assert.ok(shift.some(delta=>delta>.05)&&shift.some(delta=>delta<-.05),'different bands move in different directions');
      assert.ok(first.some(({alpha},index)=>Math.abs(alpha-later[index].alpha)>.01));
      assert.ok(later.every(({x,w})=>Math.abs(x+w/2-102)<3),'the reflection stays under the lamp');
    }
  }
}
// Fine highlights drift with the current and stay still on replay of a given instant.
for(const reduced of [false,true]){
  const {game}=gameAt(0,reduced);
  const flecks=t=>JSON.parse(game(`(()=>{
    elapsed=${t};
    const marks=[],fill=ctx.fillRect;
    ctx.fillRect=(x,y,w,h)=>marks.push([x,y,w,h,ctx.globalAlpha]);
    try{drawGlintSprite({sprite:'bridge0',x:102,y:501,width:56,height:102,alpha:.93});}
    finally{ctx.fillRect=fill;}
    return JSON.stringify(marks);
  })()`));
  const a=flecks(0),b=flecks(.1);
  assert.deepEqual(a,flecks(0));
  if(reduced){assert.deepEqual(a,[]);assert.deepEqual(b,[]);}
  else{
    assert.ok(a.length>0 && b.length>0);
    assert.ok(a.some((m,i)=>b[i] && b[i][1]>m[1] && b[i][4]!==m[4]));
    assert.ok([...a,...b].every(([x,y,w,h,opacity])=>x>74 && x+w<130 && y>=501 && y<604 && opacity>=0 && opacity<=.93));
  }
}
// Reduced motion on the Workshop: no lantern flares, and the panel comes with the win.
{
  const {own,game,until} = gameAt(0,true);
  game('cut(0);cut(1)');until('rafts[0].phase==="docked"');
  game('cut(3);cut(4);cut(5)');until('outcome');
  assert.equal(game('outcome'),'won');
  assert.equal(own.elements.get('#next').hidden,false);
  assert.equal(game('lanternLitAt.length+crossed+restored'),2);
}
// Sluice without a timing strip: going by the lanterns alone wins. Letting go as they turn amber (the gate starts to
// open) or green (fully open) gets through; late in the green (1.2 s into it) meets the closing gate.
for(const [cue,wait,result] of [['amber','gateState().label==="Opening"',0,'won'],['green','gateState().label==="Open"',0,'won'],['late green','gateState().label==="Open"',72,'lost']].map(([c,w,d,r])=>[c,[w,d],r])){
  const {game,until} = gameAt(3);
  until('gateState().label==="Closed"&&gateTime>2');until(wait[0]);game(`for(let i=0;i<${wait[1]};i++)advance(1/60);cut(0);cut(1)`);
  until('outcome',900);
  assert.equal(game('outcome'),result,cue);
}
// The Sluice's gate water follows the leaves as drawn: after a late win that docks while the cycle says Closed, the
// gate winds open and none of its foam is left on open water. The Locks' does too, and theirs counts only the part of each
// leaf over the water (22 units of it run on into the quay wall): none is left once the leaves are in the walls.
{
  const {game,until} = gameAt(3);
  game('while(gateTime%level.gate.period<2.85)advance(1/60);cut(0);cut(1)');
  until('outcome',900);
  assert.equal(game('outcome'),'won');
  assert.notEqual(game('gateState().label'),'Open','the cycle has moved on by the win');
  assert.ok(game('gateContactState().span')>0,'the leaves are still out when the raft docks');
  until('crossed>=.4',600);
  assert.equal(game('gateContactState().span'),0);
  assert.equal(game('gateContactState().tipStrength(-1)+gateContactState().tipStrength(1)'),0);
  game('startLevel(4)');until('gateState().label==="Closing"');
  assert.equal(game('gateContactState().opening'),game('gateState().opening'));
  assert.equal(game('leafHidden()'),22);
  game('startLevel(4)');
  assert.equal(game('gateContactState().fade'),1,'shut: the whole face is in the water');
  until('gateState().label==="Open"');
  assert.equal(game('gateContactState().fade+gateContactState().tipStrength(-1)+gateContactState().tipStrength(1)'),0,'open: the leaves are in the walls');
  game('startLevel(4)');until('gateState().label==="Opening"');game('cut(0);cut(1);cut(2)');until('rafts[0].phase==="docked"');
  until('gateState().label==="Opening"');game('cut(3);cut(4);cut(5)');until('outcome',900);
  assert.equal(game('outcome'),'won');
  until('crossed>=.4',600);
  assert.equal(game('gateContactState().fade+gateContactState().tipStrength(-1)+gateContactState().tipStrength(1)'),0,'restored: wound open, no gate foam');
}
// Gate-board lines describe timing and causes; none prescribe a cut order.
{
  const {game,watch} = gameAt(4);
  const lines=new Set();
  for(const plan of ['cut(0);cut(2)','cut(1);cut(2)','cut(0);cut(1);cut(2);cut(3);cut(4);cut(5)']){
    game('startLevel(4)');
    const w=watch();game(plan);w.step(240);game('cut(0);cut(1);cut(2)');w.step(700);
    w.seen.forEach(line=>lines.add(line));
  }
  for(const line of lines)assert.doesNotMatch(line,spoiler,line);
}

// Saved progress outside 0..5 is brought into range instead of dropped; anything that is not a number counts as 0.
for(const [value,board,count] of [['9','Locks',5],['5.8','Locks',5],['5','Locks',5],['-1','Workshop',0],['2.5','Mill',2],['abc','Workshop',0],['','Workshop',0],['Infinity','Workshop',0]]){
  const {game,own}=gameAt(value);
  assert.equal(game('cleared'),count,'cleared from '+JSON.stringify(value));
  assert.equal(game('level.name'),board,'board from '+JSON.stringify(value));
  assert.equal(own.elements.get('#result-title').textContent==='The village is whole again.',count===5,'chapter card from '+JSON.stringify(value));
}
// The restored Mill's scene audio (water and stones; the painted wheel stands still) starts once the mill is awake,
// with or without reduced motion, and stops when the board restarts.
for(const reduced of [false,true]){
  const {game,until}=gameAt(2,reduced);
  game('globalThis.heard=[];globalThis.Sfx={mill:v=>heard.push("mill "+v),reset:()=>heard.push("reset")}');
  game('cut(0);cut(1);cut(3);cut(4);for(let i=0;i<360;i++)advance(1/60);cut(6);cut(7);cut(8);cut(9)');
  until('outcome');
  assert.equal(game('outcome'),'won');
  if(!reduced){
    assert.equal(game('heard.filter(h=>h.startsWith("mill")).length'),0,'no mill bed before the miller is in');
    until('awake>=1',1200);
  }
  assert.equal(game('heard.filter(h=>h.startsWith("mill")).join()'),'mill 0.4',(reduced?'reduced motion':'motion')+': the mill bed starts once, when the mill is awake');
  game('startLevel(2)');
  assert.equal(game('heard.at(-1)'),'reset','restarting stops it');
  game('delete globalThis.Sfx');
}

console.log('Passed the opening, Workshop, Bakery, Mill, Sluice and Locks (feedback, failure and retry, payoffs, Continue), the chapter screen across reloads and replays, reduced-motion completions, all five puzzles, timed releases, legacy resume at Sluice and Locks, out-of-range saves, the sound of the restored Mill, and the swipe demo.');
