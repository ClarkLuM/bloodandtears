// Camps, food, elixirs, flasks and the bag of things you use in a fight. Real WoW Forever consumables and camp objects (Wowhead's item pages, 2 Jan 2027); what they do here is ours.
(root=>{
const{R,up,say,lose,heal,shield,dot}=BT,rnd=l=>l[Math.random()*l.length|0];
// Same words as a raid buff (see BUFF in raid.js), plus pwf for fighters and pwc for casters and healers.
// Camp objects: no: the raid buff it's the same as in the game, so they don't stack.
const CAMP={
 kit:{n:"First Aid Kit",i:"inv_misc_bandage_16",d:"Everyone has 4 more health.",hp:4,no:"fort"},
 wheel:{n:"Sharpening Wheel",i:"inv_stone_grindingstone_05",d:"Fighters' moves are 12% stronger.",pwf:12,no:"earth"},
 candle:{n:"Incense Candle",i:"inv_misc_candle_02",d:"Casters' and healers' moves are 12% stronger.",pwc:12,no:"int"},
 chair:{n:"Camp Chair",i:"inv_misc_pelt_wolf_01",d:"Everyone has 8% more crit.",crit:8,no:"pack"},
 lute:{n:"Enchanted Lute",i:"inv_misc_drum_05",d:"Everyone takes 1 less from every hit.",less:1,no:"mark"},
 well:{n:"Mana Well",i:"spell_arcane_manatap",d:"Your team gains 1 extra energy every third turn.",wis:1,no:"wis"},
 bowl:{n:"Fish Bowl",i:"inv_misc_fish_24",d:"Everyone has 2 more health, 3% more crit and 5% stronger moves.",hp:2,crit:3,pw:5},
 lode:{n:"Lodestone",i:"inv_stone_15",d:"Basic attacks deal 2 more.",bas:2},
 banner:{n:"Faction Banner",i:"inv_bannerpvp_01",d:"Everyone heals 1 every turn.",regen:1},
 bot:{n:"Reagent Bot",i:"inv_misc_enggizmos_swissarmy",d:"Sells you something useful: a random consumable for your bag.",cons:1}};
const ROOM=3,LASTS=2,COST={rank:2,rest:3};
// kind: pot, rune, bomb and aid are used in a fight. food and elixir are used between fights, and last until the next boss is down.
const ITEMS={
 heal:{id:13446,n:"Major Healing Potion",i:"inv_potion_54",k:"pot",to:"ally",d:"Heals one of you for 14.",w:3},
 mana:{id:13444,n:"Major Mana Potion",i:"inv_potion_76",k:"pot",d:"2 energy, right now.",w:3},
 stone:{id:13455,n:"Greater Stoneshield Potion",i:"inv_potion_69",k:"pot",to:"ally",d:"One of you gains a 10 shield.",w:2},
 lip:{id:3387,n:"Limited Invulnerability Potion",i:"inv_potion_62",k:"pot",to:"ally",d:"One of you takes no damage until your next turn.",w:1},
 rest:{id:9030,n:"Restorative Potion",i:"inv_potion_01",k:"pot",to:"ally",d:"Lifts every harmful effect from one of you.",w:1},
 frenzy:{id:250943,n:"Major Frenzy Potion",i:"inv_potione_6",k:"pot",to:"ally",d:"One of you deals 4 more with every hit, this turn and next.",w:2},
 rune:{id:20520,n:"Dark Rune",i:"spell_shadow_sealofkings",k:"rune",to:"ally",d:"3 energy, right now. Whoever uses it loses 6 health.",w:1},
 dyn:{id:18641,n:"Dense Dynamite",i:"inv_misc_bomb_06",k:"bomb",d:"Deals 8 to every enemy.",w:2},
 sapper:{id:10646,n:"Goblin Sapper Charge",i:"spell_fire_selfdestruct",k:"bomb",to:"ally",d:"Deals 14 to every enemy. Whoever sets it off takes 5.",w:1},
 gren:{id:15993,n:"Thorium Grenade",i:"inv_misc_bomb_08",k:"bomb",to:"foe",d:"Deals 5 and stuns. A boss hits a third weaker and can't use a Stoppable move.",w:2},
 oil:{id:8956,n:"Oil of Immolation",i:"inv_potion_11",k:"bomb",d:"Burns every enemy for 2 a turn for 3 turns. Sets up Fan the flames.",w:1},
 band:{id:14530,n:"Heavy Runecloth Bandage",i:"inv_misc_bandage_12",k:"aid",to:"ally",d:"Heals one of you for 4 a turn for 3 turns.",w:2},
 squid:{id:13928,n:"Grilled Squid",i:"inv_misc_fish_13",k:"food",d:"Everyone has 6% more crit.",crit:6,w:1},
 night:{id:13931,n:"Nightfin Soup",i:"inv_drink_17",k:"food",d:"Casters' and healers' moves are 12% stronger.",pwc:12,w:1},
 dump:{id:20452,n:"Smoked Desert Dumplings",i:"inv_misc_food_64",k:"food",d:"Fighters' moves are 12% stronger.",pwf:12,w:1},
 chops:{id:21023,n:"Dirge's Kickin' Chimaerok Chops",i:"inv_misc_food_65",k:"food",d:"Everyone has 5 more health.",hp:5,w:1},
 tuber:{id:18254,n:"Runn Tum Tuber Surprise",i:"inv_misc_food_63",k:"food",d:"Your team starts each fight with 2 extra energy.",en:2,w:1},
 mong:{id:13452,n:"Elixir of the Mongoose",i:"inv_potion_32",k:"elixir",d:"Fighters have 5% more crit and 8% stronger moves.",pwf:8,critf:5,w:1},
 arc:{id:13454,n:"Greater Arcane Elixir",i:"inv_potion_109",k:"elixir",d:"Casters' and healers' moves are 14% stronger.",pwc:14,w:1},
 scroll:{id:10305,n:"Scroll of Protection IV",i:"inv_scroll_07",k:"elixir",d:"Everyone takes 1 less from every hit.",less:1,w:1}};
const FLASK={
 titan:{id:13510,n:"Flask of the Titans",i:"inv_potion_62",d:"Everyone has 7 more health.",hp:7},
 supr:{id:13512,n:"Flask of Supreme Power",i:"inv_potion_41",d:"Casters' and healers' moves are 18% stronger.",pwc:18},
 natag:{id:274274,n:"Flask of Natural Aggression",i:"inv_potionc_1",d:"Everyone has 3 more health and 6% more crit.",hp:3,crit:6},
 wisd:{id:13511,n:"Flask of Distilled Wisdom",i:"inv_potion_97",d:"Your team starts each fight with 3 extra energy.",en:3},
 chrom:{id:13513,n:"Flask of Chromatic Resistance",i:"inv_potion_48",d:"Everyone takes 1 less from every hit.",less:1}};
const KIND={pot:"Potion",rune:"Rune",bomb:"Bomb",aid:"Bandage",food:"Food",elixir:"Elixir"},inFight=b=>!/food|elixir/.test(ITEMS[b].k),HOLDS=3;
const any=b=>RAID.BUFF[b]||CAMP[b]||FLASK[b]||ITEMS[b];
// Everything helping the team right now: raid buffs, the last camp, food, an elixir and a flask.
const campOn=run=>run.camp&&run.at<run.camp.till?run.camp.l:[],now=x=>run=>run[x]?.at===run.at?run[x].b:null,meal=now("meal"),elix=now("elix");
const boons=run=>[...(run.buffs||[]),...campOn(run),run.flk,meal(run),elix(run)].filter(Boolean);
// Food for the wrong kind of team is no fun to find.
const suits=(ks,o)=>{const c=ks.some(RAID.caster),f=ks.some(k=>!RAID.caster(k));return!(o.pwc&&!c||o.pwf&&!f)};
const find=(run,ks,not=[])=>{const l=Object.keys(ITEMS).filter(b=>!not.includes(b)&&suits(ks,ITEMS[b])&&!(run.bag||[]).includes(b)).flatMap(b=>Array(ITEMS[b].w).fill(b));return rnd(l)||"heal"};
const flaskFor=(run,ks)=>rnd(Object.keys(FLASK).filter(b=>b!==run.flk&&suits(ks,FLASK[b])));
// Finds wait in run.got until there's room for them.
const got=(run,b)=>{(run.got??=[]).push(b);return b},stow=run=>{run.bag??=[];while(run.got?.length&&run.bag.length<HOLDS)run.bag.push(run.got.shift());return!run.got?.length};
// What a fallen boss leaves behind. Every miss makes the next one likelier, and a patrol always carries something.
const drop=(run,ks,sure)=>{const p=sure?1:run.luck??=.5;if(Math.random()<p){if(!sure)run.luck=.35;return got(run,find(run,ks))}run.luck=p+.2;return null};
// Eating or drinking between fights.
const take=(run,n)=>{const b=run.bag[n],o=ITEMS[b];if(!o||inFight(b))return null;run.bag.splice(n,1);run[o.k==="food"?"meal":"elix"]={b,at:run.at};return o};
// Camp. Five things to choose from, and room for three.
const campOffer=run=>run.cmp??=Object.keys(CAMP).filter(b=>!run.buffs.includes(CAMP[b].no)).sort(()=>Math.random()-.5).slice(0,5);
const setCamp=(run,ks,l)=>{const keep=l.filter(b=>!CAMP[b].cons),out=l.filter(b=>CAMP[b].cons).map(()=>got(run,find(run,ks)));if(keep.length)run.camp={till:run.at+LASTS,l:keep};run.cmp=null;return out};
// In a fight: one thing each turn, and it never uses up anyone's turn or energy.
const canUse=(s,b)=>s.turn===0&&inFight(b)&&s.ut!==s.round&&!BT.over(s);
const targets=(s,b)=>{const t=ITEMS[b].to;return t==="ally"?s.t[0].filter(c=>up(c)&&(b!=="heal"||c.hp<c.max)).map(c=>[0,c.id]):t==="foe"?s.t[1].filter(c=>up(c)&&!c.off).map(c=>[1,c.id]):[null]};
function use(s,b,to){const o=ITEMS[b],c=to?s.t[to[0]][to[1]]:null,by=c&&to[0]===0?c:s.t[0].find(up),foes=()=>s.t[1].filter(x=>up(x)&&!x.off),en=n=>{s.en[0]=Math.min(BT.CAP+2,s.en[0]+n);say(s,{e:"buff",p:0,i:by.id,t:`+${n} energy`})};s.ut=s.round;s.who=null;
  say(s,{e:"use",p:0,i:by.id,to:to||null,n:o.n,ic:o.i,k:o.k,b});switch(b){
    case"heal":heal(s,0,c,14);break;case"mana":en(2);break;case"stone":shield(s,0,c,10);break;
    case"lip":c.bop=1;say(s,{e:"buff",p:0,i:c.id,t:"Protected"});break;
    case"rest":c.dots=[];c.vul=c.wound=c.sil=0;c.weak=null;say(s,{e:"buff",p:0,i:c.id,t:"Lifted"});break;
    case"frenzy":c.up={n:4+(c.up?.n||0),t:2,d:c.up?.d||0,i:o.i,nm:c.up?"Frenzy and "+(c.up.nm||"Death Wish"):o.n};say(s,{e:"buff",p:0,i:c.id,t:"Frenzied"});break;
    case"rune":{const n=Math.min(6,c.hp-1);if(n>0){c.hp-=n;say(s,{e:"dmg",p:0,i:c.id,n,ab:0,kind:"tap"})}en(3);break}
    case"dyn":for(const x of foes())lose(s,1,x,8,"burn");break;
    case"sapper":for(const x of foes())lose(s,1,x,14,"burn");lose(s,0,c,5,"burn");break;
    case"gren":lose(s,1,c,5,"burn");if(up(c)){if(BT.BOSS[c.k].main)R.daze(s,c);else{c.stun=1;say(s,{e:"stun",p:1,i:c.id})}}break;
    case"oil":for(const x of foes())dot(s,1,x,2,3,"burn");break;
    case"band":c.hots.push({n:4,t:3});say(s,{e:"buff",p:0,i:c.id,t:"Bandaged"})}}
root.BAG={CAMP,ROOM,LASTS,COST,ITEMS,FLASK,KIND,HOLDS,any,inFight,campOn,meal,elix,boons,find,flaskFor,got,stow,drop,take,campOffer,setCamp,canUse,targets,use};
})(typeof globalThis!=="undefined"?globalThis:window);
