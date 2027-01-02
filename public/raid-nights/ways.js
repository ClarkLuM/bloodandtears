// What happens between the bosses: the ways on, the stops, mystery events, raid buffs, traded moves. Plain rules, no screens, so the page and the test runs share them.
(root=>{
const rnd=l=>l[Math.random()*l.length|0],mix=l=>l.slice().sort(()=>Math.random()-.5),cls=k=>k.split("/")[0];
const STOP={
 pack:{s:"Fight for better loot",n:"Tough patrol",i:"ability_warrior_challange",d:"A fight. Win a crystal, a consumable, and pick from four drops."},
 shop:{s:"Spend crystals",n:"Vendor",i:"inv_misc_coin_02",d:"Spend crystals on gear, consumables, a flask or a repair."},
 fire:{s:"Buffs for two bosses",n:"Camp",i:"spell_fire_fire",d:"Room for three things that help everyone for two bosses. Or rank up a move, or take back a wipe."},
 train:{s:"Learn a new move",n:"Trainer",i:"inv_misc_book_11",d:"Trade a move for another one of that class."},
 odd:{s:"Take a chance",n:"Mystery",i:"inv_misc_questionmark",d:"Could be anything."}};
// When the extras come: after how many bosses there's a second raid buff, and when a card can trade a move.
const EXTRA={barrow:{buff:[4],swap:[1,5]},hyjal:{buff:[4],swap:[1,5]},onyxia:{buff:[],swap:[]}};
const legs=r=>r==="barrow"?[2,3,4,5,6,7]:r==="hyjal"?[2,3,4,5,6]:r==="onyxia"?[0]:[];
// Two or three ways on. Where there's a patrol, something good waits behind it.
function leg(r,at){if(r==="onyxia")return[["odd","fire"],["shop"],["train"]];const l=mix(["shop","fire","odd","train"]),o=[["pack",l[0]],[l[1]]];if(Math.random()<.65)o.push([l[2]]);return mix(o)}
// Sets up everything a raid needs that isn't there yet. Safe to call on a run from before all this.
function make(run){if(run.learn)return run;run.buffs??=[];run.sw??={};run.rk??={};run.todo??=[];run.tw??={};run.map??={};
  for(const b of run.path)if(!(b in run.tw)){const used=run.path.slice(0,run.path.indexOf(b)).slice(-4).map(x=>run.tw[x]),l=RAID.twists(b);run.tw[b]=rnd(l.filter(t=>!used.includes(t)))||rnd(l)}
  if(run.r!=="hyjal"||run.wing)for(const a of legs(run.r))if(a<run.path.length&&!run.map[a])run.map[a]=leg(run.r,a);return run}
const twist=(run,b)=>{run.tw??={};if(!(b in run.tw))run.tw[b]=rnd(RAID.twists(b))};
const fresh=run=>{run.cry=run.r==="onyxia"?3:1;run.todo=run.dk?["buff","tal"]:["buff"];run.bag=["heal"];return make(run)};
const where=run=>{const m=run.map?.[run.at];if(!m||run.leg?.at===run.at&&run.leg.done||run.fork?.at===run.at&&run.fork.done)return null;if(run.leg?.at!==run.at)run.leg={at:run.at,lane:null,step:0};return{lanes:m,...run.leg,stop:run.leg.lane==null?null:m[run.leg.lane][run.leg.step]}};
const go=(run,lane)=>{run.leg={at:run.at,lane,step:0}};
const on=run=>{const l=run.leg,m=run.map[l.at][l.lane];l.step++;run.ev=null;run.shop=null;if(l.step>=m.length)l.done=1};
// Losing to a patrol: back to where the ways part, and you can take another one.
const back=run=>{run.leg={at:run.at,lane:null,step:0}};
// Draw-a-hand raids: what each guildie has in the deck and which talents they have. Somebody swapped in halfway gets a fresh set.
const kit=(run,ks)=>{if(!run.dk)return run;run.deck??={};run.tal??={};const f=DECK.fresh(ks);run.team.forEach((i,s)=>{run.deck[i]??=f.filter(x=>x[0]===s).map(x=>x[1]);run.tal[i]??=[]});return run};
const cards=run=>run.team.flatMap((i,s)=>(run.deck[i]||[]).map(m=>[s,m])),tals=run=>run.team.flatMap((i,s)=>(run.tal[i]||[]).map(t=>[s,t]));
const offerCards=(run,ks)=>run.cards??=DECK.deal(ks,cards(run),3,run.hard?.04:0),takeCard=(run,x)=>{if(x)run.deck[run.team[x[0]]].push(x[1]);run.cards=null};
const offerTals=(run,ks)=>run.tals??=DECK.talents(ks,tals(run),3),takeTal=(run,x,out)=>{if(out)run.tal[run.team[out[0]]]=run.tal[run.team[out[0]]].filter(t=>t!==out[1]);if(x)run.tal[run.team[x[0]]].push(x[1]);run.tals=null};
const forget=(run,s,m)=>{const l=run.deck[run.team[s]],j=l.indexOf(m);if(j>=0)l.splice(j,1)};
function won(run){const e=EXTRA[run.r];if(run.dk)run.todo.push("card");if(!e)return;if(e.swap.includes(run.at))run.todo.push(run.dk?"tal":"swap");if(e.buff.includes(run.at))run.todo.push("buff")}
// Raid buffs.
const offerBuffs=run=>run.pick??=mix(Object.keys(RAID.BUFF).filter(b=>!run.buffs.includes(b))).slice(0,3);
const takeBuff=(run,b)=>{run.buffs.push(b);run.pick=null;if(run.todo[0]==="buff")run.todo.shift()};
// Traded moves. One new move for each card, and it can take the place of either class move or the smaller spec move.
const known=(run,i)=>Object.values(run.sw[i]||{});
const teach=(run,ks)=>run.teach??=run.team.map((i,s)=>{const l=[0,1,2].filter(x=>!known(run,i).includes(x));return l.length?[i,rnd(l)]:null}).filter(Boolean);
const trade=(run,i,slot,x)=>{(run.sw[i]??={})[slot]=x;if(run.rk[i])run.rk[i]=run.rk[i].filter(m=>m!==slot);run.teach=null};
const as=(run,i,k)=>({k,sw:run?.sw?.[i]||null,rkd:run?.rk?.[i]||null});
// Moves a campfire can still rank up. sheet is the card's stats, because gear may have done it already.
const canRank=(run,i,k,sheet)=>{const c=as(run,i,k);return[0,1,3,4,2].filter(m=>!c.rkd?.includes(m)&&BT.canRank(c,m)&&!(BT.words2(c,m)&&(m===1?sheet.r1:m===3?sheet.r2:0)))};
const rankUp=(run,i,m)=>{(run.rk[i]??=[]).push(m)};
// What the next fight needs to know about all this. packs don't get the next boss's tonic.
const fightOpts=(run,f)=>run.learn?run.dk?{deck:cards(run),tal:[]}:{}:{...(run.dk&&run.deck?{deck:cards(run),tal:tals(run)}:{}),tw:/^pack/.test(f)?null:run.tw?.[f],home:run.r,buffs:BAG.boons(run),sw:run.team.map(i=>run.sw?.[i]),rk:run.team.map(i=>run.rk?.[i]),hp:(run.pact||0)+(/^pack/.test(f)?0:(run.flask===run.at?5:0)+(run.tonic?.at===run.at?run.tonic.hp:0)),hex:!/^pack/.test(f)&&run.hex===run.at?1.1:1};
// Buffs, traded moves and ranks make a team stronger as a raid goes on, so its bosses grow to match. From fullruns.mjs.
const TOUGH={barrow:[1.07,.035],hyjal:[1.06,.035],onyxia:[1.11,0]};
const TOUGHD={barrow:[1.1,.04],hyjal:[1.12,.04],onyxia:[1.28,0]};
const tough=run=>{const t=run.todo&&(run.dk?TOUGHD:TOUGH)[run.r];return t?t[0]+t[1]*run.at:1};
// Loot that isn't from a boss: the raid's own trash drops and world BoEs.
const table=run=>"pack-"+(run.r==="hyjal"?"hyjal":"barrow"),boe=id=>["barrow","hyjal"].every(p=>root.LOOT.by["pack-"+p].some(x=>x[0]===id));
function finds(run,ks,gear,n,only){const have=new Set(gear.flat()),best=x=>Math.max(...ks.map(k=>RAID.worth(k,x))),l=mix(root.LOOT.by[table(run)].map(x=>x[0]).filter(x=>!have.has(x)&&(!only&&run.r!=="onyxia"||boe(x)))),out=[];
  for(const k of mix(ks)){const x=l.find(x=>!out.includes(x)&&RAID.worth(k,x)>=2.5);if(x&&out.length<n)out.push(x)}for(const x of l.slice().sort((a,b)=>best(b)-best(a)))if(out.length<n&&!out.includes(x))out.push(x);return out}
// The vendor.
const shop=(run,ks,gear)=>run.shop?.cons?run.shop:run.shop={items:finds(run,ks,gear,2,1),sold:[],cons:[0,0,0].reduce(l=>[...l,BAG.find(run,ks,l)],[]),flask:BAG.flaskFor(run,ks)};
const PRICE={item:2,cons:1,flask:3,scout:1,wipe:2};
// Mystery events. Each choice says what it can do. p is the chance of the good ending; some classes make it a sure thing.
const has=(x,c)=>x.ks.some(k=>c.includes(cls(k))),heals=x=>x.ks.some(k=>BT.role(k)==="Healer"),tanks=x=>x.ks.some(k=>BT.role(k)==="Tank");
const EVENT={
 camp:{n:"An abandoned camp",i:"spell_fire_fire",t:"The fire is still warm. Whoever was here left in a hurry, and left their things.",o:[
  {l:()=>"Search the packs",p:()=>.7,w:{cons:2},f:{tonic:-5},d:"Two random consumables for your bag.",b:"Something was asleep in there: 5 less health each for the next boss.",W:"They packed better than you did.",F:"One of the packs bites."},
  {l:()=>"Sit by the fire",w:{camp:1},d:"One random camp object, for the next two bosses.",W:"Five minutes won't hurt."}]},
 chest:{n:"A locked strongbox",i:"inv_box_01",t:"It was left behind in a hurry. Something heavy moves inside when you shake it.",o:[
  {l:x=>has(x,["Rogue"])?"Pick the lock":"Force it open",p:x=>has(x,["Rogue"])?1:.6,y:"Your Rogue makes it safe.",w:{item:3},f:{tonic:-5},d:"Three drops to pick from.",b:"A trap: 5 less health each for the next boss.",W:"The lid gives way.",F:"A cloud of gas goes up in your faces."},
  {l:()=>"Leave it alone",w:{}}]},
 dice:{n:"A goblin with dice",i:"inv_misc_dice_02",t:"\"One crystal to play, three back if you win. Honest dice, friend. Mostly.\"",o:[
  {l:()=>"Play for 1 crystal",need:x=>x.run.cry>0,why:"You have no crystals.",p:()=>.5,cost:1,w:{cry:3},f:{},d:"Three crystals back.",b:"The goblin keeps your crystal.",W:"Six and six. The goblin stops smiling.",F:"One and two. The goblin shrugs."},
  {l:()=>"Keep walking",w:{}}]},
 shrine:{n:"A humming shrine",i:"spell_holy_prayerofspirit",t:"The stone is warm, and it's the only thing here that isn't broken.",o:[
  {l:()=>"Kneel and pray",p:x=>has(x,["Priest","Paladin"])?.9:.6,y:"Your Priest or Paladin knows the words.",w:{buff:1},f:{hex:1},d:"A random raid buff for the whole raid.",b:"The next boss hits a tenth harder.",W:"Something old answers.",F:"Something old wakes up instead."},
  {l:()=>"Leave it be",w:{}}]},
 brew:{n:"A bubbling cauldron",i:"inv_potion_54",t:"Nobody is stirring it. It smells of Peacebloom and bad decisions.",o:[
  {l:()=>"Everyone drinks",p:()=>.7,w:{tonic:8},f:{tonic:-4},d:"8 more health each for the next boss.",b:"4 less health each for the next boss.",W:"It tastes awful and feels wonderful.",F:"It tastes wonderful and feels awful."},
  {l:()=>"Bottle it",w:{cons:1},d:"A random consumable for your bag.",W:"It looks like a real potion, in the right light."}]},
 pact:{n:"A whisper in the dark",i:"spell_shadow_soulleech_3",t:"\"A little of your strength, for something better. You'd hardly miss it.\"",o:[
  {l:x=>has(x,["Warlock"])?"Let your Warlock haggle":"Take the deal",w:x=>({pact:has(x,["Warlock"])?-1:-2,rank:2}),d:x=>`Two moves reach rank 2. Everyone has ${has(x,["Warlock"])?1:2} less health for the rest of the raid.`,W:"Your hands feel colder, and steadier."},
  {l:()=>"Refuse",w:{}}]},
 scoutd:{n:"A wounded scout",i:"inv_misc_bandage_12",t:"They went in ahead of you, and they've seen what's next.",o:[
  {l:x=>heals(x)?"Heal them":"Bandage them",need:x=>heals(x)||x.run.cry>0,why:"You have no healer and no crystal to pay for bandages.",cost:x=>heals(x)?0:1,y:"Your healer does it for free.",w:x=>({scout:1,cry:heals(x)?1:0}),d:x=>"Moves of the next boss go in your journal."+(heals(x)?" They give you 1 crystal.":" Costs 1 crystal."),W:"They tell you everything they saw."},
  {l:()=>"Take their supplies",w:{cons:1},d:"A random consumable for your bag.",W:"They don't look happy about it."}]},
 ledge:{n:"A narrow ledge",i:"ability_rogue_sprint",t:"There's a pack lying on the far side, and a long way down in between.",o:[
  {l:x=>has(x,["Mage"])?"Let your Mage blink across":"Edge across",p:x=>has(x,["Mage"])?1:.65,y:"Your Mage makes it safe.",w:{cry:2},f:{tonic:-5},d:"2 crystals.",b:"A bad fall: 5 less health each for the next boss.",W:"The pack is full of Nexus Crystals.",F:"Halfway over, the ledge gives way."},
  {l:()=>"Go around",w:{}}]},
 tome:{n:"A waterlogged book",i:"inv_misc_book_09",t:"Most of it has run, but one page is still clear enough to learn from.",o:[
  {l:()=>"Study the page",w:{rank:1},d:"A random move reaches rank 2.",W:"It makes sense on the third read."},
  {l:()=>"Sell the book",w:{cry:2},d:"2 crystals.",W:"A collector would love this."}]}};
// Which event it is, without repeats in one raid until they run out.
const event=run=>{if(run.ev)return run.ev;const l=Object.keys(EVENT).filter(e=>!(run.met||[]).includes(e)),k=rnd(l.length?l:Object.keys(EVENT));(run.met??=[]).push(k);return run.ev={k}};
const val=(f,x)=>typeof f==="function"?f(x):f;
// Plays one choice. x is {run,ks,loot(n),scout(),sheet(i,k)}. Returns what happened, in words.
function choose(x,n){const{run}=x,o=EVENT[run.ev.k].o[n],p=o.p?o.p(x):1,good=Math.random()<p,say=[];run.cry-=val(o.cost,x)||0;say.push(...apply(x,val(good?o.w:o.f,x)||{}));run.ev.res={good,t:good?o.W||"You walk on.":o.F,say};return run.ev.res}
function apply(x,f){const{run,ks}=x,say=[],pl=(n,w)=>`${n} ${w}${n===1?"":"s"}`;
  if(f.cry){run.cry+=f.cry;say.push(`You gain ${pl(f.cry,"crystal")}.`)}
  if(f.tonic){const t=run.tonic?.at===run.at?run.tonic.hp:0;run.tonic={at:run.at,hp:t+f.tonic};say.push(`Everyone has ${Math.abs(f.tonic)} ${f.tonic>0?"more":"less"} health for the next boss.`)}
  if(f.pact){run.pact=(run.pact||0)+f.pact;say.push(`Everyone has ${-f.pact} less health for the rest of the raid.`)}
  if(f.hex){run.hex=run.at;say.push("The next boss hits a tenth harder.")}
  if(f.buff){const b=rnd(Object.keys(RAID.BUFF).filter(b=>!run.buffs.includes(b)));if(b){run.buffs.push(b);say.push(`${RAID.BUFF[b].n}, for the whole raid. ${RAID.BUFF[b].d}`)}}
  for(let j=0;j<(f.rank||0);j++){const l=run.team.flatMap((i,s)=>canRank(run,i,ks[s],x.sheet(i,ks[s])).map(m=>[i,s,m]));if(!l.length)break;const[i,s,m]=rnd(l);rankUp(run,i,m);say.push(`${x.name?.(i)||ks[s]}'s ${BT.mv(as(run,i,ks[s]),m).n} is now rank 2.`)}
  for(let j=0;j<(f.cons||0);j++)say.push(`You found ${BAG.ITEMS[BAG.got(run,BAG.find(run,ks,run.got||[]))].n}.`);
  if(f.camp){const b=rnd(Object.keys(BAG.CAMP).filter(b=>!BAG.CAMP[b].cons&&!run.buffs.includes(BAG.CAMP[b].no)&&!BAG.campOn(run).includes(b)));run.camp={till:run.at+BAG.LASTS,l:[...BAG.campOn(run),b]};say.push(`${BAG.CAMP[b].n}, for the next two bosses. ${BAG.CAMP[b].d}`)}
  if(f.item){run.offer=x.loot(f.item);run.from=table(run);run.how=EVENT[run.ev.k].n;say.push("There's loot inside.")}
  if(f.scout)say.push(x.scout?.()||"You know more about the next boss.");return say}
root.WAYS={kit,cards,tals,offerCards,takeCard,offerTals,takeTal,forget,TOUGHD,twist,legs,TOUGH,tough,STOP,EVENT,PRICE,EXTRA,make,fresh,where,go,on,back,won,offerBuffs,takeBuff,teach,trade,as,canRank,rankUp,fightOpts,finds,table,shop,event,choose,val};
})(typeof globalThis!=="undefined"?globalThis:window);
