// Nothing to see here. Move along, peon.
(()=>{"use strict";
const TAPS=5,TAP_MS=2600,WORD="zugzug";
let taps=[],keys="",open=false;
// Trigger 1: tap the crest beside a page title five times quickly.
document.addEventListener("click",e=>{const t=e.target;if(!t||!t.closest||!t.closest(".ph-mark"))return;
  const n=Date.now();taps=taps.filter(x=>n-x<TAP_MS);taps.push(n);
  const m=t.closest(".ph-mark");m.style.transition="transform .12s";m.style.transform=`rotate(${(taps.length%2?-1:1)*taps.length*2}deg)`;setTimeout(()=>{m.style.transform=""},140);
  if(taps.length>=TAPS){taps=[];start()}},true);
// Trigger 2: type "zugzug" anywhere that isn't a text box.
document.addEventListener("keydown",e=>{if(open||e.ctrlKey||e.metaKey||e.altKey)return;const a=document.activeElement;
  if(a&&(a.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)))return;
  if(e.key.length!==1){return}keys=(keys+e.key.toLowerCase()).slice(-WORD.length);if(keys===WORD){keys="";start()}});

// ---------- guild data (from the page, when it's there) ----------
const guild=()=>{let g=null;try{g=typeof window.btTok==="function"?window.btTok():null}catch(e){}
  const chars=(g&&Array.isArray(g.chars)?g.chars:[]).filter(c=>c&&c.name&&c.name!=="Unnamed");return{chars,me:g&&g.me||null}};
const pick=a=>a[Math.floor(Math.random()*a.length)];
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const NPC=["Grukk","Mogra","Zul'jin's cousin","Throk","Ugla","a random Tauren","Bonechewer","Snorri"];
const ctx=()=>{const {chars,me}=guild(),pool=chars.length?chars:NPC.map(n=>({name:n,level:20+Math.floor(Math.random()*30),cls:"Warrior"}));
  const by=(f)=>pool.filter(f);const top=pool.slice().sort((a,b)=>b.level-a.level)[0];
  const sh=shuffle(pool);const any=i=>(sh[i%sh.length]||{}).name;
  const ofCls=c=>{const x=by(m=>m.cls===c);return x.length?pick(x).name:any(7)};
  const gm=(pool.find(m=>m.gm)||top).name;
  return{a:any(0),b:any(1),c:any(2),d:any(3),top:top.name,topLvl:top.level||1,gm,
    hunter:ofCls("Hunter"),warrior:ofCls("Warrior"),druid:ofCls("Druid"),paladin:ofCls("Paladin"),priest:ofCls("Priest"),rogue:ofCls("Rogue"),mage:ofCls("Mage"),warlock:ofCls("Warlock"),shaman:ofCls("Shaman"),
    me:me&&me.name||"you",count:chars.length||"all"}};

// ---------- the stories (all original; {x} gets a real guildie's name) ----------
const STORIES=[
 {t:"AITA for rolling Need on a two-handed axe as a Priest?",c:"{b}: the axe looked lonely",s:"So {a} and I are in Wailing Caverns. Big green axe drops. I'm a Priest. I clicked Need. Everyone went quiet. {b} typed three question marks. In my defence, I have never once been asked how I feel about axes. I vendored it for four silver and bought a fish. I would do it again. Am I the problem?"},
 {t:"TIFU by pulling half of Ragefire Chasm",c:"{a}: I was getting a sandwich",s:"Today I messed up. {a} said, give me two minutes, I'm getting a sandwich. I said, no worries. Then I saw one small trogg. Just one. It had friends. The friends had friends. We wiped so hard the spirit healer asked if we were okay. {a} came back with the sandwich and just said, why is everyone grey."},
 {t:"Day 47 of asking {gm} for a guild bank tab",c:"{gm}: no",s:"Day forty seven. I have asked {gm} for a guild bank tab every day this week. Monday the answer was no. Tuesday the answer was no, but nicer. Wednesday they pretended to be a Tauren statue in Thunder Bluff. Thursday I offered six linen cloth as a bribe. They took the linen. They did not give me the tab. I will be back tomorrow."},
 {t:"My guildie's pet keeps eating my bread",c:"{hunter}: he's a growing boy",s:"Okay so {hunter} is a Hunter. Lovely person. Their pet, however, is a criminal. Every time I put my conjured bread down, the boar eats it. I said, can you train him not to do that. {hunter} said, he's a growing boy. He is level forty. He is fully grown. The boar looked me dead in the eye while chewing. I have never felt so disrespected by pork."},
 {t:"Life hack: the corpse run is free cardio",c:"{c}: running to Wailing Caverns for the fourth time",s:"Life hack nobody talks about. Every time you die, you get a free run. No gym fees. No membership. Just you, a ghost, and the long road back from the graveyard. {c} has done the run to Wailing Caverns four times today and honestly they've never looked more toned. Spirit healers hate this one trick."},
 {t:"POV: you get on a flight path from Crossroads to Orgrimmar",c:"{d}: the wyvern knows the way",s:"Point of view. You just got on a wyvern at the Crossroads. You have three minutes and forty seconds with nothing to do. You look at the Barrens. It looks back. You check your bags. Still full. You think about your life choices. The wyvern says nothing. The wyvern never says anything. This is your sign to finally sort your bank."},
 {t:"Unpopular opinion: Barrens chat was the real raid",c:"{b}: where is Mankrik's wife though",s:"Unpopular opinion, but I don't care. The hardest content in this game is not a raid boss. It's general chat in the Barrens. Forty people arguing about whether a Tauren can fit in a boat. Someone asking where a quest giver's wife is, for the ninth time today. Real ones survived it. If you made it to level twenty five with your sanity, that's your first epic."},
 {t:"{top} hit level {topLvl}. Meanwhile, you're watching this.",c:"{top}: grind never stops",s:"Breaking news from Blood and Tears. {top} is now level {topLvl}, the highest in the guild. While you were scrolling, they were killing boars. While you were reading this caption, they finished a quest. They are probably levelling right now. Close the app. Go outside. Well, go to Durotar. It's basically outside."},
 {t:"Storytime: I lost four gold to a murloc",c:"{a}: the murloc is doing fine",s:"Storytime. I was fishing. Minding my own business. A murloc walks out of the water and goes, mrgl mrgl. I said, hello. Next thing I know, I'm dead, and my four gold is gone. I don't know how a murloc spends gold. I have questions. The murloc has my money. The murloc is doing fine. I am not."},
 {t:"Rate my outfit (be nice)",c:"{c}: the clown of Orgrimmar has arrived",s:"Rate my outfit, be honest but be nice. Green boots with a bear on them. Blue helmet that's slightly too big. Grey trousers I found on a kobold. And a pink shirt because it gives plus one stamina. Walked into Orgrimmar and a guard saluted me. Pretty sure it was a mistake. {c} says I look like a festival. I say I look like a survivor."},
 {t:"How do I tell {rogue} they're always invisible?",c:"{rogue}: you can't see me",s:"Genuine question. How do I tell {rogue} that we never know where they are. They're a Rogue, so they're always stealthed. We'll be in a dungeon, and I'll say, where's {rogue}. Nobody knows. Then a mob just falls over. Then another. Then they reappear holding something shiny and say, what. I love them. I'm just a bit scared of them."},
 {t:"Warlock problems nobody talks about",c:"{warlock}: soul shards are a lifestyle",s:"Warlock problems nobody talks about. Your bags are just soul shards. Every slot. Shards. Your Voidwalker has more personality than most guildies. People run away when you summon something. {warlock} tried to explain to a new player that the demon is friendly. The demon was not friendly. Anyway, need a summon to the dungeon? That'll be one shard and your dignity."},
 {t:"Me: I'll log off after one more quest",c:"{d}: it's 3 am",s:"Me at ten pm. One more quest, then bed. Me at eleven. Okay, but this one's on the way. Me at midnight. I'm so close to the next level. Me at one. I need to hand in these quests or it doesn't count. Me at three in the morning, standing in Thunder Bluff, wondering how I got here. {d} is still online. They always are."},
 {t:"Shaman tip: totems are just tiny friends",c:"{shaman}: they don't talk back",s:"Shaman tip from {shaman}. Totems are not tools. They're tiny friends. You put them down, they help you, they never ask for anything. Not like party members. Party members want buffs. Party members stand in fire. A totem just stands there and believes in you. Then you walk away and leave them behind. Sorry, little guys."},
 {t:"The mage left the group to make water and never came back",c:"{mage}: brb",s:"We were three pulls from the end. Our Mage, {mage}, said, brb, making water. That was forty minutes ago. We have no water. We have no Mage. We think they portalled to Orgrimmar and forgot. Someone saw them at the auction house. The tank is now drinking from a puddle. Send help. Or water. Water would be great."},
 {t:"Things only Horde players understand",c:"{a}: lok'tar",s:"Things only Horde players will understand. Saying zug zug out loud in real life by accident. Thinking the Undercity elevator is a personal attack. Running past the Crossroads and getting a warm feeling. Seeing a guard dog in Orgrimmar and wanting to pet it, but it's a wolf, and it's working. For the Horde. Blood and Tears forever."},
 {t:"Priest confession: I let you die on purpose once",c:"{priest}: you stood in the fire",s:"Priest confession time. Once, just once, I let someone die on purpose. They had stood in the fire three times. I asked nicely. I asked less nicely. The fourth time, I just ate a sandwich. I'm not saying who it was. But {priest} was there, and they nodded at me like they understood. Sometimes the healing has to stop."},
 {t:"Tank here. Please stop pulling for me.",c:"{warrior}: I have one job",s:"Hi, it's me, {warrior}, your Warrior. I have one job in this dungeon. It's to grab the monsters before they grab you. So when {a} runs ahead and pulls three packs while I'm still drinking, that's not a pull. That's a cry for help. I will not save you. I will watch. Then I will finish my drink. Then I'll save you. Probably."},
 {t:"Druid identity crisis, part 47",c:"{druid}: I am a bear today",s:"Being a Druid is great until someone asks what you do. Tank? Sure, I'm a bear. Heal? Sure, I'm a tree with feelings. Damage? Sure, I'm a cat. Travel? I'm a cheetah now. {druid} has changed form so many times today they forgot what their own face looks like. They checked the mirror in Thunder Bluff. It was a moose."},
 {t:"POV: the auction house at peak hour",c:"{b}: undercut by one copper again",s:"Point of view. You list your copper ore for one gold. You turn around to talk to the banker. You turn back. Twelve people have listed copper ore for ninety nine silver and ninety nine copper. {b} says it's the free market. You say it's a war. Somewhere a Goblin is laughing, counting your money, wearing your boots."},
 {t:"I followed a guide to Mankrik's wife. AMA.",c:"{c}: was she worth it",s:"Ask me anything. I found her. After four days, two maps, and a lot of shouting in general chat, I found Mankrik's wife. I won't spoil it. I'll just say I need a minute. {c} asked if it was worth it. I said, the quest was worth it. The experience points were worth it. My heart? Not worth it. Not worth it at all."},
 {t:"Fishing is not a hobby, it's a lifestyle",c:"{d}: I caught a boot",s:"People ask me why I fish. Because the fish don't ask questions. Because the water doesn't need a tank. Because sometimes you catch a boot, and the boot is soulbound, and you put it on, and it has plus two agility. {d} has been fishing at the Crossroads pond for three hours. They have caught one fish, two boots, and a deep sense of peace."},
 {t:"My hearthstone is on cooldown and I have learned nothing",c:"{a}: it's always 58 minutes",s:"Story time. I hearthed to Orgrimmar to train. Trained. Forgot my quest item in the bank. Went back. Realised my quest turn in is back in the Barrens. Tried to hearth. Fifty eight minutes. It is always fifty eight minutes. {a} offered me a lift on their wolf. Wolves can't carry passengers. We both just stood there. Sad. Together."},
 {t:"Paladin here. Yes, I'm Horde. Yes, it's allowed.",c:"{paladin}: the Light doesn't check your tusks",s:"Every day someone in Orgrimmar stops me and asks, you're a Paladin? And I say yes. And they say, Horde Paladin? And I say yes. Then they ask if I'm lost. I'm not lost. I'm blessed. {paladin} put a blessing on a peon yesterday. The peon worked twice as fast and asked for a raise. Zug zug, in the name of the Light."},
 {t:"Rogue tried to pick my pocket. I'm in the guild.",c:"{rogue}: force of habit",s:"I'm standing in the bank in Orgrimmar. I feel a little tug. I turn around. Nobody. I check my bags. I have one less copper. A minute later {rogue} appears next to me and says, hey, how's it going. I said, did you just pickpocket me. They said, what? No. Force of habit. Then they handed me back my copper. And a lockpicked box. With my own lunch in it."},
 {t:"Rested XP is my love language",c:"{b}: logging out in the inn",s:"If you really love me, you'll log out in an inn. That little blue bar is all I need. {b} logged out in the middle of the Barrens last night. No inn. No rested XP. Just a level twenty five on a hill with the wind. When they logged in, a raptor was standing on them. They didn't even die. The raptor was just there for company."},
 {t:"Low key the best part of a dungeon is the loading screen",c:"{c}: it's art",s:"Hot take. The loading screen is the best part of any dungeon. It's beautiful. Nothing's attacking you. Nobody's arguing about loot. For three seconds, you're at peace. Then you load in, and {a} has already pulled the first group, and {c} is AFK, and the healer is sitting on the floor drinking. Take me back to the loading screen."},
 {t:"We wiped on the first boss. Here's what I learned.",c:"{d}: leadership",s:"We wiped on the first boss. Here's what I learned. One. Saying I've got this before a pull is a curse. Two. The tank should always go first. Three. Running away doesn't work when the door is closed. Four. {d} will always type lol, even while dead. Five. We'll be back in ten minutes. After everyone finds the graveyard. Again."},
 {t:"Gathering professions are just walking simulators",c:"{a}: I see a herb",s:"Herbalism is not a profession. It's a walk. A long walk. You see a little yellow dot on the map. You run to it. Someone on a wolf takes it right in front of you. You keep walking. {a} has walked the whole of Ashenvale for one Briarthorn. They say it was worth it. Their boots say otherwise."},
 {t:"Guild chat at 2 am is unhinged",c:"{gm}: go to bed",s:"Guild chat at two in the morning. {a} is asking if Tauren can swim. {b} is linking a grey item and calling it legendary. {c} is just typing hello every minute to see if anyone's alive. Then {gm} logs on, reads it all, types go to bed, and logs off. Nobody goes to bed. We never go to bed."},
 {t:"Running back to my body in Durotar, a thread",c:"{c}: the graveyard is so far",s:"Durotar corpse run, a thread. I died to a scorpid. A normal scorpid. I'm level thirty. I was reading quest text. The spirit healer looked disappointed. The run back took four minutes. On the way I saw {c} also running back as a ghost. We waved. Ghosts can wave. We'll never speak of this."},
 {t:"PSA: the Undercity elevator is not your friend",c:"{b}: I jumped too early",s:"Public service announcement. The Undercity elevator is not your friend. It will wait until you're one step away, and then leave. If you jump in after it, you will die. {b} did this twice today. The second time, a Forsaken guard watched the whole thing and didn't say a word. Just slowly shook his head. What's left of it."},
 {t:"I told my guild I'd be on for five minutes",c:"{d}: famous last words",s:"I logged in for five minutes. Just to check the mail. Then {a} asked if I wanted to do one dungeon. One dungeon became two. Then someone needed a hand with an elite quest. Then we stood around in Orgrimmar comparing gear for an hour. My five minutes is now four hours. {d} says that's normal. {d} is never wrong about this."},
];
const fill=(s,x)=>s.replace(/\{(\w+)\}/g,(_,k)=>x[k]!=null?String(x[k]):"someone");
const LIKES=()=>{const n=Math.floor(Math.random()*90000)+800;return n>9999?(n/1000).toFixed(1).replace(/\.0$/,"")+"K":String(n)};

// ---------- the overlay ----------
const CSS=`
.bt-tok{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;background:rgb(10 4 4/.78);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);animation:btt-in .25s ease-out;overscroll-behavior:contain;touch-action:none;font-family:Figtree,system-ui,sans-serif}
@keyframes btt-in{from{opacity:0}to{opacity:1}}
.bt-tok .ph{position:relative;width:min(390px,94vw);height:min(800px,92dvh);aspect-ratio:9/19.5;max-height:92dvh;border-radius:44px;background:#050303;padding:10px;box-shadow:0 0 0 2px #3a1a14,0 0 0 4px #120807,0 30px 80px rgb(0 0 0/.7),0 0 60px rgb(165 13 44/.25);animation:btt-up .35s cubic-bezier(.2,.9,.3,1.2)}
@keyframes btt-up{from{transform:translateY(40px) scale(.96)}to{transform:none}}
.bt-tok .sc{position:relative;width:100%;height:100%;border-radius:34px;overflow:hidden;background:#000;color:#fff;user-select:none;-webkit-user-select:none}
.bt-tok .notch{position:absolute;top:8px;left:50%;transform:translateX(-50%);width:96px;height:26px;border-radius:20px;background:#000;z-index:5}
.bt-tok canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.bt-tok .feed{position:absolute;inset:0;transition:transform .35s cubic-bezier(.2,.8,.2,1)}
.bt-tok .top{position:absolute;top:42px;left:0;right:0;display:flex;justify-content:center;gap:18px;font-weight:700;font-size:15px;z-index:4;text-shadow:0 1px 3px #000}
.bt-tok .top span{opacity:.6}.bt-tok .top b{border-bottom:2px solid #fff;padding-bottom:3px}
.bt-tok .x{position:absolute;top:38px;right:14px;z-index:6;width:34px;height:34px;border-radius:50%;border:0;background:rgb(0 0 0/.35);color:#fff;font-size:20px;line-height:1;cursor:pointer}
.bt-tok .mute{position:absolute;top:38px;left:14px;z-index:6;width:34px;height:34px;border-radius:50%;border:0;background:rgb(0 0 0/.35);color:#fff;font-size:16px;cursor:pointer}
.bt-tok .title{position:absolute;left:14px;right:70px;top:86px;z-index:4;background:rgb(255 255 255/.94);color:#1a1110;border-radius:12px;padding:10px 12px;font-weight:700;font-size:15px;line-height:1.3;box-shadow:0 4px 14px rgb(0 0 0/.35)}
.bt-tok .title small{display:flex;align-items:center;gap:6px;font-weight:600;font-size:11.5px;color:#7a5f44;margin-bottom:4px}
.bt-tok .title small i{width:16px;height:16px;border-radius:50%;background:#a50d2c url(logo.svg) center/90% no-repeat;display:inline-block}
.bt-tok .cap{position:absolute;left:16px;right:70px;top:40%;transform:translateY(-50%);z-index:4;text-align:center;font-weight:900;font-size:clamp(24px,7.4vw,31px);line-height:1.15;letter-spacing:-.01em;-webkit-text-stroke:5px #000;paint-order:stroke fill;text-shadow:0 3px 0 #000;text-transform:uppercase;min-height:3.6em;display:flex;flex-wrap:wrap;align-content:center;justify-content:center;gap:0 .34em}
.bt-tok .cap span{transition:color .08s,transform .08s}
.bt-tok .cap .on{color:#ffd25a;transform:scale(1.05)}
.bt-tok .rail{position:absolute;right:8px;bottom:110px;z-index:4;display:flex;flex-direction:column;align-items:center;gap:16px}
.bt-tok .rail button{display:flex;flex-direction:column;align-items:center;gap:2px;background:none;border:0;color:#fff;font:700 12px/1 Figtree,system-ui,sans-serif;cursor:pointer;text-shadow:0 1px 3px #000;padding:0}
.bt-tok .rail .ic{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;font-size:26px;filter:drop-shadow(0 2px 3px rgb(0 0 0/.6))}
.bt-tok .rail .av{width:46px;height:46px;border-radius:50%;border:2px solid #fff;background:#a50d2c url(logo.svg) center/86% no-repeat;position:relative;margin-bottom:6px}
.bt-tok .rail .av::after{content:"+";position:absolute;left:50%;bottom:-9px;transform:translateX(-50%);width:18px;height:18px;border-radius:50%;background:#e84e5a;font:900 14px/18px system-ui;text-align:center}
.bt-tok .rail .liked .ic{color:#ff3b5c;animation:btt-pop .35s}
@keyframes btt-pop{50%{transform:scale(1.35)}}
.bt-tok .meta{position:absolute;left:14px;right:76px;bottom:44px;z-index:4;text-shadow:0 1px 3px #000;font-size:14px;line-height:1.35}
.bt-tok .meta b{font-size:15px}.bt-tok .meta .snd{display:flex;gap:6px;align-items:center;margin-top:6px;font-size:13px;white-space:nowrap;overflow:hidden}
.bt-tok .meta .snd em{flex:1;overflow:hidden;font-style:normal}.bt-tok .meta .snd span{display:inline-block;animation:btt-mq 9s linear infinite}
@keyframes btt-mq{from{transform:translateX(30%)}to{transform:translateX(-100%)}}
.bt-tok .bar{position:absolute;left:0;right:0;bottom:30px;height:3px;background:rgb(255 255 255/.25);z-index:4}.bt-tok .bar i{display:block;height:100%;width:0;background:#fff}
.bt-tok .nav{position:absolute;left:0;right:0;bottom:0;height:30px;background:#000;display:flex;justify-content:space-around;align-items:center;font-size:10px;color:#bbb;z-index:4}
.bt-tok .nav b{color:#fff}
.bt-tok .heart{position:absolute;z-index:7;font-size:84px;pointer-events:none;animation:btt-heart .8s ease-out forwards;color:#ff3b5c;filter:drop-shadow(0 4px 8px rgb(0 0 0/.5))}
@keyframes btt-heart{0%{transform:translate(-50%,-50%) scale(.3) rotate(-15deg);opacity:0}25%{transform:translate(-50%,-50%) scale(1.1) rotate(8deg);opacity:1}100%{transform:translate(-50%,-140%) scale(.9);opacity:0}}
.bt-tok .cm{position:absolute;left:12px;right:12px;bottom:40px;z-index:8;background:#fff;color:#1a1110;border-radius:16px;padding:12px 14px;font-size:14px;box-shadow:0 10px 30px rgb(0 0 0/.5);animation:btt-up .25s ease-out}
.bt-tok .cm b{display:block;font-size:12px;color:#7a5f44;margin-bottom:3px}
.bt-tok .hint{position:absolute;left:50%;bottom:190px;transform:translateX(-50%);z-index:6;background:rgb(0 0 0/.55);padding:8px 14px;border-radius:20px;font-size:13px;font-weight:700;white-space:nowrap;animation:btt-hint 2.4s ease-in-out 3 forwards}
@keyframes btt-hint{0%,100%{transform:translate(-50%,0);opacity:.95}50%{transform:translate(-50%,-14px)}}
.bt-tok .found{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);z-index:9;text-align:center;background:rgb(10 4 4/.85);border:1px solid #c9932d;border-radius:18px;padding:22px 20px;width:78%;animation:btt-up .3s ease-out}
.bt-tok .found h2{margin:0 0 6px;font:400 26px/1.1 Marcellus,serif;color:#f0cf8f}.bt-tok .found p{margin:0 0 14px;font-size:14px;color:#e9dcc0}
.bt-tok .found button{border:0;border-radius:22px;background:#e84e5a;color:#1a1110;font:700 15px Figtree,system-ui;padding:10px 22px;cursor:pointer}
@media (max-width:520px){.bt-tok{background:#000}.bt-tok .ph{width:100vw;height:100dvh;max-height:none;aspect-ratio:auto;border-radius:0;padding:0;box-shadow:none}.bt-tok .sc{border-radius:0}.bt-tok .notch{display:none}
 .bt-tok .top{top:calc(env(safe-area-inset-top) + 16px)}.bt-tok .x,.bt-tok .mute{top:calc(env(safe-area-inset-top) + 10px)}.bt-tok .title{top:calc(env(safe-area-inset-top) + 58px)}
 .bt-tok .nav{height:calc(30px + env(safe-area-inset-bottom));padding-bottom:env(safe-area-inset-bottom)}.bt-tok .bar{bottom:calc(30px + env(safe-area-inset-bottom))}.bt-tok .meta{bottom:calc(44px + env(safe-area-inset-bottom))}}
@media (prefers-reduced-motion:reduce){.bt-tok,.bt-tok .ph,.bt-tok .heart,.bt-tok .hint,.bt-tok .meta .snd span{animation:none!important}.bt-tok .feed{transition:none}}
`;
const el=(t,a,...k)=>{const e=document.createElement(t);for(const[n,v]of Object.entries(a||{})){if(n.startsWith("on"))e.addEventListener(n.slice(2),v);else if(n==="class")e.className=v;else e.setAttribute(n,v)}for(const c of k.flat())if(c!=null)e.append(c.nodeType?c:document.createTextNode(String(c)));return e};

let root,canvas,raf=0,order=[],idx=0,run=null,muted=false,pushed=false,lastFocus=null,seen=0;
const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
const store=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}};

function start(){if(open)return;open=true;lastFocus=document.activeElement;
  if(!document.getElementById("bt-tok-css"))document.head.append(el("style",{id:"bt-tok-css"},CSS));
  muted=store("bt-tok-mute")==="1"||!("speechSynthesis" in window);
  order=shuffle(STORIES.map((_,i)=>i));idx=0;
  root=el("div",{class:"bt-tok",role:"dialog","aria-modal":"true","aria-label":"BloodTok"});
  const sc=el("div",{class:"sc"});root.append(el("div",{class:"ph"},el("div",{class:"notch"}),sc));
  canvas=el("canvas",{});sc.append(canvas,el("div",{class:"feed"}),
    el("div",{class:"top"},el("span",{},"Guild"),el("b",{},"For You")),
    el("button",{class:"x","aria-label":"Close",onclick:close},"×"),
    el("button",{class:"mute","aria-label":"Sound on or off",onclick:toggleMute},muted?"🔇":"🔊"),
    el("div",{class:"nav","aria-hidden":"true"},el("b",{},"Home"),el("span",{},"Raids"),el("span",{},"＋"),el("span",{},"Whispers"),el("span",{},"Me")));
  document.body.append(root);document.documentElement.style.overflow="hidden";
  try{history.pushState({btTok:1},"",location.href);pushed=true}catch(e){}
  addEventListener("popstate",onPop);addEventListener("keydown",onKey,true);
  bindSwipe(sc);startCanvas();show(0);
  if(store("bt-tok-found")!=="1"){store("bt-tok-found","1");const hn=el("div",{class:"hint"},"Swipe up for more ↑");sc.append(hn);setTimeout(()=>hn.remove(),7500)}
  root.querySelector(".x").focus({preventScroll:true})}

function close(){if(!open)return;open=false;stopTalk();cancelAnimationFrame(raf);removeEventListener("popstate",onPop);removeEventListener("keydown",onKey,true);
  root.remove();root=null;document.documentElement.style.overflow="";if(pushed){pushed=false;try{history.back()}catch(e){}}
  if(lastFocus&&lastFocus.focus)try{lastFocus.focus({preventScroll:true})}catch(e){}}
const onPop=()=>{if(open){pushed=false;close()}};
const onKey=e=>{if(!open)return;const k=e.key;
  if(k==="Escape"){e.preventDefault();e.stopPropagation();close()}
  else if(k==="ArrowDown"||k==="PageDown"||k==="j"){e.preventDefault();e.stopPropagation();next(1)}
  else if(k==="ArrowUp"||k==="PageUp"||k==="k"){e.preventDefault();e.stopPropagation();next(-1)}
  else if(k==="m"){e.stopPropagation();toggleMute()}
  else if(k==="l"){e.stopPropagation();like()}
  else if(k==="/")e.stopPropagation()};
function toggleMute(){muted=!muted;store("bt-tok-mute",muted?"1":"0");const b=root&&root.querySelector(".mute");if(b)b.textContent=muted?"🔇":"🔊";show(idx,true)}

// ---------- one story on screen ----------
let curLiked=false;
function show(i,same){stopTalk();const n=order.length;idx=((i%n)+n)%n;seen++;
  const x=ctx(),S=STORIES[order[idx]],title=fill(S.t,x),text=fill(S.s,x),comment=fill(S.c,x);
  const who=x[["a","b","c","d"][idx%4]]||"a guildie";const handle="@"+String(who).toLowerCase().replace(/[^a-z0-9']+/g,"");
  const feed=root.querySelector(".feed");const old=feed.querySelector(".slide");
  const likes=LIKES();curLiked=false;
  const slide=el("div",{class:"slide"},
    el("div",{class:"title"},el("small",{},el("i",{}),"r/BloodAndTears · ",handle),title),
    el("div",{class:"cap","aria-live":"off"}),
    el("div",{class:"rail"},el("button",{class:"av","aria-label":"Follow "+who,onclick:e=>{e.currentTarget.style.opacity=.6}}),
      el("button",{class:"lk","aria-label":"Like",onclick:()=>like()},el("span",{class:"ic"},"♥"),el("span",{},likes)),
      el("button",{"aria-label":"Comments",onclick:()=>showComment(comment)},el("span",{class:"ic"},"💬"),el("span",{},String(Math.floor(Math.random()*900)+40))),
      el("button",{"aria-label":"Share",onclick:()=>share(title)},el("span",{class:"ic"},"↪"),el("span",{},"Share"))),
    el("div",{class:"meta"},el("b",{},handle),el("div",{},"#zugzug #horde #bloodandtears #fyp"),el("div",{class:"snd"},"♫",el("em",{},el("span",{},"original sound · "+who+" · Lok'tar Lo-fi Beats to Grind To")))),
    el("div",{class:"bar"},el("i",{})));
  if(old)old.remove();feed.append(slide);
  const cm=root.querySelector(".cm");if(cm)cm.remove();
  if(seen===12&&!same)return found();
  talk(title+(/[.?!]$/.test(title)?" ":". ")+text,slide.querySelector(".cap"),slide.querySelector(".bar i"))}
function next(d){const f=root.querySelector(".feed");const hn=root.querySelector(".hint");if(hn)hn.remove();if(reduce){show(idx+d);return}
  f.style.transform=`translateY(${d>0?-30:30}%)`;f.style.opacity=".2";
  setTimeout(()=>{if(!root)return;f.style.transition="none";f.style.transform=`translateY(${d>0?30:-30}%)`;show(idx+d);
    requestAnimationFrame(()=>{f.style.transition="";f.style.transform="";f.style.opacity=""})},180)}
function like(){const b=root&&root.querySelector(".rail .lk");if(!b)return;curLiked=!curLiked;b.classList.toggle("liked",curLiked)}
function heartAt(x,y){const sc=root.querySelector(".sc"),r=sc.getBoundingClientRect();const h=el("div",{class:"heart"},"♥");
  h.style.left=(x-r.left)+"px";h.style.top=(y-r.top)+"px";sc.append(h);setTimeout(()=>h.remove(),800);if(!curLiked)like()}
function showComment(c){const sc=root.querySelector(".sc");const o=sc.querySelector(".cm");if(o){o.remove();return}
  const i=c.indexOf(": ");sc.append(el("div",{class:"cm",onclick:e=>e.currentTarget.remove()},el("b",{},i>0?c.slice(0,i):"guildie"),i>0?c.slice(i+2):c))}
function share(t){const u=location.origin+"/";const s=`${t}\n(seen on BloodTok, if you know you know) ${u}`;
  if(navigator.clipboard)navigator.clipboard.writeText(s).catch(()=>{});showComment("BloodTok: Copied. Now go find the egg yourself.")}
function found(){const sc=root.querySelector(".sc");stopTalk();
  sc.append(el("div",{class:"found"},el("h2",{},"Still scrolling?"),el("p",{},"You've watched 12 in a row. Somewhere, a quest giver is waiting."),
    el("button",{onclick:e=>{e.currentTarget.parentNode.remove();show(idx+1,true)}},"One more"),el("p",{style:"margin:10px 0 0;font-size:12px;opacity:.7"},"Zug zug.")))}

// ---------- word-by-word captions, read aloud by the browser's own voice ----------
function talk(text,cap,bar){const words=text.split(/\s+/).filter(Boolean);const CH=4;let w=-1,timer=0,done=false,gotB=false;
  const chunk=i=>{const s=Math.floor(i/CH)*CH;cap.textContent="";words.slice(s,s+CH).forEach((t,j)=>cap.append(el("span",{class:s+j===i?"on":""},t)))};
  const setW=i=>{if(i===w||i>=words.length)return;w=i;chunk(i);bar.style.width=((i+1)/words.length*100)+"%"};
  const finish=()=>{if(done)return;done=true;clearTimeout(timer);run=null;setTimeout(()=>{if(open&&run===null&&root&&root.contains(cap))next(1)},1400)};
  run={stop:()=>{done=true;clearTimeout(timer);try{speechSynthesis.cancel()}catch(e){}}};
  const tick=()=>{if(done)return;if(w+1>=words.length)return finish();setW(w+1);const t=words[w];timer=setTimeout(tick,180+t.length*38+(/[.,?!]$/.test(t)?260:0))};
  setW(0);
  if(muted){timer=setTimeout(tick,500);return}
  // Say it sentence by sentence (long single utterances get cut off in some browsers).
  const sents=[];let acc=0;text.replace(/[^.?!]+[.?!]*\s*/g,s=>{sents.push({s,start:acc});acc+=s.split(/\s+/).filter(Boolean).length;return s});
  const voice=pickVoice();let k=0;
  const sayNext=()=>{if(done)return;if(k>=sents.length)return finish();const {s,start}=sents[k++];
    const u=new SpeechSynthesisUtterance(s);if(voice)u.voice=voice;u.rate=1.12;u.pitch=.55;u.volume=1;
    const pre=s.split(/\s+/);u.onstart=()=>{if(!gotB)setW(start)};
    u.onboundary=e=>{if(e.name&&e.name!=="word")return;gotB=true;clearTimeout(timer);let n=0,c=0;for(const p of pre){if(!p)continue;const at=s.indexOf(p,c);if(at>e.charIndex)break;c=at+p.length;n++}setW(start+Math.max(0,n-1))};
    u.onend=()=>{if(done)return;if(!gotB)setW(Math.min(words.length-1,start+pre.filter(Boolean).length-1));sayNext()};
    // No voice on this device (or it was blocked): carry on as silent captions from where we got to.
    u.onerror=e=>{if(done||(e&&e.error==='interrupted'))return;done=true;clearTimeout(timer);try{speechSynthesis.cancel()}catch(x){}done=false;run={stop:()=>{done=true;clearTimeout(timer)}};timer=setTimeout(tick,400)};
    if(!gotB){clearTimeout(timer);const n=pre.filter(Boolean).length;let j=0;const est=()=>{if(done||gotB||j>=n-1)return;j++;setW(start+j);timer=setTimeout(est,260)};timer=setTimeout(est,300)}
    speechSynthesis.speak(u)};
  try{speechSynthesis.cancel();sayNext()}catch(e){muted=true;timer=setTimeout(tick,500)}}
function stopTalk(){if(run){const r=run;run=null;r.stop()}}
let vCache=null;function pickVoice(){if(vCache)return vCache;const v=speechSynthesis.getVoices()||[];const en=v.filter(x=>/^en/i.test(x.lang));
  vCache=en.find(x=>/daniel|george|male|fred|ralph|guy/i.test(x.name))||en.find(x=>/en-GB/i.test(x.lang))||en[0]||null;return vCache}
if("speechSynthesis" in window)try{speechSynthesis.getVoices();speechSynthesis.addEventListener&&speechSynthesis.addEventListener("voiceschanged",()=>{vCache=null})}catch(e){}

// ---------- swipe, wheel and double-tap ----------
function bindSwipe(sc){let y0=null,t0=0,x0=0,lastTap=0,moved=false;
  sc.addEventListener("pointerdown",e=>{if(e.target.closest("button,.cm"))return;y0=e.clientY;x0=e.clientX;t0=Date.now();moved=false});
  sc.addEventListener("pointermove",e=>{if(y0==null)return;const dy=e.clientY-y0;if(Math.abs(dy)>8)moved=true;const f=root.querySelector(".feed");f.style.transition="none";f.style.transform=`translateY(${dy*.5}px)`});
  const up=e=>{if(y0==null)return;const dy=e.clientY-y0,f=root.querySelector(".feed");f.style.transition="";f.style.transform="";
    if(Math.abs(dy)>50&&Date.now()-t0<900)next(dy<0?1:-1);
    else if(!moved){const n=Date.now();if(n-lastTap<320){heartAt(e.clientX,e.clientY);lastTap=0}else lastTap=n}
    y0=null};
  sc.addEventListener("pointerup",up);sc.addEventListener("pointercancel",()=>{y0=null;const f=root&&root.querySelector(".feed");if(f){f.style.transition="";f.style.transform=""}});
  let wl=0;sc.addEventListener("wheel",e=>{e.preventDefault();const n=Date.now();if(n-wl<700||Math.abs(e.deltaY)<20)return;wl=n;next(e.deltaY>0?1:-1)},{passive:false})}

// ---------- the "video": a grunt running through a red canyon, forever ----------
function startCanvas(){const c=canvas,g=c.getContext("2d");let W=0,H=0,dpr=1;
  const size=()=>{const r=c.getBoundingClientRect();dpr=Math.min(2,devicePixelRatio||1);W=r.width;H=r.height;c.width=W*dpr;c.height=H*dpr;g.setTransform(dpr,0,0,dpr,0,0)};size();
  const ro=new ResizeObserver(size);ro.observe(c);
  let t0=performance.now(),dist=0,jumpV=0,jumpY=0,gold=0,obs=[],coins=[],nextObs=300,nextCoin=120,shake=0;
  const mesas=Array.from({length:8},(_,i)=>({x:i*140,w:110+Math.random()*90,h:.18+Math.random()*.16}));
  const spikes=Array.from({length:10},(_,i)=>({x:i*90+Math.random()*40,h:20+Math.random()*26}));
  const frame=now=>{if(!open){ro.disconnect();return}const dt=Math.min(.05,(now-t0)/1000);t0=now;const sp=reduce?40:230;dist+=sp*dt;
    const gy=H*.78;
    // sky
    let gr=g.createLinearGradient(0,0,0,gy);gr.addColorStop(0,"#2a0a12");gr.addColorStop(.55,"#7a1a1c");gr.addColorStop(1,"#d9653a");g.fillStyle=gr;g.fillRect(0,0,W,H);
    g.fillStyle="rgb(255 214 140/.9)";g.beginPath();g.arc(W*.72,gy*.62,W*.13,0,7);g.fill();
    // far mesas
    g.fillStyle="#4a1a16";for(const m of mesas){const x=((m.x-dist*.15)%(8*140)+8*140)%(8*140)-120;const h=gy*m.h;g.beginPath();g.moveTo(x,gy);g.lineTo(x+14,gy-h);g.lineTo(x+m.w-14,gy-h);g.lineTo(x+m.w,gy);g.fill()}
    // spiked palisade
    g.fillStyle="#2a0d0b";for(const s of spikes){const x=((s.x-dist*.45)%900+900)%900-40;g.beginPath();g.moveTo(x,gy);g.lineTo(x+6,gy-s.h);g.lineTo(x+12,gy);g.fill()}
    g.fillRect(0,gy-10,W,10);
    // ground
    g.fillStyle="#6b2a18";g.fillRect(0,gy,W,H-gy);g.fillStyle="#8a3a20";for(let i=0;i<14;i++){const x=((i*60-dist)%840+840)%840-40;g.fillRect(x,gy+8,34,4);g.fillRect(x+20,gy+30,26,3)}
    // runner physics
    const rx=W*.22;nextObs-=sp*dt;nextCoin-=sp*dt;
    if(nextObs<=0){obs.push({x:W+20,k:Math.random()<.5?"rock":"cactus"});nextObs=260+Math.random()*320}
    if(nextCoin<=0){coins.push({x:W+20,y:gy-40-Math.random()*70});nextCoin=90+Math.random()*120}
    for(const o of obs)o.x-=sp*dt;for(const k of coins)k.x-=sp*dt;obs=obs.filter(o=>o.x>-40);coins=coins.filter(k=>k.x>-20&&!k.got);
    if(jumpY===0&&obs.some(o=>o.x-rx>18&&o.x-rx<70))jumpV=reduce?0:520;
    if(jumpV||jumpY>0){jumpY+=jumpV*dt;jumpV-=1500*dt;if(jumpY<=0){jumpY=0;jumpV=0;shake=4}}
    for(const k of coins)if(Math.abs(k.x-rx)<18&&Math.abs(k.y-(gy-34-jumpY))<34){k.got=true;gold++}
    // obstacles
    for(const o of obs){if(o.k==="rock"){g.fillStyle="#3a1c14";g.beginPath();g.ellipse(o.x,gy-8,20,14,0,Math.PI,0);g.fill()}
      else{g.fillStyle="#2f4a22";g.fillRect(o.x-4,gy-34,8,34);g.fillRect(o.x-14,gy-24,6,14);g.fillRect(o.x+8,gy-28,6,12);g.fillRect(o.x-14,gy-12,12,4);g.fillRect(o.x+4,gy-18,10,4)}}
    for(const k of coins){g.fillStyle="#ffd25a";g.beginPath();g.ellipse(k.x,k.y,6*Math.abs(Math.cos(now/240+k.x)),8,0,0,7);g.fill()}
    // the grunt
    const ph=now/90,ry=gy-jumpY,sh=shake?(Math.random()-.5)*shake:0;shake=Math.max(0,shake-dt*30);
    g.save();g.translate(rx,ry+sh);g.lineCap="round";g.lineJoin="round";
    const leg=jumpY?.6:Math.sin(ph)*.9,arm=jumpY?-.9:Math.sin(ph+Math.PI)*.8;
    g.strokeStyle="#2b3d1a";g.lineWidth=9;
    g.beginPath();g.moveTo(0,-34);g.lineTo(Math.sin(leg)*16,-34+Math.cos(leg)*18);g.lineTo(Math.sin(leg)*16+(leg>0?-4:6),-2);g.stroke();
    g.beginPath();g.moveTo(0,-34);g.lineTo(-Math.sin(leg)*16,-34+Math.cos(leg)*18);g.lineTo(-Math.sin(leg)*16+(leg<0?-4:6),-2);g.stroke();
    g.fillStyle="#4a2414";g.fillRect(-11,-40,22,10);
    g.fillStyle="#4f7a2c";g.beginPath();g.ellipse(0,-58,14,19,.15,0,7);g.fill();
    g.fillStyle="#8a1420";g.beginPath();g.moveTo(-15,-66);g.lineTo(16,-66);g.lineTo(13,-58);g.lineTo(-13,-58);g.fill();
    g.fillStyle="#5a8a32";g.beginPath();g.arc(5,-90,13,0,7);g.fill();
    g.fillStyle="#1a1110";g.fillRect(-5,-105,6,9);g.fillRect(2,-106,5,7);
    g.fillStyle="#f3e7c8";g.beginPath();g.moveTo(9,-82);g.lineTo(12,-90);g.lineTo(14,-82);g.fill();
    g.fillStyle="#ff3b2a";g.fillRect(10,-94,4,3);
    g.save();g.translate(4,-66);g.rotate(arm);g.strokeStyle="#4f7a2c";g.lineWidth=8;g.beginPath();g.moveTo(0,0);g.lineTo(0,24);g.stroke();
      g.strokeStyle="#5b3d22";g.lineWidth=4;g.beginPath();g.moveTo(0,22);g.lineTo(0,-12);g.stroke();
      g.fillStyle="#9aa3a8";g.beginPath();g.moveTo(0,-12);g.quadraticCurveTo(18,-14,16,2);g.lineTo(0,-2);g.fill();g.restore();
    g.restore();
    // score, like a game HUD
    g.font="800 14px Figtree,system-ui";g.fillStyle="rgb(0 0 0/.45)";const tx=`${gold}g  ·  ${Math.floor(dist/40)}m`;const tw=g.measureText(tx).width;
    g.beginPath();g.roundRect?g.roundRect(W/2-tw/2-10,gy+10,tw+20,22,11):g.rect(W/2-tw/2-10,gy+10,tw+20,22);g.fill();
    g.fillStyle="rgb(255 255 255/.85)";g.textAlign="center";g.fillText(tx,W/2,gy+26);
    raf=requestAnimationFrame(frame)};
  raf=requestAnimationFrame(frame)}
})();
