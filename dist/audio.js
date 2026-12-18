'use strict';
// After the Flood: all sound. Nothing is downloaded: every sound is synthesised here with
// the Web Audio API, so there are no audio licences to carry (see AUDIO.md).
//
//   one master chain: buses -> master -> compressor (so overlapping sounds cannot clip)
//   ambience bus  river bed, ducked a little under foreground sounds
//   sfx bus       ropes, raft, water, footsteps, door, lanterns
//   cue bus       the short musical resolution (one at a time)
//
// game.js calls Sfx.<event>() where the event happens and knows nothing about nodes.
// Everything is a no-op until the sound button has been pressed (browser autoplay rules),
// and again after it is switched off, when the context is suspended and every timer stops.
(()=>{
const AC=window.AudioContext||window.webkitAudioContext;
const rnd=(a,b)=>a+Math.random()*(b-a);
const jit=(x,k)=>x*(1+(Math.random()*2-1)*k);
let ctx=null,on=false,master,sfx,amb,ambDuck,reverbIn,distant,white,wash=null,cue=null,voices=0;
let gurgleTimer=0,workshopTimer=0,nextCreak=0,nextSlosh=0,millTimer=0,millBed=null,millLevel=0;
const want={workshop:false};
const AMBIENCE=.07;                              // river level: well behind every foreground sound

const running=()=>on&&ctx&&ctx.state==='running'&&!document.hidden;
const gain=value=>{const node=ctx.createGain();node.gain.value=value;return node;};

// Looping noise that joins itself: the last second is cross-faded into the first, so the
// loop has no seam. Long buffers (10 to 17 s, different lengths per layer) keep any
// repetition far below notice; the layers also drift against each other.
function noiseBuffer(seconds,kind,channels){
  const rate=ctx.sampleRate,length=Math.floor(seconds*rate),fade=Math.floor(rate*1.2);
  const buffer=ctx.createBuffer(channels,length,rate);
  for(let c=0;c<channels;c++){
    const raw=new Float32Array(length+fade);
    let b=0,b0=0,b1=0,b2=0;
    for(let i=0;i<raw.length;i++){
      const w=Math.random()*2-1;
      if(kind==='brown'){b=(b+.02*w)/1.02;raw[i]=b*3.5;}
      else if(kind==='pink'){
        b0=.99765*b0+w*.099046;b1=.963*b1+w*.2965164;b2=.57*b2+w*1.0526913;
        raw[i]=(b0+b1+b2+w*.1848)*.2;
      }else raw[i]=w;
    }
    const data=buffer.getChannelData(c);
    for(let i=0;i<length;i++){
      if(i<fade){const u=i/fade*Math.PI/2;data[i]=raw[i]*Math.sin(u)+raw[length+i]*Math.cos(u);}
      else data[i]=raw[i];
    }
  }
  return buffer;
}
// A small, dark, stereo room for the music and the far-off workshop.
function impulse(seconds){
  const rate=ctx.sampleRate,length=Math.floor(seconds*rate),buffer=ctx.createBuffer(2,length,rate);
  for(let c=0;c<2;c++){
    const data=buffer.getChannelData(c);let y=0;
    for(let i=0;i<length;i++){
      y+=((Math.random()*2-1)*(1-i/length)**2.6-y)*.3;
      data[i]=y;
    }
  }
  return buffer;
}
function lfo(param,depth,rate){
  const osc=ctx.createOscillator(),amount=gain(depth);
  osc.frequency.value=rate;osc.connect(amount);amount.connect(param);osc.start();
}

// --- Voices -------------------------------------------------------------------------
// Each one-shot builds its own small chain, stops itself and disconnects when it ends, so
// nothing accumulates however long the game runs. The cap drops detail in a pile-up
// rather than letting the page fall behind.
function finish(source,nodes){
  voices++;
  source.onended=()=>{voices--;for(const node of nodes)try{node.disconnect();}catch{}};
}
function route(last,nodes,{pan=0,send=0,dest=sfx}){
  let out=last;
  if(pan){const panner=ctx.createStereoPanner();panner.pan.value=Math.max(-1,Math.min(1,pan));out.connect(panner);out=panner;nodes.push(panner);}
  out.connect(dest);
  if(send){const s=gain(send);out.connect(s);s.connect(reverbIn);nodes.push(s);}
}
function tn(t,o={}){
  if(!ctx||voices>60)return;
  const {f=440,f2=f,dur=.2,type='sine',gain:peak=.05,attack=.005,detune=0,lp=0}=o;
  const osc=ctx.createOscillator(),env=ctx.createGain(),nodes=[osc,env];
  osc.type=type;osc.detune.value=detune;
  osc.frequency.setValueAtTime(f,t);
  if(f2!==f)osc.frequency.exponentialRampToValueAtTime(f2,t+dur);
  env.gain.setValueAtTime(.0001,t);
  env.gain.exponentialRampToValueAtTime(peak,t+Math.min(attack,dur*.6));
  env.gain.exponentialRampToValueAtTime(.0001,t+dur);
  let head=osc;
  if(lp){const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=lp;head.connect(filter);head=filter;nodes.push(filter);}
  head.connect(env);
  route(env,nodes,o);
  finish(osc,nodes);
  osc.start(t);osc.stop(t+dur+.05);
}
function nz(t,o={}){
  if(!ctx||voices>60)return;
  const {dur=.1,type='bandpass',f=1000,f2=f,q=1,gain:peak=.05,attack=.003}=o;
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),env=ctx.createGain(),nodes=[source,filter,env];
  source.buffer=white;filter.type=type;filter.Q.value=q;
  filter.frequency.setValueAtTime(f,t);
  if(f2!==f)filter.frequency.exponentialRampToValueAtTime(f2,t+dur);
  env.gain.setValueAtTime(.0001,t);
  env.gain.exponentialRampToValueAtTime(peak,t+Math.min(attack,dur*.6));
  env.gain.exponentialRampToValueAtTime(.0001,t+dur);
  source.connect(filter);filter.connect(env);
  route(env,nodes,o);
  finish(source,nodes);
  source.start(t,Math.random()*(white.duration-dur-.2));source.stop(t+dur+.05);
}
// Wood under strain: a sawtooth wavering at stick-slip rate, formant-filtered. Low and
// long for a raft or plank, higher and shorter for rope fibre.
function creak(t,o={}){
  if(!ctx||voices>60)return;
  const {f=105,dur=.3,gain:peak=.03,band=520,rise=1.12,pan=0,send=.1}=o;
  const osc=ctx.createOscillator(),wobble=ctx.createOscillator(),depth=gain(f*.3),
    filter=ctx.createBiquadFilter(),env=ctx.createGain(),nodes=[osc,wobble,depth,filter,env];
  osc.type='sawtooth';osc.frequency.setValueAtTime(f,t);osc.frequency.linearRampToValueAtTime(f*rise,t+dur);
  wobble.type='sawtooth';wobble.frequency.value=jit(34,.3);wobble.connect(depth);depth.connect(osc.frequency);
  filter.type='bandpass';filter.Q.value=7;
  filter.frequency.setValueAtTime(band,t);filter.frequency.linearRampToValueAtTime(band*rise,t+dur);
  env.gain.setValueAtTime(.0001,t);
  env.gain.exponentialRampToValueAtTime(peak,t+dur*.3);
  env.gain.exponentialRampToValueAtTime(.0001,t+dur);
  osc.connect(filter);filter.connect(env);
  route(env,nodes,{pan,send});
  finish(osc,nodes);
  osc.start(t);wobble.start(t);osc.stop(t+dur+.05);wobble.stop(t+dur+.05);
}
// A soft burst of bubbles: tiny rising sines, each one different.
function bubbles(t,count,{gain:peak=.01,pan=0,spread=.3}={}){
  for(let i=0;i<count;i++){
    const f=rnd(380,1000);
    tn(t+rnd(0,spread),{f,f2:f*rnd(1.5,2.1),dur:rnd(.04,.09),gain:peak*rnd(.5,1),attack:.008,pan:pan+rnd(-.2,.2),send:.15});
  }
}
// Foreground sounds lower the river a little for a moment so they stay clear of it.
function duck(depth,hold){
  if(!ambDuck)return;
  const t=ctx.currentTime;
  ambDuck.gain.cancelScheduledValues(t);
  ambDuck.gain.setTargetAtTime(depth,t,.03);
  ambDuck.gain.setTargetAtTime(1,t+hold,.4);
}

// --- River --------------------------------------------------------------------------
// Three stereo layers of looped noise: a deep body, the flow and a soft burble, all kept
// below about 2.4 kHz. Their filters and levels drift on unrelated slow cycles (7 to
// 30 s) so the sound keeps changing; occasional bubbles sit on top.
function startRiver(){
  const layer=(buffer,build)=>{
    const source=ctx.createBufferSource();source.buffer=buffer;source.loop=true;
    source.start(0,Math.random()*buffer.duration);build(source);
  };
  const bus=gain(1),tone=ctx.createBiquadFilter();
  tone.type='lowpass';tone.frequency.value=2600;tone.Q.value=.4;
  bus.connect(tone);tone.connect(amb);
  lfo(bus.gain,.12,.031);
  layer(noiseBuffer(17,'brown',2),source=>{
    const filter=ctx.createBiquadFilter(),level=gain(1);
    filter.type='lowpass';filter.frequency.value=360;
    source.connect(filter);filter.connect(level);level.connect(bus);lfo(level.gain,.18,.043);
  });
  layer(noiseBuffer(13,'pink',2),source=>{
    const filter=ctx.createBiquadFilter(),level=gain(.55);
    filter.type='bandpass';filter.frequency.value=620;filter.Q.value=.6;
    source.connect(filter);filter.connect(level);level.connect(bus);
    lfo(filter.frequency,180,.071);lfo(level.gain,.16,.097);
  });
  layer(noiseBuffer(11,'pink',2),source=>{
    const filter=ctx.createBiquadFilter(),soft=ctx.createBiquadFilter(),level=gain(.2);
    filter.type='bandpass';filter.frequency.value=1150;filter.Q.value=1;
    soft.type='lowpass';soft.frequency.value=2400;
    source.connect(filter);filter.connect(soft);soft.connect(level);level.connect(bus);
    lfo(filter.frequency,300,.127);lfo(level.gain,.09,.43);lfo(level.gain,.06,.17);
  });
  // What the raft pushes aside while it moves: silent until motion() raises it.
  layer(noiseBuffer(10,'pink',2),source=>{
    const filter=ctx.createBiquadFilter(),level=gain(0);
    filter.type='bandpass';filter.frequency.value=300;filter.Q.value=.5;
    source.connect(filter);filter.connect(level);level.connect(sfx);
    wash={filter,level};
  });
}
function gurgle(){
  gurgleTimer=0;
  if(!running())return;
  const f=rnd(320,820);
  tn(ctx.currentTime+.01,{f,f2:f*rnd(1.5,2.2),dur:rnd(.05,.11),gain:rnd(.004,.011),attack:.01,pan:rnd(-.7,.7),send:.2,dest:amb});
  gurgleTimer=setTimeout(gurgle,rnd(500,2400));
}

// --- Setup / lifecycle ----------------------------------------------------------------
function build(){
  ctx=new AC({latencyHint:'interactive'});
  master=gain(0);
  const compressor=ctx.createDynamicsCompressor(),trim=gain(.9);
  compressor.threshold.value=-16;compressor.knee.value=12;compressor.ratio.value=5;
  compressor.attack.value=.004;compressor.release.value=.25;
  master.connect(compressor);compressor.connect(trim);trim.connect(ctx.destination);
  sfx=gain(1.8);amb=gain(AMBIENCE);ambDuck=gain(1);
  sfx.connect(master);amb.connect(ambDuck);ambDuck.connect(master);
  const room=ctx.createConvolver(),wet=gain(.5);
  room.buffer=impulse(2.2);reverbIn=gain(1);reverbIn.connect(room);room.connect(wet);wet.connect(master);
  // Far-off sounds: dull, to the right (the workshop is on the right bank), reverberant.
  distant=gain(1);
  const dull=ctx.createBiquadFilter(),panner=ctx.createStereoPanner(),far=gain(.45);
  dull.type='lowpass';dull.frequency.value=1000;panner.pan.value=.45;
  distant.connect(dull);dull.connect(panner);panner.connect(sfx);panner.connect(far);far.connect(reverbIn);
  white=noiseBuffer(3,'white',1);
  startRiver();
  document.addEventListener('visibilitychange',()=>{
    if(!on)return;
    if(document.hidden){ctx.suspend();clearTimers();}
    else ctx.resume().then(arm);
  });
  // iOS can interrupt the context (a call, the lock screen); the next touch brings it back.
  document.addEventListener('pointerdown',()=>{if(on&&!document.hidden&&ctx.state!=='running')ctx.resume().then(arm);},true);
}
function clearTimers(){
  clearTimeout(gurgleTimer);clearTimeout(workshopTimer);clearTimeout(millTimer);gurgleTimer=workshopTimer=millTimer=0;
}
function arm(){
  if(!running())return;
  clearTimers();
  gurgleTimer=setTimeout(gurgle,800);
  if(want.workshop)workshopTimer=setTimeout(workshopActivity,1500);
  if(millLevel>.3)millTimer=setTimeout(millActivity,2500);
}
function stopCue(){
  if(!cue)return;
  const old=cue,t=ctx.currentTime;cue=null;
  old.gain.cancelScheduledValues(t);old.gain.setTargetAtTime(0,t,.08);
  setTimeout(()=>{try{old.disconnect();}catch{}},900);
}


// --- The restored mill ---------------------------------------------------------------
// Two quiet beds that follow the wheel (millBed, level 0..1): water falling off the paddles
// into the pit (band-passed noise, right of centre) and the far-off grinding of the stones
// inside (a low rumble that sits under the river). On top of them, at long intervals, the
// hopper knocks and a beam shifts; the game itself adds a paddle's splash for each paddle
// that enters the water and an occasional creak of the axle (Sfx.paddle).
function millBedInit(){
  if(millBed||!ctx)return;
  const loop=(buffer,build)=>{const source=ctx.createBufferSource();source.buffer=buffer;source.loop=true;source.start(0,Math.random()*buffer.duration);build(source);};
  const water=gain(0),rumble=gain(0),pan=ctx.createStereoPanner();
  pan.pan.value=.45;water.connect(pan);pan.connect(sfx);
  const far=gain(.5);pan.connect(far);far.connect(reverbIn);
  rumble.connect(distant);
  loop(noiseBuffer(9,'pink',1),source=>{
    const band=ctx.createBiquadFilter(),soft=ctx.createBiquadFilter();
    band.type='bandpass';band.frequency.value=900;band.Q.value=.5;soft.type='lowpass';soft.frequency.value=2200;
    source.connect(band);band.connect(soft);soft.connect(water);lfo(band.frequency,260,.09);lfo(water.gain,.0015,.31);
  });
  loop(noiseBuffer(12,'brown',1),source=>{
    const low=ctx.createBiquadFilter();low.type='lowpass';low.frequency.value=170;
    source.connect(low);low.connect(rumble);lfo(rumble.gain,.01,.62);
  });
  millBed={water,rumble};
}
function millActivity(){
  millTimer=0;
  if(!running()||millLevel<=.3)return;
  const t=ctx.currentTime+.05,at={dest:distant},v=millLevel;
  if(Math.random()<.6){                           // the hopper: a few dry knocks of grain on wood
    const n=Math.floor(rnd(3,7));let u=0;
    for(let i=0;i<n;i++){nz(t+u,{...at,f:jit(780,.12),q:1.6,dur:.045,gain:rnd(.012,.02)*v});tn(t+u,{...at,f:jit(210,.1),f2:150,dur:.07,gain:.012*v});u+=rnd(.12,.3);}
  }else{                                          // a beam takes the load
    creak(t,{f:jit(95,.1),dur:rnd(.7,1.1),gain:.012*v,band:jit(480,.1),rise:1.3,pan:.4,send:.5});
  }
  millTimer=setTimeout(millActivity,rnd(3.5,8)*1000);
}

// --- Distant woodworking (after the workshop has been restored) --------------------------
// Hammering, sawing and planing, far off and quiet: one activity at a time, a long pause
// between them, different every time.
function workshopActivity(){
  workshopTimer=0;
  if(!running()||!want.workshop)return;
  const t=ctx.currentTime+.05,kind=Math.random(),at={dest:distant};
  let length=1;
  if(kind<.45){                                  // hammering: a few taps, uneven
    const taps=Math.floor(rnd(2,6));let u=0;
    for(let i=0;i<taps;i++){
      const g=rnd(.018,.03);
      nz(t+u,{...at,f:jit(520,.1),q:1.2,dur:.05,gain:g});
      tn(t+u,{...at,f:jit(330,.08),f2:240,dur:.09,gain:g*.7});
      u+=rnd(.26,.42);
    }
    length=u;
  }else if(kind<.8){                             // sawing: back and forth strokes
    const strokes=Math.floor(rnd(5,9));
    for(let i=0;i<strokes;i++)nz(t+i*.2,{...at,f:jit(i%2?900:1100,.05),f2:i%2?1100:900,q:3,dur:.18,attack:.06,gain:rnd(.01,.016)});
    length=strokes*.2;
  }else{                                         // planing: one long stroke and a knock
    nz(t,{...at,f:jit(1300,.1),f2:900,q:2,dur:.75,attack:.25,gain:.014});
    tn(t+.85,{...at,f:260,f2:190,dur:.1,gain:.016});
    length=1;
  }
  workshopTimer=setTimeout(workshopActivity,(length+rnd(3,7.5))*1000);
}

const Sfx={
  supported:!!AC,
  get on(){return on;},
  // Must run from the sound button's click: that gesture is what lets the browser start audio.
  async enable(){
    if(!AC)return false;
    if(!ctx)build();
    try{await ctx.resume();}catch{return false;}
    if(ctx.state!=='running')return false;
    on=true;
    const t=ctx.currentTime;
    master.gain.cancelScheduledValues(t);master.gain.setTargetAtTime(1,t,.05);
    amb.gain.cancelScheduledValues(t);amb.gain.setValueAtTime(.0001,t);amb.gain.linearRampToValueAtTime(AMBIENCE,t+2.4);
    arm();
    return true;
  },
  // Silences everything at once: fade, suspend (stops the clock) and stop every timer.
  disable(){
    if(!ctx||!on)return;
    on=false;clearTimers();
    const t=ctx.currentTime;
    master.gain.cancelScheduledValues(t);master.gain.setTargetAtTime(0,t,.04);
    setTimeout(()=>{if(!on)ctx.suspend();},260);
  },
  // A board starts or restarts: drop everything that belonged to the scene before.
  reset(){
    want.workshop=false;millLevel=0;
    if(!ctx)return;
    clearTimeout(millTimer);millTimer=0;
    if(millBed){millBed.water.gain.setTargetAtTime(0,ctx.currentTime,.05);millBed.rumble.gain.setTargetAtTime(0,ctx.currentTime,.05);}
    clearTimeout(workshopTimer);workshopTimer=0;
    stopCue();
    if(wash)wash.level.gain.setTargetAtTime(0,ctx.currentTime,.05);
  },
  // Older single sounds kept by the other boards (same names as before).
  tone(f,dur,type='sine',peak=.08,delay=0){
    if(running())tn(ctx.currentTime+delay,{f,f2:f*.52,dur,type,gain:peak*.7});
  },
  noise(dur,f,peak=.06,delay=0,type='bandpass'){
    if(running())nz(ctx.currentTime+delay,{dur,f,type,q:type==='bandpass'?1.3:.7,gain:peak*.8});
  },

  // --- Ropes ---
  // The crack of the parting fibres, the whip of the freed end; tense ropes also let go of
  // their load. Bright and short, so it never sounds like a docking.
  cut(pan=0,tense=false){
    if(!running())return;
    const t=ctx.currentTime+.002;
    nz(t,{f:jit(2700,.1),q:1.2,dur:.05,gain:.15,pan});
    nz(t+.015,{f:1900,f2:650,q:1.4,dur:.16,attack:.01,gain:.04,pan});
    tn(t,{f:jit(660,.12),f2:330,dur:.1,type:'triangle',gain:.035,pan});
    if(tense)tn(t+.01,{f:jit(170,.1),f2:90,dur:.24,gain:.06,pan});
    duck(.55,.4);
  },
  // The last rope goes: what is left slides away and drops into the water.
  release(pan=0){
    if(!running())return;
    const t=ctx.currentTime+.09;
    nz(t,{f:1600,f2:520,q:1.2,dur:.34,attack:.09,gain:.03,pan});
    creak(t+.04,{f:jit(150,.1),dur:.28,gain:.014,band:jit(900,.1),pan,send:.1});
    nz(t+.2,{type:'lowpass',f:700,dur:.14,gain:.03,pan,send:.1});
    bubbles(t+.2,3,{gain:.012,pan});
  },
  // A rope takes up the weight of its raft: fibres tightening, a faint complaint.
  ropeLoad(pan=0,strength=1){
    if(!running())return;
    const t=ctx.currentTime+.005,s=Math.max(.3,Math.min(1,strength));
    nz(t,{f:480,f2:1100,q:2,dur:.4,attack:.24,gain:.032*s,pan});
    creak(t+.06,{f:jit(190,.1),dur:.3,gain:.02*s,band:jit(1250,.1),rise:1.2,pan});
  },
  // While a rope is pulling hard it creaks now and then.
  strain(pan=0,strength=1){
    if(running())creak(ctx.currentTime+.01,{f:jit(200,.15),dur:rnd(.14,.26),gain:.012*strength,band:jit(1350,.12),pan});
  },

  // --- The raft and the water ---
  // Called every frame with the fastest raft's speed (0..1): the wash of displaced water
  // follows it, with wood creaks and soft sloshes at uneven intervals.
  motion(speed=0,pan=0){
    if(!running()||!wash)return;
    const t=ctx.currentTime,s=Math.max(0,Math.min(1,speed));
    wash.level.gain.setTargetAtTime(.06*s**1.3,t,.15);
    wash.filter.frequency.setTargetAtTime(260+300*s,t,.2);
    if(s<.12)return;
    if(t>nextCreak){
      creak(t+.01,{f:jit(95,.2),dur:rnd(.25,.5),gain:.012+.03*s,band:jit(480,.25),pan});
      nextCreak=t+rnd(.9,2.6)/(.5+s);
    }
    if(t>nextSlosh){
      nz(t,{type:'lowpass',f:jit(520,.2),dur:rnd(.35,.6),attack:.14,gain:.016+.035*s,pan,send:.08});
      if(Math.random()<.6)bubbles(t+.1,2,{gain:.008,pan});
      nextSlosh=t+rnd(.6,1.6);
    }
  },
  // The raft first touches the crossing: wood meeting wood and a push of water.
  contact(pan=0){
    if(!running())return;
    const t=ctx.currentTime+.003;
    tn(t,{f:jit(132,.08),f2:78,dur:.24,gain:.09,pan});
    tn(t,{f:jit(215,.08),f2:122,dur:.14,type:'triangle',gain:.045,pan});
    nz(t,{f:jit(820,.1),q:1,dur:.06,gain:.07,pan});
    nz(t+.015,{type:'lowpass',f:650,dur:.38,attack:.04,gain:.06,pan,send:.1});
    nz(t+.03,{f:1400,f2:700,q:.9,dur:.26,gain:.035,pan});
    bubbles(t+.05,5,{gain:.012,pan,spread:.4});
    duck(.6,.35);
  },
  // The raft settles into place. Low, woody and warm, with a settling knock, a slosh and a
  // soft open fifth that rings and fades; the final dock rings longer and deeper.
  dock(pan=0,last=false){
    if(!running())return;
    const t=ctx.currentTime+.01;
    tn(t,{f:jit(108,.05),f2:60,dur:.34,gain:.12,pan});
    nz(t,{type:'lowpass',f:jit(520,.1),dur:.1,gain:.09,pan});
    nz(t,{f:jit(740,.1),q:1.1,dur:.05,gain:.045,pan});
    creak(t+.05,{f:jit(88,.1),dur:.45,gain:.03,band:jit(430,.1),rise:.9,pan,send:.15});
    tn(t+.13,{f:jit(96,.05),f2:58,dur:.22,gain:.06,pan});
    nz(t+.13,{type:'lowpass',f:480,dur:.08,gain:.05,pan});
    nz(t+.1,{type:'lowpass',f:560,dur:.7,attack:.16,gain:.06,pan,send:.15});
    bubbles(t+.15,4,{gain:.01,pan,spread:.5});
    const base=last?98:110;                       // G2 / A2 with the fifth above
    tn(t+.02,{f:base*2,dur:last?2.4:1.4,gain:last?.03:.02,attack:.03,pan:pan*.5,send:.5});
    tn(t+.02,{f:base*3,dur:last?2.2:1.2,gain:last?.02:.013,attack:.03,pan:pan*.5,send:.5,detune:4});
    if(last)tn(t+.02,{f:base,dur:2.8,gain:.045,attack:.05,send:.3});
    duck(last?.5:.6,last?.9:.5);
  },

  // --- The carpenter ---
  // One footfall (surface 'wood' on the bridge, 'stone' on the quay). Quiet by design.
  step(surface,foot=0,volume=1,pan=0){
    if(!running())return;
    const t=ctx.currentTime+.004,v=volume*jit(1,.25),p=pan+(foot?.05:-.05);
    if(surface==='wood'){
      tn(t,{f:jit(118,.12),f2:60,dur:.11,gain:.045*v,pan:p});
      nz(t,{f:jit(620,.15),q:1.1,dur:.05,gain:.034*v,pan:p});
      nz(t,{type:'lowpass',f:jit(900,.2),dur:.09,gain:.016*v,pan:p});
      if(Math.random()<.14)creak(t+.02,{f:jit(120,.15),dur:.16,gain:.01*v,band:jit(560,.2),pan:p});
    }else{
      nz(t,{f:jit(2100,.15),q:1.4,dur:.024,gain:.026*v,pan:p});
      nz(t+.008,{f:jit(1100,.2),q:.8,dur:.07,gain:.02*v,attack:.01,pan:p});
      tn(t,{f:jit(150,.1),f2:90,dur:.07,gain:.01*v,pan:p});
    }
  },
  // The workshop door: latch, hinge, and the wood settling back.
  door(pan=.4){
    if(!running())return;
    const t=ctx.currentTime+.01;
    nz(t,{f:1700,q:2.5,dur:.02,gain:.04,pan});
    tn(t+.03,{f:105,f2:72,dur:.1,gain:.04,pan});
    creak(t+.1,{f:150,dur:.7,gain:.04,band:720,rise:1.6,pan,send:.2});
    nz(t+.12,{f:500,f2:900,q:1.5,dur:.55,attack:.2,gain:.012,pan});
    tn(t+.85,{f:92,f2:64,dur:.14,gain:.03,pan});
  },
  // A lantern catches: a faint scratch, the soft rush of flame, a trace of crackle.
  lantern(pan=0){
    if(!running())return;
    const t=ctx.currentTime+.01;
    nz(t,{f:2300,q:2,dur:.07,gain:.018,pan});
    nz(t+.05,{type:'lowpass',f:520,f2:300,dur:.38,attack:.07,gain:.055,pan,send:.15});
    tn(t+.08,{f:jit(330,.03),dur:1,gain:.007,attack:.25,pan,send:.6});
    for(let i=0;i<4;i++)nz(t+.25+rnd(0,.7),{f:rnd(2600,3600),q:2,dur:.012,gain:rnd(.006,.012),pan});
  },
  // Inside, the workshop wakes: shutter latches, a slide of wood.
  reopen(){
    if(!running())return;
    const t=ctx.currentTime+.2;
    nz(t,{f:900,q:1.6,dur:.035,gain:.045,pan:.45});
    nz(t+.11,{f:760,q:1.6,dur:.035,gain:.035,pan:.45});
    nz(t+.2,{f:420,f2:620,q:1.2,dur:.32,attack:.1,gain:.03,pan:.45,send:.2});
    tn(t+.5,{f:140,f2:90,dur:.12,gain:.03,pan:.45,send:.2});
  },
  // The workshop is back: a short, warm resolution. G major opening to D major, a few soft
  // bell notes over a slow pad, a long reverberant tail, nothing like a fanfare.
  restored(){
    if(!running())return;
    stopCue();
    const bus=gain(.9);bus.connect(master);cue=bus;
    const t=ctx.currentTime+.15,at={dest:bus,send:.55};
    const note=(time,f,peak=.03,dur=2.8,pan=0)=>{
      tn(time,{...at,f,dur,gain:peak,attack:.014,pan});
      tn(time,{...at,f:f*2,dur:dur*.5,gain:peak*.26,attack:.014,pan,detune:3});
      tn(time,{...at,f:f*3.01,dur:dur*.28,gain:peak*.07,attack:.014,pan});
    };
    const pad=(time,f,peak,dur)=>{
      tn(time,{...at,f,dur,gain:peak,attack:dur*.3,type:'triangle',detune:-6,lp:900});
      tn(time,{...at,f,dur,gain:peak,attack:dur*.3,type:'triangle',detune:6,lp:900});
    };
    pad(t,196.0,.018,3.4);pad(t,293.66,.014,3.4);pad(t,493.88,.007,3.4);     // G3 D4 B4
    pad(t+2.7,146.83,.022,5);pad(t+2.7,220,.016,5);pad(t+2.7,369.99,.012,5);pad(t+2.7,440,.007,5); // D3 A3 F#4 A4
    note(t+.1,369.99,.03,2.6,-.1);     // F#4
    note(t+.7,440,.028,2.6,.05);       // A4
    note(t+1.35,493.88,.03,2.8,-.05);  // B4
    note(t+2.1,440,.026,2.6,.1);       // A4
    note(t+3.0,587.33,.032,4.2,0);     // D5, home
    note(t+3.0,293.66,.02,4.2,0);      // D4 beneath it
    duck(.7,3.5);
  },
  // The restored mill's beds, called every frame with the wheel's speed (0..1): the water
  // falling off the paddles and the stones grinding far inside rise and fall with it.
  mill(level=0){
    millLevel=Math.max(0,Math.min(1,level));
    if(!ctx||!on)return;
    const t=ctx.currentTime;
    if(millLevel>0)millBedInit();
    if(!millBed)return;
    millBed.water.gain.setTargetAtTime(.075*millLevel,t,.4);
    millBed.rumble.gain.setTargetAtTime(.5*millLevel,t,.6);
    if(millLevel>.3&&!millTimer&&running())millTimer=setTimeout(millActivity,3000);
    if(millLevel<=.3&&millTimer){clearTimeout(millTimer);millTimer=0;}
  },
  // A paddle enters the water in the pit: a small slap and a few drops; now and then
  // the axle complains. `speed` 0..1, `creakNow` once a quarter turn.
  paddle(speed=.5,pan=.45,creakNow=false){
    if(!running())return;
    const t=ctx.currentTime+.005,s=.4+.6*Math.max(0,Math.min(1,speed));
    nz(t,{type:'lowpass',f:jit(900,.15),f2:420,dur:.16,attack:.02,gain:.03*s,pan,send:.2});
    nz(t+.02,{f:jit(1700,.15),q:1,dur:.05,gain:.012*s,pan});
    bubbles(t+.05,2,{gain:.008*s,pan,spread:.2});
    if(creakNow)creak(t+.01,{f:jit(88,.12),dur:rnd(.45,.7),gain:.014*s,band:jit(430,.1),rise:1.25,pan,send:.3});
  },
  // Whether the restored workshop's distant woodworking should be running.
  workshop(active){
    want.workshop=Boolean(active);
    if(!ctx||!on)return;
    clearTimeout(workshopTimer);workshopTimer=0;
    if(want.workshop)workshopTimer=setTimeout(workshopActivity,2500);
  }
};
window.Sfx=Sfx;
})();
