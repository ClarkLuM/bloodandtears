// Nothing to see here. Move along, peon.
(()=>{"use strict";
const TAPS=5,TAP_MS=2600,WORD="zugzug";
let taps=[],keys="",open=false,fakeHit=false,cracked=false,snoopT=0;
// Snoop check: an inspector docked to the side or bottom eats into the page on one side only
// (zooming shrinks both sides, so that doesn't count). A popped-out inspector can't be seen.
const snooping=()=>{if(matchMedia("(pointer:coarse)").matches)return false;const dw=outerWidth-innerWidth,dh=outerHeight-innerHeight;return (dw>200)!==(dh>240)};
// Trigger 1: tap the crest beside a page title five times quickly.
document.addEventListener("click",e=>{const t=e.target;if(!t||!t.closest||!t.closest(".ph-mark"))return;if(!e.isTrusted)fakeHit=true;
  const n=Date.now();taps=taps.filter(x=>n-x<TAP_MS);taps.push(n);
  const m=t.closest(".ph-mark");m.style.transition="transform .12s";m.style.transform=`rotate(${(taps.length%2?-1:1)*taps.length*2}deg)`;setTimeout(()=>{m.style.transform=""},140);
  if(taps.length>=TAPS){taps=[];start()}},true);
// Trigger 2: type "zugzug" anywhere that isn't a text box.
document.addEventListener("keydown",e=>{if(open||jam||e.ctrlKey||e.metaKey||e.altKey)return;const a=document.activeElement;
  if(a&&(a.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)))return;
  if(e.key.length!==1){return}keys=(keys+e.key.toLowerCase()).slice(-WORD.length);if(keys===WORD){keys="";if(!e.isTrusted)fakeHit=true;start()}});

// Trigger 3: type "zugzug" into any search box on the site (the header Search, roster search and so on).
document.addEventListener("input",e=>{const t=e.target;if(open||jam||!t||t.tagName!=="INPUT"||t.type!=="search")return;
  if(String(t.value).toLowerCase().replace(/[^a-z]/g,"")!==WORD)return;
  t.value="";t.dispatchEvent(new Event("input",{bubbles:true}));t.blur();const d=t.closest("dialog");if(d&&d.open)try{d.close()}catch(x){}
  setTimeout(start,50)},true);

// ---------- guild data (from the page, when it's there) ----------
const guild=()=>{let g=null;try{g=typeof window.btPeople==="function"?window.btPeople():null}catch(e){}
  const chars=(g&&Array.isArray(g.chars)?g.chars:[]).filter(c=>c&&c.name&&c.name!=="Unnamed");return{chars,me:g&&g.me||null}};
const pick=a=>a[Math.floor(Math.random()*a.length)];
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const CLS_COL={Warrior:"#C69B6D",Paladin:"#F48CBA",Hunter:"#AAD372",Rogue:"#FFF468",Priest:"#FFFFFF",Shaman:"#0070DD",Mage:"#3FC7EB",Warlock:"#8788EE",Druid:"#FF7C0A"};
// Each race reads its story in its own way (deeper, faster, slower) and sometimes opens or closes with one of its own in-game greetings or farewells.
const RACE_VOICE={
 Orc:{pitch:.45,rate:1.02,hi:["Zug zug.","Speak.","Mok'ra.","Lok'tar.","Dabu.","Thrall hall.","For the Horde."],bye:["Strength and honour.","Go with honour.","Fight well, friend.","Farewell.","Blood and thunder."]},
 Troll:{pitch:1.1,rate:1.2,hi:["Ello, mon.","Don't be shy.","Talk to me.","You come get da voodoo.","You seek me help?"],bye:["You be careful, mon.","Bye-bye now.","Spirits be with you, mon.","Stay away from da voodoo.","Be seein' you."],fx:t=>t.replace(/\bthe\b/g,"da").replace(/\bThe\b/g,"Da").replace(/\bthis\b/g,"dis").replace(/\bthat\b/g,"dat").replace(/\bthey\b/g,"dey").replace(/\bthere\b/g,"dere")},
 Undead:{pitch:.2,rate:.9,hi:["We press on!","Speak your piece!","I will listen... for now.","Get on with it.","Our master's will be done.","You need something?","What?!","Hmm?","Yes?"],bye:["Dark Lady watch over you.","Victory for Sylvanas.","Watch your back.","Trust no one.","Do not seek death.","Goodbye.","Our time will come.","Beware, our enemies abound.","Beware the living.","Remember, patience... discipline.","Embrace the shadow."]},
 Tauren:{pitch:.05,rate:.8,hi:["Greetings, traveller.","Hail.","Peace, friend.","Well met.","What brings you here?","Ah, I've been expecting you.","How may I aid you?"],bye:["Walk with the Earth Mother.","Go in peace.","Ancestors watch over you.","May the eternal sun shine upon thee.","Winds be at your back.","We shall meet again."]},
 Skyborne:{pitch:1.35,rate:1.12,hi:["Welcome, friend.","Winds welcome you.","Anu'dora.","Hello.","Land with grace."],bye:["Until we meet again.","May the winds guide you.","Goodbye.","For the shen'dorei."]}
};
// The armory's race name, however it's spelled ("Undead", "Forsaken", "Skyborne Elf"...), to one of the voices above.
const raceKey=r=>{r=String(r||"").toLowerCase();return /orc/.test(r)?"Orc":/troll/.test(r)?"Troll":/tauren/.test(r)?"Tauren":/undead|forsaken|scourge/.test(r)?"Undead":/skyborne|shen.?dorei/.test(r)?"Skyborne":""};
const NPC=["Grukk","Mogra","Zul'jin's cousin","Throk","Ugla","a random Tauren","Bonechewer","Snorri"];
const ctx=()=>{const {chars,me}=guild(),pool=chars.length?chars:NPC.map((n,i)=>({name:n,level:20+Math.floor(Math.random()*30),cls:["Warrior","Shaman","Hunter","Rogue","Priest","Mage","Warlock","Druid"][i],race:["Orc","Troll","Undead","Tauren"][i%4]}));
  const by=(f)=>pool.filter(f);const top=pool.slice().sort((a,b)=>b.level-a.level)[0];
  const sh=shuffle(pool);const any=i=>(sh[i%sh.length]||{}).name;
  const ofCls=c=>{const x=by(m=>m.cls===c);return x.length?pick(x).name:any(7)};
  const gm=(pool.find(m=>m.gm)||top).name;
  return{a:any(0),b:any(1),c:any(2),d:any(3),top:top.name,topLvl:top.level||1,gm,
    hunter:ofCls("Hunter"),warrior:ofCls("Warrior"),druid:ofCls("Druid"),paladin:ofCls("Paladin"),priest:ofCls("Priest"),rogue:ofCls("Rogue"),mage:ofCls("Mage"),warlock:ofCls("Warlock"),shaman:ofCls("Shaman"),
    me:me&&me.name||"you",count:chars.length||"all",_info:n=>pool.find(m=>m.name===n)||null}};

// ---------- the stories (all original; {x} gets a real guildie's name) ----------
const STORIES=[
 {by:"priest",t:"AITA for rolling Need on a two-handed axe as a Priest?",c:"{b}: the axe looked lonely",s:"So {a} and I are in Wailing Caverns. Big green axe drops. I'm a Priest. I clicked Need. Everyone went quiet. {b} typed three question marks. In my defence, I have never once been asked how I feel about axes. I vendored it for four silver and bought a fish. I would do it again. Am I the problem?"},
 {t:"TIFU by pulling half of Ragefire Chasm",c:"{a}: I was getting a sandwich",s:"Today I messed up. {a} said, give me two minutes, I'm getting a sandwich. I said, no worries. Then I saw one small trogg. Just one. It had friends. The friends had friends. We wiped so hard the spirit healer asked if we were okay. {a} came back with the sandwich and just said, why is everyone grey."},
 {t:"Day 47 of asking {gm} for a guild bank tab",c:"{gm}: no",s:"Day forty seven. I have asked {gm} for a guild bank tab every day this week. Monday the answer was no. Tuesday the answer was no, but nicer. Wednesday they pretended to be a Tauren statue in Thunder Bluff. Thursday I offered six linen cloth as a bribe. They took the linen. They did not give me the tab. I will be back tomorrow."},
 {by:"mage",t:"My guildie's pet keeps eating my bread",c:"{hunter}: he's a growing boy",s:"Okay so {hunter} is a Hunter. Lovely person. Their pet, however, is a criminal. Every time I put my conjured bread down, the boar eats it. I said, can you train him not to do that. {hunter} said, he's a growing boy. He is level forty. He is fully grown. The boar looked me dead in the eye while chewing. I have never felt so disrespected by pork."},
 {t:"Life hack: the corpse run is free cardio",c:"{c}: running to Wailing Caverns for the fourth time",s:"Life hack nobody talks about. Every time you die, you get a free run. No gym fees. No membership. Just you, a ghost, and the long road back from the graveyard. {c} has done the run to Wailing Caverns four times today and honestly they've never looked more toned. Spirit healers hate this one trick."},
 {v:"fly",t:"POV: you get on a flight path from Crossroads to Orgrimmar",c:"{d}: the wyvern knows the way",s:"Point of view. You just got on a wyvern at the Crossroads. You have three minutes and forty seconds with nothing to do. You look at the Barrens. It looks back. You check your bags. Still full. You think about your life choices. The wyvern says nothing. The wyvern never says anything. This is your sign to finally sort your bank."},
 {t:"Unpopular opinion: Barrens chat was the real raid",c:"{b}: where is Mankrik's wife though",s:"Unpopular opinion, but I don't care. The hardest content in this game is not a raid boss. It's general chat in the Barrens. Forty people arguing about whether a Tauren can fit in a boat. Someone asking where a quest giver's wife is, for the ninth time today. Real ones survived it. If you made it to level twenty five with your sanity, that's your first epic."},
 {by:"top",t:"{top} hit level {topLvl}. Meanwhile, you're watching this.",c:"{top}: grind never stops",s:"Breaking news from Blood and Tears. {top} is now level {topLvl}, the highest in the guild. While you were scrolling, they were killing boars. While you were reading this caption, they finished a quest. They are probably levelling right now. Close the app. Go outside. Well, go to Durotar. It's basically outside."},
 {v:"fish",t:"Storytime: I lost four gold to a murloc",c:"{a}: the murloc is doing fine",s:"Storytime. I was fishing. Minding my own business. A murloc walks out of the water and goes, mrgl mrgl. I said, hello. Next thing I know, I'm dead, and my four gold is gone. I don't know how a murloc spends gold. I have questions. The murloc has my money. The murloc is doing fine. I am not."},
 {t:"Rate my outfit (be nice)",c:"{c}: the clown of Orgrimmar has arrived",s:"Rate my outfit, be honest but be nice. Green boots with a bear on them. Blue helmet that's slightly too big. Grey trousers I found on a kobold. And a pink shirt because it gives plus one stamina. Walked into Orgrimmar and a guard saluted me. Pretty sure it was a mistake. {c} says I look like a festival. I say I look like a survivor."},
 {t:"How do I tell {rogue} they're always invisible?",c:"{rogue}: you can't see me",s:"Genuine question. How do I tell {rogue} that we never know where they are. They're a Rogue, so they're always stealthed. We'll be in a dungeon, and I'll say, where's {rogue}. Nobody knows. Then a mob just falls over. Then another. Then they reappear holding something shiny and say, what. I love them. I'm just a bit scared of them."},
 {by:"warlock",t:"Warlock problems nobody talks about",c:"{warlock}: soul shards are a lifestyle",s:"Warlock problems nobody talks about. Your bags are just soul shards. Every slot. Shards. Your Voidwalker has more personality than most guildies. People run away when you summon something. {warlock} tried to explain to a new player that the demon is friendly. The demon was not friendly. Anyway, need a summon to the dungeon? That'll be one shard and your dignity."},
 {v:"fire",t:"Me: I'll log off after one more quest",c:"{d}: it's 3 am",s:"Me at ten pm. One more quest, then bed. Me at eleven. Okay, but this one's on the way. Me at midnight. I'm so close to the next level. Me at one. I need to hand in these quests or it doesn't count. Me at three in the morning, standing in Thunder Bluff, wondering how I got here. {d} is still online. They always are."},
 {by:"shaman",t:"Shaman tip: totems are just tiny friends",c:"{shaman}: they don't talk back",s:"Shaman tip from {shaman}. Totems are not tools. They're tiny friends. You put them down, they help you, they never ask for anything. Not like party members. Party members want buffs. Party members stand in fire. A totem just stands there and believes in you. Then you walk away and leave them behind. Sorry, little guys."},
 {v:"zep",t:"The mage left the group to make water and never came back",c:"{mage}: brb",s:"We were three pulls from the end. Our Mage, {mage}, said, brb, making water. That was forty minutes ago. We have no water. We have no Mage. We think they portalled to Orgrimmar and forgot. Someone saw them at the auction house. The tank is now drinking from a puddle. Send help. Or water. Water would be great."},
 {t:"Things only Horde players understand",c:"{a}: lok'tar",s:"Things only Horde players will understand. Saying zug zug out loud in real life by accident. Thinking the Undercity elevator is a personal attack. Running past the Crossroads and getting a warm feeling. Seeing a guard dog in Orgrimmar and wanting to pet it, but it's a wolf, and it's working. For the Horde. Blood and Tears forever."},
 {by:"priest",t:"Priest confession: I let you die on purpose once",c:"{a}: you stood in the fire",s:"Priest confession time. Once, just once, I let someone die on purpose. They had stood in the fire three times. I asked nicely. I asked less nicely. The fourth time, I just ate a sandwich. I'm not saying who it was. But {a} was there, and they nodded at me like they understood. Sometimes the healing has to stop."},
 {by:"warrior",t:"Tank here. Please stop pulling for me.",c:"{warrior}: I have one job",s:"Hi, it's me, {warrior}, your Warrior. I have one job in this dungeon. It's to grab the monsters before they grab you. So when {a} runs ahead and pulls three packs while I'm still drinking, that's not a pull. That's a cry for help. I will not save you. I will watch. Then I will finish my drink. Then I'll save you. Probably."},
 {by:"druid",t:"Druid identity crisis, part 47",c:"{druid}: I am a bear today",s:"Being a Druid is great until someone asks what you do. Tank? Sure, I'm a bear. Heal? Sure, I'm a tree with feelings. Damage? Sure, I'm a cat. Travel? I'm a cheetah now. {druid} has changed form so many times today they forgot what their own face looks like. They checked the mirror in Thunder Bluff. It was a moose."},
 {v:"mine",t:"POV: the auction house at peak hour",c:"{b}: undercut by one copper again",s:"Point of view. You list your copper ore for one gold. You turn around to talk to the banker. You turn back. Twelve people have listed copper ore for ninety nine silver and ninety nine copper. {b} says it's the free market. You say it's a war. Somewhere a Goblin is laughing, counting your money, wearing your boots."},
 {t:"I followed a guide to Mankrik's wife. AMA.",c:"{c}: was she worth it",s:"Ask me anything. I found her. After four days, two maps, and a lot of shouting in general chat, I found Mankrik's wife. I won't spoil it. I'll just say I need a minute. {c} asked if it was worth it. I said, the quest was worth it. The experience points were worth it. My heart? Not worth it. Not worth it at all."},
 {v:"fish",t:"Fishing is not a hobby, it's a lifestyle",c:"{d}: I caught a boot",s:"People ask me why I fish. Because the fish don't ask questions. Because the water doesn't need a tank. Because sometimes you catch a boot, and the boot is soulbound, and you put it on, and it has plus two agility. {d} has been fishing at the Crossroads pond for three hours. They have caught one fish, two boots, and a deep sense of peace."},
 {t:"My hearthstone is on cooldown and I have learned nothing",c:"{a}: it's always 58 minutes",s:"Story time. I hearthed to Orgrimmar to train. Trained. Forgot my quest item in the bank. Went back. Realised my quest turn in is back in the Barrens. Tried to hearth. Fifty eight minutes. It is always fifty eight minutes. {a} offered me a lift on their wolf. Wolves can't carry passengers. We both just stood there. Sad. Together."},
 {by:"paladin",t:"Paladin here. Yes, I'm Horde. Yes, it's allowed.",c:"{paladin}: the Light doesn't check your tusks",s:"Every day someone in Orgrimmar stops me and asks, you're a Paladin? And I say yes. And they say, Horde Paladin? And I say yes. Then they ask if I'm lost. I'm not lost. I'm blessed. {paladin} put a blessing on a peon yesterday. The peon worked twice as fast and asked for a raise. Zug zug, in the name of the Light."},
 {t:"Rogue tried to pick my pocket. I'm in the guild.",c:"{rogue}: force of habit",s:"I'm standing in the bank in Orgrimmar. I feel a little tug. I turn around. Nobody. I check my bags. I have one less copper. A minute later {rogue} appears next to me and says, hey, how's it going. I said, did you just pickpocket me. They said, what? No. Force of habit. Then they handed me back my copper. And a lockpicked box. With my own lunch in it."},
 {t:"Rested XP is my love language",c:"{b}: logging out in the inn",s:"If you really love me, you'll log out in an inn. That little blue bar is all I need. {b} logged out in the middle of the Barrens last night. No inn. No rested XP. Just a level twenty five on a hill with the wind. When they logged in, a raptor was standing on them. They didn't even die. The raptor was just there for company."},
 {t:"Low key the best part of a dungeon is the loading screen",c:"{c}: it's art",s:"Hot take. The loading screen is the best part of any dungeon. It's beautiful. Nothing's attacking you. Nobody's arguing about loot. For three seconds, you're at peace. Then you load in, and {a} has already pulled the first group, and {c} is AFK, and the healer is sitting on the floor drinking. Take me back to the loading screen."},
 {t:"We wiped on the first boss. Here's what I learned.",c:"{d}: leadership",s:"We wiped on the first boss. Here's what I learned. One. Saying I've got this before a pull is a curse. Two. The tank should always go first. Three. Running away doesn't work when the door is closed. Four. {d} will always type lol, even while dead. Five. We'll be back in ten minutes. After everyone finds the graveyard. Again."},
 {v:"herb",t:"Gathering professions are just walking simulators",c:"{a}: I see a herb",s:"Herbalism is not a profession. It's a walk. A long walk. You see a little yellow dot on the map. You run to it. Someone on a wolf takes it right in front of you. You keep walking. {a} has walked the whole of Ashenvale for one Briarthorn. They say it was worth it. Their boots say otherwise."},
 {v:"fire",t:"Guild chat at 2 am is unhinged",c:"{gm}: go to bed",s:"Guild chat at two in the morning. {a} is asking if Tauren can swim. {b} is linking a grey item and calling it legendary. {c} is just typing hello every minute to see if anyone's alive. Then {gm} logs on, reads it all, types go to bed, and logs off. Nobody goes to bed. We never go to bed."},
 {t:"Running back to my body in Durotar, a thread",c:"{c}: the graveyard is so far",s:"Durotar corpse run, a thread. I died to a scorpid. A normal scorpid. I'm level thirty. I was reading quest text. The spirit healer looked disappointed. The run back took four minutes. On the way I saw {c} also running back as a ghost. We waved. Ghosts can wave. We'll never speak of this."},
 {v:"zep",t:"PSA: the Undercity elevator is not your friend",c:"{b}: I jumped too early",s:"Public service announcement. The Undercity elevator is not your friend. It will wait until you're one step away, and then leave. If you jump in after it, you will die. {b} did this twice today. The second time, a Forsaken guard watched the whole thing and didn't say a word. Just slowly shook his head. What's left of it."},
 {t:"I told my guild I'd be on for five minutes",c:"{d}: famous last words",s:"I logged in for five minutes. Just to check the mail. Then {a} asked if I wanted to do one dungeon. One dungeon became two. Then someone needed a hand with an elite quest. Then we stood around in Orgrimmar comparing gear for an hour. My five minutes is now four hours. {d} says that's normal. {d} is never wrong about this."},
 {t:"POV: you're the NPC who says the same line every day",c:"{a}: real",s:"Point of view. You're a quest giver in the Crossroads. Every single day, forty grunts walk up and click you. You say the same line. They don't read it. They just hit accept and run. No eye contact. No small talk. Not even a thank you. You've been standing here since launch day. This is not a job. This is a lifestyle, and it's giving unpaid internship."},
 {by:"warrior",t:"My aura points after tanking Wailing Caverns with no deaths",c:"{b}: plus one million aura",s:"Okay so I just tanked Wailing Caverns. Zero deaths. Zero wipes. The healer didn't even break a sweat. Plus ten thousand aura. Then on the way out I fell off a ledge, landed in the water, and drowned in front of everyone. Minus fifty thousand aura. {b} saw the whole thing. I'm in my flop era now."},
 {t:"It's giving main character energy (I'm level 12)",c:"{c}: delulu is the solulu",s:"Level twelve and I'm already in my main character era. Walked into Orgrimmar like I owned the place. Struck a pose at the bank. Asked a guard for directions just so he'd look at me. {c} says I'm delulu. I say delulu is the solulu. Anyway I got one shot by a level fifteen boar on the way out. Still ate though."},
 {t:"Rating every Horde race on rizz, no cap",c:"{a}: Tauren mogging fr",s:"Rating every Horde race on rizz. No cap. Orcs. Strong jawline, literal tusks, solid eight. Trolls. Tall, laid back, that hair is a whole personality. Nine. Undead. Mysterious, kinda falling apart, but the confidence is crazy. Seven. Tauren. Massive. Gentle. Smells like the plains. Eleven out of ten, they're mogging everyone, it's not even close."},
 {by:"rogue",t:"Caught in 4K stealing from the guild bank (it was a sandwich)",c:"{gm}: caught in 4K",s:"Okay context. I was hungry. The guild bank had a sandwich. Nobody was online. Or so I thought. {gm} was just standing there, behind the banker, watching. Caught in 4K. Ultra HD. No filter. They didn't even say anything. They just typed, bro. That's it. Bro. I've never felt more cooked in my life."},
 {t:"Respectfully, Ragefire Chasm is mid",c:"{b}: ratio",s:"I'm gonna say it and you can ratio me. Ragefire Chasm is mid. It's a cave. It's hot. There's a lot of troggs and they all look like they skipped leg day. The loot? Mid. The boss? Mid. The vibes? Honestly bussin, I'll give it that. Final rating, it's mid but it's our mid. Ratio me, {b}, I don't care."},
 {by:"hunter",t:"My pet is lowkey more popular than me",c:"{a}: the boar is goated",s:"Lowkey my pet is more popular than me. People whisper me just to ask the boar's name. Someone traded me five silver just to pet it. Guild chat has a fan account for it now. {a} said the boar is goated. The boar has more aura than me. The boar has more friends than me. The boar is living rent free in everyone's head. I'm just the boar's assistant now."},
 {t:"Things that give me the ick in a dungeon group",c:"{c}: the last one is so real",s:"Things that give me the ick in a dungeon group. Rolling Need on everything. Saying ready check and then going AFK. Jumping off the ledge to skip trash and dying. Typing brb, coming back an hour later, and saying, what did I miss. Standing in the fire and blaming the healer. Honestly, if you do two of these, it's a red flag, bestie."},
 {t:"Raptors in the Barrens are not real, they're a skill issue",c:"{d}: skill issue fr",s:"Getting killed by raptors in the Barrens? Skill issue. Simple as. I've walked past them a thousand times. Clean. Easy. Respectfully, get good. Anyway I'm typing this from the graveyard because a raptor came out of nowhere and deleted me. {d} typed skill issue in guild chat. Fair. Valid. Hurts."},
 {t:"Touch grass? I live in the Barrens. There is no grass.",c:"{a}: the grass is yellow, it counts",s:"Someone in guild chat told me to touch grass. Okay but bestie, I live in the Barrens. There is no grass. It's dirt. It's dry. There's like one tree and it has a raptor in it. {a} said the yellow stuff counts as grass. I touched it. It was a zhevra. It did not like that. I'm in the spirit healer queue now. Thanks."},
 {by:"priest",t:"Healers are so underrated it's actually crazy",c:"{b}: heal me bestie",s:"Healers are so underrated it's actually crazy. I spent the whole dungeon keeping {b} alive. They stood in fire. They pulled extra. They fought a wall. Did I get a thank you? No. Did they say, slay, healer, you ate that? No. They said, lol, close one. Close one? That was me. I was the close one. I am the close one."},
 {v:"zep",t:"Undercity elevator saga, part two",c:"{c}: not the elevator again",s:"Update on the Undercity elevator. I took it six times today. Fell off twice. Jumped in too early once. One time it just left without me while I was mid sentence. {c} said, it's not the elevator, it's you. Bro. That's literally so rude. The elevator has a personal vendetta against me. Part three coming soon if I survive."},
 {t:"Not me spending all my gold on a mount I can't ride yet",c:"{d}: financially cooked",s:"Not me saving gold for weeks. Not me walking into the stables with my whole life savings. Not me buying the wolf. Not me realising I'm two levels too low to ride it. So now I just have a very expensive wolf in my bags. {d} said I'm financially cooked. I said I'm investing. In what? Vibes. I'm investing in vibes."},
 {v:"fish",t:"Gatekeeping the best fishing spot in Durotar",c:"{b}: tell me or I unfollow",s:"I'm gatekeeping this one. The best fishing spot in Durotar. Quiet. Nobody around. Fish basically jump into your bag. I'm not telling you where it is. {b} begged. {b} bribed me with bread. {b} threatened to unfollow. Still not telling. Okay fine, it's just past the. Actually no. Gatekeeping. Periodt."},
 {v:"fire",t:"POV: you said one more dungeon at midnight",c:"{a}: the sun is literally up",s:"Point of view. It's midnight. Someone says, one more dungeon? And you say, yeah sure, one more. Cut to five in the morning. You've done four dungeons. Birds are singing. Your real life cat is staring at you like you're the NPC. {a} is still online. {a} is always online. We are so cooked. Same time tomorrow?"},
 {t:"This guild is the moment and I'm not taking questions",c:"{gm}: love you all, go to bed",s:"Not to be soft for a second, but this guild is the moment. You carry me through dungeons. You laugh when I die to fall damage. You never judge my outfit, even though you should. Blood and Tears really understood the assignment. Okay that's enough feelings. Back to being unhinged. Love you. Zug zug. Periodt."},
 {t:"I married a training dummy. AMA.",c:"{a}: congrats to the happy couple",s:"Yes, it's real. I married the training dummy outside Orgrimmar. It never interrupts me. It takes every hit and never complains. {a} was my best man. {b} cried during the vows. The dummy said nothing, which I took as I do. We honeymooned in the Valley of Trials. It stood there the whole time. Honestly the best relationship I've ever had."},
 {by:"warlock",t:"My Voidwalker filed a complaint with HR",c:"{a}: the Voidwalker deserves better",s:"My Voidwalker has filed a formal complaint. Unpaid overtime. Unsafe working conditions. Being used as a meat shield in every single fight. I said, you're literally made of void, you don't have feelings. It handed me a written statement. It was forty pages. Page twelve was just the word why, over and over. We're in mediation now. {a} is representing the Voidwalker."},
 {t:"I've been staring at the Crossroads mailbox for three days. It knows something.",c:"{b}: log off. please.",s:"Day three. The mailbox at the Crossroads. It's watching me. Every time I open it, there's nothing inside. But I hear it breathing. {b} says mailboxes don't breathe. That's exactly what the mailbox wants you to think. I've stopped sleeping. I've started taking notes. Page one just says, it knows. Page two is a drawing of the mailbox. It's smiling."},
 {t:"POV: you're a murloc and you finally learned English",c:"{c}: mrgl mrgl (agreed)",s:"Point of view. You're a murloc. You've spent your whole life saying mrgl. One day you learn English. You walk out of the water. You look a grunt dead in the eye. You open your mouth. You say, sir, I have concerns about property taxes on the coast. The grunt kills you anyway. You respawn. You say mrgl. Some things aren't worth it."},
 {by:"shaman",t:"I put down a totem and now it's my landlord",c:"{a}: pay your rent bestie",s:"Okay so I dropped a totem in the Barrens. Forgot to pick it up. Came back a week later. It had built a little fence. It had a sign. It said, private property. Now I pay it four copper a day to stand near it. {a} says I should fight it. You can't fight a landlord. The landlord always wins. The totem bought a second totem. It's an empire now."},
 {t:"The guild bank told me to run",c:"{gm}: the bank is fine. stop.",s:"I opened the guild bank today. Tab one, normal. Tab two, normal. Tab three was just forty stacks of one single carrot. And a note. The note said, run. I didn't run. I took a carrot. I shouldn't have taken the carrot. My bags now have a carrot in every slot. I don't own any carrots. I am the carrot now. {gm} says the bank is fine."},
 {t:"My hearthstone is haunted and I'm not okay",c:"{d}: it took me to the Deadmines too",s:"I used my hearthstone to go home. It took me to a field I've never seen. There was a single chair. On the chair, a note. It said, sit. I didn't sit. I used the hearthstone again. Same field. The chair was closer. Third time, I was sitting in the chair. I don't remember sitting. {d} says it happened to them too. We don't talk about the chair."},
 {by:"hunter",t:"My pet and I switched bodies. Please send help.",c:"{b}: honestly the boar plays better",s:"I woke up as the boar. The boar woke up as me. The boar is now doing my quests. The boar has better aim than me. The boar has been invited to a raid. Nobody has noticed. {b} said, you seem different today, in a good way. I'm on a leash. I've eaten four apples off the floor. I'm thriving, honestly. But it's the principle."},
 {t:"Zhevras are not real. They're just horses wearing pyjamas.",c:"{a}: wake up sheeple",s:"Nobody's talking about this. Zhevras aren't real animals. They're horses. Wearing striped pyjamas. Think about it. Why would a horse need stripes in the Barrens? There's nothing to hide behind. It's a costume. I walked up to one and asked it directly. It looked at me and blinked twice. Two blinks means yes. {a} won't listen. Wake up."},
 {by:"mage",t:"I portalled to Orgrimmar and arrived as a sheep",c:"{c}: baa (respectfully)",s:"I opened a portal to Orgrimmar. Something went wrong. I arrived as a sheep. Then I tried to cast a spell to fix it. I said baa. Nothing happened. I said baa louder. A guard gave me a carrot. {c} recognised me and just started laughing. It's been six hours. I have a small following now. Other sheep. They think I'm their king. I might be."},
 {t:"I asked the spirit healer for a refund",c:"{b}: did you get it though",s:"I died for the ninth time today. I walked up to the spirit healer and asked for a refund. On my life. She stared at me. I said, the product is faulty, I keep dying. She said nothing, because she's a spirit healer. I left a one star review. Carved it into a nearby rock. One star. Would not die again. I died again on the way out."},
 {by:"druid",t:"Stayed in bear form so long I forgot how hands work",c:"{a}: just roar at the auction house",s:"I've been a bear for three days straight. I've forgotten how hands work. I tried to open my bags and just swiped at the air. I tried to type in guild chat and it came out as a single growl. {a} understood the growl perfectly. That's concerning. I've started hibernating at the inn. The innkeeper charges me double. Says bears count as two."},
 {t:"Breaking: local Tauren too tall for the inn, lives outside now",c:"{d}: he seems happy though",s:"Breaking news from Thunder Bluff. A Tauren has been declared too tall for the inn. He bumped his horns on the doorway eleven times. The innkeeper said, that's it, outside. He now lives on the roof. He has a little hat and a rocking chair. People wave at him. He waves back. {d} says he seems happy. More happy than any of us."},
 {t:"I talked to a quest giver for so long they gave ME a quest",c:"{c}: role reversal arc",s:"I stood next to a quest giver for an hour. Just vibing. Not clicking. Eventually he leaned in and whispered, please. Help me. He has a family. He hasn't moved since launch. I gave him a quest. Go outside and kill ten boars. He actually left. He's never coming back. Now everyone in the Crossroads clicks on me. I don't have any quests. I just tell them to be nice."},
 {t:"Every time I loot a boar, it gets a little more personal",c:"{b}: the boar knows your name",s:"First boar. Boar meat. Second boar. Boar meat. Third boar. A letter. It just said, why. Fourth boar. A photo of the third boar. With its family. Fifth boar. My own name, written in the dirt. I've stopped killing boars. The boars have not stopped following me. There's twelve of them now. {b} says they look friendly. They do not look friendly."},
 {by:"priest",t:"I resurrected someone and they came back as a different person",c:"{a}: who is this guy",s:"Okay so {a} died in a dungeon. I resurrected them. Standard. Except the person who stood up wasn't {a}. Same face. Same gear. But they spoke with a strong accent and kept asking about their cattle. They don't have cattle. They've never had cattle. They left to find the cattle. We haven't seen them since. The real {a} logged in an hour later and asked what we did."},
 {t:"I've been fishing for so long that the fish started fishing for me",c:"{d}: it's a two-way street",s:"I've been fishing at the same pond for six hours. Something shifted. Now a fish is standing on the shore. It's holding a rod. It's fishing for me. I'm in the water now. I don't know how I got in the water. The fish is very patient. More patient than me. {d} walked past, saw everything, and just said, yeah, happens. Fishing skill three hundred."},
 {t:"Goblin sold me an extended warranty on my sword",c:"{c}: you got scammed bestie",s:"A goblin stopped me in Ratchet. He said, sword like that? Needs protection. Extended warranty. Twenty gold. I paid it. My sword broke the next day. I went back. He said, ah, that's not covered. What is covered? He said, emotional damage. I said, I have emotional damage. He said, that's a premium plan. Fifty gold. I'm considering it."},
 {t:"The Undercity elevator has started texting me",c:"{b}: block it. block the elevator.",s:"It started with a whisper. New message from Elevator. It just said, going up? I ignored it. Then, why do you avoid me. Then, I saw you take the stairs. There are no stairs in the Undercity. I checked. Last night it sent, I'll wait. It's always waiting. When I finally went down there, it was already at the top. It's never at the top. It was waiting for me."},
 {by:"warrior",t:"I hit my rage bar so hard it filed for divorce",c:"{a}: rage is a feeling, not a lifestyle",s:"Warrior problems. My rage bar is full all the time. Not in combat. Just in general. At the bank. At the mailbox. While fishing. Last night it hit maximum while I was asleep. I woke up holding an axe in the inn. The innkeeper was very calm. {a} suggested meditation. I tried it. I meditated so hard I gained rage. I am the rage now."},
 {v:"org",t:"Orgrimmar bank queue speedrun (any%)",c:"{a}: the goblin teller is the final boss",s:"Orgrimmar bank. Peak hour. Forty orcs in one doorway. I said excuse me. Nobody moved. I said it in Orcish. Somebody moved, but it was to punch me. I finally reach the teller. She says, sorry, we're closing for lunch. It's nine in the morning. {a} has been in the queue since yesterday. They've made friends. They've started a family. They still haven't reached the counter."},
 {v:"org",t:"Living in Orgrimmar is giving gym membership",c:"{b}: the stairs alone are leg day",s:"Nobody warns you. You move to Orgrimmar. Everything is up a ramp. The bank is up a ramp. The flight master is up a ramp. The inn is up a ramp. I've gained forty pounds of pure muscle just going to check my mail. {b} came to visit from Thunder Bluff and said, this is nothing. Then they saw the ramp to the flight master. They cried a little."},
 {v:"tb",t:"Thunder Bluff lifts are a trust exercise",c:"{c}: I've fallen off three times today",s:"Thunder Bluff has no stairs. Just lifts. Wooden lifts. On ropes. Run by nobody. You step on and you pray. Halfway up it stops. Wind blows. You hear a creak. A Tauren elder beside you says, it does that. It does that? Every day? {c} jumped off the lift to save time. Landed in the lake. Says it was faster. It was not faster."},
 {v:"tb",by:"druid",t:"I tried to explain Wi-Fi to a Tauren elder",c:"{d}: the Earth Mother is the cloud",s:"I sat down with a Tauren elder. I said, imagine you could talk to anyone, anywhere, instantly. He said, we have drums. I said, no, without drums. He said, then you have no drums. That's sad. I said, and you could see what everyone had for breakfast. He stood up. He said, why would I want that. And walked off the edge of the mesa. On purpose. Fair enough."},
 {v:"uc",t:"Undercity rent is free but you have to be dead",c:"{a}: honestly worth it",s:"Housing market update. Orgrimmar is full. Thunder Bluff is too windy. Undercity has loads of space. Free rent. One small catch. You have to be dead. I said, I'm not dead. The landlord, a Forsaken named Greg, said, not yet. I've been sleeping in the canals. The sludge is warm. Honestly, it's the best I've slept in years. {a} is moving in next week."},
 {v:"uc",by:"priest",t:"Forsaken skincare routine (it's mostly embalming fluid)",c:"{b}: the glow up is real",s:"Get ready with me. Forsaken edition. Step one, cleanse with canal water. Step two, moisturise with something from the apothecary. Don't ask. Step three, reattach anything that fell off overnight. Today it was an ear. Step four, a light dusting of grave soil for that matte finish. {b} asked if I use sunscreen. I live underground. The sun is a rumour."},
 {v:"rfc",t:"Ragefire Chasm is just Orgrimmar's basement and nobody talks about it",c:"{c}: the landlord should be told",s:"Think about it. Under the capital city of the Horde there is a cave full of lava, cultists and angry dogs. Right under the bank. Every time I deposit gold I can feel the heat coming through the floor. {c} said, that's why the bank is so warm. Nobody's fixing it. Nobody's even asked. There's a whole villain in the basement. We just walk past it."},
 {v:"rfc",by:"warrior",t:"Ragefire run but I forgot I'm level 8",c:"{a}: the trogg had you on the ropes",s:"I said, I'll solo Ragefire. How hard can it be. It's in Orgrimmar. It's practically indoors. First pull. Three troggs. I'm level eight. The troggs are level fifteen. One of them took my axe and used it better than me. I died. I ran back. The trogg was wearing my helmet. {a} found me, carried me, and told everyone in guild chat. Thanks, {a}."},
 {v:"sfk",t:"Shadowfang Keep has a dress code and it's fur",c:"{d}: the worgen are serving looks",s:"Walked into Shadowfang Keep. Everyone there is a werewolf. Everyone is wearing nothing but fur. I'm in cloth. I feel underdressed. One of the worgen looked me up and down and just went, hm. I've never felt so judged by a dog. {d} put on a fur cloak to fit in. Got adopted by a pack. They're very happy. They go for walks."},
 {v:"sfk",by:"mage",t:"The doors in Shadowfang Keep are a scam",c:"{b}: the courtyard door owes me rent",s:"Shadowfang Keep is ninety percent doors. Locked doors. Doors you need a prisoner to open. Doors that open on their own when you're not looking. I spent an hour fighting a door. The door won. It just stood there being a door. {b} walked up and pushed. It opened. Apparently it was a push door. I'm a mage. I know eleven spells. None of them are push."},
 {v:"bfd",t:"POV: you go to Blackfathom Deeps and forget you can't breathe underwater",c:"{c}: the breath bar was screaming",s:"Point of view. You jump into Blackfathom Deeps. It's beautiful. Blue. Peaceful. Columns. A little fish. A breath bar appears. You ignore it. The breath bar goes down. You say, I'll be fine. You are not fine. You float to the top like a sad leaf. {c} swam past, completely fine. They're Undead. They don't need to breathe. They waved."},
 {v:"bfd",by:"shaman",t:"Blackfathom Deeps is a spa if you squint",c:"{d}: water breathing totem is self-care",s:"Hear me out. Blackfathom Deeps. Cool water. Soft lighting. Ancient pillars. Ambient music. Turtles. It's a spa. Yes, there are cultists. Yes, there are naga. Every spa has rude guests. I dropped a water breathing totem and just floated there for an hour. {d} pulled the boss on top of me. Ruined the vibe. One star."},
 {v:"dm",t:"The Deadmines has a whole pirate ship in it and we just accept this",c:"{a}: how did they get it in there",s:"Okay. The Deadmines. You go through a mine. Rails. Carts. Goblins. Normal. Then you open a door, and there's a full pirate ship. In a cave. Underground. With cannons. How did it get in there. Did they build it inside. Is there a door that big. Nobody asks. {a} says it's because of the tides. It's a cave. There are no tides. Wake up."},
 {v:"dm",by:"rogue",t:"I stole a mine cart in the Deadmines and I'm not giving it back",c:"{rogue}: respect",s:"It's mine now. I found it. It was just sitting there on the rails, being a cart. I hopped in. It started rolling. I couldn't stop. I went through three rooms, two goblins and a cannon. I've been rolling for six hours. I'm not sure where I am. {rogue} says the rails go in a circle. That's fine. I have snacks. I live here now."},
 {v:"wc",t:"Wailing Caverns is just a giant echo chamber of my bad choices",c:"{b}: we're all lost in there tbh",s:"Wailing Caverns. You go in. You get lost. Every tunnel looks the same. Green. Wet. Raptors. I've been in here so long I'm on first name terms with the slimes. My map is just one big question mark. {b} says follow the wall on the left. I followed it. It's a circle. I've done four laps. I can hear the cave wailing. I think it's laughing at me."},
 {v:"wc",by:"druid",t:"Druids of the Fang need to touch grass. Literally. They're in a cave.",c:"{druid}: no comment",s:"Respectfully, the druids in Wailing Caverns went to a cave to dream about nature. You're in a cave. There is nature outside. It's right there. You could walk outside. There's sun. There's grass. There's a lovely breeze. But no, they had to dream about it and it went wrong. {druid} says it's complicated. It's not complicated. Go outside."},
 {v:"rfk",t:"Razorfen Kraul: the thorns are the dungeon and the dungeon is thorns",c:"{c}: my legs are just scratches now",s:"Razorfen Kraul is a maze made of giant thorny vines. Everything is thorns. The walls are thorns. The floor is thorns. I think the quilboar are thorns. I came out of that dungeon looking like I fought a hedge and lost. {c} said, you should wear trousers. I was wearing trousers. The thorns took them. The thorns take everything."},
 {v:"rfk",by:"hunter",t:"I tried to tame a quilboar and now I'm in their tribe",c:"{hunter}: the boar council has spoken",s:"I'm a hunter. I tame things. I tried to tame a quilboar. It didn't work. It tamed me. Now I'm in the tribe. They gave me a little spear and a name. My name is Snout. I've been to three council meetings. We discussed thorns, mostly. {hunter} came to rescue me but they gave {hunter} a name too. Now we're both in. It's honestly nice."},
 {v:"sm",t:"The Scarlet Monastery has the best interior design in the game and I'll die on this hill",c:"{d}: the red is very red",s:"I don't care that they're all fanatics. Look at it. The banners. The windows. The candles. The red carpet. The red walls. The red robes. It's a whole aesthetic. Committed. Consistent. Mood board ready. I wanted to ask the decorator for tips. They tried to kill me. Fair. {d} says it's too much red. There's no such thing as too much red."},
 {v:"sm",by:"paladin",t:"Paladin enters Scarlet Monastery, gets mistaken for staff",c:"{paladin}: I just wanted the shoulders",s:"I'm a paladin. I walk into the Scarlet Monastery. I glow a bit. I've got a hammer. Immediately someone hands me a broom. Says, you're late for your shift. I swept the cathedral for an hour. They gave me lunch. They gave me a robe. I've been promoted twice. {paladin} came in to rescue me and I accidentally recruited them. We don't talk about it."},
 {v:"alch",t:"My potions taste like regret and slightly like strawberries",c:"{a}: the aftertaste is crying",s:"Alchemy update. I made a healing potion. It heals. It also makes you sad for about ten seconds. Just a little cloud of sadness. And then a strong taste of strawberries. I don't know where the strawberries come from. There are no strawberries in the recipe. {a} drinks three a day now. Says it's like therapy. Very quick therapy."},
 {v:"smith",t:"I made a sword so heavy no one can lift it, including me",c:"{b}: it's decorative now",s:"Blacksmithing flex. I made the biggest sword in the Barrens. It took four days and all my iron. I finished it. I went to lift it. I could not lift it. I asked {b}. They could not lift it. We asked a Tauren. He sat on it. It's a bench now. It's a very nice bench. People come from all over to sit on the sword."},
 {v:"ench",t:"I disenchanted my own hat by accident and now I can see sounds",c:"{c}: what does my voice look like",s:"Enchanting mistake. I was disenchanting some greens. My hat was on the pile. The hat went. The magic went into me. Now I can see sounds. The auction house looks like a firework show. Guild chat is a rainbow. {c} said hello and it was purple. Very purple. {gm} spoke and it was beige. I didn't tell them. Some things are better unsaid."},
 {v:"eng",t:"My gnomish device worked first try and I'm scared",c:"{d}: something's wrong. it should explode.",s:"Engineering is supposed to go wrong. That's the deal. You build a thing. It explodes. You build it again. Today, I built a thing. It worked. First try. No explosion. No fire. Nothing. I don't trust it. I've been watching it for three hours. It's just sitting there working. {d} says it's planning something. I think {d} is right."},
 {v:"herb",t:"Peacebloom spawns only when I leave, I've done the research",c:"{a}: it watches you",s:"I've done the maths. I stand in a field for an hour. No peacebloom. I turn to walk away. Peacebloom. Right behind me. I turn around, gone. I'm being toyed with by a flower. I've started walking backwards everywhere. It's slower but I'm catching more. {a} says I look ridiculous. {a} is not top of the herbalism chart, are they."},
 {v:"leather",t:"I made armour from kodo leather and the kodo wants it back",c:"{b}: he's been outside all day",s:"Leatherworking problem. I made a lovely vest from kodo leather. Wore it out. A kodo has been following me ever since. Big one. Staring. I think it's the kodo. Or its cousin. It hasn't attacked. It just stands at the inn window looking sad. {b} says give it back. I can't give it back. It's a vest now. I'm wearing his cousin."},
 {v:"skin",t:"Skinning: I've seen things I can't unsee",c:"{c}: the vibes of a skinner are unmatched",s:"Skinners know. You see a thing. You kill a thing. You skin a thing. Every single animal in the Barrens, I've had a look inside. I know how a raptor is built. I know what a plainstrider had for breakfast. I can't go to a petting zoo anymore. I just see leather. {c} asked if I'm okay. I'm fine. I'm medium leather fine."},
 {v:"tailor",t:"Tailoring is just me making bags for other people's hoarding",c:"{d}: I need eight more",s:"I'm a tailor. Everyone in the guild wants bags. Bags, bags, bags. I make the bags. They fill the bags. They ask for more bags. Where is it all going. {d} has three hundred linen cloth. In a bag. That I made. That they asked me to make bigger. It's bags all the way down. I'm the bag lady. I didn't ask for this."},
 {v:"aid",t:"First Aid: I bandaged a guy who wasn't even hurt",c:"{a}: I said I was fine",s:"I've got a hundred bandages. I'm itching to use them. {a} walks past. Full health. I bandaged them anyway. They said, I'm fine. I bandaged them again. They said, please stop. Now they're just bandages from head to toe. They look like a mummy. A Forsaken asked them if they were new to the Undercity. {a} has not spoken to me since."},
 {v:"fish",t:"I caught a boot. Then the other boot. Now I'm waiting for the guy.",c:"{b}: the guy is coming",s:"Fishing log. Hour one. Caught a boot. Fine. Hour two. Caught the matching boot. Odd. Hour three, a pair of trousers. Hour four, a belt. A shirt. A hat. I'm building a person. One piece at a time. I'm scared to cast again. {b} says just one more. I cast. I feel a tug. Something heavy. It's waving."},
 {v:"mine",t:"I've been mining the same copper vein since launch",c:"{c}: it respawns because it loves you",s:"Every day. Same spot. Same copper vein. I mine it. It comes back. I mine it. It comes back. We have a routine. I say good morning. It says nothing because it's a rock. But I feel like it knows me. {c} tried to mine my vein yesterday. I had words. You don't touch another man's copper. That's just rude."},
 {v:"fly",t:"Fell asleep on a flight path and woke up on the other side of the world",c:"{d}: the wyvern took the scenic route",s:"Short flight. Crossroads to Orgrimmar. I closed my eyes for a second. I woke up in a land I don't recognise. Snow. Penguins. A walrus is looking at me. The wyvern is just chilling. Says nothing. I don't know how to get home. {d} says the wyvern does this sometimes. Just goes on holiday. I'm on holiday now, I suppose."},
 {v:"zep",t:"Zeppelin missed. Next one in two minutes. I've missed twelve.",c:"{a}: it's a whole lifestyle",s:"I get to the zeppelin tower. It's leaving. I run. It's gone. Two minutes, the goblin says. I wait. I go to the toilet. It comes. It goes. I come back. Two minutes. I check guild chat. It comes. It goes. I've been here three hours. I've learned the goblin's life story. His name is Grizzik. He's got kids. {a} says just stand still. Never."},
 {v:"fire",t:"Campfire storytime: the scariest thing that ever happened to me in the Barrens",c:"{b}: it was the raptor wasn't it",s:"Gather round. It was a dark night in the Barrens. I was alone. I heard a sound. Footsteps. Quick ones. I turned. Nothing. I turned back. A raptor. Standing there. Looking me dead in the eye. It said nothing. I said nothing. It took my sandwich. And left. I still think about it. Every night. {b} says the raptor is still out there. Still hungry."},
 {t:"Normalise logging off without saying goodbye",c:"{c}: rude but iconic",s:"I'm starting a movement. No more long goodbyes. No more, okay guys, I'm off, see you tomorrow, love you, bye, bye, bye. Just gone. Mid sentence. Mid fight. Mid dungeon. One moment I'm tanking, next I'm in bed. {c} says the group wiped. That's the price of freedom. I respect myself now. {gm} says I'm getting a warning. Worth it."},
 {t:"POV: you finally get a mount and immediately fall off a cliff",c:"{d}: the wolf survived. you didn't.",s:"Point of view. Months of saving. You buy your first wolf. It's beautiful. You ride out of Orgrimmar. Wind in your hair. Main character music playing. You see a cliff. You think, I bet the wolf can make it. The wolf cannot make it. You both go down. The wolf is fine. Wolves are fine. You are not fine. {d} watched the whole thing. Clapped."},
 {t:"Ranking guild members by how often they say 'brb'",c:"{a}: I'm on that list aren't I",s:"Number three, {b}. Says brb about twice a dungeon. Comes back. Respectable. Number two, {c}. Says brb, comes back twenty minutes later with a sandwich. Shares no sandwich. Number one. {a}. Said brb in March. We haven't seen them since. Their character is still standing in the Crossroads. People leave flowers. We do a little memorial every Sunday."},
 {t:"Things I'd rather do than another Wailing Caverns run",c:"{b}: so true",s:"Things I would rather do than run Wailing Caverns again. Fish for nine hours. Swim to Undercity. Sit in a zeppelin tower forever. Let a raptor hold my wallet. Read every quest text out loud. Fight the training dummy and lose. Okay, {b} just invited me to Wailing Caverns. I said yes. I always say yes. I don't know why I said yes."},
 {t:"Bro really said 'I can tank' and then pulled with his face",c:"{c}: the confidence was insane though",s:"New guy in the group. Says, I can tank. I believe him. He runs in. He doesn't use a skill. He doesn't press anything. He just walks into the room with his face. Everything turns around. Everything hits him. He stands there taking it. Somehow it works. He survives. He says, see, I can tank. He's a mage. {c} has questions."},
 {t:"I'm not addicted to the auction house. I'm just checking.",c:"{d}: you checked fifty times today",s:"I'm not addicted. I just like to check prices. Every hour. Sometimes every minute. I don't buy anything. I don't sell anything. I just look at the prices and go, hm. Linen cloth is up two copper. Interesting. Very interesting. {d} found me asleep at the auctioneer. My character has been standing there for nine days. Linen is down a copper."},
 {t:"It's not a phase, mum, I'm a Forsaken now",c:"{a}: the dramatics",s:"My mum doesn't get it. She says, you used to be human. You used to like the sun. I say, that was before. I'm Forsaken now. I like the dark. I like the canals. I listen to sad lute music. I wear black. My bones show. She says, are you eating. I say, I don't need to eat. I'm dead. She says, I'm making soup anyway. The soup was nice."},
 {t:"Me after one dungeon: I'm basically a pro now",c:"{b}: you died four times",s:"I did my first dungeon yesterday. Didn't read any guides. Died four times. Got carried. Got one blue item. I'm basically a pro now. I've started giving advice in Barrens chat. Telling people the best talents. Explaining tactics. I don't know any tactics. I said, just don't die. People said, wow, great advice. {b} is embarrassed for me."},
 {t:"Trolls and their mon: an investigation",c:"{c}: ya mon",s:"Every troll says mon. Every sentence. Hello, mon. Bye, mon. Pass the bread, mon. I asked one why. He said, why what, mon. I said, why do you say mon. He said, I don't say mon, mon. I've been investigating for a week. I've interviewed nine trolls. Every answer ends in mon. {c} says I'm starting to say it. I'm not, mon."},
 {t:"Imagine being a Tauren and getting asked to duck. Every day.",c:"{d}: the doorways are a hate crime",s:"I'm a Tauren. Average height, eight feet. Average doorway, six feet. Every building I walk into, I duck. Every inn, every bank, every mailbox shelter. I've hit my horns on everything in Orgrimmar. They put a little cushion on the bank door just for me. It says, sorry, mate. I appreciate it. {d} carved a dent in the inn door. It's my dent now."},
 {by:"warrior",t:"Warrior tip: if it moves, charge it. If it doesn't move, charge it anyway.",c:"{warrior}: words to live by",s:"New warrior tips. If it moves, charge it. If it doesn't move, charge it to make sure. A boar? Charge. A tree? Charge. A quest giver? I wouldn't. But I did. It's frowned upon. Charging is not always the answer. But it's always the first answer. {warrior} charged the mailbox last week. They're still in the mailbox. They seem happy."},
 {by:"priest",t:"Priest storytime: I accidentally mind controlled the tank",c:"{priest}: he enjoyed it, actually",s:"So I'm healing. Tank pulls. I panic. I press the wrong button. Mind control. On the tank. Now I'm controlling the tank. The tank's looking at me. I'm looking through the tank's eyes looking at me. It's very confusing. I walked him into the boss. He actually did better. He thanked me. {priest} says that's not how healing works. It is now."},
 {by:"rogue",t:"I've been in stealth so long my guild thinks I quit",c:"{rogue}: still here",s:"I went into stealth in March. Just to sneak past a guard. It felt nice. Quiet. Nobody bothering me. I stayed in stealth. It's been weeks. I've been to guild events. Nobody knew. I've been to raids. Invisible. {gm} posted a missing person notice. I was standing right next to them. I'll come out eventually. Maybe for the Christmas party."},
 {by:"mage",t:"Mage water is not free and I'm starting an invoice",c:"{mage}: one copper per bottle, no refunds",s:"Every group. Mage, make water. Mage, make bread. Mage, open a portal. I'm a mage, not a corner shop. I've started invoicing. One copper per water. Five for a table. Portals by appointment only. {a} hasn't paid since March. I've sent a goblin to collect. The goblin also wanted water. I'm surrounded. Nobody respects the arcane arts."},
 {by:"warlock",t:"Warlock: my imp keeps leaking my secrets in guild chat",c:"{warlock}: he's not wrong though",s:"My imp has learned to type. He keeps posting in guild chat. Things like, my master cried at a sad quest today. And, my master has been to Ragefire nineteen times and still can't find the exit. And, my master thinks {gm} is cool. I didn't say that. I mean I did, but not out loud. {warlock} says just dismiss him. I can't. He knows too much."},
 {by:"shaman",t:"Shaman tip: Ghost Wolf counts as cardio",c:"{shaman}: I'm basically a dog walker",s:"People ask me how I stay in shape. I'm a shaman. I spend half my life as a ghost wolf. Running. Everywhere. Ghost wolf to the bank. Ghost wolf to the mailbox. Ghost wolf to the toilet. I'm basically a fitness influencer. The other half of my life I'm putting totems down and picking them up. Squats. {shaman} says that's not how it works. Have you seen my calves?"},
 {by:"hunter",t:"My pet left me for another hunter and I'm not okay",c:"{hunter}: it happens to the best of us",s:"I was in the Crossroads. My wolf was beside me. Another hunter walks past. Better gear. Shinier bow. My wolf looks at him. Looks at me. Looks at him. Walks off. Just gone. He sends me a letter a week later. It's a picture of him with his new hunter. They're at a beach. {hunter} says get a new pet. I can't. I'm still grieving."},
 {by:"druid",t:"Druid tip: travel form is just fancy walking",c:"{druid}: and we're proud of it",s:"Everyone thinks druids are so cool. Turn into a cat, a bear, a sea lion. Okay. But really, all we're doing is walking. Fancy walking. As a different animal. Our big flex is, look, I'm still walking, but now I'm a cheetah. {druid} says it's spiritual. It's walking. I love it. But it's walking. Respect the walk."},
 {by:"paladin",t:"Paladin: I bubbled and hearthed and I'm not sorry",c:"{paladin}: the classic",s:"Okay. Dungeon goes badly. Everyone's dying. I've got two choices. I can try to save them. Or I can put a bubble on myself and hearth home. I chose the bubble. I chose the hearth. I chose me. I was eating a sandwich in Orgrimmar while they ran back. They asked what happened. I said, the Light told me to. {paladin} says that's a war crime."},
 {t:"Breaking: local orc discovers chairs",c:"{a}: he won't get up now",s:"Breaking news from the Crossroads. An orc has discovered chairs. He'd only ever stood. All his life. Standing. Then he saw a chair. He looked at it. He sat in it. He hasn't stood up since. It's been two days. He's very comfortable. He says, why did no one tell me. {a} has brought him food. He is thriving. He has changed forever."},
 {t:"Someone in Barrens chat asked where Mankrik's wife is and the whole server went quiet",c:"{b}: never again",s:"It was a peaceful day. Everyone was chatting. Then someone typed the question. Where is Mankrik's wife. The server went silent. One by one, players logged off. The sky darkened. The raptors stopped. Somewhere a kodo cried. {b} typed, here we go again. It's been six hours. Nobody has answered. Nobody ever answers. We just know."},
 {t:"Rating guild members as kitchen appliances",c:"{c}: I'm the toaster aren't I",s:"{gm} is the fridge. Holds everything together. Hums quietly. Occasionally makes a scary noise. {a} is the microwave. Fast. Hot. Ruins everything a little. {b} is the kettle. Gets worked up over nothing. Then makes you a lovely cup of tea. {c} is the toaster. Reliable. Burns things sometimes. But we'd be lost without them."},
 {t:"I spent all day making a perfect outfit. Got one-shot by a raptor.",c:"{d}: fashion over function",s:"Transmog Saturday. I spent six hours. Matching boots. Matching shoulders. A hat that's chef's kiss. I step out of Orgrimmar. A raptor runs out of nowhere. One hit. Dead. My body lies there, looking incredible. People walk past and say, nice outfit. Nobody resurrects me. They just compliment me. {d} took a screenshot. It's my profile picture now."},
 {t:"Me at the start of a dungeon vs me at the end",c:"{a}: so real",s:"Start of the dungeon. I'm full of energy. Buffed. Snacks ready. Ready to lead. I'm going to be the best tank they've ever seen. End of the dungeon. I've died seven times. I've lost my snacks. I've accidentally sold my weapon. I'm sitting in a corner. Someone else is leading. They're doing better. {a} asks if I'm okay. I'm not. But we finished."},
 {t:"Day one of pretending to be an NPC in Orgrimmar",c:"{b}: they bought it",s:"I stood still in Orgrimmar. Hands on hips. Said nothing. People started talking to me. I gave them quests. Fake ones. Go kill ten wolves. Bring me a rock. They did it. They came back with rocks. I have so many rocks. One guy brought me a rock and cried. Said he'd always wanted to help. {b} says I need to stop. I have a whole guild of fetch boys now."},
 {t:"Unpopular opinion: the inn is the best zone in the game",c:"{c}: rested XP gang",s:"People want adventure. Dungeons. Raids. Danger. I want the inn. Warm fire. Sitting down. Hot food. Rested XP building up. I've been sitting in the Crossroads inn for twelve hours. The innkeeper knows my order. I've made friends with a chicken. {c} says I need to quest. Why? The inn is right here. The inn is the endgame."},
 {t:"Hot take: if you don't say thanks for the buff, you're the problem",c:"{d}: this is the hill",s:"Someone gives you a buff. You say thanks. That's the rule. It's the law. It's basic decency. I gave this guy Mark of the Wild. Nothing. Not even a wave. I gave it again. Nothing. I took it back. Not allowed, technically. I did it anyway. Then he said thanks. I gave it back. Balance restored. {d} says I'm petty. I'm principled."},
 {t:"Me trying to find the dungeon entrance for forty minutes",c:"{a}: it was right there the whole time",s:"We're meeting at the dungeon. Everyone's there. Except me. I'm lost. I've walked around the mountain six times. I've asked a guard. He said, go left. Which left. I've fallen off a cliff. I've drowned in a lake. I've found a hidden cave with a bear. I've made friends with the bear. {a} says the entrance is right behind me. It was. The bear knew."},
 {t:"My guild leader's speech before a raid is better than a movie",c:"{gm}: thank you, I practise",s:"Every raid. {gm} stands on a rock. Everyone gathers. The music swells. They say, this is our moment. This is our time. We will fight as one. We will not stand in the fire. Everyone cheers. Someone cries. Then we pull and everyone stands in the fire. But the speech was beautiful. I've got it on a poster. I look at it every day."},
 {t:"Breaking: guild bank finally organised. Everyone confused.",c:"{gm}: you're welcome",s:"Breaking news. The guild bank has been organised. Everything in neat tabs. Labels. Colours. Even a little sign. Members are in shock. Nobody can find anything. Where's the linen. It's in the linen tab. Where's the linen tab. It's labelled linen. That's too simple. I don't trust it. {a} has started a petition to make it messy again. It has forty signatures."},
 {t:"Respectfully, the boars in Durotar know too much",c:"{b}: they watch you level",s:"Every new character. Every single one. You start in the Valley of Trials. You kill boars. Then you level up and leave. But the boars stay. The boars remember. They've seen thousands of us. Every orc, every troll, every bad choice. They've seen us at our worst. Level two. Wearing a rag. They know. I can see it in their eyes. They know."},
 {t:"Can we normalise just standing near each other in Orgrimmar",c:"{c}: this is my favourite activity",s:"Some days I don't want to quest. I don't want to dungeon. I just want to stand near the guild. In Orgrimmar. Near the bank. Not doing anything. Just vibes. Someone jumps. Someone emotes. Someone sits down. We're just here together. {c} said, should we do something. I said, we are doing something. We're being here. That's enough."},
 {t:"I fell asleep and my character walked into the sea",c:"{d}: an icon",s:"I was holding the walk forward key. I fell asleep. Woke up. My character was in the sea. Very deep. Very far. Nothing around. Just water. And a fish. A big one. The fish looked at me. I looked at the fish. Neither of us knew what to do. I swam back for two hours. {d} says it's the furthest I've ever travelled. I've never felt more alive."},
 {t:"Things a Tauren says vs what a Tauren means",c:"{a}: be one with the moo",s:"Tauren says, may the Earth Mother watch over you. Means, goodbye. Tauren says, the winds whisper of change. Means, it's going to rain. Tauren says, I am at peace. Means, I'm having a nap. Tauren says, I have walked many miles. Means, I lost my mount. Tauren says, moo. Means, moo. Some things are exactly what they sound like."},
 {t:"Rogue logic: if no one saw it, it didn't happen",c:"{rogue}: I don't know what you mean",s:"Rogue rules. If nobody saw it, it didn't happen. If you didn't see me loot it, I didn't loot it. If you didn't see me pick your pocket, your gold just left on its own. If you didn't see me run away, I was never there. {rogue} says that's not a moral code. It is. It's a rogue moral code. It's just very short."},
 {t:"Being the only healer in the guild is a full time job",c:"{priest}: I'm tired, boss",s:"Monday, heal a dungeon. Tuesday, heal a raid. Wednesday, heal someone who fell off a ramp in Orgrimmar. Thursday, heal a guy who was just sad. Friday, heal myself because I fell off the same ramp. Saturday, everyone needs me. Sunday, I hide. They find me. They need heals. {priest} says it's the life we chose. I chose wrong."},
];
const fill=(s,x)=>s.replace(/\{(\w+)\}/g,(_,k)=>x[k]!=null?String(x[k]):"someone");
const LIKES=()=>{const n=Math.floor(Math.random()*90000)+800;return n>9999?(n/1000).toFixed(1).replace(/\.0$/,"")+"K":String(n)};

// ---------- the overlay ----------
const CSS=`
.bt-tok{position:fixed;inset:0;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;z-index:2147483000;display:grid;place-items:center;background:rgb(10 4 4/.78);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);animation:btt-in .25s ease-out;overscroll-behavior:contain;touch-action:none;font-family:Figtree,system-ui,sans-serif}
@keyframes btt-in{from{opacity:0}to{opacity:1}}
.bt-tok .ph{position:relative;width:min(390px,94vw);height:min(800px,92dvh);aspect-ratio:9/19.5;max-height:92dvh;border-radius:44px;background:#050303;padding:10px;box-shadow:0 0 0 2px #3a1a14,0 0 0 4px #120807,0 30px 80px rgb(0 0 0/.7),0 0 60px rgb(165 13 44/.25);animation:btt-up .35s cubic-bezier(.2,.9,.3,1.2)}
@keyframes btt-up{from{transform:translateY(40px) scale(.96)}to{transform:none}}
.bt-tok .sc.cracked{background:radial-gradient(circle at 50% 40%,#1a1a1e,#050506);animation:btt-flk 3s steps(1) infinite}
.bt-tok .glass{position:absolute;inset:0;pointer-events:none}.bt-tok .glass svg{width:100%;height:100%;display:block}
.bt-tok .crk{position:absolute;left:24px;right:24px;bottom:22%;display:flex;flex-direction:column;gap:8px;text-align:center;color:rgb(255 255 255/.8);font:600 15px/1.35 Figtree,system-ui,sans-serif;text-shadow:0 1px 3px #000}
.bt-tok .crk b{font-size:22px;color:#fff}
@keyframes btt-flk{0%,100%{filter:none}47%{filter:brightness(1.8) hue-rotate(40deg)}48%{filter:none}83%{filter:brightness(.4)}84%{filter:none}}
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
.bt-tok .meta b{font-size:15px}.bt-tok .go{cursor:pointer}.bt-tok .meta .cls{font-weight:700;font-size:13px}.bt-tok .meta .snd{display:flex;gap:6px;align-items:center;margin-top:6px;font-size:13px;white-space:nowrap;overflow:hidden}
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
  muted=store("bt-fx-m")==="1";
  reels=[];deck=[];idx=0;seen=0;
  root=el("div",{class:"bt-tok",role:"dialog","aria-modal":"true","aria-label":"OrcTok"});
  const sc=el("div",{class:"sc"});root.append(el("div",{class:"ph"},el("div",{class:"notch"}),sc));
  canvas=el("canvas",{});sc.append(canvas,el("div",{class:"feed"}),
    el("div",{class:"top"},el("span",{},"Guild"),el("b",{},"For You")),
    el("button",{class:"x","aria-label":"Close",onclick:close},"×"),
    el("button",{class:"mute","aria-label":"Sound on or off",onclick:toggleMute},muted?"🔇":"🔊"),
    el("div",{class:"nav","aria-hidden":"true"},el("b",{},"Home"),el("span",{},"Raids"),el("span",{},"＋"),el("span",{},"Whispers"),el("span",{},"Me")));
  document.body.append(root);unsel();root.addEventListener("click",e=>{if(e.target===root)close()});document.documentElement.style.overflow="hidden";
  try{history.pushState({o:1},"",location.href);pushed=true}catch(e){}
  addEventListener("popstate",onPop);addEventListener("keydown",onKey,true);
  bindSwipe(sc);startCanvas();show(0);
  if(store("bt-fx-f")!=="1"){store("bt-fx-f","1");const hn=el("div",{class:"hint"},"Swipe up for more ↑");sc.append(hn);setTimeout(()=>hn.remove(),7500)}
  root.querySelector(".x").focus({preventScroll:true});
  if(fakeHit||snooping())crack();fakeHit=false;snoopT=setInterval(()=>{if(open&&snooping())crack()},700)}

// Caught snooping: the phone's screen is cracked and nothing plays.
function crack(){if(!root||cracked)return;cracked=true;stopTalk();music(null,true);hush();cancelAnimationFrame(raf);clearInterval(snoopT);
  const sc=root.querySelector(".sc");[...sc.children].forEach(c=>{if(!c.classList.contains("x"))c.remove()});sc.classList.add("cracked");
  const W=300,H=600,cx=W*(.35+Math.random()*.3),cy=H*(.3+Math.random()*.3);let d="";
  for(let i=0;i<14;i++){let a=i/14*6.283+Math.random()*.3,x=cx,y=cy;d+=`M${cx} ${cy}`;for(let k=0;k<5;k++){a+=(Math.random()-.5)*.6;const l=30+Math.random()*70;x+=Math.cos(a)*l;y+=Math.sin(a)*l;d+=`L${x|0} ${y|0}`}}
  for(const rr of [18,40]){d+=`M${cx+rr} ${cy}`;for(let k=1;k<=10;k++){const a=k/10*6.283,j=rr*(.8+Math.random()*.4);d+=`L${(cx+Math.cos(a)*j)|0} ${(cy+Math.sin(a)*j)|0}`}}
  const svg=`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="rgb(255 255 255/.75)" stroke-width="1.4"/><path d="${d}" fill="none" stroke="rgb(0 0 0/.6)" stroke-width="3" transform="translate(1 1)" opacity=".5"/></svg>`;
  const g=el("div",{class:"glass"});g.innerHTML=svg;
  sc.append(g,el("div",{class:"crk"},el("b",{},"Screen cracked."),el("span",{},"Someone was poking around in the inspector 👀")));
  root.querySelector(".x").focus({preventScroll:true})}

function close(){if(!open)return;open=false;clearInterval(snoopT);cracked=false;stopTalk();music(null,true);hush();cancelAnimationFrame(raf);removeEventListener("popstate",onPop);removeEventListener("keydown",onKey,true);
  root.remove();root=null;unsel();document.documentElement.style.overflow="";if(pushed){pushed=false;try{history.back()}catch(e){}}
  if(lastFocus&&lastFocus.focus)try{lastFocus.focus({preventScroll:true})}catch(e){}}
const onPop=()=>{if(open){pushed=false;close()}};
const onKey=e=>{if(!open)return;const k=e.key;
  if(k==="Escape"){e.preventDefault();e.stopPropagation();close()}
  else if(k==="ArrowDown"||k==="PageDown"||k==="j"){e.preventDefault();e.stopPropagation();next(1)}
  else if(k==="ArrowUp"||k==="PageUp"||k==="k"){e.preventDefault();e.stopPropagation();next(-1)}
  else if(k==="m"){e.stopPropagation();toggleMute()}
  else if(k==="l"){e.stopPropagation();like()}
  else if(k==="/")e.stopPropagation()};
function toggleMute(){muted=!muted;store("bt-fx-m",muted?"1":"0");const b=root&&root.querySelector(".mute");if(b)b.textContent=muted?"🔇":"🔊";
  if(MG&&AC)try{MG.gain.cancelScheduledValues(AC.currentTime);MG.gain.setTargetAtTime(muted?0:.55,AC.currentTime,.03)}catch(e){}if(run&&run.mute)run.mute(muted)}

// Tapping a poster opens their character page (BloodTok closes first).
function goTo(href){if(!href||!/^#char\/members\/[\w%-]+$/.test(href))return false;pushed=false;close();location.hash=href;return true}
// ---------- one story on screen ----------
let curLiked=false;
// The feed remembers every video it has shown: scrolling back up replays the same one (same story, poster,
// scene and tune); only scrolling past the newest makes a fresh one.
let reels=[],deck=[],lastStory=-1;
const DUNGEON_HINTS=[[/ragefire/i,"rfc"],[/shadowfang/i,"sfk"],[/blackfathom/i,"bfd"],[/deadmines/i,"dm"],[/wailing caverns/i,"wc"],[/razorfen kraul/i,"rfk"],[/scarlet/i,"sm"]];
function makeReel(){if(!deck.length){deck=shuffle(STORIES.map((_,i)=>i));if(deck[deck.length-1]===lastStory&&deck.length>1)deck.unshift(deck.pop())}
  const si=deck.pop();lastStory=si;const x=ctx(),S=STORIES[si],n=reels.length;pickScene(S.v);
  const who=(S.by&&x[S.by])||x[["a","b","c","d"][n%4]]||"a guildie",info=x._info(who)||{};
  const home={Orc:"org",Tauren:"tb",Undead:"uc"}[raceKey(info.race)];if(!S.v&&home&&Math.random()<.4)pickScene(home);
  const dng=!S.v&&DUNGEON_HINTS.find(([re])=>re.test(S.t+" "+S.s));if(dng&&Math.random()<.7)pickScene(dng[1]);
  const rv0=RACE_VOICE[raceKey(info.race)]||{pitch:.55,rate:1.12,hi:[""],bye:[""]},fem=info.gender==="female",rv={...rv0,gender:fem?"female":"male",pitch:Math.min(2,rv0.pitch+(fem?.35:0))},fx=rv.fx||(t=>t),title=fill(S.t,x);
  const said=[title+(/[.?!]$/.test(title)?"":"."),Math.random()<.8?pick(rv.hi):"",fx(fill(S.s,x)),Math.random()<.35?pick(["No cap.","Fr fr.","Like and follow for part two.","It's giving Horde.","Absolutely cooked.","Comment zug if you agree."]):"",Math.random()<.8?pick(rv.bye):""].filter(Boolean).join(" ");
  return{title,said,rv,who,info,comment:fill(S.c,x),scene,likes:LIKES(),comments:String(Math.floor(Math.random()*900)+40),liked:false}}
function show(i,same){stopTalk();if(i<0)i=0;idx=i;let fresh=false;while(reels.length<=idx){reels.push(makeReel());fresh=true;seen++}
  const r=reels[idx],who=r.who,info=r.info,title=r.title,comment=r.comment;scene=lastScene=r.scene;SST[scene]=null;music(scene);
  const ccol=CLS_COL[info.cls]||"#fff";const pic=/^https:\/\/render\.worldofwarcraft\.com\/[\w\/.?=-]+$/.test(info.pic||"")?info.pic:"";const face=pic?`background-image:url("${pic}");background-size:cover`:"";const handle="@"+String(who).toLowerCase().replace(/[^a-z0-9']+/g,"");
  const feed=root.querySelector(".feed");const old=feed.querySelector(".slide");
  curLiked=false;
  const slide=el("div",{class:"slide"},
    el("div",{class:"title"},el("small",{class:info.href?"go":"",onclick:()=>goTo(info.href)},el("i",{style:face}),"r/BloodAndTears · ",handle),title),
    el("div",{class:"cap","aria-live":"off"}),
    el("div",{class:"rail"},el("button",{class:"av",style:"border-color:"+ccol+";"+face,"aria-label":info.href?"Open the page for "+who:"Follow "+who,onclick:e=>{if(!goTo(info.href))e.currentTarget.style.opacity=.6}}),
      el("button",{class:"lk","aria-label":"Like",onclick:()=>like()},el("span",{class:"ic"},"♥"),el("span",{},r.likes)),
      el("button",{"aria-label":"Comments",onclick:()=>showComment(comment)},el("span",{class:"ic"},"💬"),el("span",{},r.comments)),
      el("button",{"aria-label":"Share",onclick:()=>share(title)},el("span",{class:"ic"},"↪"),el("span",{},"Share"))),
    el("div",{class:"meta"},el("b",{class:info.href?"go":"",onclick:()=>goTo(info.href)},handle),info.cls?el("span",{class:"cls",style:"color:"+ccol}," · "+(info.level?"Level "+info.level+" ":"")+[info.race,info.cls].filter(Boolean).join(" ")):null,el("div",{},"#zugzug #horde #bloodandtears #fyp"),el("div",{class:"snd"},"♫",el("em",{},el("span",{},"original sound · "+who+" · "+(SONGS[scene]||SONGS.run).name)))),
    el("div",{class:"bar"},el("i",{})));
  if(old)old.remove();feed.append(slide);if(r.liked){curLiked=true;slide.querySelector(".rail .lk").classList.add("liked")}
  const cm=root.querySelector(".cm");if(cm)cm.remove();const fd=root.querySelector(".found");if(fd)fd.remove();
  if(fresh&&seen===12&&!same)return found();
  talk(r.said,slide.querySelector(".cap"),slide.querySelector(".bar i"),r.rv)}
function next(d){const f=root.querySelector(".feed");const hn=root.querySelector(".hint");if(hn)hn.remove();
  if(idx+d<0){if(!reduce){f.style.transform="translateY(24px)";setTimeout(()=>{f.style.transform=""},160)}return}if(reduce){show(idx+d);return}
  f.style.transform=`translateY(${d>0?-30:30}%)`;f.style.opacity=".2";
  setTimeout(()=>{if(!root)return;f.style.transition="none";f.style.transform=`translateY(${d>0?30:-30}%)`;show(idx+d);
    requestAnimationFrame(()=>{f.style.transition="";f.style.transform="";f.style.opacity=""})},180)}
function like(){const b=root&&root.querySelector(".rail .lk");if(!b)return;curLiked=!curLiked;if(reels[idx])reels[idx].liked=curLiked;b.classList.toggle("liked",curLiked)}
function heartAt(x,y){const sc=root.querySelector(".sc"),r=sc.getBoundingClientRect();const h=el("div",{class:"heart"},"♥");
  h.style.left=(x-r.left)+"px";h.style.top=(y-r.top)+"px";sc.append(h);setTimeout(()=>h.remove(),800);if(!curLiked)like()}
function showComment(c){const sc=root.querySelector(".sc");const o=sc.querySelector(".cm");if(o){o.remove();return}
  const i=c.indexOf(": ");sc.append(el("div",{class:"cm",onclick:e=>e.currentTarget.remove()},el("b",{},i>0?c.slice(0,i):"guildie"),i>0?c.slice(i+2):c))}
function share(t){const u=location.origin+"/";const s=`${t}\n(seen on OrcTok, if you know you know) ${u}`;
  if(navigator.clipboard)navigator.clipboard.writeText(s).catch(()=>{});showComment("OrcTok: Copied. Now go find the egg yourself.")}
function found(){const sc=root.querySelector(".sc");stopTalk();
  sc.append(el("div",{class:"found"},el("h2",{},"Still scrolling?"),el("p",{},"You've watched 12 in a row. Somewhere, a quest giver is waiting."),
    el("button",{onclick:e=>{e.currentTarget.parentNode.remove();show(idx+1,true)}},"One more"),el("p",{style:"margin:10px 0 0;font-size:12px;opacity:.7"},"Zug zug.")))}

// ---------- word-by-word captions, read aloud by the browser's own voice ----------
const TALK_FAST=1.25;let curU=null;
function talk(text,cap,bar,rv){const words=text.split(/\s+/).filter(Boolean);const CH=4;let w=-1,timer=0,done=false,gotB=false,gen=0,sents=[],k=0;
  const chunk=i=>{const s=Math.floor(i/CH)*CH;cap.textContent="";words.slice(s,s+CH).forEach((t,j)=>cap.append(el("span",{class:s+j===i?"on":""},t)))};
  const setW=i=>{if(i===w||i>=words.length)return;w=i;chunk(i);bar.style.width=((i+1)/words.length*100)+"%"};
  const finish=()=>{if(done)return;done=true;gen++;clearTimeout(timer);run=null;setTimeout(()=>{if(open&&run===null&&root&&root.contains(cap))next(1)},800)};
  const tick=()=>{if(done)return;if(w+1>=words.length)return finish();setW(w+1);const t=words[w];timer=setTimeout(tick,(180+t.length*38+(/[.,?!]$/.test(t)?260:0))/TALK_FAST)};
  // Silent: the captions carry on by themselves from wherever they are.
  const silent=d=>{gen++;clearTimeout(timer);try{speechSynthesis.cancel()}catch(e){}if(!done)timer=setTimeout(tick,d)};
  // Voiced: speak from word `from` onwards, sentence by sentence (long single utterances get cut off in some browsers).
  const voiced=from=>{gen++;clearTimeout(timer);if(from>=words.length)return finish();sents=[];k=0;let acc=from;
    words.slice(from).join(" ").replace(/[^.?!]+[.?!]*\s*/g,s=>{sents.push({s,start:acc});acc+=s.split(/\s+/).filter(Boolean).length;return s});
    try{speechSynthesis.cancel();speechSynthesis.resume();sayNext()}catch(e){silent(500)}};
  const voice=pickVoice(rv.gender);
  const sayNext=()=>{if(done||!open)return;if(k>=sents.length)return finish();const g=gen,{s,start}=sents[k++];
    const u=new SpeechSynthesisUtterance(s);if(voice)u.voice=voice;u.rate=Math.min(2,rv.rate*TALK_FAST);u.pitch=rv.pitch;u.volume=1;
    const pre=s.split(/\s+/);u.onstart=()=>{if(!open){try{speechSynthesis.cancel()}catch(e){}return}if(g===gen&&!gotB)setW(start)};
    u.onboundary=e=>{if(g!==gen||(e.name&&e.name!=="word"))return;gotB=true;clearTimeout(timer);let n=0,c=0;for(const p of pre){if(!p)continue;const at=s.indexOf(p,c);if(at>e.charIndex)break;c=at+p.length;n++}setW(start+Math.max(0,n-1))};
    // Browsers sometimes drop a line without ever saying it finished (Chrome forgets utterances it isn't holding on to,
    // and some voices just stop). Keep hold of it, and if it goes quiet for too long, move on to the next sentence.
    let ended=false,dog=0,quiet=0,t0=Date.now();curU=u;
    const done1=()=>{if(ended||done||g!==gen)return;ended=true;clearTimeout(dog);if(!gotB)setW(Math.min(words.length-1,start+pre.filter(Boolean).length-1));sayNext()};
    const lim=2500+pre.length*500/u.rate;
    const watch=()=>{if(ended||done||g!==gen)return;let busy=false;try{busy=(speechSynthesis.speaking||speechSynthesis.pending)&&!speechSynthesis.paused}catch(e){}
      quiet=busy?0:quiet+1;if(quiet<2&&Date.now()-t0<lim*2){dog=setTimeout(watch,600);return}try{speechSynthesis.cancel()}catch(e){}done1()};
    u.onend=done1;
    // An interruption we didn't ask for: carry on with the next sentence.
    u.onerror=e=>{if(ended||done||g!==gen)return;if(e&&/interrupted|canceled/.test(e.error))return done1();ended=true;clearTimeout(dog);silent(400)};
    dog=setTimeout(watch,900);
    if(!gotB){clearTimeout(timer);const n=pre.filter(Boolean).length;let j=0;const est=()=>{if(done||gotB||g!==gen||j>=n-1)return;j++;setW(start+j);timer=setTimeout(est,210)};timer=setTimeout(est,240)}
    speechSynthesis.speak(u)};
  // The mute button only switches the voice off or on; the story keeps its place.
  run={stop:()=>{done=true;gen++;clearTimeout(timer);try{speechSynthesis.pause();speechSynthesis.cancel();speechSynthesis.resume()}catch(e){}},mute:m=>{if(done)return;m?silent(300):voiced(w+1)}};
  setW(0);
  if(muted||!("speechSynthesis" in window))timer=setTimeout(tick,500);else voiced(0)}
function stopTalk(){if(run){const r=run;run=null;r.stop()}}
// Stop the voice dead, including anything still queued. Some voices (the online ones on Windows especially)
// ignore a single cancel, so pause first and keep nudging for a moment after closing.
function hush(){const ss=window.speechSynthesis;if(!ss)return;try{ss.pause();ss.cancel()}catch(e){}
  [40,150,400,900,1600].forEach(t=>setTimeout(()=>{if(open)return;try{ss.cancel();if(!ss.speaking&&!ss.pending)ss.resume()}catch(e){}},t))}
// It keeps playing when you switch tabs or alt-tab away, and stays open until the ×, Escape, Back or a click outside the phone.
const unsel=()=>{try{getSelection().removeAllRanges()}catch(e){}};
document.addEventListener("selectstart",e=>{if(open)e.preventDefault()});
// ---------- a little loop of music for each scene, made on the spot by the browser (no audio files) ----------
let AC=null,MG=null,mTimer=0,mStep=0,mNext=0,mSong=null,mNoise=null;
const mHz=(root,scale,deg,oct)=>{const n=scale.length,o=Math.floor(deg/n)+(oct||0),d=((deg%n)+n)%n;return root*Math.pow(2,o+scale[d]/12)};
function mTone(t,f,dur,type,vol,att){const o=AC.createOscillator(),gn=AC.createGain();o.type=type||"triangle";o.frequency.setValueAtTime(f,t);
  gn.gain.setValueAtTime(0,t);gn.gain.linearRampToValueAtTime(vol,t+(att||.005));gn.gain.exponentialRampToValueAtTime(.0005,t+dur);o.connect(gn).connect(MG);o.start(t);o.stop(t+dur+.05);return o}
function mNoiseHit(t,dur,vol,hp){if(!mNoise){mNoise=AC.createBuffer(1,AC.sampleRate*.5,AC.sampleRate);const d=mNoise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
  const s=AC.createBufferSource(),f=AC.createBiquadFilter(),gn=AC.createGain();s.buffer=mNoise;f.type="highpass";f.frequency.value=hp||1000;
  gn.gain.setValueAtTime(vol,t);gn.gain.exponentialRampToValueAtTime(.0005,t+dur);s.connect(f).connect(gn).connect(MG);s.start(t);s.stop(t+dur+.02)}
const kick=(t,v)=>{const o=AC.createOscillator(),gn=AC.createGain();o.frequency.setValueAtTime(140,t);o.frequency.exponentialRampToValueAtTime(40,t+.18);
  gn.gain.setValueAtTime(v||.9,t);gn.gain.exponentialRampToValueAtTime(.001,t+.25);o.connect(gn).connect(MG);o.start(t);o.stop(t+.3)};
const snare=(t,v)=>{mNoiseHit(t,.16,(v||.5),1200);mTone(t,190,.08,"triangle",(v||.5)*.5)};
const hat=(t,v)=>mNoiseHit(t,.035,v||.18,7000);
const SONGS={
 run:{name:"War Drums of Durotar (sped up)",bpm:140,len:16,root:110,sc:[0,3,5,7,10],
  step(i,t,b){const n=(d,o)=>mHz(this.root,this.sc,d,o);if(i%8===0||i===10)kick(t);if(i%8===4)snare(t,.45);if(i%2===0)hat(t,.12);
   mTone(t,n([0,0,3,0,4,0,3,2][i%8],-1),.14,"sawtooth",.07);if(i%4===0)mTone(t,n([4,3,2,0,4,5,3,2][(b*4+i/4)%8],1),.22,"square",.035)}},
 fly:{name:"Wyvern Lo-fi Beats to Fly To",bpm:88,len:16,root:146.8,sc:[0,2,4,7,9],
  step(i,t,b){const n=(d,o)=>mHz(this.root,this.sc,d,o);if(i===0)[0,2,4].forEach(d=>mTone(t,n(d,1),2.6,"triangle",.045,.4));if(i%4===2)hat(t,.06);if(i===0||i===10)kick(t,.4);
   const mel=[4,5,6,5,4,2,3,1];if(i%4===0){const o=mTone(t,n(mel[(b*4+i/4)%8],2),.5,"sine",.06,.03);const v=AC.createOscillator(),vg=AC.createGain();v.frequency.value=5;vg.gain.value=6;v.connect(vg).connect(o.frequency);v.start(t);v.stop(t+.55)}}},
 fish:{name:"Lo-fi Bobber Beats",bpm:74,len:16,root:130.8,sc:[0,2,4,7,9],
  step(i,t,b){const n=(d,o)=>mHz(this.root,this.sc,d,o);if(i===0||i===7||i===10)kick(t,.5);if(i===4||i===12)snare(t,.2);if(i%2===1)hat(t,.05);
   if(i===0||i===8)[0,2,4,6].forEach(d=>mTone(t,n(d+(b%2?1:0),1),1.4,"sine",.03,.02));if(i%3===0&&((i*7+b*3)%5)>1)mTone(t,n((i*3+b)%7,2),.35,"triangle",.045)}},
 mine:{name:"Pickaxe Phonk",bpm:100,len:16,root:98,sc:[0,1,5,7,8],
  step(i,t,b){const n=(d,o)=>mHz(this.root,this.sc,d,o);if(i===0||i===8||i===11)kick(t);if(i===4||i===12)snare(t,.4);
   if([0,6,8,14].includes(i)){mTone(t,1320,.12,"square",.035);mTone(t,3560,.08,"sine",.025)}if(i%2===0)mTone(t,[560,840][(i/2)%2],.06,"square",.03);
   if(i%4===0)mTone(t,n([0,0,1,3][(b+i/4)%4],-1),.3,"sawtooth",.07)}},
 fire:{name:"Campfire Lute ASMR",bpm:70,len:12,root:146.8,sc:[0,2,3,7,8],
  step(i,t,b){const n=(d,o)=>mHz(this.root,this.sc,d,o);const ch=[[0,2,4,7,4,2],[-1,1,3,6,3,1]][b%2];if(i%2===0)mTone(t,n(ch[i/2],1),.9,"triangle",.06,.003);
   if(Math.random()<.35)mNoiseHit(t+Math.random()*.1,.02,.08*Math.random(),2500)}},
 zep:{name:"Zeppelin Polka (slowed + reverb)",bpm:132,len:12,root:130.8,sc:[0,2,4,5,7,9,11],
  step(i,t,b){const n=(d,o)=>mHz(this.root,this.sc,d,o);const r=[0,3,4,0][b%4];if(i===0)mTone(t,n(r,-1),.3,"triangle",.12);
   if(i===4||i===8)[r+2,r+4,r+7].forEach(d=>mTone(t,n(d),.18,"sawtooth",.02));if(i%4===0)mTone(t,n([4,5,4,2,4,7,5,4,2,1,2,0][(b*3+i/4)%12],1),.32,"square",.03)}}
};
function music(name,hard){
  if(!name){if(mTimer){clearInterval(mTimer);mTimer=0}mSong=null;if(!MG||!AC)return;
    // Closing: cut everything at once (notes already queued go with the old output, which is thrown away).
    if(hard){try{MG.gain.cancelScheduledValues(AC.currentTime);MG.gain.setValueAtTime(0,AC.currentTime);MG.disconnect()}catch(e){}MG=null;return}
    try{MG.gain.setTargetAtTime(0,AC.currentTime,.08)}catch(e){}return}
  try{if(!AC){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;AC=new C()}
    if(!MG){const lp=AC.createBiquadFilter();lp.type="lowpass";lp.frequency.value=3200;MG=AC.createGain();MG.gain.value=0;MG.connect(lp).connect(AC.destination)}
    if(AC.state==="suspended")AC.resume();MG.gain.cancelScheduledValues(AC.currentTime);MG.gain.setTargetAtTime(muted?0:.55,AC.currentTime,.1)}catch(e){return}
  mSong=SONGS[name]||SONGS.run;mStep=0;mNext=AC.currentTime+.08;
  if(!mTimer)mTimer=setInterval(()=>{if(!mSong||!AC)return;const sp=60/mSong.bpm/4;
    while(mNext<AC.currentTime+(document.hidden?1.6:.25)){const i=mStep%mSong.len,b=Math.floor(mStep/mSong.len);try{mSong.step(i,mNext,b)}catch(e){}mStep++;mNext+=sp}},60)}

// A man's or woman's voice to match the poster's character, where the device has both.
const FEM=/female|woman|samantha|victoria|karen|zira|susan|moira|tessa|fiona|serena|kate|hazel|libby|sonia|natasha|catherine|allison|ava|nicky|google uk english female/i,
  MASC=/(^|[^e])male|daniel|george|fred|ralph|alex|david|mark|james|guy|ryan|thomas|oliver|arthur|aaron|gordon|lee|google uk english male/i;
let vCache={};function pickVoice(gender){const k=gender||"male";if(vCache[k])return vCache[k];const v=speechSynthesis.getVoices()||[];const en=v.filter(x=>/^en/i.test(x.lang));
  const want=k==="female"?FEM:MASC,not=k==="female"?MASC:FEM;
  vCache[k]=en.find(x=>want.test(x.name)&&!not.test(x.name)&&/en-GB/i.test(x.lang))||en.find(x=>want.test(x.name)&&!not.test(x.name))||en.find(x=>/en-GB/i.test(x.lang))||en[0]||null;return vCache[k]}
if("speechSynthesis" in window)try{speechSynthesis.getVoices();speechSynthesis.addEventListener&&speechSynthesis.addEventListener("voiceschanged",()=>{vCache={}})}catch(e){}

// ---------- swipe, wheel and double-tap ----------
function bindSwipe(sc){let y0=null,t0=0,x0=0,lastTap=0,moved=false;
  sc.addEventListener("pointerdown",e=>{if(e.target.closest("button,.cm,a,.go"))return;e.preventDefault();y0=e.clientY;x0=e.clientX;t0=Date.now();moved=false});
  sc.addEventListener("pointermove",e=>{if(y0==null)return;const dy=e.clientY-y0;if(Math.abs(dy)>8)moved=true;const f=root.querySelector(".feed");f.style.transition="none";f.style.transform=`translateY(${dy*.5}px)`});
  const up=e=>{if(y0==null)return;const dy=e.clientY-y0,f=root.querySelector(".feed");f.style.transition="";f.style.transform="";
    if(Math.abs(dy)>50&&Date.now()-t0<900)next(dy<0?1:-1);
    else if(!moved){const n=Date.now();if(n-lastTap<320){heartAt(e.clientX,e.clientY);lastTap=0;unsel()}else lastTap=n}
    y0=null};
  sc.addEventListener("pointerup",up);sc.addEventListener("pointercancel",()=>{y0=null;const f=root&&root.querySelector(".feed");if(f){f.style.transition="";f.style.transform=""}});
  let wl=0;sc.addEventListener("wheel",e=>{e.preventDefault();const n=Date.now();if(n-wl<700||Math.abs(e.deltaY)<20)return;wl=n;next(e.deltaY>0?1:-1)},{passive:false})}

// ---------- other background scenes (all drawn here, nothing borrowed) ----------
let scene="run",lastScene="";const SC_LIST=["run","fly","fish","mine","fire","zep"];const SST={};
function pickScene(v){const opts=SC_LIST.filter(x=>x!==lastScene);scene=v&&SC_LIST.includes(v)?v:pick(opts);lastScene=scene;SST[scene]=null}
const hud=(g,W,y,tx)=>{g.font="800 14px Figtree,system-ui";const tw=g.measureText(tx).width;g.fillStyle="rgb(0 0 0/.45)";g.beginPath();
  g.roundRect?g.roundRect(W/2-tw/2-10,y,tw+20,22,11):g.rect(W/2-tw/2-10,y,tw+20,22);g.fill();g.fillStyle="rgb(255 255 255/.88)";g.textAlign="center";g.fillText(tx,W/2,y+16)};
const sky=(g,W,H,stops)=>{const gr=g.createLinearGradient(0,0,0,H);stops.forEach((c,i)=>gr.addColorStop(i/(stops.length-1),c));g.fillStyle=gr;g.fillRect(0,0,W,H)};
const wrap=(x,span)=>((x%span)+span)%span;
const popups=(g,st,dt)=>{st.pops=st.pops.filter(p=>(p.t-=dt)>0);g.font="800 16px Figtree,system-ui";g.textAlign="center";
  for(const p of st.pops){const a=Math.min(1,p.t);g.fillStyle=`rgb(0 0 0/${.5*a})`;g.fillText(p.s,p.x+1,p.y-(1.6-p.t)*40+1);g.fillStyle=p.c.replace("A",a);g.fillText(p.s,p.x,p.y-(1.6-p.t)*40)}};
const SCENES={
 // On a flight path over the Barrens, on the back of a wyvern.
 fly(g,W,H,dt,now){const st=SST.fly||(SST.fly={d:0,left:167+Math.random()*60,clouds:Array.from({length:7},(_,i)=>({x:Math.random()*W*2,y:.12+Math.random()*.4,s:.6+Math.random()*.9})),trees:Array.from({length:9},(_,i)=>({x:i*90+Math.random()*50,s:.6+Math.random()*.6}))});
  st.d+=dt*120;st.left=Math.max(0,st.left-dt);
  sky(g,W,H,["#3b6ea8","#e9a868","#f3c98a"]);
  const hy=H*.7;g.fillStyle="#b88a4a";g.fillRect(0,hy,W,H-hy);g.fillStyle="#a07a40";for(let i=0;i<10;i++){const x=wrap(i*80-st.d*.6,800)-40;g.fillRect(x,hy+20+i%3*30,50,6)}
  g.fillStyle="#8a6a38";g.beginPath();g.moveTo(0,hy);for(let x=0;x<=W;x+=20)g.lineTo(x,hy-8-6*Math.sin((x+st.d*.3)/40));g.lineTo(W,hy);g.fill();
  for(const t of st.trees){const x=wrap(t.x-st.d*.6,810)-30,y=hy+14;g.fillStyle="#5a3a1c";g.fillRect(x+10*t.s,y-22*t.s,3*t.s,22*t.s);g.fillStyle="#5e7a2c";g.beginPath();g.ellipse(x+11*t.s,y-24*t.s,20*t.s,6*t.s,0,0,7);g.fill()}
  for(const c of st.clouds){const x=wrap(c.x-st.d*c.s,W*2)-120,y=H*c.y;g.fillStyle="rgb(255 245 230/.75)";g.beginPath();g.ellipse(x,y,50*c.s,14*c.s,0,0,7);g.ellipse(x+30*c.s,y-8*c.s,30*c.s,14*c.s,0,0,7);g.fill()}
  // the wyvern: tawny body, leathery wings, a little rider
  const bx=W*.42,by=H*.56+Math.sin(now/500)*10,fl=Math.sin(now/170);
  g.save();g.translate(bx,by);g.rotate(Math.sin(now/900)*.05);
  g.fillStyle="#7a3a1a";g.beginPath();g.moveTo(-6,-4);g.lineTo(-70,-40-fl*40);g.lineTo(-40,-6-fl*10);g.lineTo(-56,6);g.closePath();g.fill();
  g.strokeStyle="#c98a4a";g.lineWidth=5;g.lineCap="round";g.beginPath();g.moveTo(-40,4);g.quadraticCurveTo(-70,10,-84,-4+Math.sin(now/200)*6);g.stroke();
  g.fillStyle="#c98a4a";g.beginPath();g.ellipse(0,4,42,15,0,0,7);g.fill();
  g.beginPath();g.ellipse(44,-6,14,11,-.3,0,7);g.fill();g.fillStyle="#7a3a1a";g.beginPath();g.moveTo(40,-14);g.lineTo(30,-28);g.lineTo(48,-16);g.fill();
  g.fillStyle="#1a1110";g.fillRect(48,-10,3,3);
  g.fillStyle="#4f7a2c";g.beginPath();g.ellipse(-2,-14,9,11,0,0,7);g.fill();g.beginPath();g.arc(2,-30,7,0,7);g.fill();g.fillStyle="#8a1420";g.fillRect(-9,-14,18,4);
  g.fillStyle="#9a4a22";g.beginPath();g.moveTo(-4,-2);g.lineTo(-40,-60+fl*45);g.lineTo(-8,-20+fl*10);g.lineTo(14,-2);g.closePath();g.fill();
  g.restore();
  const m=Math.floor(st.left/60),sec=String(Math.floor(st.left%60)).padStart(2,"0");hud(g,W,H*.72+30,`Crossroads → Orgrimmar · ${m}:${sec}`)},
 // Fishing at dusk. Something always bites eventually.
 fish(g,W,H,dt,now){const st=SST.fish||(SST.fish={t:2.5,bite:0,skill:140+Math.floor(Math.random()*60),pops:[],ripples:[]});
  sky(g,W,H,["#1e2a4a","#8a4a5a","#e09a6a"]);
  const wy=H*.6;g.fillStyle="rgb(255 220 170/.85)";g.beginPath();g.arc(W*.3,wy-10,W*.12,Math.PI,0);g.fill();
  g.fillStyle="#2a3a2a";g.beginPath();g.moveTo(0,wy);for(let x=0;x<=W;x+=W/8)g.lineTo(x,wy-20-((x*7)%30));g.lineTo(W,wy);g.fill();
  const wg=g.createLinearGradient(0,wy,0,H);wg.addColorStop(0,"#3a4a6a");wg.addColorStop(1,"#121a2a");g.fillStyle=wg;g.fillRect(0,wy,W,H-wy);
  g.strokeStyle="rgb(255 220 170/.25)";g.lineWidth=2;for(let i=0;i<8;i++){const y=wy+12+i*18,x=wrap(i*67+now/40*(i%2?1:-1),W+80)-40;g.beginPath();g.moveTo(x,y);g.lineTo(x+40+i*4,y);g.stroke()}
  g.fillStyle="#1a2a18";for(let i=0;i<9;i++){const x=W*.68+i*9,h=40+(i*13)%30,sw=Math.sin(now/700+i)*4;g.beginPath();g.moveTo(x,wy+6);g.quadraticCurveTo(x+sw,wy-h/2,x+sw*1.5,wy-h);g.lineTo(x+3,wy+6);g.fill()}
  // dock and the fisher
  g.fillStyle="#4a2e18";g.fillRect(0,wy-6,W*.22,10);for(let i=0;i<3;i++)g.fillRect(i*W*.08+4,wy,5,40);
  g.fillStyle="#3f6a24";g.beginPath();g.ellipse(W*.12,wy-26,10,16,0,0,7);g.fill();g.beginPath();g.arc(W*.13,wy-48,8,0,7);g.fill();g.fillStyle="#8a1420";g.fillRect(W*.12-10,wy-28,20,4);
  const bx=W*.58;st.t-=dt;let bob=Math.sin(now/300)*2;
  if(st.t<=0&&!st.bite){st.bite=.9;st.ripples.push({r:2,a:1})}
  if(st.bite){st.bite-=dt;bob=6+Math.sin(now/40)*4;if(st.bite<=0){st.bite=0;st.t=3+Math.random()*3;st.skill++;
    st.pops.push({s:"+1 "+pick(["Spotted Fish","Old Boot","Soggy Letter","Murky Clam","Tiny Crab","Spotted Fish","Spotted Fish","Lost Ring?"]),x:bx,y:wy-40,t:1.6,c:"rgb(255 230 160/A)"})}}
  st.ripples=st.ripples.filter(r=>(r.a-=dt*.7)>0);for(const r of st.ripples){r.r+=dt*50;g.strokeStyle=`rgb(255 255 255/${r.a*.6})`;g.beginPath();g.ellipse(bx,wy+20,r.r,r.r*.35,0,0,7);g.stroke()}
  g.strokeStyle="#5b3d22";g.lineWidth=3;g.beginPath();g.moveTo(W*.14,wy-30);g.lineTo(W*.36,wy-120);g.stroke();
  g.strokeStyle="rgb(255 255 255/.5)";g.lineWidth=1;g.beginPath();g.moveTo(W*.36,wy-120);g.quadraticCurveTo(W*.5,wy-60,bx,wy+14+bob);g.stroke();
  g.fillStyle="#e83a3a";g.beginPath();g.arc(bx,wy+16+bob,5,Math.PI,0);g.fill();g.fillStyle="#f3e7c8";g.beginPath();g.arc(bx,wy+16+bob,5,0,Math.PI);g.fill();
  popups(g,st,dt);hud(g,W,H*.74,`Fishing ${Math.min(300,st.skill)}/300`)},
 // Mining copper. Very satisfying. Very loud.
 mine(g,W,H,dt,now){const st=SST.mine||(SST.mine={sw:0,hits:0,ore:Math.floor(Math.random()*20),sparks:[],pops:[],shake:0});
  sky(g,W,H,["#1a1210","#2a1a14","#1a1210"]);
  const sh=st.shake?(Math.random()-.5)*st.shake:0;st.shake=Math.max(0,st.shake-dt*40);g.save();g.translate(sh,sh*.5);
  g.fillStyle="#3a2a22";for(let i=0;i<14;i++){const x=(i*97)%W,y=(i*53)%(H*.6);g.beginPath();g.ellipse(x,y,40,24,i,0,7);g.fill()}
  const lg=g.createRadialGradient(W*.5,H*.55,10,W*.5,H*.55,W*.8);lg.addColorStop(0,"rgb(255 160 60/.25)");lg.addColorStop(1,"rgb(0 0 0/0)");g.fillStyle=lg;g.fillRect(0,0,W,H);
  const gy=H*.76;g.fillStyle="#2a1a12";g.fillRect(0,gy,W,H-gy);
  // the copper vein
  const vx=W*.62,vy=gy-40,crack=st.hits/5;g.fillStyle="#5a4236";g.beginPath();g.ellipse(vx,vy,70,48,0,0,7);g.fill();
  const nodes=[[-30,-14],[6,-24],[28,4],[-8,12],[-36,18],[20,-6]];nodes.forEach(([a,b],i)=>{if(i<6-st.hits){g.fillStyle=i%2?"#d9733a":"#3fa88a";g.beginPath();g.ellipse(vx+a,vy+b,10,7,i,0,7);g.fill();g.fillStyle="rgb(255 255 255/.35)";g.fillRect(vx+a-3,vy+b-4,4,2)}});
  if(crack>0){g.strokeStyle="#1a1210";g.lineWidth=2;g.beginPath();g.moveTo(vx-10,vy-30);g.lineTo(vx,vy-8);g.lineTo(vx-14,vy+10*crack);g.stroke()}
  // the miner swings
  st.sw+=dt*2.2;const ph=st.sw%1,ang=ph<.7?-1.6+ph/.7*.4:-1.2+((ph-.7)/.3)*2.0;
  if(ph>=.95&&!st.hitNow){st.hitNow=true;st.shake=6;st.hits++;for(let i=0;i<14;i++)st.sparks.push({x:vx-50,y:vy,vx:(Math.random()-.2)*240,vy:-Math.random()*240,t:.6});
    if(st.hits>=5){st.hits=0;st.ore+=1+Math.floor(Math.random()*2);st.pops.push({s:"+"+(1+Math.floor(Math.random()*2))+" Copper Ore",x:vx,y:vy-50,t:1.6,c:"rgb(255 190 120/A)"})}}
  if(ph<.5)st.hitNow=false;
  const mx=W*.3;g.fillStyle="#3f6a24";g.beginPath();g.ellipse(mx,gy-40,16,24,0,0,7);g.fill();g.beginPath();g.arc(mx+4,gy-74,11,0,7);g.fill();
  g.fillStyle="#f3e7c8";g.fillRect(mx+9,gy-70,3,6);g.fillStyle="#8a1420";g.fillRect(mx-16,gy-46,32,5);g.fillStyle="#2b3d1a";g.fillRect(mx-12,gy-18,8,18);g.fillRect(mx+4,gy-18,8,18);
  g.save();g.translate(mx+8,gy-56);g.rotate(ang+1.6);g.strokeStyle="#5b3d22";g.lineWidth=5;g.beginPath();g.moveTo(0,0);g.lineTo(0,-56);g.stroke();
  g.strokeStyle="#9aa3a8";g.lineWidth=6;g.beginPath();g.moveTo(-22,-50);g.quadraticCurveTo(0,-66,22,-50);g.stroke();g.restore();
  g.restore();
  st.sparks=st.sparks.filter(p=>(p.t-=dt)>0);for(const p of st.sparks){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=600*dt;g.fillStyle=`rgb(255 ${180+Math.random()*60|0} 80/${p.t/.6})`;g.fillRect(p.x,p.y,3,3)}
  popups(g,st,dt);hud(g,W,H*.8,`Copper Ore ×${st.ore}`)},
 // A campfire at night with something roasting. Pure ASMR.
 fire(g,W,H,dt,now){const st=SST.fire||(SST.fire={emb:[],stars:Array.from({length:40},()=>[Math.random(),Math.random()*.5,Math.random()]),cook:60+Math.floor(Math.random()*60),t:4,pops:[]});
  sky(g,W,H,["#070812","#141428","#24182a"]);
  for(const[x,y,b]of st.stars){g.fillStyle=`rgb(255 255 255/${.3+.5*Math.abs(Math.sin(now/900+b*9))})`;g.fillRect(x*W,y*H,2,2)}
  const gy=H*.72;g.fillStyle="#120c10";g.beginPath();g.moveTo(0,gy);g.lineTo(W*.2,gy-60);g.lineTo(W*.42,gy);g.fill();g.fillStyle="#1a1216";g.fillRect(0,gy,W,H-gy);
  g.fillStyle="#2a1418";g.beginPath();g.moveTo(W*.68,gy);g.lineTo(W*.82,gy-70);g.lineTo(W,gy);g.fill();g.strokeStyle="#3a1c20";g.lineWidth=3;g.beginPath();g.moveTo(W*.82,gy-70);g.lineTo(W*.82,gy-84);g.stroke();
  const fx=W*.48,fy=gy+10,glow=g.createRadialGradient(fx,fy-20,5,fx,fy-20,W*.6);glow.addColorStop(0,`rgb(255 140 40/${.35+.05*Math.sin(now/90)})`);glow.addColorStop(1,"rgb(0 0 0/0)");g.fillStyle=glow;g.fillRect(0,0,W,H);
  g.fillStyle="#4a2a18";g.save();g.translate(fx,fy);g.rotate(.4);g.fillRect(-40,-4,80,9);g.rotate(-.8);g.fillRect(-40,-4,80,9);g.restore();
  for(let i=0;i<3;i++){const f=Math.sin(now/(70+i*30)+i)*6,h=60-i*14;g.fillStyle=["#e2462a","#ff9d4d","#ffe27a"][i];g.beginPath();g.moveTo(fx-24+i*8,fy);g.quadraticCurveTo(fx-20+i*6+f,fy-h*.6,fx+f*.6,fy-h);g.quadraticCurveTo(fx+20-i*6+f,fy-h*.6,fx+24-i*8,fy);g.fill()}
  if(Math.random()<dt*20)st.emb.push({x:fx+(Math.random()-.5)*30,y:fy-30,vy:-40-Math.random()*60,vx:(Math.random()-.5)*20,t:1.5});
  st.emb=st.emb.filter(e=>(e.t-=dt)>0);for(const e of st.emb){e.x+=e.vx*dt+Math.sin(now/200+e.y)*.3;e.y+=e.vy*dt;g.fillStyle=`rgb(255 180 80/${e.t/1.5})`;g.fillRect(e.x,e.y,2,2)}
  g.strokeStyle="#3a2418";g.lineWidth=4;g.beginPath();g.moveTo(fx-50,fy-70);g.lineTo(fx-44,fy);g.moveTo(fx+50,fy-70);g.lineTo(fx+44,fy);g.moveTo(fx-56,fy-66);g.lineTo(fx+56,fy-66);g.stroke();
  g.save();g.translate(fx,fy-66);g.rotate(Math.sin(now/600)*.25);g.fillStyle="#8a4a24";g.beginPath();g.ellipse(0,8,22,12,0,0,7);g.fill();g.fillStyle="#f3e7c8";g.fillRect(16,4,16,5);g.restore();
  st.t-=dt;if(st.t<=0){st.t=4+Math.random()*3;st.cook++;st.pops.push({s:pick(["sizzle","*crackle*","+1 Cooking","smells good","crunchy"]),x:fx+30,y:fy-100,t:1.6,c:"rgb(255 210 150/A)"})}
  popups(g,st,dt);hud(g,W,H*.76,`Cooking ${st.cook}/300 · ASMR`)},
 // A zeppelin over the sea. It's late. It's always late.
 zep(g,W,H,dt,now){const st=SST.zep||(SST.zep={d:0,gulls:Array.from({length:4},()=>({x:Math.random(),y:.15+Math.random()*.25,p:Math.random()*6}))});st.d+=dt*40;
  sky(g,W,H,["#4a7ab0","#a8c8d8","#f0d8b0"]);
  const sy=H*.66;g.fillStyle="#6a8aa0";g.beginPath();g.moveTo(0,sy);g.lineTo(W*.15,sy-30);g.lineTo(W*.3,sy);g.fill();
  for(let l=0;l<4;l++){const y=sy+l*(H-sy)/4;g.fillStyle=["#2a5a7a","#245070","#1d4563","#163a55"][l];g.beginPath();g.moveTo(0,H);for(let x=0;x<=W+10;x+=10)g.lineTo(x,y+Math.sin((x+st.d*(l+1)*1.5)/30+l)*4);g.lineTo(W,H);g.fill()}
  for(const b of st.gulls){const x=wrap(b.x*W+st.d*.8,W+40)-20,y=H*b.y+Math.sin(now/700+b.p)*6,f=Math.sin(now/150+b.p)*5;g.strokeStyle="#2a2a2a";g.lineWidth=2;g.beginPath();g.moveTo(x-8,y-f);g.quadraticCurveTo(x-4,y-3,x,y);g.quadraticCurveTo(x+4,y-3,x+8,y-f);g.stroke()}
  const zx=W*.5,zy=H*.53+Math.sin(now/800)*8;g.save();g.translate(zx,zy);g.rotate(Math.sin(now/1100)*.03);
  g.fillStyle="#7a1420";g.beginPath();g.ellipse(0,0,W*.34,44,0,0,7);g.fill();
  g.strokeStyle="#4a0a14";g.lineWidth=2;for(let i=-3;i<=3;i++){g.beginPath();g.ellipse(0,0,Math.abs(i)*W*.05+1,44,0,0,7);g.stroke()}
  g.fillStyle="#a83a2a";g.beginPath();g.moveTo(-W*.3,-8);g.lineTo(-W*.42,-36);g.lineTo(-W*.42,20);g.lineTo(-W*.3,10);g.fill();
  g.strokeStyle="#3a2418";g.lineWidth=2;g.beginPath();g.moveTo(-30,40);g.lineTo(-24,58);g.moveTo(30,40);g.lineTo(24,58);g.stroke();
  g.fillStyle="#5b3d22";g.fillRect(-40,56,80,16);g.fillStyle="#ffd25a";for(let i=0;i<4;i++)g.fillRect(-32+i*18,60,8,6);
  const pr=Math.sin(now/30)*12;g.fillStyle="#9aa3a8";g.fillRect(-W*.36-3,-pr,4,pr*2||1);
  g.fillStyle="#f3e7c8";g.font="900 18px Figtree,system-ui";g.textAlign="center";g.fillText("ZUG ZUG AIR",0,7);
  g.restore();hud(g,W,H*.8,"Zeppelin to Undercity · arriving soon™")}
};
// ---------- one scene for every profession (primary and secondary) ----------
// A grunt at work: feet at (x,y), arm turned by `arm`, holding whatever tool() draws. kneel squashes the legs.
const grunt=(g,x,y,arm,tool,kneel)=>{g.save();g.translate(x,y);const lh=kneel?8:18;
  g.fillStyle="#2b3d1a";g.fillRect(-12,-lh,8,lh);g.fillRect(4,-lh,8,lh);
  g.fillStyle="#3f6a24";g.beginPath();g.ellipse(0,-lh-22,16,24,0,0,7);g.fill();g.fillStyle="#8a1420";g.fillRect(-16,-lh-28,32,5);
  g.beginPath();g.arc(4,-lh-54,11,0,7);g.fill();g.fillStyle="#3f6a24";g.beginPath();g.arc(4,-lh-54,11,0,7);g.fill();
  g.fillStyle="#f3e7c8";g.fillRect(9,-lh-50,3,6);g.fillStyle="#ff3b2a";g.fillRect(8,-lh-58,4,3);
  g.save();g.translate(8,-lh-36);g.rotate(arm);g.strokeStyle="#3f6a24";g.lineWidth=8;g.lineCap="round";g.beginPath();g.moveTo(0,0);g.lineTo(26,0);g.stroke();g.translate(28,0);if(tool)tool(g);g.restore();
  g.restore()};
const parts=(g,st,dt,grav)=>{st.p=(st.p||[]).filter(p=>(p.t-=dt)>0);for(const p of st.p){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=(grav||0)*dt;g.globalAlpha=Math.min(1,p.t/(p.l||1));g.fillStyle=p.c;g.beginPath();g.arc(p.x,p.y,p.s||2,0,7);g.fill()}g.globalAlpha=1};
const burst=(st,x,y,n,c,sp,life)=>{st.p=st.p||[];for(let i=0;i<n;i++){const a=Math.random()*6.28,v=Math.random()*(sp||120);st.p.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-40,t:life||.8,l:life||.8,c,s:1.5+Math.random()*2})}};
const room=(g,W,H,wall,floor,fy)=>{g.fillStyle=wall;g.fillRect(0,0,W,fy);g.fillStyle="rgb(0 0 0/.18)";for(let y=20;y<fy;y+=34)g.fillRect(0,y,W,2);
  g.fillStyle=floor;g.fillRect(0,fy,W,H-fy);g.fillStyle="rgb(0 0 0/.2)";for(let x=0;x<W;x+=46)g.fillRect(x,fy,2,H-fy)};
const tick=(st,dt,every,fn)=>{st.k=(st.k||0)+dt;if(st.k>=every){st.k-=every;fn()}};
const skillUp=(st,name,x,y,items,c)=>{st.sk=Math.min(300,(st.sk||0)+1);st.pops.push({s:"+1 "+pick(items),x,y,t:1.6,c:c||"rgb(255 230 160/A)"})};
const PROF_SCENES={
 alch(g,W,H,dt,now){const st=SST.alch||(SST.alch={pops:[],sk:120+Math.floor(Math.random()*90),hue:0});
  room(g,W,H,"#2a2238","#3a2a22",H*.7);const fy=H*.7;
  g.fillStyle="#4a3020";g.fillRect(W*.3,fy-60,W*.6,10);g.fillRect(W*.33,fy-50,8,50);g.fillRect(W*.85,fy-50,8,50);
  for(let i=0;i<4;i++){g.fillStyle=["#3fa88a","#a83a6a","#d9a83a","#5a6ad9"][i];g.fillRect(W*.62+i*20,fy-80,12,20);g.fillStyle="#cfc6b8";g.fillRect(W*.62+i*20+3,fy-86,6,6)}
  st.hue=(st.hue+dt*60)%360;const fx=W*.5,fyy=fy-60;
  g.fillStyle=`rgb(255 ${120+Math.random()*60|0} 40)`;g.beginPath();g.moveTo(fx-8,fyy);g.quadraticCurveTo(fx,fyy-16-Math.random()*6,fx+8,fyy);g.fill();
  g.fillStyle=`hsl(${st.hue} 70% 50%)`;g.beginPath();g.arc(fx,fyy-36,20,0,7);g.fill();g.fillStyle="rgb(255 255 255/.25)";g.fillRect(fx-4,fyy-76,8,22);g.strokeStyle="#cfc6b8";g.lineWidth=2;g.strokeRect(fx-4,fyy-76,8,22);
  if(Math.random()<dt*14)(st.p=st.p||[]).push({x:fx+(Math.random()-.5)*10,y:fyy-58,vx:(Math.random()-.5)*10,vy:-40-Math.random()*30,t:1.2,l:1.2,c:`hsl(${st.hue} 80% 70%)`,s:2+Math.random()*3});
  parts(g,st,dt);grunt(g,W*.2,fy,-.4+Math.sin(now/300)*.25,g=>{g.fillStyle="#a83a6a";g.fillRect(-4,-12,8,12)});
  tick(st,dt,3.2,()=>{burst(st,fx,fyy-40,20,`hsl(${st.hue} 80% 65%)`,140);skillUp(st,"",fx,fyy-80,["Healing Potion","Mana Potion","Swiftness Potion","Elixir of Questionable Choices","Potion of Mild Regret"])});
  popups(g,st,dt);hud(g,W,H*.76,`Alchemy ${st.sk}/300`)},
 smith(g,W,H,dt,now){const st=SST.smith||(SST.smith={pops:[],sk:100+Math.floor(Math.random()*100),heat:1,ph:0});
  room(g,W,H,"#24120e","#2a1a14",H*.72);const fy=H*.72;
  const fg=g.createRadialGradient(W*.85,fy-40,4,W*.85,fy-40,W*.5);fg.addColorStop(0,`rgb(255 120 30/${.55+.1*Math.sin(now/120)})`);fg.addColorStop(1,"rgb(0 0 0/0)");g.fillStyle=fg;g.fillRect(0,0,W,H);
  g.fillStyle="#3a3a40";g.fillRect(W*.78,fy-90,W*.22,90);g.fillStyle="#ff8a2a";g.fillRect(W*.8,fy-60,W*.18,24);
  const ax=W*.55;g.fillStyle="#4a4a52";g.beginPath();g.moveTo(ax-46,fy-40);g.lineTo(ax+46,fy-40);g.lineTo(ax+30,fy-26);g.lineTo(ax-30,fy-26);g.fill();g.fillRect(ax-14,fy-26,28,26);
  st.heat=Math.max(.2,st.heat-dt*.08);g.fillStyle=`rgb(255 ${80+st.heat*150|0} ${st.heat*60|0})`;g.fillRect(ax-26,fy-46,52,6);
  st.ph+=dt*1.8;const p=st.ph%1,arm=p<.75?-1.9+p/.75*.3:-1.6+((p-.75)/.25)*1.7;
  if(p>.97&&!st.hit){st.hit=true;burst(st,ax,fy-46,16,"#ffc04a",200,.5);st.heat=Math.min(1,st.heat+.1)}if(p<.5)st.hit=false;
  parts(g,st,dt,500);grunt(g,W*.28,fy,arm,g=>{g.fillStyle="#5b3d22";g.fillRect(-2,-4,22,5);g.fillStyle="#9aa3a8";g.fillRect(16,-10,10,16)});
  tick(st,dt,5,()=>{st.heat=1;skillUp(st,"",ax,fy-90,["Copper Bracers","Rough Sharpening Stone","Copper Mace","Slightly Bent Sword","Iron Buckle"])});
  popups(g,st,dt);hud(g,W,H*.8,`Blacksmithing ${st.sk}/300`)},
 ench(g,W,H,dt,now){const st=SST.ench||(SST.ench={pops:[],sk:90+Math.floor(Math.random()*120)});
  sky(g,W,H,["#0e0a1e","#22163a","#160e24"]);const fy=H*.72;g.fillStyle="#1a1226";g.fillRect(0,fy,W,H-fy);
  const cx=W*.55,cy=fy+8;g.save();g.translate(cx,cy);g.scale(1,.35);g.rotate(now/2000);g.strokeStyle="rgb(190 120 255/.8)";g.lineWidth=3;
  g.beginPath();g.arc(0,0,70,0,7);g.stroke();g.beginPath();g.arc(0,0,52,0,7);g.stroke();for(let i=0;i<6;i++){const a=i*1.047;g.beginPath();g.moveTo(Math.cos(a)*70,Math.sin(a)*70);g.lineTo(Math.cos(a+2.09)*70,Math.sin(a+2.09)*70);g.stroke()}g.restore();
  const iy=fy-70+Math.sin(now/500)*8;g.save();g.translate(cx,iy);g.rotate(Math.sin(now/800)*.2);g.shadowColor="#c06bff";g.shadowBlur=20;g.fillStyle="#9aa3a8";g.fillRect(-4,-40,8,60);g.fillStyle="#5b3d22";g.fillRect(-14,18,28,6);g.restore();g.shadowBlur=0;
  if(Math.random()<dt*30){const a=Math.random()*6.28;(st.p=st.p||[]).push({x:cx+Math.cos(a)*70,y:cy+Math.sin(a)*24,vx:-Math.cos(a)*30,vy:-60-Math.random()*40,t:1.4,l:1.4,c:Math.random()<.5?"#c06bff":"#7fd6ff",s:2})}
  parts(g,st,dt);grunt(g,W*.22,fy,-.6+Math.sin(now/250)*.3,g=>{g.strokeStyle="#c9932d";g.lineWidth=3;g.beginPath();g.moveTo(0,0);g.lineTo(18,-8);g.stroke();g.fillStyle="#c06bff";g.beginPath();g.arc(19,-9,4,0,7);g.fill()});
  tick(st,dt,3.6,()=>{burst(st,cx,iy,24,"#e0b0ff",160);skillUp(st,"",cx,iy-50,["Enchant: +1 Stamina","Enchant: Minor Sparkle","Strange Dust","Enchant: Lesser Vibes"],"rgb(220 180 255/A)")});
  popups(g,st,dt);hud(g,W,H*.8,`Enchanting ${st.sk}/300`)},
 eng(g,W,H,dt,now){const st=SST.eng||(SST.eng={pops:[],sk:80+Math.floor(Math.random()*140),fuse:3,boom:0});
  room(g,W,H,"#2a2420","#3a2e22",H*.7);const fy=H*.7;g.fillStyle="#5b3d22";g.fillRect(W*.34,fy-50,W*.6,10);
  const gear=(x,y,r,a,c)=>{g.save();g.translate(x,y);g.rotate(a);g.fillStyle=c;for(let i=0;i<8;i++){g.rotate(.785);g.fillRect(-4,-r-6,8,8)}g.beginPath();g.arc(0,0,r,0,7);g.fill();g.fillStyle="#2a2420";g.beginPath();g.arc(0,0,r*.35,0,7);g.fill();g.restore()};
  gear(W*.7,fy-120,26,now/500,"#9a8a6a");gear(W*.7+38,fy-96,16,-now/320,"#c9a66b");gear(W*.86,fy-140,18,now/400,"#7a7a80");
  const bx=W*.56,by=fy-64;st.fuse-=dt;
  if(st.boom>0){st.boom-=dt;g.fillStyle=`rgb(255 200 80/${st.boom})`;g.beginPath();g.arc(bx,by,60*(1.2-st.boom),0,7);g.fill();g.fillStyle=`rgb(80 70 60/${st.boom})`;g.beginPath();g.arc(bx-20,by-20,40*(1.3-st.boom),0,7);g.fill()}
  else{g.fillStyle="#3a3a40";g.beginPath();g.arc(bx,by,14,0,7);g.fill();g.strokeStyle="#c9a66b";g.lineWidth=2;g.beginPath();g.moveTo(bx,by-14);g.quadraticCurveTo(bx+6,by-24,bx+12,by-26);g.stroke();
    if(Math.random()<dt*30)(st.p=st.p||[]).push({x:bx+12,y:by-26,vx:(Math.random()-.5)*60,vy:-Math.random()*60,t:.3,l:.3,c:"#ffd25a",s:1.5})}
  if(st.fuse<=0){st.fuse=4+Math.random()*2;st.boom=1;burst(st,bx,by,30,"#ffb35c",220,.7);st.pops.push({s:pick(["Oops.","It works!*","+1 Rough Dynamite","+1 Copper Tube","Eyebrows: gone"]),x:bx,y:by-60,t:1.6,c:"rgb(255 230 160/A)"});st.sk=Math.min(300,st.sk+1)}
  parts(g,st,dt,200);grunt(g,W*.2,fy,-.2+Math.sin(now/120)*.2,g=>{g.fillStyle="#9aa3a8";g.fillRect(0,-3,16,6);g.fillRect(14,-7,4,14)});
  popups(g,st,dt);hud(g,W,H*.76,`Engineering ${st.sk}/300`)},
 herb(g,W,H,dt,now){const st=SST.herb||(SST.herb={pops:[],sk:110+Math.floor(Math.random()*100),grow:0,d:0});
  sky(g,W,H,["#5a9ad0","#b8d8e0","#e8e0c0"]);const fy=H*.72;
  g.fillStyle="#7a9a5a";g.beginPath();g.moveTo(0,fy-40);for(let x=0;x<=W;x+=30)g.lineTo(x,fy-40-14*Math.sin(x/70));g.lineTo(W,fy);g.lineTo(0,fy);g.fill();
  g.fillStyle="#5e8a3a";g.fillRect(0,fy,W,H-fy);
  for(let i=0;i<18;i++){const x=(i*53)%W,sw=Math.sin(now/600+i)*3;g.strokeStyle="#3f6a24";g.lineWidth=2;g.beginPath();g.moveTo(x,fy+20+(i%3)*14);g.lineTo(x+sw,fy+6+(i%3)*14);g.stroke()}
  const px=W*.52;st.grow=Math.min(1,st.grow+dt*.5);const s=st.grow;g.strokeStyle="#3f8a2a";g.lineWidth=3;g.beginPath();g.moveTo(px,fy+4);g.lineTo(px+Math.sin(now/400)*3,fy-30*s);g.stroke();
  g.fillStyle="#4f9a3a";g.beginPath();g.ellipse(px-8,fy-12*s,8*s,4*s,-.5,0,7);g.ellipse(px+8,fy-16*s,8*s,4*s,.5,0,7);g.fill();
  if(s>.6){g.fillStyle=["#ffd25a","#f06a8a","#a8d0ff"][Math.floor(now/4000)%3];for(let i=0;i<5;i++){const a=i*1.256+now/1000;g.beginPath();g.arc(px+Math.cos(a)*6*s,fy-32*s+Math.sin(a)*6*s,4*s,0,7);g.fill()}}
  parts(g,st,dt,100);grunt(g,W*.34,fy+6,.5+Math.sin(now/300)*.2,null,true);
  tick(st,dt,3,()=>{st.grow=0;burst(st,px,fy-30,12,"#ffe27a",90);skillUp(st,"",px,fy-70,["Sunpetal","Dustleaf","Bitterroot","Mystery Weed","Barrens Thistle"],"rgb(220 255 180/A)")});
  popups(g,st,dt);hud(g,W,H*.8,`Herbalism ${st.sk}/300`)},
 leather(g,W,H,dt,now){const st=SST.leather||(SST.leather={pops:[],sk:90+Math.floor(Math.random()*120)});
  sky(g,W,H,["#d98a4a","#e8b070","#f0d0a0"]);const fy=H*.72;g.fillStyle="#9a6a3a";g.fillRect(0,fy,W,H-fy);
  g.fillStyle="#7a4a2a";g.beginPath();g.moveTo(W*.02,fy);g.lineTo(W*.12,fy-90);g.lineTo(W*.22,fy);g.fill();
  const rx=W*.5,ry=fy-110;g.strokeStyle="#5b3d22";g.lineWidth=6;g.strokeRect(rx,ry,W*.36,100);g.beginPath();g.moveTo(rx+10,fy);g.lineTo(rx+10,ry);g.moveTo(rx+W*.36-10,fy);g.lineTo(rx+W*.36-10,ry);g.stroke();
  g.fillStyle="#b07a4a";g.beginPath();g.moveTo(rx+16,ry+10);g.quadraticCurveTo(rx+W*.18,ry-4,rx+W*.36-16,ry+10);g.quadraticCurveTo(rx+W*.36+4,ry+50,rx+W*.36-16,ry+90);g.quadraticCurveTo(rx+W*.18,ry+104,rx+16,ry+90);g.quadraticCurveTo(rx-4,ry+50,rx+16,ry+10);g.fill();
  g.strokeStyle="#8a5a32";g.lineWidth=1;for(let i=0;i<6;i++){g.beginPath();g.moveTo(rx+24,ry+18+i*14);g.lineTo(rx+W*.36-24,ry+18+i*14);g.stroke()}
  const sx=rx+W*.18+Math.sin(now/220)*W*.12;g.fillStyle="#d9c9a0";g.fillRect(sx-12,ry+40,24,5);
  if(Math.random()<dt*10)(st.p=st.p||[]).push({x:sx,y:ry+46,vx:(Math.random()-.5)*30,vy:20,t:.8,l:.8,c:"#8a5a32",s:1.5});
  parts(g,st,dt,200);grunt(g,W*.3,fy,-.3+Math.sin(now/220)*.35,g=>{g.fillStyle="#d9c9a0";g.fillRect(0,-3,14,5)});
  tick(st,dt,3.8,()=>skillUp(st,"",rx+W*.18,ry-10,["Leather Belt","Light Leather Pants","Handstitched Gloves","Cured Hide","Suspiciously Fancy Boots"]));
  popups(g,st,dt);hud(g,W,H*.8,`Leatherworking ${st.sk}/300`)},
 skin(g,W,H,dt,now){const st=SST.skin||(SST.skin={pops:[],sk:100+Math.floor(Math.random()*110),n:0});
  sky(g,W,H,["#c84a2a","#e08a4a","#f0b870"]);const fy=H*.72;g.fillStyle="#8a3a20";g.fillRect(0,fy,W,H-fy);
  g.fillStyle="#6a2a18";for(let i=0;i<4;i++){g.beginPath();g.moveTo(i*W*.3,fy);g.lineTo(i*W*.3+30,fy-50-i*8);g.lineTo(i*W*.3+80,fy);g.fill()}
  const bx=W*.58,by=fy-14;g.save();g.translate(bx,by);g.rotate(.08);g.fillStyle="#6a4a3a";g.beginPath();g.ellipse(0,0,46,20,0,0,7);g.fill();g.beginPath();g.ellipse(44,-4,16,13,0,0,7);g.fill();
  g.fillStyle="#f3e7c8";g.beginPath();g.moveTo(54,2);g.lineTo(60,-8);g.lineTo(58,4);g.fill();g.strokeStyle="#1a1110";g.lineWidth=2;g.beginPath();g.moveTo(44,-10);g.lineTo(50,-4);g.moveTo(50,-10);g.lineTo(44,-4);g.stroke();
  g.fillStyle="#3a2a20";for(let i=0;i<4;i++)g.fillRect(-30+i*18,14,6,10);g.restore();
  parts(g,st,dt,300);grunt(g,W*.34,fy+6,.2+Math.sin(now/160)*.4,g=>{g.fillStyle="#9aa3a8";g.beginPath();g.moveTo(0,-3);g.lineTo(16,0);g.lineTo(0,3);g.fill()},true);
  tick(st,dt,.6,()=>{(st.p=st.p||[]).push({x:bx-10,y:by-10,vx:(Math.random()-.3)*100,vy:-120,t:.8,l:.8,c:"#b07a4a",s:3});st.n++;
    if(st.n%5===0)skillUp(st,"",bx,by-50,["Light Leather","Ruined Leather Scraps","Light Hide","Boar Hide (very sad)"])});
  popups(g,st,dt);hud(g,W,H*.8,`Skinning ${st.sk}/300`)},
 tailor(g,W,H,dt,now){const st=SST.tailor||(SST.tailor={pops:[],sk:100+Math.floor(Math.random()*110),roll:0});
  room(g,W,H,"#3a2230","#3a2a22",H*.72);const fy=H*.72;
  const wx=W*.72,wy=fy-70;g.save();g.translate(wx,wy);g.rotate(now/300);g.strokeStyle="#8a6a48";g.lineWidth=3;g.beginPath();g.arc(0,0,40,0,7);g.stroke();for(let i=0;i<8;i++){g.rotate(.785);g.beginPath();g.moveTo(0,0);g.lineTo(0,40);g.stroke()}g.restore();
  g.fillStyle="#5b3d22";g.fillRect(wx-4,wy,8,70);g.fillRect(wx-30,fy-6,60,6);
  st.roll+=dt*30;const cx=W*.32,cw=W*.34;g.save();g.beginPath();g.rect(cx,fy-58,cw,30);g.clip();
  for(let i=-1;i<12;i++){g.fillStyle=i%2?"#a83a4a":"#e8dcc0";g.fillRect(cx+wrap(i*14+st.roll,cw+28)-14,fy-58,14,30)}g.restore();
  g.fillStyle="#5b3d22";g.fillRect(cx-6,fy-62,8,38);
  const ny=fy-62+Math.abs(Math.sin(now/90))*14;g.fillStyle="#cfc6b8";g.fillRect(cx+cw*.5,ny-20,2,20);
  parts(g,st,dt);grunt(g,W*.2,fy,-.2+Math.sin(now/90)*.15,null);
  tick(st,dt,3.4,()=>{burst(st,cx+cw*.5,fy-60,10,"#f0c8d8",80);skillUp(st,"",cx+cw*.5,fy-90,["Linen Shirt","Brown Linen Robe","Wool Bag","Fancy Hat (questionable)","Red Woolen Boots"])});
  popups(g,st,dt);hud(g,W,H*.78,`Tailoring ${st.sk}/300`)},
 aid(g,W,H,dt,now){const st=SST.aid||(SST.aid={pops:[],sk:80+Math.floor(Math.random()*140),wrap:0});
  sky(g,W,H,["#6a2a2a","#a84a3a","#d88a5a"]);const fy=H*.72;g.fillStyle="#6a3a22";g.fillRect(0,fy,W,H-fy);
  g.fillStyle="#e8dcc0";g.beginPath();g.moveTo(W*.62,fy);g.lineTo(W*.8,fy-90);g.lineTo(W*.98,fy);g.fill();g.fillStyle="#c82a2a";g.fillRect(W*.78,fy-60,8,24);g.fillRect(W*.76-2,fy-52,28,8);
  // a grunt lying down, being patched up
  const lx=W*.48,ly=fy-10;g.fillStyle="#3f6a24";g.beginPath();g.ellipse(lx,ly,40,12,0,0,7);g.fill();g.beginPath();g.arc(lx+46,ly-4,10,0,7);g.fill();g.fillStyle="#2b3d1a";g.fillRect(lx-70,ly-4,32,8);
  st.wrap=Math.min(1,st.wrap+dt*.35);g.fillStyle="#f3efe6";for(let i=0;i<Math.floor(st.wrap*6);i++)g.fillRect(lx-30+i*10,ly-12,7,24);
  if(Math.random()<dt*3)(st.p=st.p||[]).push({x:lx+(Math.random()-.5)*60,y:ly-20,vx:0,vy:-30,t:1.4,l:1.4,c:"#ff6a7a",s:4});
  parts(g,st,dt);grunt(g,W*.22,fy+6,.6+Math.sin(now/180)*.25,g=>{g.fillStyle="#f3efe6";g.fillRect(-2,-5,12,10)},true);
  tick(st,dt,3.2,()=>{st.wrap=0;skillUp(st,"",lx,ly-50,["Linen Bandage","Wool Bandage","+50 HP","Anti-Venom","Moral Support"],"rgb(255 200 200/A)")});
  popups(g,st,dt);hud(g,W,H*.8,`First Aid ${st.sk}/300`)}
};
Object.assign(SCENES,PROF_SCENES);SC_LIST.push(...Object.keys(PROF_SCENES));
// Every profession has its own little track.
const glide=(t,f0,f1,dur,type,vol)=>{const o=mTone(t,f0,dur,type,vol);o.frequency.exponentialRampToValueAtTime(f1,t+dur*.8);return o};
const clang=(t,v)=>{mTone(t,880,.5,"square",.025*v);mTone(t,880*2.76,.35,"sine",.04*v);mTone(t,880*5.4,.2,"sine",.02*v);mNoiseHit(t,.05,.12*v,3000)};
Object.assign(SONGS,{
 alch:{name:"Bubble Trap (Potion Remix)",bpm:96,len:16,root:146.8,sc:[0,2,3,5,7,9,10],
  step(i,t,b){const n=(d,o)=>mHz(this.root,this.sc,d,o);if(i===0||i===10)kick(t,.6);if(i===4||i===12)snare(t,.25);if(i%2)hat(t,.05);
   if(i%4===0)mTone(t,n([0,2,4,3][(b+i/4)%4],-1),.35,"triangle",.08);if((i*5+b)%3===0){const f=n((i+b*2)%7,1);glide(t,f,f*1.6,.12,"sine",.05)}}},
 smith:{name:"Anvil Drill",bpm:92,len:16,root:87.3,sc:[0,1,3,5,7,8],
  step(i,t,b){const n=(d,o)=>mHz(this.root,this.sc,d,o);if(i===0||i===7||i===10)kick(t,1);if(i===4||i===12)snare(t,.5);
   if([0,3,6,12].includes(i))clang(t,i===0?1:.7);if(i%4===0)mTone(t,n([0,0,1,-1][(b+i/4)%4],-1),.4,"sawtooth",.08)}},
 ench:{name:"Arcane Ambient (Sleep Edition)",bpm:80,len:16,root:164.8,sc:[0,2,4,6,8,10],
  step(i,t,b){const n=(d,o)=>mHz(this.root,this.sc,d,o);if(i===0)[0,2,4].forEach(d=>mTone(t,n(d+(b%2),0),3.2,"sine",.035,1));
   const up=[0,1,2,3,4,5,6,7,8,7,6,5,4,3,2,1][i];mTone(t,n(up+(b%3),1),.4,"sine",.03,.01);if(i===8&&b%2)mNoiseHit(t,1.2,.03,6000)}},
 eng:{name:"Boom Boom Bass (Goblin Approved)",bpm:150,len:16,root:123.5,sc:[0,2,4,7,9],
  step(i,t,b){const n=(d,o)=>mHz(this.root,this.sc,d,o);if(i%4===0)kick(t,.8);if(i%8===4)snare(t,.35);if(i%2)mTone(t,2400,.02,"square",.02);
   mTone(t,n([4,4,6,4,7,6,4,2][(i+b)%8],1),.08,"square",.03);if(i%4===2)mTone(t,n(0,-1),.12,"square",.05);if(i===15&&b%4===3){kick(t,1.4);mNoiseHit(t,.6,.25,200)}}},
 herb:{name:"Peaceful Plains Lo-fi",bpm:92,len:16,root:130.8,sc:[0,2,4,7,9],
  step(i,t,b){const n=(d,o)=>mHz(this.root,this.sc,d,o);if(i===0||i===8)kick(t,.4);if(i===4||i===12)snare(t,.12);
   mTone(t,n([0,2,4,2,5,4,2,4][(i+b*2)%8],i%4===0?0:1),.45,"triangle",.035,.004);
   if(Math.random()<.08){const f=2200+Math.random()*900;glide(t,f,f*1.3,.08,"sine",.02);glide(t+.1,f,f*1.25,.07,"sine",.018)}}},
 leather:{name:"Tanning Rack Folk",bpm:120,len:12,root:130.8,sc:[0,2,3,5,7,8,10],
  step(i,t,b){const n=(d,o)=>mHz(this.root,this.sc,d,o);if(i%6===0)kick(t,.7);if(i%6===3)mTone(t,200,.1,"triangle",.1);if(i%3===1)mNoiseHit(t,.03,.05,4000);
   if(i%2===0){const o=mTone(t,n([4,3,2,3,4,0][i/2]+(b%2?1:0),1),.28,"sawtooth",.03,.03);o.frequency.linearRampToValueAtTime(o.frequency.value*1.006,t+.25)}
   if(i===0)mTone(t,n(0,-1),1.4,"sawtooth",.04,.1)}},
 skin:{name:"Skinning Phonk",bpm:130,len:16,root:103.8,sc:[0,1,3,5,7,8],
  step(i,t,b){const n=(d,o)=>mHz(this.root,this.sc,d,o);if(i===0||i===10)kick(t,1);if(i===4||i===12)snare(t,.5);if(i%2===0)hat(t,.08);
   if([0,3,6,8,11,14].includes(i)){mTone(t,540,.12,"square",.03);mTone(t,800,.12,"square",.02)}
   if(i===0||i===8){const f=n([0,0,3,1][b%4],-1);glide(t,f*1.5,f,.5,"sine",.16)}}},
 tailor:{name:"Spinning Wheel Waltz",bpm:144,len:12,root:146.8,sc:[0,2,4,5,7,9,11],
  step(i,t,b){const n=(d,o)=>mHz(this.root,this.sc,d,o);const r=[0,3,4,0][b%4];if(i%6===0)mTone(t,n(r,-1),.5,"triangle",.08);if(i%6===2||i%6===4)[r+2,r+4].forEach(d=>mTone(t,n(d),.2,"triangle",.025));
   if(i%2===0)mTone(t,n([4,7,9,7,4,2][i/2]+r,2),.6,"sine",.04,.002);if(i%2)mNoiseHit(t,.02,.02,6000)}},
 aid:{name:"Bandage Beats to Heal To",bpm:78,len:16,root:116.5,sc:[0,2,4,5,7,9,11],
  step(i,t,b){const n=(d,o)=>mHz(this.root,this.sc,d,o);if(i===0||i===2)kick(t,i?.35:.5);if(i===8)snare(t,.15);if(i%2)hat(t,.04);
   const ch=[[0,2,4,6],[3,5,7,9],[1,3,5,7],[4,6,8,10]][b%4];if(i===0||i===10)ch.forEach(d=>mTone(t,n(d),1.2,"triangle",.025,.01));
   if(i%4===2&&b%2)mTone(t,n(ch[3],1),.5,"sine",.04)}}});
// ---------- the three Horde capitals, each with its own scene and its own track (all drawn and played here) ----------
const CITY_SCENES={
 // Orgrimmar: red canyon at dusk, spiked huts, braziers, a grunt on patrol.
 org(g,W,H,dt,now){const st=SST.org||(SST.org={x:-40,dir:1,em:[]});
  sky(g,W,H,["#3a0e0a","#a8341c","#e8823a"]);const fy=H*.66;
  g.fillStyle="#5a1a12";g.beginPath();g.moveTo(0,0);g.lineTo(W*.22,0);g.lineTo(W*.14,fy*.4);g.lineTo(W*.2,fy);g.lineTo(0,fy);g.fill();
  g.beginPath();g.moveTo(W,0);g.lineTo(W*.8,0);g.lineTo(W*.88,fy*.5);g.lineTo(W*.78,fy);g.lineTo(W,fy);g.fill();
  g.fillStyle="#7a2a18";g.fillRect(0,fy,W,H-fy);g.fillStyle="#6a2414";for(let i=0;i<8;i++)g.fillRect((i*67)%W,fy+12+i%3*22,40,4);
  const hut=(x,sz)=>{g.fillStyle="#8a5a2a";g.beginPath();g.ellipse(x,fy,34*sz,30*sz,0,Math.PI,0);g.fill();g.fillStyle="#5a3a1a";g.fillRect(x-8*sz,fy-18*sz,16*sz,18*sz);
   g.fillStyle="#efe2c4";for(let k=-2;k<=2;k++){g.save();g.translate(x+k*13*sz,fy-26*sz+Math.abs(k)*6*sz);g.rotate(k*.35);g.beginPath();g.moveTo(-3*sz,0);g.lineTo(0,-22*sz);g.lineTo(3*sz,0);g.fill();g.restore()}};
  hut(W*.3,1.7);hut(W*.75,1.3);
  const flag=(x)=>{g.fillStyle="#3a2a1a";g.fillRect(x,fy-110,4,110);const w=Math.sin(now/260+x)*6;g.fillStyle="#b01818";g.beginPath();g.moveTo(x+4,fy-108);g.lineTo(x+36+w,fy-100);g.lineTo(x+30+w,fy-80);g.lineTo(x+4,fy-74);g.fill();g.fillStyle="#1a0a08";g.fillRect(x+12,fy-98,10,12)};
  flag(W*.5);flag(W*.12);
  for(const bx of [W*.42,W*.62]){g.fillStyle="#2a2a2a";g.fillRect(bx-8,fy-26,16,26);const fl=8+Math.random()*6;g.fillStyle="#ffb03a";g.beginPath();g.moveTo(bx-9,fy-26);g.quadraticCurveTo(bx,fy-26-fl*2,bx+9,fy-26);g.fill();
   if(Math.random()<dt*8)st.em.push({x:bx,y:fy-40,vx:(Math.random()-.5)*20,vy:-30-Math.random()*30,t:2})}
  st.em=st.em.filter(e=>(e.t-=dt)>0);for(const e of st.em){e.x+=e.vx*dt;e.y+=e.vy*dt;g.fillStyle=`rgb(255 170 60/${Math.min(1,e.t)})`;g.fillRect(e.x,e.y,2,2)}
  st.x+=st.dir*dt*50;if(st.x>W+40)st.dir=-1;if(st.x<-40)st.dir=1;
  g.save();g.translate(st.x,0);if(st.dir<0){g.scale(-1,1)}grunt(g,0,fy+30,-.2+Math.sin(now/200)*.15,g=>{g.fillStyle="#5b3d22";g.fillRect(0,-2,34,4);g.fillStyle="#9aa3a8";g.beginPath();g.moveTo(30,-10);g.lineTo(42,0);g.lineTo(30,10);g.fill()});g.restore();
  hud(g,W,H*.78,"Orgrimmar · Valley of Strength")},
 // Thunder Bluff: mesas above the clouds at sunset, tents, totems, rope bridges, a lift going up and down.
 tb(g,W,H,dt,now){const st=SST.tb||(SST.tb={cl:Array.from({length:8},()=>({x:Math.random()*W*2,y:.62+Math.random()*.2,s:.6+Math.random()}))});
  sky(g,W,H,["#2a3a7a","#c86a5a","#f3b86a"]);g.fillStyle="rgb(255 240 200/.9)";g.beginPath();g.arc(W*.7,H*.42,26,0,7);g.fill();
  const mesa=(x,w,top)=>{g.fillStyle="#8a4a2a";g.beginPath();g.moveTo(x-w*.4,H);g.lineTo(x-w*.5,top+12);g.lineTo(x-w*.45,top);g.lineTo(x+w*.45,top);g.lineTo(x+w*.5,top+12);g.lineTo(x+w*.4,H);g.fill();
   g.fillStyle="#6a3a20";for(let y=top+30;y<H;y+=26)g.fillRect(x-w*.42,y,w*.84,3);g.fillStyle="#7a8a3a";g.fillRect(x-w*.45,top-3,w*.9,4)};
  const tent=(x,y,sz,c)=>{g.fillStyle=c;g.beginPath();g.moveTo(x-16*sz,y);g.lineTo(x,y-34*sz);g.lineTo(x+16*sz,y);g.fill();g.strokeStyle="#4a2a14";g.lineWidth=2;g.beginPath();g.moveTo(x-4*sz,y-40*sz);g.lineTo(x+4*sz,y-28*sz);g.moveTo(x+4*sz,y-40*sz);g.lineTo(x-4*sz,y-28*sz);g.stroke()};
  const totem=(x,y)=>{["#c84a2a","#3a7a8a","#d9a83a"].forEach((c,i)=>{g.fillStyle=c;g.fillRect(x-6,y-14*(i+1),12,14)});g.fillStyle="#efe2c4";g.fillRect(x-14,y-40,28,4)};
  const A=[W*.18,W*.3,H*.5],B=[W*.62,W*.36,H*.4],C=[W*1.02,W*.3,H*.56];
  g.strokeStyle="#4a2a14";g.lineWidth=2;g.beginPath();g.moveTo(A[0]+A[1]*.45,A[2]+2);g.quadraticCurveTo((A[0]+B[0])/2,A[2]+30,B[0]-B[1]*.45,B[2]+2);g.moveTo(B[0]+B[1]*.45,B[2]+2);g.quadraticCurveTo((B[0]+C[0])/2,B[2]+40,C[0]-C[1]*.45,C[2]+2);g.stroke();
  for(const m of [A,B,C])mesa(...m);
  tent(A[0]-10,A[2],1,"#e8d8b0");tent(B[0]-30,B[2],1.2,"#d8b880");tent(B[0]+26,B[2],.9,"#e8d8b0");totem(A[0]+30,A[2]);totem(B[0]+4,B[2]);
  const ly=B[2]+60+(Math.sin(now/1600)*.5+.5)*(H*.32);g.strokeStyle="#4a2a14";g.lineWidth=1.5;g.beginPath();g.moveTo(B[0]-B[1]*.5+6,B[2]);g.lineTo(B[0]-B[1]*.5+6,ly);g.stroke();g.fillStyle="#6a4020";g.fillRect(B[0]-B[1]*.5-4,ly,20,12);
  for(const c of st.cl){c.x-=dt*12*c.s;if(c.x<-160)c.x+=W+320;g.fillStyle="rgb(255 236 220/.8)";g.beginPath();g.ellipse(c.x,H*c.y+40,70*c.s,16*c.s,0,0,7);g.ellipse(c.x+40*c.s,H*c.y+30,40*c.s,16*c.s,0,0,7);g.fill()}
  const ex=wrap(now/30,W+200)-100,ey=H*.22+Math.sin(now/700)*10;g.fillStyle="#2a1a10";g.beginPath();g.moveTo(ex-16,ey);g.lineTo(ex,ey-8+Math.sin(now/120)*8);g.lineTo(ex+16,ey);g.lineTo(ex,ey+3);g.fill();
  hud(g,W,H*.78,"Thunder Bluff · Elder Rise")},
 // Undercity: down in the canals, green sludge, stone arches, hanging chains, floating motes and a bat.
 uc(g,W,H,dt,now){const st=SST.uc||(SST.uc={m:Array.from({length:26},()=>({x:Math.random()*W,y:Math.random()*H,v:6+Math.random()*14,p:Math.random()*6}))});
  sky(g,W,H,["#0a0e0c","#18221c","#0e1410"]);
  g.fillStyle="#202a24";for(let i=-1;i<4;i++){const x=i*W*.36+W*.06;g.fillRect(x,0,22,H*.72);g.beginPath();g.arc(x+W*.18+11,H*.3,W*.18,Math.PI,0);g.lineTo(x+W*.36+11,H*.3);g.lineTo(x+W*.36+11,0);g.lineTo(x,0);g.fill()}
  g.fillStyle="rgb(0 0 0/.25)";for(let y=12;y<H*.72;y+=26)for(let x=(y/26%2)*20;x<W;x+=40)g.fillRect(x,y,38,2);
  g.strokeStyle="#3a3a36";g.lineWidth=2;for(const cx of [W*.24,W*.6,W*.84]){const sw=Math.sin(now/900+cx)*6;g.beginPath();g.moveTo(cx,0);g.lineTo(cx+sw,H*.26);g.stroke();g.fillStyle="#3a3a36";g.fillRect(cx+sw-5,H*.26,10,8)}
  const fy=H*.72;g.fillStyle="#2a2e28";g.fillRect(0,fy-10,W,10);
  const gr=g.createLinearGradient(0,fy,0,H);gr.addColorStop(0,"#5ad04a");gr.addColorStop(1,"#1a4a18");g.fillStyle=gr;g.fillRect(0,fy,W,H-fy);
  g.fillStyle="rgb(200 255 150/.35)";for(let i=0;i<12;i++){const x=wrap(i*70+now/40,W+60)-30;g.fillRect(x,fy+10+(i%4)*18,30,2)}
  for(let i=0;i<3;i++){const t=(now/1000+i*1.3)%4,x=W*(.2+i*.3);if(t<1){g.strokeStyle=`rgb(180 255 140/${1-t})`;g.lineWidth=1.5;g.beginPath();g.ellipse(x,fy+30,6+t*16,2+t*4,0,0,7);g.stroke()}}
  const glow=g.createLinearGradient(0,fy-120,0,fy);glow.addColorStop(0,"rgb(90 208 74/0)");glow.addColorStop(1,"rgb(90 208 74/.18)");g.fillStyle=glow;g.fillRect(0,fy-120,W,120);
  for(const m of st.m){m.y-=m.v*dt;if(m.y<-5){m.y=H;m.x=Math.random()*W}g.fillStyle=`rgb(150 255 120/${.3+.3*Math.sin(now/400+m.p)})`;g.fillRect(m.x+Math.sin(now/600+m.p)*6,m.y,2,2)}
  const bx=wrap(now/12,W+120)-60,by=H*.2+Math.sin(now/200)*16,f=Math.sin(now/60)*8;g.fillStyle="#0a0a0a";g.beginPath();g.moveTo(bx-14,by-f);g.lineTo(bx-4,by);g.lineTo(bx,by-3);g.lineTo(bx+4,by);g.lineTo(bx+14,by-f);g.lineTo(bx,by+5);g.fill();
  hud(g,W,H*.78,"Undercity · The Canals")}};
Object.assign(SCENES,CITY_SCENES);SC_LIST.push(...Object.keys(CITY_SCENES));
Object.assign(SONGS,{
 org:{name:"Orgrimmar War Drill (Valley of Strength mix)",bpm:118,len:16,root:98,sc:[0,3,5,7,10],
  step(i,t,b){const n=(d,o)=>mHz(this.root,this.sc,d,o);if([0,3,6,8,11,14].includes(i))kick(t,i%8===0?1:.6);if(i===4||i===12)snare(t,.55);if(i%2===1)hat(t,.07);
   if(i%8===0)[0,2,4].forEach(d=>mTone(t,n(d+(b%4===3?1:0),-1),.5,"sawtooth",.05,.02));if(i%2===0)mTone(t,n([0,0,1,0,2,1,0,-1][(i/2)%8],-1),.12,"square",.04);
   if(i===0&&b%2)mTone(t,n(4,0),1.2,"sawtooth",.04,.15)}},
 tb:{name:"Thunder Bluff Sunset Flute (1 hour loop)",bpm:84,len:12,root:146.8,sc:[0,2,4,7,9],
  step(i,t,b){const n=(d,o)=>mHz(this.root,this.sc,d,o);if(i===0||i===6)kick(t,i?.35:.55);if(i%3===0)mNoiseHit(t,.05,.06,4000);
   if(i===0){mTone(t,n(0,-1),3.4,"triangle",.05,.6);mTone(t,n(3,-1),3.4,"triangle",.03,.6)}
   const mel=[[4,null,5,4,2,null],[3,null,2,1,0,null],[2,4,5,null,7,5],[4,null,2,null,0,null]][b%4];
   if(i%2===0){const d=mel[i/2];if(d!=null){const o=mTone(t,n(d,1),.6,"sine",.07,.06);const v=AC.createOscillator(),vg=AC.createGain();v.frequency.value=5.5;vg.gain.value=5;v.connect(vg).connect(o.frequency);v.start(t);v.stop(t+.65);mNoiseHit(t,.08,.02,3000)}}}},
 uc:{name:"Undercity Organ Core (slowed + sewer reverb)",bpm:60,len:16,root:110,sc:[0,1,3,5,7,8,10],
  step(i,t,b){const n=(d,o)=>mHz(this.root,this.sc,d,o);const ch=[[0,2,4],[-2,0,3],[1,3,5],[-1,1,4]][b%4];
   if(i===0){ch.forEach(d=>{mTone(t,n(d),3.8,"square",.018,.4);mTone(t,n(d,-1),3.8,"sawtooth",.018,.4)});mTone(t,n(0,-2),3.8,"triangle",.07,.3)}
   if(i===8&&b%2===1){mTone(t,n(4,1),2.6,"sine",.06);mTone(t,n(4,1)*2.76,1.4,"sine",.02)}
   if(i%4===2)mTone(t,n([4,3,2,1,4,5,3,2][(b*4+(i-2)/4)%8],1),.9,"triangle",.03,.05);
   if(Math.random()<.12)mNoiseHit(t,.03,.05,3000)}}});
// ---------- dungeons: a scene and a track each (all drawn and played here) ----------
// rough cave walls: a jagged ceiling and floor in the given colours
const cave=(g,W,H,rock,seed,top,bot)=>{g.fillStyle=rock;g.beginPath();g.moveTo(0,0);for(let x=0;x<=W;x+=24)g.lineTo(x,H*top+Math.sin(x*.05+seed)*14+Math.sin(x*.13+seed*2)*8);g.lineTo(W,0);g.fill();
  g.beginPath();g.moveTo(0,H);for(let x=0;x<=W;x+=24)g.lineTo(x,H*bot+Math.sin(x*.04+seed*3)*10);g.lineTo(W,H);g.fill()};
const flick=(g,x,y,sz,c)=>{g.fillStyle=c||"#ffb03a";g.beginPath();g.moveTo(x-sz,y);g.quadraticCurveTo(x,y-sz*(2.4+Math.random()),x+sz,y);g.fill()};
const motes=(g,st,dt,W,H,n,col,vy)=>{st.m=st.m||Array.from({length:n},()=>({x:Math.random()*W,y:Math.random()*H,p:Math.random()*6}));
  for(const m of st.m){m.y+=vy*dt*(.6+m.p/10);if(m.y<-4)m.y=H;if(m.y>H+4)m.y=0;g.fillStyle=col(m);g.fillRect(m.x+Math.sin(m.y/30+m.p)*5,m.y,2,2)}};
const DUNGEON_SCENES={
 // Ragefire Chasm: a lava river under Orgrimmar.
 rfc(g,W,H,dt,now){const st=SST.rfc||(SST.rfc={});sky(g,W,H,["#1a0604","#3a0e08","#200806"]);
  const ly=H*.68;const lg=g.createLinearGradient(0,ly,0,H);lg.addColorStop(0,"#ffcf4a");lg.addColorStop(.3,"#ff6a1a");lg.addColorStop(1,"#8a1a08");g.fillStyle=lg;g.fillRect(0,ly,W,H-ly);
  g.fillStyle="rgb(255 240 160/.6)";for(let i=0;i<14;i++){const x=wrap(i*53+now/25,W+60)-30;g.fillRect(x,ly+8+(i%5)*16,22,2)}
  for(let i=0;i<4;i++){const t=(now/700+i*.9)%3;if(t<.6){g.fillStyle="#ffd86a";g.beginPath();g.arc(W*(.15+i*.22),ly+20,4+t*10,Math.PI,0);g.fill()}}
  const glow=g.createLinearGradient(0,ly-160,0,ly);glow.addColorStop(0,"rgb(255 90 20/0)");glow.addColorStop(1,"rgb(255 90 20/.35)");g.fillStyle=glow;g.fillRect(0,ly-160,W,160);
  cave(g,W,H,"#2a0e08",1,.12,.98);g.fillStyle="#3a1408";g.beginPath();g.moveTo(0,ly);g.lineTo(W*.28,ly);g.lineTo(W*.2,ly-30);g.lineTo(0,ly-50);g.fill();
  grunt(g,W*.14,ly-36,-.3+Math.sin(now/250)*.2,g=>{g.fillStyle="#9aa3a8";g.fillRect(0,-3,30,6)});
  motes(g,st,dt,W,H,30,m=>`rgb(255 ${150+m.p*15|0} 60/.8)`,-40);hud(g,W,H*.78,"Ragefire Chasm")},
 // Shadowfang Keep: a castle on a hill under a full moon, in the rain.
 sfk(g,W,H,dt,now){const st=SST.sfk||(SST.sfk={rain:Array.from({length:70},()=>({x:Math.random()*W,y:Math.random()*H}))});
  sky(g,W,H,["#0a0c18","#1c2236","#2a2a3a"]);g.fillStyle="#e8ecd8";g.beginPath();g.arc(W*.7,H*.22,34,0,7);g.fill();g.fillStyle="rgb(232 236 216/.12)";g.beginPath();g.arc(W*.7,H*.22,60,0,7);g.fill();
  const fy=H*.7;g.fillStyle="#1a1e14";g.beginPath();g.moveTo(0,fy+30);g.quadraticCurveTo(W*.5,fy-40,W,fy+10);g.lineTo(W,H);g.lineTo(0,H);g.fill();
  g.fillStyle="#262a30";const tw=(x,w,h)=>{g.fillRect(x,fy-h,w,h);for(let k=0;k<w;k+=10)g.fillRect(x+k,fy-h-8,6,8);g.fillStyle="#ffcf6a";g.fillRect(x+w/2-3,fy-h+20,6,10);g.fillStyle="#262a30"};
  tw(W*.2,40,160);tw(W*.62,34,130);g.fillRect(W*.2,fy-90,W*.48,90);for(let k=0;k<W*.48;k+=14)g.fillRect(W*.2+k,fy-100,8,10);
  g.fillStyle="#262a30";g.beginPath();g.moveTo(W*.2-4,fy-168);g.lineTo(W*.2+20,fy-200);g.lineTo(W*.2+44,fy-168);g.fill();
  const howl=(now/1000)%7;if(howl<2){g.fillStyle="#0e1010";const wx=W*.82,wy=fy-18;g.beginPath();g.ellipse(wx,wy,16,9,0,0,7);g.fill();g.save();g.translate(wx+10,wy-8);g.rotate(-.9);g.fillRect(0,-4,18,8);g.beginPath();g.moveTo(14,-4);g.lineTo(18,-12);g.lineTo(20,-4);g.fill();g.restore();g.fillRect(wx-12,wy,4,14);g.fillRect(wx+8,wy,4,14)}
  g.strokeStyle="rgb(180 190 220/.35)";g.lineWidth=1;g.beginPath();for(const d of st.rain){d.y+=dt*520;d.x-=dt*80;if(d.y>H){d.y=-10;d.x=Math.random()*W*1.2}g.moveTo(d.x,d.y);g.lineTo(d.x-3,d.y+12)}g.stroke();
  if((now/1000)%9<.08){g.fillStyle="rgb(255 255 255/.25)";g.fillRect(0,0,W,H)}hud(g,W,H*.78,"Shadowfang Keep")},
 // Blackfathom Deeps: drowned temple ruins, light from above, bubbles and weed.
 bfd(g,W,H,dt,now){const st=SST.bfd||(SST.bfd={});sky(g,W,H,["#0e3a5a","#0a2440","#06121e"]);
  for(let i=0;i<5;i++){g.fillStyle="rgb(160 220 255/.06)";g.beginPath();const x=W*(.1+i*.2)+Math.sin(now/2000+i)*20;g.moveTo(x-10,0);g.lineTo(x+14,0);g.lineTo(x+60,H*.8);g.lineTo(x+20,H*.8);g.fill()}
  const fy=H*.74;g.fillStyle="#122a2a";g.fillRect(0,fy,W,H-fy);
  g.fillStyle="#2a4a4e";for(const [x,h,broken] of [[.14,.4,0],[.4,.28,1],[.7,.36,0],[.9,.2,1]]){const px=W*x;g.fillRect(px-12,fy-H*h,24,H*h);g.fillRect(px-18,fy-H*h-8,36,8);if(broken){g.fillStyle="#122a2a";g.beginPath();g.moveTo(px-18,fy-H*h-8);g.lineTo(px+4,fy-H*h+10);g.lineTo(px+18,fy-H*h-8);g.fill();g.fillStyle="#2a4a4e"}}
  g.fillRect(W*.1,fy-H*.4-14,W*.36,8);
  for(let i=0;i<9;i++){const x=W*(.05+i*.11);g.strokeStyle="#2a7a4a";g.lineWidth=3;g.beginPath();g.moveTo(x,fy+4);for(let k=1;k<=5;k++)g.lineTo(x+Math.sin(now/600+i+k*.6)*8*k/5,fy-k*12);g.stroke()}
  const fx=wrap(now/18,W+80)-40,fyy=H*.36+Math.sin(now/500)*12;g.fillStyle="#c8a04a";g.beginPath();g.ellipse(fx,fyy,12,5,0,0,7);g.fill();g.beginPath();g.moveTo(fx-10,fyy);g.lineTo(fx-18,fyy-6);g.lineTo(fx-18,fyy+6);g.fill();
  motes(g,st,dt,W,H,26,m=>"rgb(200 240 255/.5)",-50);hud(g,W,H*.8,"Blackfathom Deeps")},
 // The Deadmines: a pirate ship hidden in a cave cove, cannons going off, a mine cart on rails.
 dm(g,W,H,dt,now){const st=SST.dm||(SST.dm={cart:-60,smoke:[]});sky(g,W,H,["#14100c","#2a2016","#1a1410"]);
  const wy=H*.6;g.fillStyle="#1a3a4a";g.fillRect(0,wy,W,H*.14);g.fillStyle="rgb(200 230 255/.25)";for(let i=0;i<10;i++)g.fillRect(wrap(i*60+now/40,W+40)-20,wy+6+(i%3)*10,24,2);
  const sx=W*.55,sy=wy+4+Math.sin(now/900)*3;g.fillStyle="#4a2a16";g.beginPath();g.moveTo(sx-110,sy-30);g.lineTo(sx+120,sy-34);g.lineTo(sx+90,sy+8);g.lineTo(sx-90,sy+8);g.fill();
  g.fillStyle="#2a1a0e";for(let k=-2;k<=2;k++)g.fillRect(sx+k*36-5,sy-22,10,8);g.fillStyle="#3a2414";g.fillRect(sx-30,sy-150,6,120);g.fillRect(sx+40,sy-130,6,100);
  g.fillStyle="#d8ccb0";g.beginPath();g.moveTo(sx-24,sy-140);g.quadraticCurveTo(sx+10,sy-110,sx-24,sy-60);g.fill();g.beginPath();g.moveTo(sx+46,sy-120);g.quadraticCurveTo(sx+76,sy-96,sx+46,sy-50);g.fill();
  g.fillStyle="#b01818";g.fillRect(sx-24,sy-158,22,12);
  if(Math.random()<dt*.8){const k=Math.floor(Math.random()*5)-2;st.smoke.push({x:sx+k*36,y:sy-18,t:1.2,f:1})}
  st.smoke=st.smoke.filter(q=>(q.t-=dt)>0);for(const q of st.smoke){if(q.f){g.fillStyle="#ffd86a";g.beginPath();g.arc(q.x,q.y+12,10,0,7);g.fill();q.f=0}q.y+=dt*10;g.fillStyle=`rgb(200 200 200/${q.t/2})`;g.beginPath();g.arc(q.x,q.y+14,8+(1.2-q.t)*20,0,7);g.fill()}
  cave(g,W,H,"#2a2016",2,.2,1.1);const ry=H*.76;g.fillStyle="#3a2a1a";g.fillRect(0,ry,W,H-ry);g.fillStyle="#6a6a6a";g.fillRect(0,ry+4,W,3);g.fillStyle="#5a3a20";for(let x=0;x<W;x+=26)g.fillRect(x,ry+2,8,10);
  st.cart+=dt*70;if(st.cart>W+60)st.cart=-60;g.fillStyle="#4a4a52";g.fillRect(st.cart-24,ry-24,48,22);g.fillStyle="#c8a04a";g.beginPath();g.arc(st.cart-8,ry-24,8,Math.PI,0);g.arc(st.cart+8,ry-24,7,Math.PI,0);g.fill();g.fillStyle="#1a1a1a";g.beginPath();g.arc(st.cart-14,ry,5,0,7);g.arc(st.cart+14,ry,5,0,7);g.fill();
  for(const lx of [W*.12,W*.88]){g.fillStyle="#2a2a2a";g.fillRect(lx-1,H*.2,2,30);g.fillStyle="#ffcf6a";g.fillRect(lx-5,H*.2+30,10,12)}hud(g,W,H*.83,"The Deadmines")},
 // Wailing Caverns: green cave, ferns, misty pools, the wind howling through.
 wc(g,W,H,dt,now){const st=SST.wc||(SST.wc={});sky(g,W,H,["#14261c","#1e3a26","#10201a"]);
  const py=H*.7;g.fillStyle="#2a6a6a";g.fillRect(0,py,W,H-py);g.fillStyle="rgb(200 255 230/.2)";for(let i=0;i<8;i++)g.fillRect(wrap(i*70-now/60,W+40)-20,py+8+(i%3)*14,30,2);
  cave(g,W,H,"#22301e",3,.18,.98);
  for(let i=0;i<7;i++){const x=W*(.06+i*.15),y=py-4;g.strokeStyle="#4a8a3a";g.lineWidth=2;for(let k=-3;k<=3;k++){g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+k*8,y-30,x+k*14+Math.sin(now/700+i)*4,y-22-Math.abs(k)*-3);g.stroke()}}
  for(let i=0;i<3;i++){const x=wrap(now/(30+i*8)+i*200,W+300)-150;g.fillStyle="rgb(220 255 230/.07)";g.beginPath();g.ellipse(x,H*(.4+i*.1),140,24,0,0,7);g.fill()}
  motes(g,st,dt,W,H,22,m=>`rgb(180 255 160/${.3+.3*Math.sin(now/300+m.p)})`,-12);hud(g,W,H*.8,"Wailing Caverns")},
 // Razorfen Kraul: a maze of giant thorny brambles in the dust.
 rfk(g,W,H,dt,now){const st=SST.rfk||(SST.rfk={});sky(g,W,H,["#c88a4a","#a8683a","#6a4224"]);
  const fy=H*.72;g.fillStyle="#8a6a3a";g.fillRect(0,fy,W,H-fy);
  const vine=(x0,y0,x1,y1,c,w,ph)=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x0,y0);const mx=(x0+x1)/2,my=Math.min(y0,y1)-60+Math.sin(now/1200+ph)*6;g.quadraticCurveTo(mx,my,x1,y1);g.stroke();
   g.fillStyle="#e8d8b0";for(let t=.1;t<1;t+=.12){const x=(1-t)*(1-t)*x0+2*(1-t)*t*mx+t*t*x1,y=(1-t)*(1-t)*y0+2*(1-t)*t*my+t*t*y1;g.beginPath();g.moveTo(x-3,y);g.lineTo(x,y-w-6);g.lineTo(x+3,y);g.fill()}};
  vine(-20,fy,W*.5,fy-H*.32,"#4a3a1a",16,0);vine(W*.4,fy-H*.3,W+20,fy-40,"#5a4a22",14,1);vine(-10,fy-H*.45,W*.7,fy+10,"#3a2e14",10,2);vine(W*.2,fy+20,W*.9,fy-H*.2,"#4a3a1a",12,3);
  g.fillStyle="#6a4a2a";g.beginPath();g.ellipse(W*.7,fy,46,30,0,Math.PI,0);g.fill();g.fillStyle="#3a2a14";g.fillRect(W*.7-10,fy-20,20,20);
  motes(g,st,dt,W,H,20,m=>"rgb(240 210 160/.45)",10);hud(g,W,H*.8,"Razorfen Kraul")},
 // Scarlet Monastery: a cathedral with red banners, a stained-glass window and candles.
 sm(g,W,H,dt,now){const st=SST.sm||(SST.sm={});sky(g,W,H,["#1a1010","#2a1a18","#1a1010"]);
  const wx=W*.5,wy=H*.28;g.fillStyle="#3a2a24";g.beginPath();g.moveTo(wx-60,wy+90);g.lineTo(wx-60,wy);g.quadraticCurveTo(wx,wy-80,wx+60,wy);g.lineTo(wx+60,wy+90);g.fill();
  const cols=["#c81818","#e8b83a","#3a6ac8","#c81818","#e8b83a","#3a6ac8"];for(let i=0;i<6;i++){g.fillStyle=cols[(i+Math.floor(now/2000))%6];g.globalAlpha=.75;g.fillRect(wx-52+i*17.5,wy-10+(i===2||i===3?-20:0),15,96-(i===2||i===3?-20:0))}g.globalAlpha=1;
  const beam=g.createLinearGradient(0,wy,0,H);beam.addColorStop(0,"rgb(255 200 160/.18)");beam.addColorStop(1,"rgb(255 200 160/0)");g.fillStyle=beam;g.beginPath();g.moveTo(wx-50,wy+80);g.lineTo(wx+50,wy+80);g.lineTo(wx+120,H);g.lineTo(wx-120,H);g.fill();
  for(const bx of [W*.12,W*.82]){const w=Math.sin(now/900+bx)*3;g.fillStyle="#a81414";g.beginPath();g.moveTo(bx,H*.12);g.lineTo(bx+34,H*.12);g.lineTo(bx+34+w,H*.5);g.lineTo(bx+17,H*.44);g.lineTo(bx+w,H*.5);g.fill();g.fillStyle="#e8b83a";g.beginPath();g.arc(bx+17,H*.24,8,0,7);g.fill()}
  const fy=H*.72;g.fillStyle="#2a1e1a";g.fillRect(0,fy,W,H-fy);g.fillStyle="#3a2418";for(let k=0;k<3;k++){g.fillRect(W*.04,fy+10+k*26,W*.34,8);g.fillRect(W*.62,fy+10+k*26,W*.34,8)}
  for(const cx of [W*.3,W*.36,W*.64,W*.7]){g.fillStyle="#efe2c4";g.fillRect(cx-3,fy-26,6,26);flick(g,cx,fy-26,4)}hud(g,W,H*.8,"Scarlet Monastery")}};
Object.assign(SCENES,DUNGEON_SCENES);SC_LIST.push(...Object.keys(DUNGEON_SCENES));
Object.assign(SONGS,{
 rfc:{name:"Ragefire Rumble (bass boosted)",bpm:76,len:16,root:65.4,sc:[0,1,3,5,6,8,10],
  step(i,t,b){const n=(d,o)=>mHz(this.root,this.sc,d,o);if(i===0||i===6||i===10)kick(t,1);if(i===8)snare(t,.6);if(i%4===2)mNoiseHit(t,.2,.05,300);
   if(i%4===0)mTone(t,n([0,0,1,0][(b+i/4)%4]),.7,"sawtooth",.09,.02);if(i===0&&b%2)mTone(t,n(4,1),1.6,"sawtooth",.035,.3)}},
 sfk:{name:"Shadowfang Moonlight Waltz (werewolf edit)",bpm:150,len:12,root:110,sc:[0,2,3,5,7,8,11],
  step(i,t,b){const n=(d,o)=>mHz(this.root,this.sc,d,o);const r=[0,3,4,0][b%4];if(i%6===0)mTone(t,n(r,-1),.5,"triangle",.1);if(i%6===2||i%6===4)[r+2,r+4].forEach(d=>mTone(t,n(d),.15,"square",.02));
   if(i%2===0)mTone(t,n([4,6,7,6,4,2][i/2]+r,1),.18,"square",.03);if(i===0&&b%4===3)mNoiseHit(t,1.5,.04,200)}},
 bfd:{name:"Blackfathom Bubble Ambient (underwater remix)",bpm:66,len:16,root:123.5,sc:[0,2,3,7,9],
  step(i,t,b){const n=(d,o)=>mHz(this.root,this.sc,d,o);if(i===0)[0,2,4].forEach(d=>mTone(t,n(d+(b%2),0),3.6,"sine",.04,.8));if(i%2===0)mTone(t,n([0,2,4,5,4,2,1,3][(i/2+b)%8],2),.8,"sine",.035,.01);
   if(Math.random()<.2){const o=mTone(t,600+Math.random()*500,.08,"sine",.02);o.frequency.exponentialRampToValueAtTime(1800,t+.08)}}},
 dm:{name:"Deadmines Pirate Shanty (cannon edit)",bpm:168,len:12,root:146.8,sc:[0,2,4,5,7,9,11],
  step(i,t,b){const n=(d,o)=>mHz(this.root,this.sc,d,o);const r=[0,4,3,4][b%4];if(i%6===0)mTone(t,n(r,-1),.3,"triangle",.12);if(i%6===3)[r+2,r+4].forEach(d=>mTone(t,n(d),.2,"sawtooth",.025));
   if(i%3===0)mTone(t,n([4,4,5,7,5,4,2,0][(b*4+i/3)%8],1),.24,"sawtooth",.03);if(i===0&&b%4===2)kick(t,1.2)}},
 wc:{name:"Wailing Caverns Wind Lo-fi",bpm:70,len:16,root:116.5,sc:[0,2,3,7,8],
  step(i,t,b){const n=(d,o)=>mHz(this.root,this.sc,d,o);if(i===0||i===10)kick(t,.4);if(i===8)snare(t,.15);if(i===0){mNoiseHit(t,2.4,.05,500);mTone(t,n(0,-1),3.6,"triangle",.05,.5)}
   if(i%4===0&&((b+i)%3)){const o=mTone(t,n([4,3,2,4,5,3][(b+i/4)%6],1),.9,"sine",.05,.08);o.frequency.linearRampToValueAtTime(o.frequency.value*.97,t+.9)}}},
 rfk:{name:"Razorfen Thorn Stomp",bpm:128,len:16,root:98,sc:[0,3,5,7,10],
  step(i,t,b){const n=(d,o)=>mHz(this.root,this.sc,d,o);if(i%4===0)kick(t,.9);if([2,7,10,15].includes(i))mTone(t,180,.12,"triangle",.12);if(i%2)mNoiseHit(t,.04,.08,5000);
   if(i%2===0)mTone(t,n([0,2,0,1,0,2,3,1][(i/2)%8],0),.1,"square",.035)}},
 sm:{name:"Scarlet Monastery Choir Core",bpm:72,len:16,root:130.8,sc:[0,2,4,5,7,9,11],
  step(i,t,b){const n=(d,o)=>mHz(this.root,this.sc,d,o);const ch=[[0,2,4],[3,5,7],[4,6,8],[0,2,4]][b%4];if(i===0)ch.forEach(d=>{mTone(t,n(d),3.4,"triangle",.04,.6);mTone(t,n(d,1),3.4,"sine",.02,.8)});
   if(i===0||i===8)mTone(t,n(ch[0],2),2,"sine",.05);if(i===12&&b%2)mTone(t,n(ch[2],2)*2.4,1,"sine",.015)}}});



// ---------- the "videos": a grunt running through a red canyon, and a few other scenes ----------
function startCanvas(){const c=canvas,g=c.getContext("2d");let W=0,H=0,dpr=1;
  const size=()=>{const r=c.getBoundingClientRect();dpr=Math.min(2,devicePixelRatio||1);W=r.width;H=r.height;c.width=W*dpr;c.height=H*dpr;g.setTransform(dpr,0,0,dpr,0,0)};size();
  const ro=new ResizeObserver(size);ro.observe(c);
  let t0=performance.now(),dist=0,jumpV=0,jumpY=0,gold=0,obs=[],coins=[],nextObs=300,nextCoin=120,shake=0;
  const mesas=Array.from({length:8},(_,i)=>({x:i*140,w:110+Math.random()*90,h:.18+Math.random()*.16}));
  const spikes=Array.from({length:10},(_,i)=>({x:i*90+Math.random()*40,h:20+Math.random()*26}));
  const frame=now=>{if(!open){ro.disconnect();return}const dt=Math.min(.05,(now-t0)/1000);t0=now;const sp=reduce?40:230;dist+=sp*dt;
    if(scene!=="run"){SCENES[scene](g,W,H,dt*(reduce?.25:1),now*(reduce?.25:1));raf=requestAnimationFrame(frame);return}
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

// ---------- Jamhoof: a dancing bull dressed as a sandwich, with the real song on his telly ----------
// Trigger: type "jelly" anywhere that isn't a text box, or into any search box. The song is the artist's own upload
// (DJ Chipman), played by YouTube's own player, which only loads once he's been found. If YouTube is blocked or won't
// play it, he dances to a little tune of his own instead. The player must stay in full view: nothing over it.
// It is Clark's own in-game recording of his tauren, cut out, with no sound (5 seconds, looped).
// JAM_CLIP: a clip of a dancer to show instead of the drawing (a moving .webp with a see-through
// background, such as "art/jam.webp", which also works on iPhones); empty means Jamhoof. People who asked for less motion always get the drawing.
const JAM_WORD="jelly",JAM_YT="6Coh8XuIp24",JAM_HOST="https://www.youtube-nocookie.com",JAM_CLIP="art/jam.webp";
let jamKeys="",jam=null;
document.addEventListener("keydown",e=>{if(open||jam||e.ctrlKey||e.metaKey||e.altKey||e.key.length!==1)return;const a=document.activeElement;
  if(a&&(a.isContentEditable||/^(INPUT|TEXTAREA|SELECT|IFRAME)$/.test(a.tagName)))return;
  jamKeys=(jamKeys+e.key.toLowerCase()).slice(-JAM_WORD.length);if(jamKeys===JAM_WORD){jamKeys="";e.preventDefault();jamStart()}});
document.addEventListener("input",e=>{const t=e.target;if(open||jam||!t||t.tagName!=="INPUT"||t.type!=="search")return;
  if(String(t.value).toLowerCase().trim()!==JAM_WORD)return;
  t.value="";t.dispatchEvent(new Event("input",{bubbles:true}));t.blur();const d=t.closest("dialog");if(d&&d.open)try{d.close()}catch(x){}
  setTimeout(jamStart,50)},true);

SONGS.jam={name:"Jamhoof's Kitchen Stomp",bpm:126,len:16,root:130.8,sc:[0,2,4,7,9],
  step(i,t,b){const n=(d,o)=>mHz(this.root,this.sc,d,o);if(i%4===0)kick(t,.8);if(i%8===4)snare(t,.35);if(i%4===2)hat(t,.14);
   if(i%4===2)mTone(t,n([0,3,4,3][b%4],-1),.16,"triangle",.16);const m=[7,null,5,4,null,5,null,2,3,null,4,2,null,0,1,null][i];
   if(m!=null)mTone(t,n(m+(b%4===2?1:0),1),.13,"square",.04)}};

const JAM_CSS=`
.jam{position:fixed;inset:0;z-index:2147483000;overflow:auto;overscroll-behavior:contain;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:center;justify-items:center;gap:1rem;padding:max(1rem,env(safe-area-inset-top)) 4vw max(1rem,env(safe-area-inset-bottom));box-sizing:border-box;color:#fff3d9;font:600 1rem/1.4 Figtree,system-ui,sans-serif;background:radial-gradient(60% 70% at 28% 55%,#7d2347,transparent 75%),#2a0d1c;animation:btt-in .25s ease-out}
@keyframes btt-in{from{opacity:0}to{opacity:1}}
.jam-x{position:fixed;z-index:2;top:calc(env(safe-area-inset-top) + .75rem);right:.75rem;width:2.75rem;height:2.75rem;border:0;border-radius:50%;background:#fff3d9;color:#2a0d1c;font:700 1.5rem/1 system-ui;cursor:pointer}
.jam button:focus-visible,.jam a:focus-visible{outline:3px solid #ffc95c;outline-offset:3px}
.jam-him{all:unset;box-sizing:border-box;cursor:pointer;width:min(84%,76dvh,32rem);-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;border-radius:1.5rem}
.jam-him :is(svg,img){display:block;width:100%;height:auto;overflow:visible}
.jam-side{display:grid;justify-items:center;gap:1rem;width:min(100%,34rem)}
.jam-tv{position:relative;width:100%;box-sizing:border-box;margin-top:3rem;padding:1rem 1rem 2.75rem;border-radius:1.5rem;background:linear-gradient(#a5673a,#7c4524);box-shadow:inset 0 0 0 3px #5a2f17,0 1.25rem 3rem rgb(0 0 0/.45)}
.jam-tv::before,.jam-tv::after{content:"";position:absolute;bottom:100%;left:50%;width:.25rem;height:3rem;border-radius:1rem;background:#d9b98c;transform-origin:50% 100%;transform:rotate(-32deg)}.jam-tv::after{transform:rotate(32deg)}
.jam-scr{position:relative;aspect-ratio:3/2;min-height:200px;width:100%;border-radius:.75rem;overflow:hidden;background:#120509}
.jam-scr iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.jam-off{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:.75rem;padding:1rem;text-align:center}.jam-off p{margin:0;max-width:20rem}
.jam-off a{color:#2a0d1c;background:#ffc95c;border-radius:.5rem;padding:.625rem 1rem;text-decoration:none;font-weight:700}
.jam-knobs{position:absolute;right:1.25rem;bottom:.75rem;display:flex;gap:.625rem}.jam-knobs i{width:1.25rem;height:1.25rem;border-radius:50%;background:#3d1d0e;box-shadow:inset 0 0 0 3px #d9b98c}
.jam-say{margin:0;min-height:2.8em;max-width:26rem;text-align:center;text-wrap:balance;font-size:1.125rem}
.jam g,.jam ellipse{transform-box:view-box}
.jam.go .j-all{animation:j-hop .48s cubic-bezier(.3,0,.4,1) infinite alternate}
.jam.go .j-turn{transform-origin:200px 300px;animation:j-turn 7.68s linear infinite}
.jam.go .j-body{transform-origin:200px 370px;animation:j-sway .96s ease-in-out infinite alternate}
.jam.go .j-head{transform-origin:200px 165px;animation:j-nod .96s ease-in-out infinite alternate}
.jam.go .j-l1{transform-origin:165px 370px;animation:j-l1 .96s ease-in-out infinite}
.jam.go .j-l2{transform-origin:235px 370px;animation:j-l1 .96s ease-in-out -.48s infinite}
.jam.go .j-a1{transform-origin:112px 235px;animation:j-a1 7.68s ease-in-out infinite}
.jam.go .j-a2{transform-origin:288px 235px;animation:j-a2 7.68s ease-in-out infinite}
.jam.go .j-tail{transform-origin:255px 350px;animation:j-tail .48s ease-in-out infinite alternate}
.jam.go .j-sh{transform-origin:200px 476px;animation:j-sh .48s cubic-bezier(.3,0,.4,1) infinite alternate}
@keyframes j-hop{from{transform:translateY(6px)}to{transform:translateY(-16px)}}
@keyframes j-sh{from{transform:none}to{transform:scale(.82)}}
@keyframes j-turn{0%,72%{transform:none}76%{transform:scaleX(-1)}80%,92%{transform:scaleX(-1)}96%,100%{transform:none}}
@keyframes j-sway{from{transform:rotate(-7deg)}to{transform:rotate(7deg)}}
@keyframes j-nod{from{transform:rotate(9deg)}to{transform:rotate(-9deg)}}
@keyframes j-l1{0%,50%,100%{transform:none}25%{transform:translateY(-26px) rotate(14deg)}}
@keyframes j-a1{0%,12.5%,25%,37.5%{transform:rotate(18deg)}6.25%,18.75%,31.25%{transform:rotate(4deg)}43.75%,56.25%,68.75%{transform:rotate(112deg)}50%,62.5%{transform:rotate(84deg)}75%,87.5%,100%{transform:rotate(18deg)}81.25%,93.75%{transform:rotate(80deg)}}
@keyframes j-a2{0%,12.5%,25%,37.5%{transform:rotate(52deg)}6.25%,18.75%,31.25%{transform:rotate(98deg)}43.75%,56.25%,68.75%{transform:rotate(-20deg)}50%,62.5%{transform:rotate(-48deg)}75%,87.5%,100%{transform:rotate(-80deg)}81.25%,93.75%{transform:rotate(-14deg)}}
@keyframes j-tail{from{transform:rotate(-14deg)}to{transform:rotate(18deg)}}
.jam-him.spin :is(svg,img){animation:j-spin .6s cubic-bezier(.3,0,.2,1)}@keyframes j-spin{to{transform:rotate(360deg)}}
@media (max-width:760px){.jam{grid-template-columns:minmax(0,1fr);align-content:center;gap:.75rem}.jam-side{order:-1}.jam-tv{margin-top:3.25rem}.jam-him{width:min(84%,42dvh)}.jam-say{font-size:1rem}.jam-tv{padding:.75rem .75rem 2.25rem}.jam-knobs{bottom:.5rem}}
@media (prefers-reduced-motion:reduce){.jam,.jam *{animation:none!important}}
`;
const JAM_SVG=`<svg viewBox="0 0 400 490" aria-hidden="true"><g stroke="#2b1522" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
<ellipse class="j-sh" cx="200" cy="476" rx="120" ry="12" fill="#1a0711" stroke="none"/>
<g class="j-turn"><g class="j-all"><g class="j-tail"><path d="M255 350q58 4 66-46" fill="none" stroke-width="16"/><path d="M255 350q58 4 66-46" fill="none" stroke="#6f7f9c" stroke-width="7"/><path d="M321 310q-20-20-2-42 20 18 2 42z" fill="#f0e2c4"/></g>
<g class="j-l1"><path d="M142 355h46v82h-46z" fill="#6f7f9c"/><path d="M136 418q28-14 58 0v22h-58z" fill="#f0e2c4"/><path d="M134 440h62l5 32h-72z" fill="#4a2c3a"/><path d="M165 450v20" fill="none"/></g>
<g class="j-l2"><path d="M212 355h46v82h-46z" fill="#6f7f9c"/><path d="M206 418q28-14 58 0v22h-58z" fill="#f0e2c4"/><path d="M204 440h62l5 32h-72z" fill="#4a2c3a"/><path d="M235 450v20" fill="none"/></g>
<g class="j-body">
<path d="M112 205q-26-46 24-56 74-18 148 0 50 10 24 56v150q0 22-22 22H134q-22 0-22-22z" fill="#b9743a" transform="translate(12 -6)"/>
<path d="M104 214q-4-50 40-58h120q46 8 42 58l2 136q-10 24-30 16-10 26-30 8-18 22-40 2-22 20-44 0-26 14-34-12-24 2-26-20z" fill="#a3184b"/>
<path d="M104 210q-22-44 26-54 72-16 142 0 48 10 26 54v144q0 20-20 20H124q-20 0-20-20z" fill="#d99650"/>
<path d="M120 212q-18-34 20-42 62-12 122 0 38 8 20 42v132q0 14-14 14H134q-14 0-14-14z" fill="#f8dfae" stroke="none"/>
<path d="M134 232q20-22 62-16 50-8 70 16 12 40-4 62-6 18-20 8-4 30-20 10-16 20-32-2-22 14-30-10-24 2-26-68z" fill="#c98a3d" stroke="none"/>
<path d="M160 246q22-14 46-6" fill="none" stroke="#e8b873" stroke-width="7"/>
<g class="j-a1"><path d="M112 235q-46 14-56 62" fill="none" stroke-width="46"/><path d="M112 235q-46 14-56 62" fill="none" stroke="#6f7f9c" stroke-width="34"/>
<g transform="rotate(14 54 320)"><path d="M26 316h58v50q0 10-10 10H36q-10 0-10-10z" fill="#8f1644"/><path d="M22 300h66v18H22z" fill="#ffc95c"/><path d="M34 334h42v24H34z" fill="#fff3d9"/><path d="M48 346h14" stroke="#8f1644"/></g><circle cx="55" cy="300" r="19" fill="#4a2c3a"/></g>
<g class="j-a2"><path d="M288 235q46 14 56 62" fill="none" stroke-width="46"/><path d="M288 235q46 14 56 62" fill="none" stroke="#6f7f9c" stroke-width="34"/>
<path d="M340 316l10 72q14 10 18-6l-10-70z" fill="#e4e9f2"/><circle cx="346" cy="302" r="19" fill="#4a2c3a"/></g>
<g class="j-head">
<path d="M128 86Q70 84 62 34q34 22 78 22z" fill="#f0e2c4"/><path d="M272 86q58-2 66-52-34 22-78 22z" fill="#f0e2c4"/>
<path d="M132 104q-42-8-54 18 28 20 58 4z" fill="#6f7f9c"/><path d="M268 104q42-8 54 18-28 20-58 4z" fill="#6f7f9c"/>
<path d="M130 100q0-60 70-60t70 60v44q-10 44-70 44t-70-44z" fill="#6f7f9c"/>
<path d="M138 62q8-34 36-26 8-22 30-12 22-10 32 10 28-4 28 30-20-6-28 8-14-10-26 6-14-14-28 2-18-16-44-18z" fill="#f0e2c4"/>
<path d="M122 150q6-34 78-34t78 34q4 52-78 52t-78-52z" fill="#f3c9b0"/>
<ellipse cx="172" cy="146" rx="8" ry="6" fill="#2b1522" stroke="none"/><ellipse cx="228" cy="146" rx="8" ry="6" fill="#2b1522" stroke="none"/>
<path d="M186 152q14 22 28 0" fill="none" stroke="#ffc95c" stroke-width="7"/>
<path d="M156 170q44 30 88 0-6 24-44 24t-44-24z" fill="#7a1337"/><path d="M178 180h16v9h-14z" fill="#fff" stroke="none"/>
<circle cx="166" cy="96" r="15" fill="#fff"/><circle cx="234" cy="96" r="15" fill="#fff"/><circle cx="170" cy="98" r="6" fill="#2b1522" stroke="none"/><circle cx="230" cy="98" r="6" fill="#2b1522" stroke="none"/>
<path d="M146 78l32 6M254 78l-32 6" fill="none"/>
<path d="M240 174q16-6 20 6-10 10-20-6z" fill="#a3184b" stroke="none"/></g>
</g></g></g></g></svg>`;
const JAM_SAY=[JAM_CLIP&&!reduce?"He was told the raid had a sandwich buff.":"This is Jamhoof. He was told the raid had a sandwich buff.","Crusts on. He's not a calf.","Two slices of plate armour, medium rare.","He rolled need on the bread knife.","Eats: restores 2,148 health over 30 sec. Must remain dancing.","Best in slot, if the slot is a toaster.","The other bulls make him sit downwind."];

function jamStart(){if(open||jam)return;
  if(!document.getElementById("jam-css"))document.head.append(el("style",{id:"jam-css"},JAM_CSS));
  const say=el("p",{class:"jam-say",role:"status"},JAM_SAY[0]);let line=0;
  const him=el("button",{class:"jam-him",type:"button","aria-label":"Poke the dancing tauren",onclick:()=>{him.classList.remove("spin");void him.offsetWidth;him.classList.add("spin");say.textContent=JAM_SAY[line=(line+1)%JAM_SAY.length]}});if(JAM_CLIP&&!reduce)him.append(el("img",{src:JAM_CLIP,alt:"",onerror:()=>{him.innerHTML=JAM_SVG}}));else him.innerHTML=JAM_SVG;
  const scr=el("div",{class:"jam-scr"});
  const f=el("iframe",{title:"The song, on YouTube",allow:"autoplay; encrypted-media",referrerpolicy:"strict-origin-when-cross-origin",
    src:`${JAM_HOST}/embed/${JAM_YT}?autoplay=1&loop=1&playlist=${JAM_YT}&playsinline=1&rel=0&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`});
  const box=el("div",{class:"jam",role:"dialog","aria-modal":"true","aria-label":"Dancing tauren"},him,
    el("div",{class:"jam-side"},el("div",{class:"jam-tv"},scr,el("div",{class:"jam-knobs","aria-hidden":"true"},el("i"),el("i"))),say),
    el("button",{class:"jam-x",type:"button","aria-label":"Close",onclick:()=>jamStop()},"×"));
  const j=jam={box,back:document.activeElement,over:document.documentElement.style.overflow,pushed:false,ready:false};
  const go=on=>box.classList.toggle("go",on);
  // No YouTube here (blocked at work, or it won't play): his own tune, and a link to the real one.
  const ownTune=()=>{if(jam!==j||j.own)return;j.own=true;scr.replaceChildren(el("div",{class:"jam-off"},el("p",{},"YouTube won't play here, so he's humming his own tune."),
    el("a",{href:"https://www.youtube.com/watch?v="+JAM_YT,target:"_blank",rel:"noopener",onclick:()=>music(null,true)},"Hear the real song")));muted=false;music("jam");go(true)};
  j.msg=e=>{if(e.source!==f.contentWindow||e.origin!==JAM_HOST)return;let d;try{d=JSON.parse(e.data)}catch(x){return}j.ready=true;
    if(d.event==="onError")ownTune();const s=d.event==="infoDelivery"&&d.info?d.info.playerState:null;if(s!=null)go(s===1||s===3)};
  f.addEventListener("load",()=>{try{f.contentWindow.postMessage(JSON.stringify({event:"listening",id:1,channel:"widget"}),JAM_HOST)}catch(x){}});
  j.wait=setTimeout(()=>{if(!j.ready)ownTune()},9000);
  j.pop=()=>{j.pushed=false;jamStop()};
  j.key=e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();jamStop()}
    else if(e.key==="Tab"){const q=[...box.querySelectorAll("button,a,iframe")],a=q.indexOf(document.activeElement);if(a<0||(e.shiftKey?a===0:a===q.length-1)){e.preventDefault();q[e.shiftKey?q.length-1:0].focus()}}
    else if(e.key==="/")e.stopPropagation()};
  addEventListener("message",j.msg);addEventListener("popstate",j.pop);addEventListener("keydown",j.key,true);
  scr.append(f);document.body.append(box);document.documentElement.style.overflow="hidden";
  try{history.pushState({o:1},"",location.href);j.pushed=true}catch(e){}
  box.querySelector(".jam-x").focus({preventScroll:true})}
function jamStop(){const j=jam;if(!j)return;jam=null;clearTimeout(j.wait);removeEventListener("message",j.msg);removeEventListener("popstate",j.pop);removeEventListener("keydown",j.key,true);
  if(j.own)music(null,true);j.box.remove();document.documentElement.style.overflow=j.over;if(j.pushed)try{history.back()}catch(e){}
  if(j.back&&j.back.focus)try{j.back.focus({preventScroll:true})}catch(e){}}
})();
