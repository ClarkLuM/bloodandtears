// Draw-a-hand fights. Your three guildies' moves are shuffled into one deck. You hold a hand of cards, play them with energy, and it fills up again each turn.
// Cards you don't play stay, you can swap cards you don't want, and the used pile is shuffled back in, so it never runs out (Clark, 2 Jan 2027: "like balatro sort of").
// A card is [who, move]. Move numbers: 0 to 4 are the card's own moves, 10 and up are learned ones (ALT in engine.js and below), +100 rare, +200 epic, +1000 a lucky draw that costs 1 less.
// Every ability and talent here is real WoW Forever: names and icons from the site's spellbook.json and talent-trees.json.
(root=>{const B=root.BT,{ALT}=B,cls=B.cls;
const KIND={bleed:"bleed",burn:"burn",poison:"poison",pain:"curse",rot:"rot",holy:"burn",arcane:"burn"},IS={bleed:"is bleeding",stun:"is stunned",stealth:"you're in Stealth"};
const T={
Warrior:`Heroic Strike|ability_rogue_ambush|1|foe|hit:6
Overpower|ability_meleedamage|1|foe|hit:5 sp:1
Cleave|ability_warrior_cleave|1|team|all:5
Whirlwind|ability_whirlwind|2|team|all:7
Battle Shout|ability_warrior_battleshout|1|team|upAll:3,2
Bloodrage|ability_racial_bloodrage|0|self|hurt:3 en:1 sp:2
Sunder Armor|ability_warrior_sunder|1|foe|hit:2 hm:2,2
Shield Bash|ability_warrior_shieldbash|1|foe|hit:3 mute:1
Shield Block|ability_defend|1|self|sh:10
Hamstring|ability_shockwave|1|foe|hit:3 weak:2,2
Berserker Rage|spell_nature_ancestralguardian|1|self|sp:3 draw:1
Slam|ability_warrior_decisivestrike|2|foe|hit:10|Arms
Spearing Strike|inv_spear_01|3|foe|hit:15|Arms
Retaliation|ability_warrior_challange|2|self|sh:7 thorn:5|Arms
Piercing Howl|spell_shadow_deathscream|1|team|weakAll:3,1 draw:1|Fury
Reckless Swings|ability_warrior_bloodfrenzy|2|foe|hit:3 x:3 sp:1|Fury
Pummel|inv_gauntlets_04|1|foe|hit:3 mute:1|Fury
Concussion Blow|ability_thunderbolt|2|foe|hit:5 stop:1|Protection
Revenge|ability_warrior_revenge|1|foe|hit:5 sh:3|Protection
Shield Wall|ability_warrior_shieldwall|2|self|def:8,1 draw:1 once:1|Protection`,
Paladin:`Judgement|spell_holy_righteousfury|1|foe|hit:5 sp:1
Holy Strike|classicon_paladin|2|foe|hit:7 sh:4
Exorcism|spell_holy_excorcism_02|2|foe|hit:10
Holy Light|spell_holy_holybolt|2|ally|heal:15
Divine Shield|spell_holy_divineintervention|1|self|bop:1 once:1
Blessing of Might|spell_holy_fistofjustice|1|ally|upTo:4,2
Blessing of Wisdom|spell_holy_sealofwisdom|1|self|rush:3 once:1
Blessing of Sacrifice|spell_holy_sealofsacrifice|1|ally|shTo:8
Cleanse|spell_holy_renew|1|ally|heal:4 lift:1 draw:1
Holy Wrath|spell_holy_excorcism|3|team|all:10
Devotion Aura|spell_holy_devotionaura|1|team|defAll:1,3
Divine Favor|spell_holy_heal|0|self|sure:1 once:1|Holy
Oath of Light|spell_holy_greaterblessingoflight|2|ally|heal:6 hot:4,3|Holy
Holy Shield|spell_holy_blessingofprotection|2|self|sh:9 thorn:4|Protection
Swift Judgement|ability_paladin_judgementred|1|foe|hit:4 draw:1|Protection
Repentance|spell_holy_prayerofhealing|1|foe|stop:1 draw:1|Retribution
Seal of the Crusader|spell_holy_holysmite|1|foe|hit:3 hm:2,2|Retribution`,
Hunter:`Arcane Shot|ability_impalingbolt|1|foe|hit:6
Aimed Shot|inv_spear_07|3|foe|hit:15
Concussive Shot|spell_frost_stun|1|foe|hit:3 weak:3,1
Raptor Strike|ability_meleedamage|1|foe|hit:4 sh:3
Immolation Trap|spell_fire_flameshock|1|foe|dot:3,3,burn
Explosive Trap|spell_fire_selfdestruct|2|team|all:4 dotAll:2,2,burn
Scorpid Sting|ability_hunter_criticalshot|1|foe|dot:1,3,poison weak:3,2
Volley|ability_marksmanship|3|team|all:11
Aspect of the Hawk|spell_nature_ravenform|1|self|up:3,3
Aspect of the Monkey|ability_hunter_aspectofthemonkey|1|self|def:3,2
Tranquilizing Shot|spell_nature_drowsy|1|foe|mute:1 weak:3,1
Intimidation|ability_devour|2|foe|hit:5 stop:1|Beast Mastery
Thunderstomp|ability_hunter_pet_gorilla|1|team|all:5|Beast Mastery
Trueshot Aura|ability_trueshot|2|team|upAll:2,3 draw:1|Marksmanship
Viper Sting|ability_hunter_aimedshot|1|foe|dot:1,3,poison en:1|Marksmanship
Counterattack|ability_warrior_challange|1|foe|hit:4 weak:4,1|Survival
Strider Kick|ability_hunter_pet_tallstrider|1|foe|hit:4 draw:1|Survival
Deterrence|ability_whirlwind|1|self|def:6,1 draw:1|Survival`,
Rogue:`Sinister Strike|spell_shadow_ritualofsacrifice|1|foe|hit:6
Eviscerate|ability_rogue_eviscerate|2|foe|hit:10
Backstab|ability_backstab|2|foe|hit:7 vs:6,stun
Ambush|ability_rogue_ambush|2|foe|hit:6 vs:7,stealth
Garrote|ability_rogue_garrote|1|foe|dot:3,3,bleed
Gouge|ability_gouge|1|foe|hit:2 stop:1
Sprint|ability_rogue_sprint|0|self|draw:2 once:1
Feint|ability_rogue_feint|0|self|def:3,1
Blind|spell_shadow_mindsteal|1|foe|weak:5,1 mute:1
Shank|ability_theblackarrow|1|foe|hit:4 draw:1
Cold Blood|spell_ice_lament|0|self|sure:1 once:1|Assassination
Expose Armor|ability_warrior_riposte|1|foe|hm:3,2|Assassination
Blade Flurry|ability_warrior_punishingblow|2|team|all:8|Combat
Slice and Dice|ability_rogue_slicedice|1|self|up:3,3|Combat
Cheap Shot|ability_cheapshot|1|foe|hit:4 stop:1|Subtlety
Ghostly Strike|spell_shadow_curse|1|foe|hit:5 def:3,1|Subtlety
Preparation|spell_shadow_antishadow|1|self|veil:1 draw:2 once:1|Subtlety`,
Priest:`Smite|spell_holy_holysmite|1|foe|hit:6
Holy Fire|spell_holy_searinglight|2|foe|hit:6 dot:2,3,holy
Mind Blast|spell_shadow_unholyfrenzy|2|foe|hit:10
Greater Heal|spell_holy_greaterheal|3|ally|heal:24
Flash Heal|spell_holy_flashheal|1|ally|heal:8
Desperate Prayer|spell_holy_restoration|0|self|me:12 once:1
Inner Fire|spell_holy_innerfire|1|self|sh:8
Shadow Word: Death|spell_shadow_demonicfortitude|1|foe|hit:5 low:7 hurt:2
Devouring Plague|spell_shadow_devouringplague|2|foe|dot:4,3,poison me:5
Dispel Magic|spell_holy_dispelmagic|1|ally|heal:4 lift:1 draw:1
Power Word: Fortitude|spell_holy_wordfortitude|2|team|shAll:5
Inner Focus|spell_frost_windwalkon|0|self|next:1 once:1|Discipline
Contingency Plan|ability_priest_soulwarding|1|ally|shTo:7|Discipline
Lightwell|spell_holy_summonlightwell|2|team|hotAll:4,3|Holy
Chastise|spell_holy_chastise|1|foe|hit:3 stop:1|Holy
Mind Flay|spell_shadow_siphonmana|2|foe|hit:3 x:3 weak:2,1|Shadow
Silence|spell_shadow_impphaseshift|1|foe|mute:1 draw:2|Shadow`,
Shaman:`Lightning Bolt|spell_nature_lightning|1|foe|hit:6
Chain Lightning|spell_nature_chainlightning|2|team|all:8
Frost Shock|spell_frost_frostshock|1|foe|hit:4 weak:3,1
Healing Wave|spell_nature_magicimmunity|2|ally|heal:15
Lesser Healing Wave|spell_nature_healingwavelesser|1|ally|heal:8
Lightning Shield|spell_nature_lightningshield|1|self|sh:5 thorn:4
Searing Totem|spell_fire_searingtotem|1|foe|dot:4,3,burn
Magma Totem|spell_fire_selfdestruct|2|team|dotAll:4,3,burn
Stoneclaw Totem|spell_nature_stoneclawtotem|1|ally|shTo:8
Grounding Totem|spell_nature_groundingtotem|1|team|trap:1
Strength of Earth Totem|spell_nature_earthbindtotem|1|team|upAll:2,2
Fire Nova|spell_fire_sealoffire|2|team|all:8|Elemental
Call of the Elements|spell_shaman_dropall_01|1|self|sp:2 draw:2|Elemental
Windfury Weapon|spell_nature_cyclone|1|self|plus:8|Enhancement
Rockbiter Weapon|spell_nature_rockbiter|1|self|up:3,2 sh:4|Enhancement
Nature's Swiftness|spell_nature_ravenform|0|self|next:1 once:1|Restoration
Water Shield|ability_shaman_watershield|1|self|sh:4 rush:3 once:1|Restoration`,
Mage:`Fireball|spell_fire_flamebolt|2|foe|hit:8 dot:1,3,burn
Frostbolt|spell_frost_frostbolt02|1|foe|hit:4 weak:2,1
Arcane Missiles|spell_nature_starfall|2|foe|hit:3 x:3
Frost Nova|spell_frost_frostnova|1|team|all:2 weakAll:2,1
Arcane Explosion|spell_nature_wispsplode|1|team|all:4
Flamestrike|spell_fire_selfdestruct|3|team|all:8 dotAll:2,2,burn
Mana Shield|spell_shadow_detectlesserinvisibility|1|self|sh:8
Blink|spell_arcane_blink|1|self|def:4,1 draw:2
Conjure Mana Ruby|inv_misc_gem_ruby_01|0|self|en:2 once:1
Arcane Intellect|spell_holy_magicalsentry|1|team|draw:3
Frostfire Bolt|ability_mage_frostfirebolt|2|foe|hit:8 weak:2,1
Presence of Mind|spell_nature_enchantarmor|0|self|next:1 once:1|Arcane
Arcane Wrath|ability_mage_netherwindpresence|3|foe|hit:15|Arcane
Blast Wave|spell_holy_excorcism_02|2|team|all:6 weakAll:2,1|Fire
Scorch|spell_fire_soulburn|1|foe|hit:4 hm:1,3|Fire
Ice Block|spell_frost_frost|1|self|bop:1 once:1|Frost
Cold Snap|spell_frost_wizardmark|1|self|draw:3 once:1|Frost`,
Warlock:`Shadow Bolt|spell_shadow_shadowbolt|2|foe|hit:10
Immolate|spell_fire_immolation|1|foe|hit:2 dot:2,3,burn
Fear|spell_shadow_possession|1|foe|stop:1
Howl of Terror|spell_shadow_deathscream|2|team|fear:5 draw:1
Drain Soul|spell_shadow_haunting|1|foe|hit:4 low:5 sp:1
Searing Pain|spell_fire_soulburn|1|foe|hit:6
Rain of Fire|spell_shadow_rainoffire|2|team|all:4 dotAll:2,2,burn
Hellfire|spell_fire_incinerate|2|team|all:9 hurt:4
Curse of the Elements|warlock_curse_shadow|1|foe|hm:2,3
Death Coil|spell_shadow_deathcoil|2|foe|hit:6 me:6 weak:2,1
Health Funnel|spell_shadow_lifedrain|1|ally|heal:11 hurt:4
Shadow Ward|spell_shadow_antishadow|1|self|sh:8
Bane of Agony|spell_shadow_curseofsargeras|1|foe|dot:2,5,pain|Affliction
Curse of Tongues|spell_shadow_curseoftounges|1|foe|mute:1 weak:2,2|Affliction
Demonic Sacrifice|spell_shadow_psychicscream|1|self|sh:8 up:3,3 once:1|Demonology
Inferno|spell_shadow_summoninfernal|3|foe|hit:10 stop:1|Demonology
Soul Fire|spell_fire_fireball02|3|foe|hit:16|Destruction
Shadowburn|spell_shadow_scourgebuild|1|foe|hit:5 low:7|Destruction`,
Druid:`Wrath|spell_nature_abolishmagic|1|foe|hit:6
Rejuvenation|spell_nature_rejuvenation|1|ally|hot:4,3
Healing Touch|spell_nature_healingtouch|2|ally|heal:15
Thorns|spell_nature_thorns|1|ally|shTo:4 thornTo:4
Mark of the Wild|spell_nature_regeneration|2|team|shAll:3 upAll:1,3
Entangling Roots|spell_nature_stranglevines|1|foe|stop:1
Maul|ability_druid_maul|1|foe|hit:4 sh:3
Shred|spell_shadow_vampiricaura|1|foe|hit:5 vs:3,bleed
Swipe|inv_misc_monsterclaw_03|1|team|all:4
Nature's Grasp|spell_nature_natureswrath|1|team|trap:1
Starfire|spell_arcane_starfire|2|foe|hit:10|Balance
Hurricane|spell_nature_cyclone|2|team|all:6 weakAll:2,1|Balance
Ferocious Bite|ability_druid_ferociousbite|2|foe|hit:8 low:7|Feral Combat
Rip|ability_ghoulfrenzy|2|foe|dot:4,4,bleed|Feral Combat
Bash|ability_druid_bash|1|foe|hit:3 stop:1|Feral Combat
Regrowth|spell_nature_resistnature|2|ally|heal:9 hot:3,3|Restoration
Nature's Swiftness|spell_nature_ravenform|0|self|next:1 once:1|Restoration`};
// Which numbers gear makes stronger.
const GROWS=["hit","low","all","heal","healRest","healAll","me","dot","dotAll","hot","hotAll","sh","shTo","shAll","plus","vs"],MANY=/^(dot|dotAll|hot|hotAll|vs|weak|weakAll|hm|def|defAll|up|upAll|upTo)$/;
const turns=t=>t===1?"this turn":t===2?"this turn and next":`for ${t} turns`,until=t=>t===1?"until your next turn":`for ${t} turns`;
// The words are made from the numbers, so they can never disagree.
function words(e,on){const l=[],team=/team/.test(on);
  if(e.hit!=null){const h=e.hit;l.push((e.x?`Hit ${e.x} times for ${h}`:`Hit for ${h}`)+(e.low?`, or ${h+e.low} if the target is below a third of its health`:e.vs?`, or ${h+e.vs[0]} if ${e.vs[1]==="stealth"?IS.stealth:"the target "+IS[e.vs[1]]}`:"")+(e.dot?`, then ${KIND[e.dot[2]]} for ${e.dot[0]} a turn for ${e.dot[1]} turns`:"")+".")}
  else if(e.dot)l.push(`${{bleed:"Bleed",burn:"Burn",poison:"Poison",pain:"Curse"}[e.dot[2]]} for ${e.dot[0]} a turn for ${e.dot[1]} turns.`);
  if(e.all!=null)l.push(`Hit every enemy for ${e.all}${e.dotAll?`, then burn for ${e.dotAll[0]} a turn for ${e.dotAll[1]} turns`:""}.`);else if(e.dotAll)l.push(`Every enemy burns for ${e.dotAll[0]} a turn for ${e.dotAll[1]} turns.`);
  if(e.stop)l.push("Stun: a boss hits a third weaker and can't use a Stoppable move. A helper misses its turn.");if(e.mute)l.push("The target can't use a Stoppable move this turn.");
  if(e.weak)l.push(`Its hits are ${e.weak[0]} weaker ${turns(e.weak[1])}.`);if(e.weakAll)l.push(`${e.all!=null?"Their":"Every enemy's"} hits are ${e.weakAll[0]} weaker ${turns(e.weakAll[1])}.`);if(e.fear)l.push(`Every helper misses its turn. A boss's hits are ${e.fear} weaker this turn.`);
  if(e.hm)l.push(`Your team's hits on it deal ${e.hm[0]} more, ${turns(e.hm[1])}.`);
  if(e.heal!=null)l.push(`Heal a teammate for ${e.heal}${e.hot?`, then ${e.hot[0]} a turn for ${e.hot[1]} turns`:""}.`);else if(e.hot)l.push(`Heal a teammate for ${e.hot[0]} a turn for ${e.hot[1]} turns.`);if(e.hotAll)l.push(`Heal your whole team for ${e.hotAll[0]} a turn for ${e.hotAll[1]} turns.`);
  if(e.lift)l.push("Lifts one harmful effect.");if(e.me!=null)l.push(`Heal yourself for ${e.me}.`);if(e.sh!=null)l.push(`Gain ${e.sh===8||e.sh===11?"an":"a"} ${e.sh} shield.`);if(e.shTo!=null)l.push(`Shield a teammate for ${e.shTo}.`);if(e.shAll!=null)l.push(`Shield your whole team for ${e.shAll}.`);
  if(e.thorn)l.push(`Until your next turn, anyone who hits you takes ${e.thorn}.`);if(e.thornTo)l.push(`Until your next turn, anyone who hits them takes ${e.thornTo}.`);if(e.trap)l.push("The next attack on your team is cut to a third. A helper's is stopped completely.");
  if(e.def)l.push(`Take ${e.def[0]} less from every hit ${until(e.def[1])}.`);if(e.defAll)l.push(`Your whole team takes ${e.defAll[0]} less from every hit ${until(e.defAll[1])}.`);if(e.bop)l.push("Take no damage until your next turn.");
  if(e.up)l.push(`Your hits deal ${e.up[0]} more, ${turns(e.up[1])}.`);if(e.upTo)l.push(`A teammate's hits deal ${e.upTo[0]} more, ${turns(e.upTo[1])}.`);if(e.upAll)l.push(`Your team's hits deal ${e.upAll[0]} more, ${turns(e.upAll[1])}.`);
  if(e.plus)l.push(`Your next hit deals ${e.plus} more.`);if(e.sure)l.push("Your next hit is a critical strike.");if(e.veil)l.push("Slip back into Stealth.");if(e.next)l.push("Your next card costs nothing.");
  if(e.hurt)l.push(`Lose ${e.hurt} health.`);if(e.en)l.push(`Gain ${e.en} energy.`);if(e.rush)l.push(`Gain 1 extra energy on each of your next ${e.rush} turns.`);if(e.draw)l.push(e.draw>1?`Draw ${e.draw} cards.`:"Draw a card.");if(e.once)l.push("Once a fight.");return l.join(" ")}
for(const c in T)for(const line of T[c].split("\n")){const[n,i,co,on,fx,sp]=line.split("|"),e={},at=[],v=[];
  for(const p of fx.split(" ")){const[k,x]=p.split(":");e[k]=MANY.test(k)?x.split(",").map(y=>isNaN(y)?y:+y):+x}
  for(const k of GROWS)if(e[k]!=null){at.push(k);v.push(Array.isArray(e[k])?e[k][0]:e[k])}
  const f=v2=>{const o={...e};at.forEach((k,j)=>o[k]=Array.isArray(e[k])?[v2[j],...e[k].slice(1)]:v2[j]);if(o.next)o.nextf=1;return o};
  ALT[c].push({n,i,c:+co,v,g:v.map((_,j)=>j),on,sp:sp||null,once:e.once?1:0,f,d:v2=>{const o=f(v2);return(on==="ally"&&!e.thornTo?words(o,on):words(o,on))+(e.sp?" "+GIVES[c](e.sp):"")}})}
function GIVES_(n,w){return`Adds ${n} ${w}${n>1&&!/Rage/.test(w)?"s":""}.`}
var GIVES;
// Every class plays by one extra rule of its own.
const OWN={
 Warrior:{n:"Rage",i:"ability_warrior_innerrage",max:4,d:"Each Warrior card, and each hit they take, builds 1 Rage. At 4, their next hit is a critical strike.",on:"Full Rage: the next hit is a critical strike"},
 Rogue:{n:"Stealth",i:"ability_stealth",max:0,d:"Starts each fight hidden. Enemies can't aim at them, and their first hit from Stealth is much harder. A turn without a Rogue card hides them again.",on:"In Stealth"},
 Hunter:{n:"Pet",i:"ability_hunter_beastcall",max:0,d:"Their pet bites at the end of your turn for 3, plus 1 for each Hunter card you played.",on:""},
 Mage:{n:"Clearcasting",i:"spell_shadow_manaburn",max:4,d:"Every fourth Mage card makes the next one cost nothing.",on:"Clearcasting: the next Mage card is free"},
 Warlock:{n:"Soul Shards",i:"inv_misc_gem_amethyst_02",max:3,d:"Each Warlock card adds a Soul Shard. At 3, the next one with a number on it is twice as strong.",on:"3 Shards: the next card is twice as strong"},
 Priest:{n:"Spirit",i:"spell_holy_divinespirit",max:0,d:"After a turn without a Priest card, the next Priest card costs nothing. The first one of a fight is free too.",on:"Rested: the next Priest card is free"},
 Shaman:{n:"Totems",i:"spell_shaman_dropall_01",max:4,d:"Each Shaman card puts down a totem. The fourth sets them off: 7 damage to every enemy and 4 health to your whole team.",on:""},
 Paladin:{n:"Seal",i:"ability_thunderbolt",max:3,d:"Each Paladin card charges the Seal. At 3, their next hit or heal is 8 stronger.",on:"Seal ready: the next hit or heal is 8 stronger"},
 Druid:{n:"Shapeshift",i:"ability_racial_bearform",max:0,d:"Hits are made as a cat, heals and shields as a bear or a tree. Changing over makes that card 4 stronger.",on:""}};
GIVES={Warrior:n=>`Builds ${n} Rage.`,Paladin:n=>`Charges the Seal ${n===1?"once more":n+" more times"}.`,Warlock:n=>`Adds ${n===1?"another Soul Shard":n+" more Soul Shards"}.`,Shaman:n=>`Puts down ${n} more totems.`};
// Passives: real talents. They sit beside the deck and work all raid. e uses the same words as rare items where it can (see gearUp and worth in engine.js).
const TAL={};{const add=(who,l)=>l.trim().split("\n").forEach(x=>{const[n,i,d,fx]=x.split("|"),e={};for(const p of fx.split(" ")){const[k,v]=p.split(":");e[k]=+v}TAL[who+":"+n]={n,i,d,e,who}});
add("Warrior",`Cruelty|ability_rogue_eviscerate|8% more crit.|crit:8
Anger Management|spell_holy_blessingofstamina|1 extra Rage every turn.|tick:1
Toughness|spell_holy_devotion|Takes 1 less from every hit.|less:1`);
add("Warrior/Arms",`Deep Wounds|ability_backstab|Critical strikes also bleed for 3 a turn for 2 turns.|deep:3`);
add("Warrior/Fury",`Flurry|ability_ghoulfrenzy|The first critical strike each turn draws 2 cards.|cdraw:2`);
add("Warrior/Protection",`Shield Specialization|inv_shield_06|Gains a 3 shield every turn.|tsh:3`);
add("Paladin",`Conviction|spell_holy_retributionaura|8% more crit.|crit:8
Divine Strength|ability_golemthunderclap|Every number is a tenth stronger.|pw:10
Benediction|spell_frost_windwalkon|Their first card each turn costs 1 less.|lead:1`);
add("Paladin/Holy",`Illumination|spell_holy_greaterheal|The first critical heal or hit each turn gives back 1 energy.|critE:1`);
add("Paladin/Protection",`Redoubt|ability_defend|Gains a 3 shield every turn.|tsh:3`);
add("Paladin/Retribution",`Vengeance|ability_racial_avatar|Each critical strike makes their hits 1 stronger for the rest of the fight, up to 5.|veng:5`);
add("Hunter",`Lethal Attacks|ability_searingarrow|8% more crit.|crit:8
Survivalist|spell_shadow_twilight|6 more health.|hp:6
Focused Fire|inv_weapon_crossbow_10|Every number is a tenth stronger.|pw:10`);
add("Hunter/Beast Mastery",`Unleashed Fury|ability_bullrush|The pet bites for 3 more.|pet:3`);
add("Hunter/Marksmanship",`Mortal Shots|ability_piercedamage|Critical strikes deal two and a half times the damage.|critx:1`);
add("Hunter/Survival",`Savage Strikes|ability_racial_bloodrage|Hits deal 3 more to bleeding, burning or poisoned targets.|vsd:3`);
add("Rogue",`Malice|ability_racial_bloodrage|8% more crit.|crit:8
Relentless Strikes|ability_warrior_decisivestrike|Cards that cost 3 give back 1 energy.|back:1
Opportunity|ability_warrior_warcry|The hit from Stealth deals 5 more.|stl:5`);
add("Rogue/Assassination",`Seal Fate|spell_shadow_chilltouch|The first critical strike each turn draws 2 cards.|cdraw:2`);
add("Rogue/Combat",`Hack and Slash|inv_sword_27|One card in four strikes again for 5.|echo:5`);
add("Rogue/Subtlety",`Serrated Blades|inv_sword_17|Bleeds and poisons deal 1 more a turn.|dotp:1`);
add("Priest",`Twin Disciplines|spell_holy_sealofvengeance|Every number is a tenth stronger.|pw:10
Spirit Tap|spell_shadow_requiem|When an enemy dies, gain 1 energy and draw 2 cards.|reap:1
Holy Specialization|spell_holy_sealofsalvation|8% more crit.|crit:8`);
add("Priest/Discipline",`Divine Aegis|spell_holy_devineaegis|Critical heals also shield for 6.|aegis:6`);
add("Priest/Holy",`Spiritual Healing|spell_nature_moonglow|Heals are 3 stronger.|healp:3`);
add("Priest/Shadow",`Shadow Weaving|spell_shadow_blackplague|Hits deal 3 more to targets that are bleeding, burning or cursed.|vsd:3`);
add("Shaman",`Totemic Focus|spell_nature_moonglow|Starts each turn with an extra totem down.|tick:1
Thundering Strikes|ability_thunderbolt|8% more crit.|crit:8
Elemental Warding|spell_nature_spiritarmor|Takes 1 less from every hit.|less:1`);
add("Shaman/Elemental",`Lightning Overload|spell_nature_lightningoverload|One card in four strikes again for 5.|echo:5`);
add("Shaman/Enhancement",`Flurry|ability_ghoulfrenzy|The first critical strike each turn draws 2 cards.|cdraw:2`);
add("Shaman/Restoration",`Purification|spell_frost_wizardmark|Heals are 3 stronger.|healp:3`);
add("Mage",`Arcane Concentration|spell_shadow_manaburn|One card in six makes their next one cost nothing.|clear:1
Arcane Mind|spell_shadow_charm|You hold 1 more card.|hold:1
Ice Shards|spell_frost_iceshard|Critical strikes deal two and a half times the damage.|critx:1`);
add("Mage/Arcane",`Arcane Instability|spell_shadow_teleport|Every number is a tenth stronger, and 4% more crit.|pw:10 crit:4`);
add("Mage/Fire",`Ignite|spell_fire_incinerate|Critical strikes also burn for 3 a turn for 2 turns.|ignite:3`);
add("Mage/Frost",`Shatter|spell_frost_frostshock|Hits on a stunned target are always critical.|shat:1`);
add("Warlock",`Demonic Embrace|spell_shadow_metamorphosis|6 more health.|hp:6
Malevolence|spell_shadow_focusedpower|8% more crit.|crit:8
Soul Harvest|inv_elemental_primal_shadow|When an enemy dies, gain 1 energy and draw 2 cards.|reap:1`);
add("Warlock/Affliction",`Shadow Mastery|spell_shadow_shadetruesight|Curses, drains and burns deal 1 more a turn.|dotp:1`);
add("Warlock/Demonology",`Demonic Aegis|spell_shadow_ragingscream|Gains a 3 shield every turn.|tsh:3`);
add("Warlock/Destruction",`Ruin|spell_shadow_shadowwordpain|Critical strikes deal two and a half times the damage.|critx:1`);
add("Druid",`Omen of Clarity|spell_nature_crystalball|One card in six makes their next one cost nothing.|clear:1
Thick Hide|inv_misc_pelt_bear_03|Takes 1 less from every hit.|less:1
Nature's Majesty|inv_staff_01|8% more crit.|crit:8`);
add("Druid/Balance",`Genesis|spell_arcane_arcane03|Burns, stings and swarms deal 1 more a turn.|dotp:1`);
add("Druid/Feral Combat",`Rend and Tear|ability_druid_primalagression|Hits deal 3 more to bleeding, burning or poisoned targets.|vsd:3`);
add("Druid/Restoration",`Gift of Nature|spell_nature_protectionformnature|Heals are 3 stronger.|healp:3`)}
const gift=(g,l)=>{for(const t of l||[])for(const[k,v]of Object.entries(TAL[t]?.e||{}))g[k]=(g[k]||0)+v;return g};
// ---- the deck ----
// Bosses in these fights have more health and hit harder, because a hand lets you do more in a turn. From fullruns.mjs.
const TUNE={hp:1.7,pw:1.15};
const HAND=6,SWAPS=2,PLACES=5,LUCKY=.1,base=m=>m%100,qual=m=>(m/100|0)%10,lucky=m=>m>=1000,plain=m=>m%1000;
const rnd=l=>l[Math.random()*l.length|0],mix=l=>{for(let i=l.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[l[i],l[j]]=[l[j],l[i]]}return l};
// Learnable cards for one guildie: their class's, and their own spec's.
const pool=k=>ALT[cls(k)].map((a,x)=>[a,x]).filter(([a])=>!a.sp||a.sp===k.split("/")[1]).map(([,x])=>10+x),passives=k=>Object.keys(TAL).filter(t=>TAL[t].who===k||TAL[t].who===cls(k));
// What everyone brings to a raid: two basics, their four moves, and one random extra, so no two raids start the same.
const fresh=ks=>ks.flatMap((k,i)=>[0,0,1,2,3,4,rnd(pool(k))].map(m=>[i,m]));
const grade=(luck=0)=>{const r=Math.random();return r<.06+luck?200:r<.28+luck*2?100:0};
// Three cards to pick from. Now and then it's another copy of one of their own moves.
function deal(ks,have,n=3,luck=0){const out=[],seen=new Set;for(let t=0;out.length<n&&t<200;t++){const i=out.length<3?[...Array(3).keys()].filter(j=>!out.some(x=>x[0]===j))[Math.random()*(3-out.length)|0]??Math.random()*3|0:Math.random()*3|0,m=Math.random()<.12?rnd([2,2,4]):rnd(pool(ks[i])),key=i+"."+m;if(seen.has(key)||have.filter(x=>x[0]===i&&base(x[1])===m).length>1)continue;seen.add(key);out.push([i,m+grade(luck)])}return out}
function talents(ks,have,n=3){return mix(ks.flatMap((k,i)=>passives(k).filter(t=>!have.some(x=>x[0]===i&&x[1]===t)).map(t=>[i,t]))).slice(0,n)}
// Starting a fight.
function open(s,deck){s.dk={draw:mix(deck.map(x=>[x[0],plain(x[1])])),hand:[],disc:[],gone:[],swaps:SWAPS,pend:0,used:[]};for(const c of s.t[0]){c.dk=1;const k=cls(c.k);if(k==="Rogue")c.st=1;if(k==="Priest")c.free=1}fill(s)}
const size=s=>HAND+s.t[0].reduce((a,c)=>a+(B.up(c)&&c.g?.hold||0),0);
function take(s,n){const d=s.dk;if(s.sim){d.pend+=n;return 0}let got=0;while(n-->0&&d.hand.length<10){if(!d.draw.length){if(!d.disc.length)break;d.draw=mix(d.disc);d.disc=[];B.say(s,{e:"shuffle"})}const x=d.draw.pop();if(!B.up(s.t[0][x[0]])){d.gone.push(x);n++;continue}const c=s.t[0][x[0]];if(Math.random()<LUCKY&&B.cost({...c,free:0,rapid:0,lead:0},x[1])>0)x[1]+=1000;d.hand.push(x);got++}if(got)B.say(s,{e:"draw",n:got});return got}
// The fallen take their cards with them, and bring them back if they get up again.
function fill(s){const d=s.dk;if(s.sim)return;const ok=x=>B.up(s.t[0][x[0]]);const back=d.gone.filter(ok);d.gone=[...d.gone.filter(x=>!ok(x)),...d.hand.filter(x=>!ok(x)).map(x=>[x[0],plain(x[1])])];d.disc.push(...back);d.hand=d.hand.filter(ok);take(s,Math.max(0,size(s)-d.hand.length))}
function swap(s,at){const d=s.dk;if(!d.swaps||!at.length)return 0;const out=d.hand.filter((_,i)=>at.includes(i));d.hand=d.hand.filter((_,i)=>!at.includes(i));d.swaps--;const n=take(s,out.length);d.disc.push(...out.map(x=>[x[0],plain(x[1])]));if(n<out.length)take(s,out.length-n);return 1}
// What a card does, roughly: hit, heal, or neither. Druids and Paladins care.
const HIT=/\bhits? (for|every|twice|an enemy|the target|\d)/i;
function kind(c,m,to){const v=B.mv(c,m),t=v.d(v.v,c);if(to&&to[0]===1||!to&&HIT.test(t))return HIT.test(t)?"hit":"harm";return/\bheal/i.test(t)?"heal":/shield/i.test(t)?"ward":""}
// What a class's own rule adds to the first hit or heal of this card, and why.
function bonus(c,m,to){const k=kind(c,m,to),K=cls(c.k),l=[];if(c.st&&k==="hit")l.push({n:B.val(c,1)[0]+2+(c.g?.stl||0),w:"Stealth",first:1});if(K==="Paladin"&&c.sp>=3&&/hit|heal/.test(k))l.push({n:8,w:"Seal",first:1});
  if(K==="Druid"&&c.fm&&/hit|heal/.test(k)&&c.fm!==(k==="hit"?"cat":"tree"))l.push({n:4,w:"Shapeshift",first:1});return l}
const BARR=(c,m)=>c.k==="Mage/Frost"&&base(m)===2;const DRAWS=/You can still act|They can act at once/,ONCE=/Once a (fight|battle)|Rests for|Uses up your turn|For the rest of the battle|for the rest of the battle/;
const draws=(c,m)=>{const b=base(m),v=B.mv(c,m);if(b===1&&cls(c.k)==="Warlock")return 0;return(DRAWS.test(v.d(v.v,c))?1:0)+(B.rank(c,b)&&DRAWS.test((b===1?B.R1:B.R2)[cls(c.k)])&&!DRAWS.test(v.d(v.v,c))?1:0)+(qual(m)===2?1:0)},once=(c,m)=>{const v=B.mv(c,m);return!!v.once||BARR(c,m)||ONCE.test(v.d(v.v,c))};
// The same words, for a game where you play cards instead of taking turns.
const say=(t,c,m)=>say0(t,c,m).replace(/the rest of the battle/g,"the rest of the fight").replace(/Draw a card\.(.*)Draw a card\./,"Draw 2 cards.$1").trim(),say0=(t,c,m)=>{if(base(m)===1&&c&&cls(c.k)==="Rogue")return`Slip back into Stealth. Their next hit deals ${B.val(c,1)[0]+2+(c.g?.stl||0)} more.`;return t.replace(/You can still act( this turn)?\./g,"Draw a card.").replace(/They can act at once\./,"Draw a card.").replace(/Uses up your turn\.|Rests for \d turns\./g,"Once a fight.").replace(/Once a battle/,"Once a fight")+(/the rest of the battle/.test(t)||c&&BARR(c,m)?" Once a fight.":"")+(qual(m)===2?" Draw a card.":"")};
const at=(d,i,m)=>{let j=d.hand.findIndex(x=>x[0]===i&&x[1]===m);if(j<0)j=d.hand.findIndex(x=>x[0]===i&&base(x[1])===base(m));return j};
// Playing one card. run does the move itself.
function play(s,i,m,to,run){const d=s.dk,c=s.t[0][i],K=cls(c.k),b=base(m),j=at(d,i,m);if(j>=0){const x=d.hand.splice(j,1)[0];if(once(c,m)){if(!s.sim)d.used.push([x[0],plain(x[1])])}else if(!s.sim)d.disc.push([x[0],plain(x[1])])}
  const price=B.cost(c,m),k=kind(c,m,to),extra=bonus(c,m,to).reduce((a,x)=>a+x.n,0),full=K==="Paladin"&&c.sp>=3&&/hit|heal/.test(k),dbl=K==="Warlock"&&c.sp>=3&&B.scales(c,m);
  c.cst=price;c.q=qual(m);c.qb=b;c.dbl=dbl?1:0;if(k==="hit")c.pb=extra;else s.hb=extra;if(c.free)c.free=0;c.lead=0;if(K==="Hunter"&&to&&to[0]===1)c.tg=to[1];
  const foes=s.t[1].filter(B.up).length;run(b);c.cst=null;c.q=0;c.qb=-1;c.dbl=0;c.pb=0;s.hb=0;c.cd=[0,0,0,0];c.pl++;if(c.st&&/hit|harm/.test(k))c.st=0;if(b===1&&K==="Rogue"){c.st=1;c.hide=0;c.plus=0}
  const g=c.g||{};if(price>=3&&g.back)s.en[0]++;if(g.echo&&to&&to[0]===1&&!s.sim&&Math.random()<.25)B.lose(s,1,s.t[1][to[1]],g.echo,"combo");if(g.clear&&!s.sim&&Math.random()<1/6){c.free=1;B.say(s,{e:"buff",p:0,i,t:"Clearcasting"})}
  if(s.t[1].filter(B.up).length<foes)for(const x of s.t[0])if(B.up(x)&&x.g?.reap){s.en[0]=Math.min(B.CAP+2,s.en[0]+1);take(s,2)}
  if(B.up(c)){if(full||dbl)c.sp=0;else gain(s,c,1);const e=b>=10&&B.mv(c,m).f?.(B.mv(c,m).v);if(e?.sp)gain(s,c,e.sp);if(e?.nextf)c.free=1;if(e?.veil)c.st=1;if(K==="Druid"&&/hit|heal|ward/.test(k))c.fm=k==="hit"?"cat":"tree";if(e?.draw)take(s,e.draw)}
  const n=draws(c,m);if(n)take(s,n)}
function gain(s,c,n){const K=cls(c.k),o=OWN[K];if(!o.max||!B.up(c))return;c.sp=Math.min(o.max,c.sp+n);if(c.sp<o.max)return;if(K==="Warrior"){c.sp=0;c.sure=Math.max(1,c.sure);B.say(s,{e:"own",p:0,i:c.id,t:"Full Rage"})}else if(K==="Mage"){if(!c.free){c.sp=0;c.free=1;B.say(s,{e:"own",p:0,i:c.id,t:"Clearcasting"})}}
  else if(K==="Shaman"){c.sp=0;B.say(s,{e:"own",p:0,i:c.id,t:"Totems go off"});for(const x of s.t[1])if(B.up(x)&&!x.off)B.lose(s,1,x,7,"combo");for(const x of s.t[0])B.heal(s,0,x,4)}else B.say(s,{e:"own",p:0,i:c.id,t:K==="Paladin"?"Seal ready":"3 Soul Shards"})}
// The end of your turn: pets bite, and whoever didn't play a card rests or hides.
function rest(s){for(const c of s.t[0]){if(!B.up(c))continue;const K=cls(c.k);if(K==="Hunter"){const l=s.t[1].filter(x=>B.up(x)&&!x.off),t=l.find(x=>x.hm)||l.find(x=>x.id===c.tg)||l.sort((a,b)=>a.hp-b.hp)[0];if(t){B.say(s,{e:"pet",p:0,i:c.id,to:[1,t.id]});B.lose(s,1,t,3+c.pl+(c.g?.pet||0),"hit")}}if(!c.pl){if(K==="Rogue")c.st=1;if(K==="Priest")c.free=1}}}
function wake(s){for(const c of s.t[0]){c.pl=0;c.cdr=0;if(!B.up(c))continue;c.lead=c.g?.lead||0;if(c.g?.tsh)B.shield(s,0,c,c.g.tsh);if(c.g?.tick)gain(s,c,1)}s.dk.swaps=SWAPS;fill(s)}
const moves=s=>{const l=[],seen=new Set;for(const[i,m]of s.dk.hand){const k=i*1e4+m;if(!seen.has(k)){seen.add(k);l.push([i,m])}}return l};
// How good the deck's side of things looks, for the test players and the Hint button.
const worth=s=>s.dk.pend*2.2+s.t[0].reduce((a,c)=>a+(B.up(c)?c.st*4+(c.free?3:0)+c.sp*.9:0),0);
// A test player's turn. "ok" looks at its own turn with some slips, "good" also looks at what the boss does next.
function bot(s,kind,pl,after){const pick=()=>{if(kind==="ok")return B.think(s,0,3,9).l;let v=-1e9,l=[];for(const t of B.think(s,0,6).top.sort((a,b)=>b.v-a.v).slice(0,6)){const z=B.clone(t.s);if(!B.over(z)){B.end(z);if(!B.over(z))after(z,pl)}const q=B.score(z,0)+s.dk.pend;if(q>v){v=q;l=t.l}}return l};
  for(let n=0;n<14&&!B.over(s);n++){const l=pick();if(l.length){const was=s.dk.hand.length;for(const x of l){if(at(s.dk,x.i,x.m)<0||!B.can(s,0,x.i,x.m))break;const h=s.dk.hand.length;B.act(s,0,x.i,x.m,x.to);if(B.over(s))return;if(s.dk.hand.length>=h)break}continue}
    if(s.dk.swaps&&s.en[0]>1&&s.dk.hand.length){const bad=s.dk.hand.map((x,i)=>i).filter(i=>kind==="ok"?Math.random()<.7:1);if(bad.length){swap(s,bad);continue}}break}}
root.DECK={TUNE,OWN,TAL,T,HAND,SWAPS,PLACES,base,qual,lucky,plain,pool,passives,fresh,deal,talents,gift,open,take,fill,swap,kind,bonus,draws,once,say,play,gain,rest,wake,moves,worth,bot,size,at,words};
})(typeof globalThis!=="undefined"?globalThis:window);
