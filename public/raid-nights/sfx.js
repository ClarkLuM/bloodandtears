// Every sound here is made on the spot with the browser's own synthesiser. Nothing is recorded, and nothing comes from WoW.
// Off until you turn it on; the choice is remembered. Each ability's own recipe is in sounds.js.
(()=>{let A=null,out=null,wet=null,noise=null,bus=null,on=false;try{on=localStorage.getItem("gc-sound")==="true"}catch(e){}
// Sets up a place to play into: a real speaker, or a silent one the sound check measures.
const plug=X=>{A=X;out=A.createGain();out.gain.value=.5;const c=A.createDynamicsCompressor();c.threshold.value=-14;out.connect(c);c.connect(A.destination);
  noise=A.createBuffer(1,A.sampleRate*2,A.sampleRate);const d=noise.getChannelData(0);let s=7;for(let i=0;i<d.length;i++){s=(s*16807)%2147483647;d[i]=s/1073741823.5-1}
  // A small stone room, so nothing sounds bare.
  const r=A.createConvolver(),b=A.createBuffer(2,A.sampleRate*1.1|0,A.sampleRate);for(let k=0;k<2;k++){const x=b.getChannelData(k);let z=0;for(let i=0;i<x.length;i++){const q=d[(i*3+k*977)%d.length];z+=(q-z)*.35;x[i]=z*Math.pow(1-i/x.length,3.2)}}r.buffer=b;wet=A.createGain();wet.gain.value=.3;wet.connect(r);r.connect(out)};
const wake=()=>{if(!A){const X=window.AudioContext||window.webkitAudioContext;if(!X)return false;plug(new X)}if(A.state==="suspended")A.resume();return true};
const env=(g,t,a,v,d)=>{g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,v),t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+d)};
const to=g=>{g.connect(bus)};
// The basic parts: a note that can slide, a bell-like note, and a puff of filtered noise.
const note=(f,d,{at=0,to:e=f,v=.3,type="sine",a=.006,wob=0,wd=0,lp=0}={})=>{const t=A.currentTime+at,o=A.createOscillator(),g=A.createGain();o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,e),t+a+d);if(wob){const l=A.createOscillator(),m=A.createGain();l.frequency.value=wob;m.gain.value=wd||f*.05;l.connect(m);m.connect(o.frequency);l.start(t);l.stop(t+a+d+.05)}
  env(g,t,a,v,d);if(lp){const b=A.createBiquadFilter();b.type="lowpass";b.frequency.value=lp;o.connect(b);b.connect(g)}else o.connect(g);to(g);o.start(t);o.stop(t+a+d+.05)};
const bell=(f,d,{at=0,v=.2,r=2.76,m=2}={})=>{const t=A.currentTime+at,o=A.createOscillator(),k=A.createOscillator(),q=A.createGain(),g=A.createGain();o.frequency.value=f;k.frequency.value=f*r;q.gain.setValueAtTime(f*m,t);q.gain.exponentialRampToValueAtTime(f*.02,t+d*.7);k.connect(q);q.connect(o.frequency);env(g,t,.003,v,d);o.connect(g);to(g);o.start(t);k.start(t);o.stop(t+d+.05);k.stop(t+d+.05)};
const puff=(f,d,{at=0,to:e=f,v=.4,q=1,type="bandpass",a=.004,trem=0}={})=>{const t=A.currentTime+at,s=A.createBufferSource(),b=A.createBiquadFilter(),g=A.createGain();s.buffer=noise;s.loop=true;b.type=type;b.Q.value=q;b.frequency.setValueAtTime(f,t);b.frequency.exponentialRampToValueAtTime(Math.max(40,e),t+a+d);env(g,t,a,v,d);s.connect(b);b.connect(g);if(trem){const l=A.createOscillator(),m=A.createGain(),h=A.createGain();l.frequency.value=trem;m.gain.value=.5;h.gain.value=.5;l.connect(m);m.connect(h.gain);g.connect(h);to(h);l.start(t);l.stop(t+a+d+.05)}else to(g);s.start(t,(f*7+at*91)%1.5);s.stop(t+a+d+.05)};
const many=(n,f)=>{for(let i=0;i<n;i++)f(i,((i*73+29)%97)/97)};
// Building blocks. p = pitch, d = length, v = loudness, t = when.
const P={
 whoosh:(p,d,v,t)=>puff(700*p,.2*d,{at:t,to:2600*p,v:.9*v,q:1.3,a:.06*d}),
 drop:(p,d,v,t)=>puff(2800*p,.3*d,{at:t,to:300*p,v:.9*v,q:1.2,a:.03}),
 slash:(p,d,v,t)=>{puff(3800*p,.13*d,{at:t,to:1300*p,v:1.5*v,q:1.1,a:.012});note(2100*p,.07*d,{at:t,to:900*p,v:.08*v,type:"sawtooth"})},
 thud:(p,d,v,t)=>{note(150*p,.18*d,{at:t,to:48*p,v:.9*v});puff(700*p,.07*d,{at:t,to:250*p,v:.45*v,q:.6})},
 boom:(p,d,v,t)=>{note(95*p,.6*d,{at:t,to:30*p,v:1.1*v});puff(420*p,.45*d,{at:t,to:70,v:.6*v,q:.5,type:"lowpass"})},
 clang:(p,d,v,t)=>{bell(620*p,.45*d,{at:t,v:.24*v,r:1.41,m:3});puff(5200*p,.05,{at:t,v:.25*v})},
 ting:(p,d,v,t)=>bell(1900*p,.4*d,{at:t,v:.16*v,r:3.5,m:1.2}),
 gong:(p,d,v,t)=>{bell(140*p,1.1*d,{at:t,v:.4*v,r:1.48,m:3.2});note(70*p,1*d,{at:t,v:.3*v})},
 bell:(p,d,v,t)=>bell(660*p,.9*d,{at:t,v:.24*v,r:2,m:1.4}),
 chime:(p,d,v,t)=>[1,1.25,1.5,2].forEach((r,i)=>bell(523*p*r,.5*d,{at:t+i*.06*d,v:.14*v,r:4,m:.6})),
 fall:(p,d,v,t)=>[2,1.5,1.19,1].forEach((r,i)=>bell(440*p*r,.45*d,{at:t+i*.07*d,v:.14*v,r:3,m:.9})),
 choir:(p,d,v,t)=>[1,1.5,2,2.52].forEach((r,i)=>note(262*p*r,.7*d,{at:t,v:.11*v,a:.16*d,wob:5+i*.4,wd:3,type:"triangle"})),
 moon:(p,d,v,t)=>[1,1.335,1.78].forEach((r,i)=>note(370*p*r,.8*d,{at:t+i*.1*d,v:.13*v,a:.08,wob:4,wd:4})),
 spark:(p,d,v,t)=>many(7,(i,r)=>note((1600+r*2600)*p,.07,{at:t+i*.035*d,v:.09*v})),
 flame:(p,d,v,t)=>{puff(480*p,.5*d,{at:t,to:1100*p,v:.6*v,q:.6,a:.07,trem:17});note(85*p,.4*d,{at:t,to:60*p,v:.25*v,type:"sawtooth",lp:300})},
 blast:(p,d,v,t)=>{puff(1400*p,.4*d,{at:t,to:130*p,v:.85*v,q:.45});note(130*p,.35*d,{at:t,to:38*p,v:.8*v})},
 crackle:(p,d,v,t)=>many(9,(i,r)=>puff((1800+r*3200)*p,.018,{at:t+(i+r)*.05*d,v:.5*v,q:3})),
 ice:(p,d,v,t)=>many(5,(i,r)=>bell((1500+r*1900)*p,.22*d,{at:t+i*.03*d,v:.11*v,r:2.3,m:2})),
 shatter:(p,d,v,t)=>{puff(5200*p,.2*d,{at:t,to:2400*p,v:.5*v,q:.7});many(8,(i,r)=>bell((2100+r*3000)*p,.14,{at:t+.02+r*.2*d,v:.08*v,r:2.7,m:2}))},
 wind:(p,d,v,t)=>puff(520*p,.7*d,{at:t,to:950*p,v:.6*v,q:3.5,a:.25*d,trem:3}),
 zap:(p,d,v,t)=>{note(1700*p,.2*d,{at:t,to:160*p,v:.17*v,type:"sawtooth",wob:70,wd:500*p});puff(5000*p,.14*d,{at:t,v:.4*v,trem:48})},
 thunder:(p,d,v,t)=>{puff(3200*p,.06,{at:t,v:.7*v,q:.4});puff(260*p,.9*d,{at:t+.04,to:60,v:1*v,q:.5,type:"lowpass",trem:9});note(70*p,.7*d,{at:t+.04,to:32,v:.6*v})},
 water:(p,d,v,t)=>many(6,(i,r)=>note((280+r*420)*p,.08*d,{at:t+i*.06*d,to:(620+r*700)*p,v:.2*v})),
 splash:(p,d,v,t)=>{puff(1100*p,.4*d,{at:t,to:420*p,v:.65*v,q:.6});note(320*p,.1,{at:t+.03,to:760*p,v:.2*v})},
 tide:(p,d,v,t)=>puff(330*p,.55*d,{at:t,to:1300*p,v:.75*v,q:.7,a:.3*d}),
 dark:(p,d,v,t)=>{note(98*p,.6*d,{at:t,to:82*p,v:.3*v,type:"sawtooth",lp:520*p,a:.05});note(104*p,.6*d,{at:t,to:80*p,v:.3*v,type:"sawtooth",lp:420*p,a:.05})},
 curse:(p,d,v,t)=>[1,1.06,1.41].forEach((r,i)=>note(220*p*r,.55*d,{at:t+i*.04,to:150*p*r,v:.15*v,type:"triangle",wob:7,wd:9})),
 whisper:(p,d,v,t)=>many(4,(i,r)=>puff((1900+r*1800)*p,.1*d,{at:t+i*.11*d,v:.36*v,q:5,a:.04})),
 wail:(p,d,v,t)=>{note(520*p,.6*d,{at:t,to:880*p,v:.16*v,a:.15*d,wob:8,wd:28*p});note(530*p,.6*d,{at:t,to:850*p,v:.12*v,a:.15*d,wob:6,wd:20*p,type:"triangle"})},
 shriek:(p,d,v,t)=>{note(1300*p,.5*d,{at:t,to:2100*p,v:.1*v,type:"sawtooth",wob:33,wd:210*p,lp:4200});puff(2600*p,.5*d,{at:t,v:.3*v,q:4})},
 roar:(p,d,v,t)=>{note(105*p,.6*d,{at:t,to:62*p,v:.42*v,type:"sawtooth",a:.06,wob:27,wd:22*p,lp:900*p});puff(520*p,.55*d,{at:t,to:280*p,v:.5*v,q:1.4,a:.06,trem:31})},
 growl:(p,d,v,t)=>{note(74*p,.4*d,{at:t,to:58*p,v:.42*v,type:"sawtooth",wob:21,wd:17*p,lp:600*p});puff(300*p,.35*d,{at:t,v:.3*v,q:2,trem:23})},
 howl:(p,d,v,t)=>note(310*p,.75*d,{at:t,to:470*p,v:.26*v,a:.16*d,type:"triangle",wob:5,wd:9}),
 bite:(p,d,v,t)=>{[0,.075*d].forEach((x,i)=>{puff((1500-i*500)*p,.035,{at:t+x,v:.75*v,q:1.5});note((260-i*80)*p,.06,{at:t+x,to:90*p,v:.45*v})})},
 hiss:(p,d,v,t)=>puff(5200*p,.4*d,{at:t,to:3600*p,v:.4*v,q:1.5,a:.05}),
 spit:(p,d,v,t)=>{puff(1900*p,.09,{at:t,to:700*p,v:.55*v,q:2});note(480*p,.14*d,{at:t+.05,to:130*p,v:.28*v})},
 gas:(p,d,v,t)=>{puff(900*p,.6*d,{at:t,to:520*p,v:.5*v,q:1,a:.14*d});many(3,(i,r)=>note((130+r*120)*p,.07,{at:t+.1+i*.13*d,to:(260+r*150)*p,v:.2*v}))},
 buzz:(p,d,v,t)=>{note(205*p,.55*d,{at:t,to:240*p,v:.13*v,type:"sawtooth",wob:13,wd:34*p,a:.07});note(287*p,.55*d,{at:t,to:255*p,v:.1*v,type:"sawtooth",wob:17,wd:38*p,a:.07})},
 leaves:(p,d,v,t)=>many(6,(i,r)=>puff((2600+r*2600)*p,.06*d,{at:t+i*.055*d,v:.36*v,q:1.3,a:.02})),
 wood:(p,d,v,t)=>{note(330*p,.07*d,{at:t,to:210*p,v:.5*v,type:"triangle"});puff(1000*p,.03,{at:t,v:.5*v,q:4})},
 creak:(p,d,v,t)=>note(165*p,.45*d,{at:t,to:250*p,v:.2*v,type:"sawtooth",wob:15,wd:60*p,lp:1100*p}),
 rumble:(p,d,v,t)=>puff(130*p,.8*d,{at:t,to:85*p,v:1.2*v,q:.8,type:"lowpass",a:.1,trem:13}),
 rocks:(p,d,v,t)=>many(7,(i,r)=>{note((90+r*140)*p,.07,{at:t+i*.06*d,to:50*p,v:.45*v});puff((600+r*900)*p,.03,{at:t+i*.06*d,v:.4*v,q:1.4})}),
 stone:(p,d,v,t)=>{note(210*p,.1*d,{at:t,to:95*p,v:.6*v,type:"triangle"});puff(1700*p,.07*d,{at:t,to:700*p,v:.5*v,q:.9})},
 tick:(p,d,v,t)=>[0,.17,.34].forEach((x,i)=>puff((i%2?2100:2900)*p,.02,{at:t+x*d,v:.7*v,q:9})),
 swell:(p,d,v,t)=>{note(220*p,.05,{at:t,to:440*p,v:.24*v,a:.5*d,type:"triangle"});puff(600*p,.04,{at:t,to:3200*p,v:.3*v,a:.5*d,q:1.5})},
 warp:(p,d,v,t)=>{note(880*p,.4*d,{at:t,to:110*p,v:.2*v,wob:11,wd:90*p});note(440*p,.4*d,{at:t,to:70*p,v:.16*v,wob:9,wd:60*p,type:"triangle"})},
 rise:(p,d,v,t)=>note(190*p,.4*d,{at:t,to:780*p,v:.2*v,type:"triangle",a:.05}),
 pulse:(p,d,v,t)=>[0,.13,.26].forEach((x,i)=>note(330*p*(1+i*.26),.16*d,{at:t+x*d,v:.2*v,type:"square",lp:1500*p})),
 arrow:(p,d,v,t)=>{note(190*p,.12,{at:t,to:150*p,v:.34*v,type:"sawtooth",wob:60,wd:30,lp:1300});puff(2300*p,.2*d,{at:t+.03,to:4300*p,v:.36*v,q:3})},
 drum:(p,d,v,t)=>{note(115*p,.24*d,{at:t,to:72*p,v:.9*v});puff(300*p,.05,{at:t,v:.4*v,q:1})},
 heart:(p,d,v,t)=>[0,.19*d].forEach((x,i)=>note((72-i*9)*p,.15,{at:t+x,to:42*p,v:(1-i*.25)*v})),
 chain:(p,d,v,t)=>many(6,(i,r)=>bell((1100+r*1300)*p,.06,{at:t+i*.05*d,v:.13*v,r:1.7,m:3})),
 wings:(p,d,v,t)=>[0,.2,.4].forEach(x=>puff(260*p,.11,{at:t+x*d,to:700*p,v:.75*v,q:.9,a:.04})),
 baa:(p,d,v,t)=>note(430*p,.45*d,{at:t,to:340*p,v:.17*v,type:"sawtooth",wob:13,wd:60*p,a:.04,lp:1700}),
 hawk:(p,d,v,t)=>note(2500*p,.42*d,{at:t,to:1500*p,v:.11*v,wob:30,wd:130*p,type:"sawtooth",lp:4600,a:.03}),
 kiss:(p,d,v,t)=>{note(900*p,.05,{at:t,to:2100*p,v:.25*v});puff(3600*p,.03,{at:t+.05,v:.4*v,q:5})},
 horn:(p,d,v,t)=>{note(147*p,.6*d,{at:t,to:156*p,v:.28*v,type:"sawtooth",a:.07,lp:900*p});note(220*p,.6*d,{at:t+.02,v:.18*v,type:"sawtooth",a:.09,lp:900*p})},
 drain:(p,d,v,t)=>{note(640*p,.55*d,{at:t,to:130*p,v:.2*v,wob:12,wd:50*p});puff(1500*p,.5*d,{at:t,to:280*p,v:.32*v,q:4})},
 cash:(p,d,v,t)=>note(1040*p,.09*d,{at:t,v:.14*v,type:"triangle"})};
// A recipe is a line such as "whoosh:1.2 thud:.8@.1*.6~2": part, pitch, when it starts, how loud, how long.
const cook=(line,gain=1)=>{const g=A.createGain();g.gain.value=gain;g.connect(out);g.connect(wet);bus=g;for(const w of line.trim().split(/\s+/)){const n=/^[a-z]+/.exec(w)?.[0],x=c=>{const r=w.split(c)[1];return r===undefined?null:parseFloat(r)};if(!P[n]||!/^[a-z]+([:@*~][\d.]+)*$/.test(w))throw Error("bad sound: "+w);P[n](x(":")??1,x("~")??1,x("*")??1,x("@")??0)}};
// Everything that isn't an ability: taps, hits landing, heals landing, wins.
const U={combo:"chime:1*.7~.6 gong:1.7@.05*.6~.6 chime:1.5@.12*.6",tap:"cash:.5*.6",nope:"wood:.6*.5 wood:.5@.09*.4",hit:"thud*.55",heavy:"boom:1.3*.8 thud@.02*.7",bleed:"spit:.7*.5",burn:"crackle*.5~.5 flame:1.5*.35~.4",poison:"water:.6*.4~.5",curse:"curse:.8*.5~.5",arcane:"spark:.7*.6~.5",tick:"spit:1.2*.4",block:"clang:1.5*.55~.5",heal:"chime:1.2*.4~.6",shield:"ting:.5*.6",stun:"ting*.6 ting:.8@.09*.6",
 fell:"drop*.7~2 thud:.6@.35",rise:"chime:.5~1.5 choir@.2*.7",add:"swell:.6*.7~.6 thud:.7@.3*.5",turn:"bell:.45*.6 bell:.67@.1*.5",foe:"drum:.8*.8 drum:.6@.2*.8",win:"horn:1.3*.7 chime@.35 chime:1.5@.6 gong@.6*.5",wipe:"fall:.5~2.2 boom:.6@.5",loot:"chime:1.5*.7~.9",dust:"shatter*.6 fall:2@.1*.5"};
const S={token:()=>{puff(400,.9,{to:5200,v:.3,q:2,a:.7});note(98,.8,{at:.85,v:.8});[523,784,1047,1568].forEach((f,i)=>note(f,.9,{at:i*.07,v:.24,type:"triangle"}));[523,659,784,1047].forEach(f=>note(f,1.5,{at:.9,v:.16}))},
 set:()=>{[0,.22,.44].forEach(t=>note(131,.2,{at:t,v:.6,type:"triangle"}));[[.66,[262,330,392,523]],[1.2,[294,370,440,587]],[1.75,[330,415,494,659,988]]].forEach(([t,l])=>l.forEach(f=>note(f,1.1,{at:t,v:.22,type:"triangle"})));note(65,1.8,{at:1.75,v:.9});puff(700,1.6,{at:1.7,to:6000,v:.2,q:1,a:.3})}};
let last={};const R=()=>window.SOUNDS||{},G=()=>window.SOUND_LEVELS||{};
const go=(k,force)=>{if(!on&&!force||!wake())return;const n=performance.now();if(U[k]&&n-(last[k]||-1e4)<90)return;last[k]=n;try{if(S[k]){bus=out;S[k]()}else if(R()[k])cook(R()[k],G()[k]||1);else if(U[k])cook(U[k],.55)}catch(e){}};
window.SFX=k=>go(k);
SFX.play=k=>go(k,true);SFX.parts=P;SFX.ui=U;
SFX.measure=(X,k)=>{const keep=[A,out,wet,noise,bus];plug(X);cook(R()[k]||U[k],1);[A,out,wet,noise,bus]=keep};
SFX.on=()=>on;SFX.set=v=>{on=!!v;try{localStorage.setItem("gc-sound",on)}catch(e){}if(on)go("rise")};SFX.asked=()=>{try{return localStorage.getItem("gc-sound")!==null}catch(e){return true}};
})();
