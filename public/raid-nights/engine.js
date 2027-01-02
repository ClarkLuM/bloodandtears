// Battle rules and the computer opponent. Plain data in, plain data out, so the page and the balance test share it.
(root=>{
// Spec: [role, health, move, icon, cost, numbers]. Numbers are what the balance test tunes.
const HP={Tank:31,Healer:28,Damage:27},BASIC={Tank:3,Healer:5,Damage:5};
const CLS={
 Warrior:{n:"Charge",i:"ability_warrior_charge",c:2,v:[4],on:"foe",d:v=>`Hit for ${v[0]} and stun. A boss hits a third weaker and can't use a Stoppable move. A helper misses its turn.`},
 Paladin:{n:"Blessing of Protection",i:"spell_holy_sealofprotection",c:1,v:[],on:"ally",d:()=>`A teammate takes no damage until your next turn.`},
 Hunter:{n:"Freezing Trap",i:"spell_frost_chainsofice",c:1,v:[],on:"team",d:()=>`The next attack on your team is cut to a third. A helper's attack is stopped completely.`},
 Rogue:{n:"Vanish",i:"ability_vanish",c:1,v:[5],on:"self",d:v=>`Until your next turn, an attack aimed at it misses. Its next hit deals ${v[0]} more.`},
 Priest:{n:"Power Word: Shield",i:"spell_holy_powerwordshield",c:2,v:[12],on:"ally",d:v=>`Shield a teammate for ${v[0]}.`},
 Shaman:{n:"Windfury Totem",i:"spell_nature_windfury",c:2,v:[4],on:"team",d:v=>`Your team's hits deal ${v[0]} more, this turn and next.`},
 Mage:{n:"Polymorph",i:"spell_nature_polymorph",c:1,v:[],on:"foe",d:()=>`A boss hits for half and can't use a Stoppable move. A helper misses its turn, unless something hits it first.`},
 Warlock:{n:"Life Tap",i:"spell_shadow_burningspirit",c:0,v:[4,2],on:"self",d:v=>`Lose ${v[0]} health. Gain ${v[1]} energy.`},
 Druid:{n:"Rebirth",i:"spell_nature_reincarnation",c:2,v:[12],on:"dead",d:v=>`Bring back a fallen teammate with ${v[0]} health. Once a battle.`}};
const SPEC={
 "Warrior/Arms":["Damage","Mortal Strike","ability_warrior_savageblow",3,[13],"foe",v=>`Hit for ${v[0]}. Healing on the target is halved for 2 turns.`,25],
 "Warrior/Fury":["Damage","Bloodthirst","spell_nature_bloodlust",3,[12,6],"foe",v=>`Hit for ${v[0]} and heal yourself for ${v[1]}.`,25],
 "Warrior/Protection":["Tank","Shield Slam","inv_shield_05",3,[7,7],"foe",v=>`Hit for ${v[0]} and gain a ${v[1]} shield.`,27],
 "Paladin/Holy":["Healer","Light's Vigil","ability_paladin_judgementofthepure",3,[11,3],"ally",v=>`Heal a teammate for ${v[0]} and the others for ${v[1]}.`,32],
 "Paladin/Protection":["Tank","Shieldsworn","spell_holy_greaterblessingofsanctuary",3,[5,5,4],"foe",v=>`Hit for ${v[0]} with your shield and gain a ${v[1]} shield. Until your next turn, anyone who hits you takes ${v[2]}.`,27],
 "Paladin/Retribution":["Damage","Unsealed Wrath","spell_holy_blessedresillience",3,[8,5],"foe",v=>`Hit for ${v[0]}, plus ${v[1]} for each basic attack you've stored (up to 3).`,24],
 "Hunter/Beast Mastery":["Damage","Bestial Wrath","ability_druid_ferociousbite",3,[4],"team",v=>`Your pet bites the weakest enemy for ${v[0]}, now and on your next 2 turns.`,26],
 "Hunter/Marksmanship":["Damage","Sniper Shot","hunter_pvp_snipershot",3,[14],"foe",v=>`Hit for ${v[0]}. Goes straight past a tank's Guard.`,25],
 "Hunter/Survival":["Damage","Lacerating Strikes","ability_gouge",3,[6,3],"foe",v=>`Hit for ${v[0]}, then bleed for ${v[1]} a turn for 3 turns.`,26],
 "Rogue/Assassination":["Damage","Mutilate","ability_rogue_deadlybrew",3,[5,3],"foe",v=>`Hit twice for ${v[0]}. Each hit deals ${v[1]} more if the target is bleeding, burning or poisoned.`,26],
 "Rogue/Combat":["Damage","Adrenaline Rush","spell_shadow_shadowworddominate",3,[4,1],"foe",v=>`Hit twice for ${v[0]}. Gain ${v[1]} extra energy on each of your next 3 turns.`,26],
 "Rogue/Subtlety":["Damage","Death Mark","ability_creature_cursed_02",3,[8,18],"foe",v=>`Hit for ${v[0]}. Half of all damage the target takes until the end of your next turn is stored, then bursts (up to ${v[1]}).`,30],
 "Priest/Discipline":["Healer","Power Infusion","spell_holy_powerinfusion",3,[6],"ally",v=>`A teammate's hits and heals are ${v[0]} stronger, this turn and its next 2.`,31],
 "Priest/Holy":["Healer","Prayer of Mending","spell_holy_prayerofmendingtga",3,[10],"team",v=>`The next 3 times your team is hit, whoever was hit heals ${v[0]}.`,31],
 "Priest/Shadow":["Damage","Shadowform","spell_shadow_shadowform",3,[6,2],"self",v=>`For the rest of the battle, your hits deal ${v[0]} more and you take ${v[1]} less from every hit. You can still act this turn.`,26],
 "Shaman/Elemental":["Damage","Lightning Mastery","spell_nature_unrelentingstorm",3,[9,7,5],"foe",v=>`Lightning hits the target for ${v[0]}, then jumps for ${v[1]} and ${v[2]}.`,25],
 "Shaman/Enhancement":["Damage","Rage of the Farseer","spell_nature_bloodlust",3,[4],"self",v=>`Your basic attack hits twice, this turn and for your next ${v[0]-1}.`,27],
 "Shaman/Restoration":["Healer","Riptide","spell_nature_riptide",3,[11,5],"ally",v=>`Heal a teammate for ${v[0]}, then ${v[1]} a turn for 2 turns.`,30],
 "Mage/Arcane":["Damage","Arcane Power","spell_nature_lightning",3,[7],"self",v=>`Your next 2 hits deal ${v[0]} more. You can still act this turn.`,30],
 "Mage/Fire":["Damage","Combustion","spell_fire_sealoffire",3,[9,2],"foe",v=>`Hit for ${v[0]}. Your next 3 hits deal ${v[1]}, then ${v[1]*2}, then ${v[1]*3} more.`,28],
 "Mage/Frost":["Damage","Ice Barrier","spell_ice_lament",3,[15,6],"self",v=>`Gain a ${v[0]} shield. While you have any shield, your hits deal ${v[1]} more.`,31],
 "Warlock/Affliction":["Damage","Wrack","ability_deathknight_hemorrhagicfever",3,[4],"foe",v=>`Drain ${v[0]} a turn for 3 turns. You heal for half.`,24],
 "Warlock/Demonology":["Damage","Demonic Pact","inv_ability_soulharvesterwarlock_demonicsoul",3,[10,3],"self",v=>`Sacrifice your demon for a ${v[0]} shield. Your hits deal ${v[1]} more for the rest of the battle.`,31],
 "Warlock/Destruction":["Damage","Incinerate","spell_fire_burnout",3,[6,3,1],"foe",v=>`Hit for ${v[0]}, or ${v[0]+v[1]} if the target is already burning. Then burn for ${v[2]} a turn for 2 turns.`,25],
 "Druid/Balance":["Damage","Moonkin Form","spell_nature_forceofnature",3,[10,3],"team",v=>`Gain a ${v[0]} shield. Your team's hits deal ${v[1]} more, this turn and your next 2.`,31],
 "Druid/Feral Combat":["Tank","Primal Bite","ability_racial_cannibalize",3,[6,6],"foe",v=>`Hit for ${v[0]}, or ${v[0]+v[1]} if the target is below half health.`,27],
 "Druid/Restoration":["Healer","Wild Growth","ability_druid_flourish",3,[4,2],"team",v=>`Heal your whole team for ${v[0]}, then ${v[1]} a turn for 2 turns.`,30]};
// The second class move and the second spec move. All real: class ones from the trainers, spec ones from that talent tree (or the ability its capstone is built on).
const CLS2={
 Warrior:{n:"Demoralizing Shout",i:"ability_warrior_warcry",c:1,v:[2],on:"team",d:v=>`Every enemy's hits are ${v[0]} weaker for 2 turns.`},
 Paladin:{n:"Hammer of Justice",i:"spell_holy_sealofmight",c:1,v:[],on:"foe",d:()=>`Stun an enemy. A boss hits a third weaker and can't use a Stoppable move. A helper misses its turn. You can still act.`},
 Hunter:{n:"Hunter's Mark",i:"ability_hunter_snipershot",c:1,v:[2],on:"foe",d:v=>`Your whole team's hits on the target deal ${v[0]} more, this turn and next. You can still act.`},
 Rogue:{n:"Kick",i:"ability_kick",c:1,v:[],on:"foe",d:()=>`The target can't use a Stoppable move this turn. No damage. You can still act.`},
 Priest:{n:"Renew",i:"spell_holy_renew",c:1,v:[4],on:"ally",d:v=>`Heal a teammate for ${v[0]} now, and ${v[0]} a turn for 2 turns.`},
 Shaman:{n:"Healing Stream Totem",i:"inv_spear_04",c:2,v:[3],on:"team",d:v=>`Heal your whole team for ${v[0]} a turn for 3 turns.`},
 Mage:{n:"Evocation",i:"spell_nature_purge",c:0,v:[2],on:"self",d:v=>`Gain ${v[0]} energy. Uses up your turn.`},
 Warlock:{n:"Healthstone",i:"inv_stone_04",c:0,v:[9],once:1,on:"ally",d:v=>`Heal a teammate for ${v[0]}. Once a fight. You can still act.`},
 Druid:{n:"Barkskin",i:"spell_nature_stoneclawtotem",c:1,v:[4],on:"self",d:v=>`Take ${v[0]} less from every hit until your next turn. You can still act.`}};
const SPEC2={
 "Warrior/Arms":{n:"Sweeping Strikes",i:"ability_rogue_slicedice",c:2,v:[8,7],on:"foe",d:v=>`Hit for ${v[0]}, and every other enemy for ${v[1]}.`},
 "Warrior/Fury":{n:"Death Wish",i:"spell_shadow_deathpact",c:1,v:[5,1],on:"self",d:v=>`Your hits deal ${v[0]} more, this turn and next, but you take ${v[1]} more from every hit. You can still act.`},
 "Warrior/Protection":{n:"Last Stand",i:"spell_holy_ashestoashes",c:1,v:[9],rest:3,on:"self",d:v=>`Heal yourself for ${v[0]}. Rests for 2 turns. You can still act.`},
 "Paladin/Holy":{n:"Holy Shock",i:"spell_holy_searinglight",c:2,v:[9,10],on:"any",d:v=>`Hit an enemy for ${v[0]}, or heal a teammate for ${v[1]}.`},
 "Paladin/Protection":{n:"Templar's Bulwark",i:"ability_paladin_shieldofthetemplar",c:2,v:[13],on:"self",d:v=>`Gain a ${v[0]} shield.`},
 "Paladin/Retribution":{n:"Seal of Command",i:"ability_warrior_innerrage",c:1,v:[5],on:"foe",d:v=>`Hit for ${v[0]}. Counts as two stored attacks for Unsealed Wrath.`},
 "Hunter/Beast Mastery":{n:"Summon Hawk",i:"ability_hunter_animalhandler",c:2,v:[3,3],on:"foe",d:v=>`A hawk hits for ${v[0]}, then ${v[1]} a turn for 3 turns.`},
 "Hunter/Marksmanship":{n:"Scatter Shot",i:"ability_golemstormbolt",c:2,v:[6],on:"foe",d:v=>`Hit for ${v[0]}. A boss hits a third weaker and can't use a Stoppable move. A helper misses its turn.`},
 "Hunter/Survival":{n:"Mongoose Bite",i:"ability_hunter_swiftstrike",c:2,v:[8,4],on:"foe",d:v=>`Hit for ${v[0]}, or ${v[0]+v[1]} if the target is bleeding.`},
 "Rogue/Assassination":{n:"Venom",i:"inv_sword_31",c:1,v:[2,2],on:"foe",d:v=>`Hit for ${v[0]}, then poison for ${v[1]} a turn for 3 turns. Sets up Mutilate.`},
 "Rogue/Combat":{n:"Riposte",i:"ability_warrior_challange",c:1,v:[4,3],on:"foe",d:v=>`Hit for ${v[0]} and disarm. The target's hits are ${v[1]} weaker this turn.`},
 "Rogue/Subtlety":{n:"Hemorrhage",i:"spell_shadow_lifedrain",c:2,v:[6,2],on:"foe",d:v=>`Hit for ${v[0]}, then bleed for ${v[1]} a turn for 3 turns.`},
 "Priest/Discipline":{n:"Penance",i:"spell_holy_penance",c:2,v:[3,4],on:"any",d:v=>`Hit an enemy 3 times for ${v[0]}, or heal a teammate 3 times for ${v[1]}.`},
 "Priest/Holy":{n:"Holy Nova",i:"spell_holy_holynova",c:2,v:[2,3],on:"team",d:v=>`Hit every enemy for ${v[0]} and heal your whole team for ${v[1]}.`},
 "Priest/Shadow":{n:"Vampiric Embrace",i:"spell_shadow_unsummonbuilding",c:1,v:[3],on:"self",d:v=>`For 3 turns, each of your hits heals your whole team for ${v[0]}. You can still act.`},
 "Shaman/Elemental":{n:"Flame Shock",i:"spell_fire_flameshock",c:1,v:[3,2],on:"foe",d:v=>`Hit for ${v[0]}, then burn for ${v[1]} a turn for 3 turns.`},
 "Shaman/Enhancement":{n:"Stormstrike",i:"ability_shaman_stormstrike",c:2,v:[9,7],on:"foe",d:v=>`Hit for ${v[0]}. Your next hit deals ${v[1]} more.`},
 "Shaman/Restoration":{n:"Mana Tide Totem",i:"spell_frost_summonwaterelemental",c:1,v:[],rest:4,on:"self",d:()=>`Gain 1 extra energy on each of your next 3 turns. You can still act.`},
 "Mage/Arcane":{n:"Arcane Blast",i:"spell_arcane_blast",c:2,v:[5,2],on:"foe",d:(v,c)=>`Hit for ${v[0]+v[1]*(c?.bl||0)}. Deals ${v[1]} more each time you use it, up to 3 times.`},
 "Mage/Fire":{n:"Pyroblast",i:"spell_fire_fireball02",c:2,v:[6,2],on:"foe",d:v=>`Hit for ${v[0]}, then burn for ${v[1]} a turn for 2 turns.`},
 "Mage/Frost":{n:"Ice Lance",i:"spell_frost_frostblast",c:1,v:[3,5],on:"foe",d:v=>`Hit for ${v[0]}, or ${v[0]+v[1]} if the target is stunned or sheeped.`},
 "Warlock/Affliction":{n:"Siphon Life",i:"spell_shadow_requiem",c:2,v:[2],on:"foe",d:v=>`Drain ${v[0]} a turn for 4 turns. You heal for all of it.`},
 "Warlock/Demonology":{n:"Soul Link",i:"spell_shadow_gathershadows",c:1,v:[2],on:"self",d:v=>`Your demon shares your pain: take ${v[0]} less from every hit for 3 turns. You can still act.`},
 "Warlock/Destruction":{n:"Conflagrate",i:"spell_fire_fireball",c:2,v:[6,6],on:"foe",d:v=>`Hit for ${v[0]}, or ${v[0]+v[1]} if the target is burning. Puts the fire out.`},
 "Druid/Balance":{n:"Insect Swarm",i:"spell_nature_insectswarm",c:1,v:[2,2],on:"foe",d:v=>`Sting for ${v[0]} a turn for 3 turns. The target's hits are ${v[1]} weaker for 2 turns.`},
 "Druid/Feral Combat":{n:"Lacerate",i:"ability_druid_lacerate",c:1,v:[2,2],on:"foe",d:v=>`Hit for ${v[0]}, then bleed for ${v[1]} a turn for 3 turns.`},
 "Druid/Restoration":{n:"Swiftmend",i:"inv_relics_idolofrejuvenation",c:1,v:[6,6],on:"ally",d:v=>`Heal a teammate for ${v[0]}, or ${v[0]+v[1]} if Wild Growth is on them. Uses it up.`}};
// Moves a card can trade one of its own for during a raid. All real, all from that class's trainer (spellbook.json on the site).
// v: numbers, g: which of them gear makes stronger, f: what it does with them.
const ALT={
 Warrior:[{n:"Rend",i:"ability_gouge",c:1,v:[2,3],g:[0,1],on:"foe",d:v=>`Hit for ${v[0]}, then bleed for ${v[1]} a turn for 3 turns.`,f:v=>({hit:v[0],dot:[v[1],3,"bleed"]})},
  {n:"Thunder Clap",i:"spell_nature_thunderclap",c:2,v:[5,2],g:[0],on:"team",d:v=>`Hit every enemy for ${v[0]}. Their hits are ${v[1]} weaker for 2 turns.`,f:v=>({all:v[0],weakAll:[v[1],2]})},
  {n:"Execute",i:"inv_sword_48",c:2,v:[7,9],g:[0,1],on:"foe",d:v=>`Hit for ${v[0]}, or ${v[0]+v[1]} if the target is below a third of its health.`,f:v=>({hit:v[0],low:v[1]})}],
 Paladin:[{n:"Consecration",i:"spell_holy_innerfire",c:2,v:[3,3],g:[0,1],on:"team",d:v=>`Hit every enemy for ${v[0]}, then ${v[1]} a turn for 2 turns.`,f:v=>({all:v[0],dotAll:[v[1],2,"holy"]})},
  {n:"Flash of Light",i:"spell_holy_flashheal",c:1,v:[9],g:[0],on:"ally",d:v=>`Heal a teammate for ${v[0]}.`,f:v=>({heal:v[0]})},
  {n:"Hammer of Wrath",i:"ability_thunderclap",c:2,v:[7,9],g:[0,1],on:"foe",d:v=>`Hit for ${v[0]}, or ${v[0]+v[1]} if the target is below a third of its health.`,f:v=>({hit:v[0],low:v[1]})}],
 Hunter:[{n:"Serpent Sting",i:"ability_hunter_quickshot",c:1,v:[2],g:[0],on:"foe",d:v=>`Poison for ${v[0]} a turn for 4 turns. You can still act.`,f:v=>({dot:[v[0],4,"poison"],free:1})},
  {n:"Multi-Shot",i:"ability_upgrademoonglaive",c:2,v:[7],g:[0],on:"team",d:v=>`Hit every enemy for ${v[0]}.`,f:v=>({all:v[0]})},
  {n:"Feign Death",i:"ability_rogue_feigndeath",c:1,v:[],g:[],on:"self",d:()=>`Until your next turn, an attack aimed at you misses. You can still act.`,f:()=>({hide:1,free:1})}],
 Rogue:[{n:"Rupture",i:"ability_rogue_rupture",c:2,v:[4],g:[0],on:"foe",d:v=>`Bleed for ${v[0]} a turn for 4 turns.`,f:v=>({dot:[v[0],4,"bleed"]})},
  {n:"Evasion",i:"spell_shadow_shadowward",c:1,v:[5],g:[],on:"self",d:v=>`Take ${v[0]} less from every hit until your next turn. You can still act.`,f:v=>({def:[v[0],1],free:1})},
  {n:"Kidney Shot",i:"ability_rogue_kidneyshot",c:2,v:[6],g:[0],on:"foe",d:v=>`Hit for ${v[0]} and stun. A boss hits a third weaker and can't use a Stoppable move. A helper misses its turn.`,f:v=>({hit:v[0],stop:1})}],
 Priest:[{n:"Shadow Word: Pain",i:"spell_shadow_shadowwordpain",c:1,v:[2],g:[0],on:"foe",d:v=>`Pain for ${v[0]} a turn for 4 turns.`,f:v=>({dot:[v[0],4,"pain"]})},
  {n:"Prayer of Healing",i:"spell_holy_prayerofhealing02",c:2,v:[6],g:[0],on:"team",d:v=>`Heal your whole team for ${v[0]}.`,f:v=>({healAll:v[0]})},
  {n:"Psychic Scream",i:"spell_shadow_psychicscream",c:1,v:[3],g:[],on:"team",d:v=>`Every helper misses its turn. A boss's hits are ${v[0]} weaker this turn. You can still act.`,f:v=>({fear:v[0],free:1})}],
 Shaman:[{n:"Earth Shock",i:"spell_nature_earthshock",c:1,v:[5],g:[0],on:"foe",d:v=>`Hit for ${v[0]}. The target can't use a Stoppable move this turn.`,f:v=>({hit:v[0],mute:1})},
  {n:"Chain Heal",i:"spell_nature_healingwavegreater",c:2,v:[8,4],g:[0,1],on:"ally",d:v=>`Heal a teammate for ${v[0]} and the others for ${v[1]}.`,f:v=>({heal:v[0],healRest:v[1]})},
  {n:"Stoneskin Totem",i:"spell_nature_stoneskintotem",c:1,v:[2],g:[],on:"team",d:v=>`Your whole team takes ${v[0]} less from every hit until your next turn.`,f:v=>({defAll:[v[0],1]})}],
 Mage:[{n:"Counterspell",i:"spell_frost_iceshock",c:1,v:[2],g:[],on:"foe",d:v=>`The target can't use a Stoppable move, and its hits are ${v[0]} weaker this turn. You can still act.`,f:v=>({mute:1,weak:[v[0],1],free:1})},
  {n:"Fire Blast",i:"spell_fire_fireball",c:1,v:[3],g:[0],on:"foe",d:v=>`Hit for ${v[0]}. You can still act.`,f:v=>({hit:v[0],free:1})},
  {n:"Blizzard",i:"spell_frost_icestorm",c:2,v:[6,2],g:[0],on:"team",d:v=>`Hit every enemy for ${v[0]}. Their hits are ${v[1]} weaker this turn.`,f:v=>({all:v[0],weakAll:[v[1],1]})}],
 Warlock:[{n:"Corruption",i:"spell_shadow_abominationexplosion",c:1,v:[3],g:[0],on:"foe",d:v=>`Corrupt the target for ${v[0]} a turn for 3 turns.`,f:v=>({dot:[v[0],3,"rot"]})},
  {n:"Drain Life",i:"spell_shadow_lifedrain02",c:2,v:[7],g:[0],on:"foe",d:v=>`Hit for ${v[0]} and heal yourself for ${v[0]}.`,f:v=>({hit:v[0],me:v[0]})},
  {n:"Curse of Weakness",i:"spell_shadow_curseofmannoroth",c:1,v:[3],g:[],on:"foe",d:v=>`The target's hits are ${v[0]} weaker for 2 turns. You can still act.`,f:v=>({weak:[v[0],2],free:1})}],
 Druid:[{n:"Moonfire",i:"spell_nature_starfall",c:1,v:[3,2],g:[0,1],on:"foe",d:v=>`Hit for ${v[0]}, then burn for ${v[1]} a turn for 3 turns.`,f:v=>({hit:v[0],dot:[v[1],3,"arcane"]})},
  {n:"Faerie Fire",i:"spell_nature_faeriefire",c:1,v:[2],g:[],on:"foe",d:v=>`Your whole team's hits on the target deal ${v[0]} more, this turn and next. You can still act.`,f:v=>({hm:[v[0],2],free:1})},
  {n:"Innervate",i:"spell_nature_lightning",c:1,v:[],g:[],rest:5,on:"self",d:()=>`Gain 1 extra energy on each of your next 3 turns. Rests for 4 turns. You can still act.`,f:()=>({rush:3,free:1})}]};
// Team combos: one card sets the target up, and a teammate's big move (2 energy or more) pays it off. Never with your own set-up.
const SICK=/poison|swarm|drain|siphon|pain|rot/,BURN=/burn|arcane/,FIGHTER=/Warrior|Paladin\/[PR]|Hunter|Rogue|Enhancement|Feral/;
const COMBO={
 bleed:{n:"Blood in the water",i:"ability_gouge",set:"Bleeding",who:"fighter",v:4,d:"A fighter's big move on a target a teammate made bleed deals 4 more."},
 burn:{n:"Fan the flames",i:"spell_fire_burnout",set:"Burning",who:"caster",v:3,d:"A caster's big move on a target a teammate set alight deals 3 more, and 3 to every other enemy."},
 stun:{n:"Caught off guard",i:"spell_frost_stun",set:"Stunned",who:"anyone",v:1,d:"Anyone's big move on a target a teammate stunned or sheeped gives back 1 energy."},
 sick:{n:"Feed on weakness",i:"ability_rogue_deadlybrew",set:"Poisoned or cursed",who:"anyone",v:4,d:"Anyone's big move on a target a teammate poisoned or cursed heals your most hurt teammate for 4."}};
function combo(s,a,c){if(!s.raid||!c)return null;const by=q=>c.dots.some(d=>d.src!=null&&d.src!==a.id&&q.test(d.kind)),f=FIGHTER.test(a.k);
  return f&&by(/bleed/)?"bleed":!f&&by(BURN)?"burn":(c.stun||c.daze)&&c.zb!=null&&c.zb!==a.id?"stun":by(SICK)?"sick":null}
// What a move can set up, and whether it can pay one off. For showing which cards go together.
const SETS={"Warrior.1":"stun","Paladin.3":"stun","Mage.1":"stun","Hunter/Marksmanship.4":"stun","Hunter/Survival.2":"bleed","Rogue/Subtlety.4":"bleed","Druid/Feral Combat.4":"bleed","Shaman/Elemental.4":"burn","Mage/Fire.4":"burn","Warlock/Destruction.2":"burn","Rogue/Assassination.4":"sick","Druid/Balance.4":"sick","Warlock/Affliction.2":"sick","Warlock/Affliction.4":"sick"};
const sets=(c,m0)=>{const m=bm(m0),x=m>=10?m-10:c.sw?.[m];if(x!=null){const a=ALT[cls(c.k)][x],f=a.f(a.v),k=(f.dot||f.dotAll||[])[2]||"";return f.stop?"stun":k==="bleed"?"bleed":BURN.test(k)?"burn":SICK.test(k)?"sick":null}return SETS[(m===1||m===3?cls(c.k):c.k)+"."+m]||null};
const pays=(c,m)=>{const v=mv(c,m);return m!==5&&v.c>1&&/foe|any/.test(v.on)?FIGHTER.test(c.k)?"fighter":"caster":null};
// Raid bosses live in raid.js. It fills BOSS and R; without it, everything here works the same.
const BOSS={},R={};
const GAIN=4,CAP=8,RAGE=9; // energy a turn, most you can save, round the enrage starts
const role=k=>SPEC[k]?SPEC[k][0]:"Boss",cls=k=>k.split("/")[0];
const full=k=>BOSS[k]?BOSS[k].hp:SPEC[k][7]||HP[role(k)];
// Gear makes moves stronger. These are the numbers that grow with a card's power; turns, energy and damage taken stay as they are.
const GROW=(k,m)=>{const c=cls(k);return m===1?/Warrior|Rogue|Priest|Shaman|Druid/.test(c)?[0]:[]:m===3?/Priest|Shaman|Warlock/.test(c)?[0]:[]:m===4?({"Warrior/Fury":[0],"Rogue/Combat":[0],"Priest/Shadow":[0],"Shaman/Restoration":[],"Warlock/Demonology":[],"Druid/Balance":[0]})[k]||[0,1,2]:m===2?({"Rogue/Combat":[0],"Priest/Shadow":[0],"Shaman/Enhancement":[]})[k]||[0,1,2]:[0]};
// A move ranks up once gear has added enough power: 25 for the first class move, 50 for the second.
const RANK=[25,50],R1={Warrior:"Gives you 1 energy.",Paladin:"Also heals them for 5.",Hunter:"You can still act.",Rogue:"Its next hit always crits.",Priest:"Also lifts one harmful effect.",Shaman:"Lasts one more turn.",Mage:"You can still act.",Warlock:"Costs 2 less health.",Druid:"They can act at once."},
 R2={Warrior:"One weaker still.",Paladin:"Costs no energy.",Hunter:"Lasts one more turn.",Rogue:"Its hits are also 3 weaker this turn.",Priest:"Lasts one more turn.",Shaman:"Costs 1 less energy.",Mage:"One more energy.",Warlock:"Heals 5 more.",Druid:"Lasts one more turn."};
// Some classes have one huge move. It works once in a whole raid, whoever wins the fight.
const BIG={
 Warrior:{n:"Recklessness",i:"ability_criticalstrike",d:()=>"Every hit you land is a critical strike, this turn and your next 2. You take 3 more from every hit."},
 Paladin:{n:"Lay on Hands",i:"spell_holy_layonhands",d:()=>"Heal a teammate to full health."},
 Hunter:{n:"Rapid Fire",i:"ability_hunter_runningshot",d:()=>"This turn you can keep acting until the energy runs out, and your moves don't need to rest."},
 Warlock:{n:"Soulstone",i:"inv_misc_orb_04",d:()=>"Store a teammate's soul. The next time they fall this fight, they get up with half their health."},
 Druid:{n:"Tranquility",i:"spell_nature_tranquility",d:()=>"Heal your whole team for 10 now, and 10 a turn for 2 turns."}};
for(const c in BIG)Object.assign(BIG[c],{c:0,v:[],big:1,on:/Paladin|Warlock/.test(c)?"ally":c==="Druid"?"team":"self"});
const grown=(k,m,pw)=>{const v=move(k,m).v.slice();for(const i of GROW(k,m))if(v[i]!=null)v[i]=Math.round(v[i]*pw/100);return v};
// Works out a card's numbers from its stats, once, when a fight starts.
// c.sw: slots holding a traded move. c.rkd: slots ranked up at a campfire. A ranked class move gets its rank 2 words, anything else is a quarter stronger.
const gearUp=(c,g)=>{c.g=g;c.V=[0,1,2,3,4].map(m=>{const x=c.sw?.[m],pw=(g.pw||100)*(c.rkd?.includes(m)&&!words2(c,m)?1.25:1);if(x==null)return grown(c.k,m,pw);const a=ALT[cls(c.k)][x],v=a.v.slice();for(const i of a.g)v[i]=Math.round(v[i]*pw/100);return v});return c};
const words2=(c,m)=>(m===1||m===3)&&c.sw?.[m]==null,canRank=(c,m)=>words2(c,m)||(c.sw?.[m]!=null?ALT[cls(c.k)][c.sw[m]].g.length>0:GROW(c.k,m).length>0);
// In draw-a-hand fights (deck.js) a move number also says if the card is rare, epic or a lucky draw. 10 and up is a learned move.
const bm=m=>m%100,qm=m=>(m/100|0)%10;
const mv=(c,m0)=>{const m=bm(m0);return m>=10?ALT[cls(c.k)][m-10]:mv0(c,m)};
const mv0=(c,m)=>c.sw?.[m]!=null?ALT[cls(c.k)][c.sw[m]]:move(c.k,m);
const scales=(c,m)=>bm(m)>=10?mv(c,m).g.length>0:GROW(c.k,bm(m)).length>0;
const val=(c,m)=>{if(m<=5&&!c.q&&!c.dbl)return c.V?c.V[m]:mv(c,m).v;const b=bm(m),q=m>=100?qm(m):c.qb===b?c.q:0,x=(q?q===2?1.5:1.25:1)*(c.dbl&&c.qb===b?2:1),was=b<5?c.V?c.V[b]:mv(c,m).v:null,pw=(c.g?.pw||100)/100,v=(was||mv(c,m).v).slice();for(const i of b<5?GROW(c.k,b):mv(c,m).g)if(v[i]!=null)v[i]=Math.round(v[i]*x*(was?1:pw));return v};
const rank=(c,m0)=>{const m=bm(m0);return rank0(c,m)},rank0=(c,m)=>words2(c,m)&&(m===1&&c.g?.r1||m===3&&c.g?.r2||c.rkd?.includes(m))?1:0;
const card=(k,id)=>({k,id,hp:full(k),max:full(k),vul:0,daze:0,off:0,n:0,ph:0,emp:0,ward:0,frail:0,fh:0,sh:0,stun:0,sil:0,sheep:0,zb:null,cb:0,dots:[],hots:[],wound:0,hide:0,bop:0,plus:0,thorn:0,mark:null,weak:null,seal:0,fury:0,rush:0,inf:0,form:0,ap:0,comb:0,pact:0,pet:0,cd:[0,0,0,0],up:null,hm:null,def:null,ve:0,bl:0,mute:0,done:0,reb:0,sure:0,soul:0,rapid:0,wise:50,sp:0,st:0,free:0,pl:0,pb:0,q:0,qb:-1,dbl:0,cst:null,lead:0,fm:"",tg:null,cdr:0,vg:0,dk:0});
const start=(a,b,first=0)=>{const s={t:[a.map((k,i)=>card(k,i)),b.map((k,i)=>card(k,i))],en:[0,0],trap:[0,0],wf:[0,0],mend:[0,0],moon:[0,0],wn:[0,0],mn:[0,0],hn:[0,0],turn:first,round:1,first,ev:null};s.en[1-first]=1;s.en[first]=-1;begin(s);return s};
const clone=s=>({t:s.t.map(x=>x.map(c=>({...c,dots:c.dots.map(d=>({...d})),hots:c.hots.map(d=>({...d})),mark:c.mark&&{...c.mark},weak:c.weak&&{...c.weak},up:c.up&&{...c.up},hm:c.hm&&{...c.hm},def:c.def&&{...c.def},cd:c.cd.slice()}))),en:s.en.slice(),trap:s.trap.slice(),wf:s.wf.slice(),mend:s.mend.slice(),moon:s.moon.slice(),wn:s.wn.slice(),mn:s.mn.slice(),hn:s.hn.slice(),sim:1,raid:s.raid,rage:s.rage,who:s.who,seed:s.seed,mul:1,cur:s.cur,turn:s.turn,round:s.round,first:s.first,ev:null,tw:s.tw,bf:s.bf,anc:s.anc,kin:s.kin,home:s.home,ut:s.ut,hb:0,dk:s.dk&&{...s.dk,hand:s.dk.hand.slice()}});
const up=c=>c.hp>0,alive=(s,p)=>s.t[p].some(p&&s.raid?c=>up(c)&&BOSS[c.k].main:up),over=s=>!alive(s,0)||!alive(s,1);
const say=(s,o)=>{if(s.ev)s.ev.push(o)};
const seen=(s,p)=>{const l=s.t[p].filter(c=>up(c)&&!c.off),v=l.filter(c=>!c.hide&&!c.st);return v.length?v:l};
function die(s,p,c){c.hp=0;c.sh=0;c.dots=[];c.hots=[];c.stun=c.sil=c.sheep=c.hide=c.bop=c.plus=c.thorn=c.seal=c.fury=c.rush=c.inf=c.form=c.ap=c.comb=c.pact=c.pet=c.wound=c.vul=c.daze=c.ward=c.frail=0;c.ve=c.bl=c.mute=c.sure=c.rapid=0;c.mark=c.weak=c.up=c.hm=c.def=null;say(s,{e:"die",p,i:c.id});if(s.raid&&p)R.fell(s,c)}
// Raw loss of health, after everything that changes a hit has been worked out.
function lose(s,p,c,n,kind,crit){if(!up(c)||n<=0)return 0;let left=n;const ab=Math.min(c.sh,left);c.sh-=ab;left-=ab;const took=Math.min(c.hp,left);c.hp-=left;if(c.sheep){c.sheep=0;c.stun=0;say(s,{e:"wake",p,i:c.id})}
  if(c.mark)c.mark.n+=n/2;say(s,{e:"dmg",p,i:c.id,n:left,ab,kind,crit});if(c.hp<=0&&c.g?.save&&!c.saved){c.saved=1;c.hp=1;say(s,{e:"stand",p,i:c.id,hp:1,t:"Last Stand"})}if(c.hp<=0){const up2=c.soul;die(s,p,c);if((up2||s.anc)&&!p){const half=up2;if(up2)c.soul=0;else s.anc=0;c.hp=half?Math.ceil(c.max/2):Math.min(c.max,10);c.done=1;say(s,{e:"rez",p,i:c.id})}}return took}
function heal(s,p,c,n){if(!up(c))return;const by=s.dk&&!p&&s.who&&!s.who[0]?s.t[0][s.who[1]]:null;if(by&&s.acting){if(s.hb){n+=s.hb;s.hb=0}n+=by.g?.healp||0}n*=s.hc||1;if(by?.g?.aegis&&s.acting&&s.hc>1)shield(s,p,c,by.g.aegis);if(c.wound)n=Math.floor(n/2);n=Math.min(n,c.max-c.hp);if(n<=0)return;c.hp+=n;say(s,{e:"heal",p,i:c.id,n,crit:s.hc>1})}
function shield(s,p,c,n){c.sh=Math.min(25,c.sh+n);say(s,{e:"shield",p,i:c.id,n})}
// What a hit would do to its target, before shields.
function worth(s,p,a,c,n,pierce){const q=1-p;n+=(a.cb||0)+(a.pb||0)+(a.vg||0)+(a.g?.vsd&&c.dots.length?a.g.vsd:0)+a.plus+(s.wf[p]?s.wn[p]:0)+(s.moon[p]?s.mn[p]:0)+(a.inf?a.infn||6:0)+(a.form?val(a,2)[0]:0)+(a.ap?val(a,2)[0]:0)+(a.comb?val(a,2)[1]*(4-a.comb):0)+(a.pact?val(a,2)[1]:0)+(a.k==="Mage/Frost"&&a.sh>0?val(a,2)[1]:0)-(a.weak?a.weak.n:0)+(a.up?a.up.n:0)+(c.hm?c.hm.n:0)+(s.raid?0:s.round>=RAGE?(s.round-RAGE+1)*2:0);if(s.raid)n=R.hit(s,p,a,c,n);
  if(c.bop)return 0;if(!pierce&&role(c.k)!=="Tank"&&s.t[q].some(x=>x!==c&&up(x)&&role(x.k)==="Tank"&&!x.stun))n=Math.ceil(n*.67);if(c.form)n-=SPEC["Priest/Shadow"][4][1];if(c.def)n-=c.def.n;if(c.up)n+=c.up.d;if(c.rk)n+=3;if(a.g?.exec&&c.hp*4<=c.max)n=Math.ceil(n*1.5);return Math.max(0,n)}
function hit(s,p,a,c,n,pierce){if(!up(c)||!up(a))return 0;const q=1-p;n=worth(s,p,a,c,n,pierce);const first=!a.fh;a.plus=0;a.cb=0;a.pb=0;a.fh=1;
  // A critical strike doubles the hit. It's a real chance, so the numbers shown before you commit never count on it.
  const crit=!p&&a.g&&n>0&&(a.sure>0||a.g.shat&&(c.stun||c.daze)||a.rk>0||!s.sim&&Math.random()*100<a.g.crit);if(crit){n=Math.round(n*(a.g.critx?2.5:2));if(s.dk){const g=a.g;if(g.veng)a.vg=Math.min(g.veng,a.vg+1);if(g.cdraw&&!a.cdr){a.cdr=1;root.DECK.take(s,g.cdraw)}}if(a.g.critE&&!a.ce){a.ce=1;s.en[p]=Math.min(CAP+2,s.en[p]+1)}}if(a.sure>0)a.sure--;if(a.ap)a.ap--;if(a.comb)a.comb--;if(!n){say(s,{e:"immune",p:q,i:c.id});return 0}
  const got=lose(s,q,c,n,"hit",crit);if(crit&&a.g.deep)dot(s,q,c,a.g.deep,2,"bleed");if(crit&&a.g.ignite)dot(s,q,c,a.g.ignite,2,"burn");if(p&&s.dk&&up(c)&&cls(c.k)==="Warrior")root.DECK.gain(s,c,1);if(first&&a.g?.leech)heal(s,p,a,a.g.leech);if(a.ve&&got>0)for(const x of s.t[p])heal(s,p,x,val(a,4)[0]);
  if(up(c)&&s.mend[q]>0){s.mend[q]--;heal(s,q,c,s.hn[q])}
  {const th=c.thorn+(c.g?.thorn||0);if(th&&up(a))lose(s,p,a,th,"thorn")};if(s.raid&&up(a))R.thorns(s,p,a,c);if(p&&got>0&&s.tw==="drain"&&up(a)&&BOSS[a.k]?.main)heal(s,1,a,Math.ceil(got/6));return got}
const healer=k=>role(k)==="Healer";
const move=(k,m)=>BOSS[k]?BOSS[k].m[m]:m===5?BIG[cls(k)]:m===1?CLS[cls(k)]:m===3?CLS2[cls(k)]:m===4?SPEC2[k]:m===2?{n:SPEC[k][1],i:SPEC[k][2],c:SPEC[k][3],v:SPEC[k][4],on:SPEC[k][5],d:SPEC[k][6]}
  :{n:healer(k)?"Smite or mend":"Attack",i:healer(k)?"spell_holy_flashheal":role(k)==="Tank"?"ability_defend":"inv_sword_04",c:1,v:[BASIC[role(k)]],on:healer(k)?"any":"foe",
    d:v=>healer(k)?`Hit an enemy for ${v[0]}, or heal a teammate for ${v[0]+1}.`:role(k)==="Tank"?`Hit for ${v[0]} and gain a 3 shield.`:`Hit for ${v[0]}.`};
const cost=(c,m)=>{if(c.cst!=null)return c.cst;if(!c.dk||bm(m)===5)return cost0(c,bm(m));if(c.free)return 0;return Math.max(0,cost0(c,bm(m))-(m>=1000?1:0)-(qm(m)&&!scales(c,m)?1:0)-(c.rapid?1:0)-(c.lead||0))};
const cost0=(c,m)=>m===3&&rank(c,3)&&cls(c.k)==="Paladin"?0:Math.max(0,mv(c,m).c-(m===2&&c.g?.cheap||m===0&&c.g?.swift||m===3&&rank(c,3)&&cls(c.k)==="Shaman"?1:0));
function can(s,p,i,m){const c=s.t[p][i],hand=!p&&s.dk;if(!up(c)||c.done&&!hand||c.stun)return false;const v=mv(c,m);if(s.en[p]<cost(c,m))return false;if(hand)m=bm(m);if(m===5)return !!(c.big&&v)&&!c.sil;if(m&&(c.sil||!hand&&c.cd[m-1]&&!c.rapid)||m===2&&c.form)return false;
  if(v.on==="dead")return !c.reb&&s.t[p].some(x=>!up(x));if(m===1&&words2(c,1)&&cls(c.k)==="Warlock")return c.hp>v.v[0]-(rank(c,1)?2:0);return true}
// Who a move can be aimed at: [side, index] pairs. Moves with no target give one entry, null.
function aims(s,p,i,m){const on=mv(s.t[p][i],m).on,f=()=>seen(s,1-p).map(c=>[1-p,c.id]),a=()=>s.t[p].filter(up).map(c=>[p,c.id]);
  return on==="foe"?f():on==="ally"?a():on==="any"?[...f(),...a()]:on==="dead"?s.t[p].filter(c=>!up(c)).map(c=>[p,c.id]):[null]}
function act(s,p,i,m,to){s.cur=m;if(s.raid)s.who=[p,i];if(p&&s.raid)return R.act(s,i,m,to);const a=s.t[p][i];if(m===5)return huge(s,p,a,to);if(!p&&s.dk&&!s.acting){s.acting=1;root.DECK.play(s,i,m,to,b=>act(s,p,i,b,to));s.acting=0;return}
  const heals=to?to[0]===p:mv(a,m).on==="team"||s.dk&&mv(a,m).on==="self";s.hc=heals&&a.g&&(a.rk>0||!s.sim&&Math.random()*100<a.g.crit)?2:1;if(a.ce)a.ce=0;const big=a.g?.surge&&m===2;play(s,p,i,m,to);if(s.raid&&!p)for(const x of s.t[1])if((x.stun||x.daze)&&x.zb==null)x.zb=i;s.hc=1;if(big)a.sure=1;if(a.rapid&&s.en[p]>0)a.done=0}
// The once-a-raid moves. None of them use up the turn.
function huge(s,p,a,to){const c=to?s.t[to[0]][to[1]]:null,b=BIG[cls(a.k)],tell=(x,t)=>say(s,{e:"buff",p,i:x.id,t});a.big=0;say(s,{e:"move",p,i:a.id,m:5,to,n:b.n,ic:b.i});switch(cls(a.k)){
  case"Warrior":a.rk=3;tell(a,"Reckless");return;
  case"Paladin":heal(s,p,c,99);R.lift&&R.lift(s,c);return;
  case"Hunter":a.rapid=1;a.done=0;if(s.dk)root.DECK.take(s,2);tell(a,"Rapid Fire");return;
  case"Warlock":c.soul=1;tell(c,"Soulstone");return;
  case"Druid":for(const x of s.t[p])if(up(x)){heal(s,p,x,10);x.hots.push({n:10,t:2})}return}}
function play(s,p,i,m,to){const a=s.t[p][i],v=mv(a,m),k=!p&&m!==5&&v.c>1&&to&&to[0]===1&&combo(s,a,s.t[1][to[1]]),c=k&&s.t[1][to[1]],z=COMBO[k||"bleed"],kin=s.kin||0;
  if(k){const n=(k==="bleed"||k==="burn"?z.v:0)+kin;a.cb=n}play1(s,p,i,m,to);
  if(!k)return;say(s,{e:"combo",p:1,i:c.id,t:z.n,k});if(a.cb){const n=a.cb;a.cb=0;lose(s,1,c,n,"combo")}
  if(k==="burn")for(const x of seen(s,1))if(x!==c)lose(s,1,x,z.v,"combo");if(k==="stun")s.en[0]=Math.min(CAP+2,s.en[0]+1);
  if(k==="sick"){const x=s.t[0].filter(up).sort((x,y)=>y.max-y.hp-x.max+x.hp)[0];if(x)heal(s,0,x,z.v)}}
function play1(s,p,i,m,to){const a=s.t[p][i],mv=BT.mv(a,m),v=val(a,m),rk=rank(a,m),g=a.g||{},q=1-p,c=to?s.t[to[0]][to[1]]:null,foe=to&&to[0]===q;
  s.en[p]-=cost(a,m);a.done=1;if(m)a.cd[m-1]=m===2&&g.fresh||m===1&&g.bless||m===4&&g.quick4?1:mv.once?99:mv.rest||2;say(s,{e:"move",p,i,m,to,n:mv.n,ic:mv.i});
  // A trap stops the first attack that reaches the team.
  const inf=a.inf?a.infn||6:0;
  const trapped=()=>{if(!s.trap[q])return false;s.trap[q]=0;a.plus=0;say(s,{e:"trap",p,i});return true};
  const others=()=>seen(s,q).filter(x=>x!==c);
  if(m===0){if(!foe){heal(s,p,c,v[0]+1+inf);if(s.raid)R.lift(s,c);if(g.spread){const x=s.t[p].filter(y=>up(y)&&y!==c).sort((y,z)=>y.hp-y.max-z.hp+z.max)[0];if(x)heal(s,p,x,Math.ceil((v[0]+1)/2))}return}if(!trapped()){hit(s,p,a,c,v[0]);if(a.fury&&up(c))hit(s,p,a,c,v[0]);
      // Rare items that change the basic attack.
      if(g.again&&up(c)&&up(a))hit(s,p,a,c,g.again);if(g.cleave&&up(a))for(const x of others())hit(s,p,a,x,Math.ceil(v[0]/2));if(up(c)&&!c.bop){if(g.rend)dot(s,q,c,g.rend,2,"bleed");if(g.chill)c.weak={n:Math.max(g.chill,c.weak?.n||0),t:Math.max(1,c.weak?.t||0)};if(g.mute){c.mute=1;say(s,{e:"buff",p:q,i:c.id,t:"Interrupted"})}}}if(!up(a))return;if(role(a.k)==="Tank")shield(s,p,a,3);if(a.k==="Paladin/Retribution")a.seal=Math.min(3,a.seal+1);return}
  // The second class move, and traded ones.
  if(m>=10||a.sw?.[m]!=null){const f=mv.f(v),on=c,foes=()=>s.t[q].filter(x=>up(x)&&!x.off),wk=(x,w)=>{if(up(x)&&!x.bop){x.weak={n:Math.max(w[0],x.weak?.n||0),t:Math.max(w[1],x.weak?.t||0)};say(s,{e:"buff",p:q,i:x.id,t:"Weaker hits"})}},halt=x=>{if(x.bop||!up(x))return;if(BOSS[x.k]?.main)R.daze(s,x);else{x.stun=1;say(s,{e:"stun",p:q,i:x.id})}};
    if(f.free){a.done=0}
    if(f.hit){const kd={bleed:()=>on.dots.some(d=>d.kind==="bleed"),stun:()=>on.stun||on.daze,stealth:()=>a.st};for(let j=0;j<(f.x||1);j++)if(up(a))hit(s,p,a,on,f.hit+(f.low&&on.hp*3<on.max?f.low:0)+(f.vs&&kd[f.vs[1]]()?f.vs[0]:0))}
    if(f.hurt&&up(a)){a.hp=Math.max(1,a.hp-f.hurt);say(s,{e:"dmg",p,i,n:f.hurt,ab:0,kind:"tap"})}if(f.sh)shield(s,p,a,f.sh);if(f.shTo)shield(s,p,on,f.shTo);if(f.shAll)for(const x of s.t[p])if(up(x))shield(s,p,x,f.shAll);if(f.thorn)a.thorn=Math.max(a.thorn,f.thorn);if(f.thornTo)on.thorn=Math.max(on.thorn,f.thornTo);if(f.trap)s.trap[p]=1;if(f.bop){a.bop=1;say(s,{e:"buff",p,i,t:"Protected"})}
    const boost=(x,u)=>{if(!up(x))return;x.up={n:Math.max(u[0],x.up?.n||0),t:Math.max(u[1],x.up?.t||0),d:x.up?.d||0,i:mv.i,nm:mv.n};say(s,{e:"buff",p,i:x.id,t:mv.n})};if(f.up)boost(a,f.up);if(f.upTo)boost(on,f.upTo);if(f.upAll)for(const x of s.t[p])boost(x,f.upAll);if(f.plus)a.plus+=f.plus;if(f.sure){a.sure=Math.max(1,a.sure);say(s,{e:"buff",p,i,t:mv.n})}
    if(f.en)s.en[p]=Math.min(CAP+2,s.en[p]+f.en);if(f.lift&&s.raid)R.lift(s,on);if(f.hotAll)for(const x of s.t[p])if(up(x))x.hots.push({n:f.hotAll[0],t:f.hotAll[1]});if(f.all)for(const x of foes())if(up(a))hit(s,p,a,x,f.all);if(f.me)heal(s,p,a,f.me);
    if(f.dot)dot(s,q,on,...f.dot);if(f.dotAll)for(const x of foes())dot(s,q,x,...f.dotAll);if(f.stop)halt(on);if(f.mute&&up(on)){on.mute=1;say(s,{e:"buff",p:q,i:on.id,t:"Interrupted"})}
    if(f.weak)wk(on,f.weak);if(f.weakAll)for(const x of foes())wk(x,f.weakAll);if(f.fear)for(const x of foes())if(BOSS[x.k]?.main)wk(x,[f.fear,1]);else halt(x);
    if(f.hm&&up(on)){on.hm={n:f.hm[0],t:f.hm[1]};say(s,{e:"buff",p:q,i:on.id,t:mv.n})}
    if(f.heal)heal(s,p,on,f.heal+inf);if(f.hot&&up(on))on.hots.push({n:f.hot[0],t:f.hot[1]});if(f.healRest)for(const x of s.t[p])if(x!==on)heal(s,p,x,f.healRest);if(f.healAll)for(const x of s.t[p])heal(s,p,x,f.healAll+(inf?2:0));
    if(f.def){a.def={n:f.def[0],t:f.def[1],i:mv.i};say(s,{e:"buff",p,i,t:mv.n})}if(f.defAll)for(const x of s.t[p])if(up(x)){x.def={n:Math.max(f.defAll[0],x.def?.n||0),t:Math.max(f.defAll[1],x.def?.t||0),i:mv.i};say(s,{e:"buff",p,i:x.id,t:"Stoneskin"})}
    if(f.hide){a.hide=1;say(s,{e:"buff",p,i,t:"Hidden"})}if(f.rush){a.rush=f.rush;say(s,{e:"buff",p,i,t:mv.n})}return}
  if(m===1)switch(cls(a.k)){
    case"Warrior":if(!trapped()){hit(s,p,a,c,v[0]);if(up(c)&&!c.bop){if(BOSS[c.k]?.main)R.daze(s,c);else{c.stun=1;say(s,{e:"stun",p:q,i:c.id})}}}if(rk)s.en[p]=Math.min(CAP+2,s.en[p]+1);return;
    case"Paladin":c.bop=1;if(rk)heal(s,p,c,5);say(s,{e:"buff",p,i:c.id,t:"Protected"});return;
    case"Hunter":s.trap[p]=1;if(rk)a.done=0;return;
    case"Rogue":a.hide=1;a.plus+=v[0];if(rk)a.sure=1;say(s,{e:"buff",p,i,t:"Hidden"});return;
    case"Priest":shield(s,p,c,v[0]);if(rk&&s.raid)R.lift(s,c);return;
    case"Shaman":s.wf[p]=2+rk;s.wn[p]=v[0];return;
    case"Mage":if(rk)a.done=0;if(BOSS[c.k]?.main)R.daze(s,c,2);else if(!trapped()&&!c.bop){c.stun=1;c.sheep=1;say(s,{e:"sheep",p:q,i:c.id})}return;
    case"Warlock":a.hp-=v[0]-rk*2;s.en[p]=Math.min(CAP+2,s.en[p]+v[1]+(a.g?.tap||0));a.done=0;say(s,{e:"dmg",p,i,n:v[0]-rk*2,ab:0,kind:"tap"});return;
    case"Druid":{a.reb=1;const keep=c.reb;Object.assign(c,card(c.k,c.id),{hp:Math.min(c.max,v[0]),done:rk?0:1,reb:keep,g:c.g,V:c.V,sw:c.sw,rkd:c.rkd,big:c.big,max:c.max,saved:c.saved,dk:c.dk});say(s,{e:"rez",p,i:c.id});return}}
  const stop=()=>{if(c.bop||!up(c))return;if(BOSS[c.k]?.main)R.daze(s,c);else{c.stun=1;say(s,{e:"stun",p:q,i:c.id})}},free=t=>{a.done=0;say(s,{e:"buff",p,i,t})};
  if(m===3)switch(cls(a.k)){
    case"Warrior":for(const x of s.t[q])if(up(x)&&!x.off){x.weak={n:Math.max(v[0]+rk,x.weak?.n||0),t:2};say(s,{e:"buff",p:q,i:x.id,t:"Weaker hits"})}return;
    case"Paladin":stop();a.done=0;return;
    case"Hunter":c.hm={n:v[0],t:2+rk};say(s,{e:"buff",p:q,i:c.id,t:"Hunter's Mark"});a.done=0;return;
    case"Rogue":if(trapped())return;c.mute=1;if(rk)c.weak={n:Math.max(3,c.weak?.n||0),t:Math.max(1,c.weak?.t||0)};say(s,{e:"buff",p:q,i:c.id,t:"Kicked"});a.done=0;return;
    case"Priest":heal(s,p,c,v[0]+inf);c.hots.push({n:v[0],t:2+rk});return;
    case"Shaman":for(const x of s.t[p])if(up(x))x.hots.push({n:v[0],t:3});say(s,{e:"buff",p,i,t:"Totem down"});return;
    case"Mage":s.en[p]=Math.min(CAP+2,s.en[p]+v[0]+rk);say(s,{e:"buff",p,i,t:`+${v[0]+rk} energy`});return;
    case"Warlock":heal(s,p,c,v[0]+rk*5);a.done=0;return;
    case"Druid":a.def={n:v[0],t:1+rk};free("Barkskin");return}
  if(foe&&trapped())return;
  if(m===4)switch(a.k){
    case"Warrior/Arms":{const o=others();hit(s,p,a,c,v[0]);for(const x of o)hit(s,p,a,x,v[1]);return}
    case"Warrior/Fury":a.up={n:v[0],t:2,d:v[1]};free("Death Wish");return;
    case"Warrior/Protection":heal(s,p,a,v[0]);free("Last Stand");return;
    case"Paladin/Holy":if(foe)hit(s,p,a,c,v[0]);else heal(s,p,c,v[1]+inf);return;
    case"Paladin/Protection":shield(s,p,a,v[0]);return;
    case"Paladin/Retribution":hit(s,p,a,c,v[0]);a.seal=Math.min(3,a.seal+2);return;
    case"Hunter/Beast Mastery":hit(s,p,a,c,v[0]);dot(s,q,c,v[1],3,"hawk");return;
    case"Hunter/Marksmanship":hit(s,p,a,c,v[0]);stop();return;
    case"Hunter/Survival":hit(s,p,a,c,v[0]+(c.dots.some(d=>d.kind==="bleed")?v[1]:0));return;
    case"Rogue/Assassination":hit(s,p,a,c,v[0]);dot(s,q,c,v[1],3,"poison");return;
    case"Rogue/Combat":hit(s,p,a,c,v[0]);if(up(c)){c.weak={n:Math.max(v[1],c.weak?.n||0),t:Math.max(1,c.weak?.t||0)};say(s,{e:"buff",p:q,i:c.id,t:"Disarmed"})}return;
    case"Rogue/Subtlety":hit(s,p,a,c,v[0]);dot(s,q,c,v[1],3,"bleed");return;
    case"Priest/Discipline":for(let j=0;j<3;j++)if(foe)hit(s,p,a,c,v[0]);else heal(s,p,c,v[1]+(j?0:inf));return;
    case"Priest/Holy":for(const x of s.t[p])heal(s,p,x,v[1]+(inf?2:0));if(!trapped())for(const x of seen(s,q))hit(s,p,a,x,v[0]);return;
    case"Priest/Shadow":a.ve=3;free("Embrace");return;
    case"Shaman/Elemental":hit(s,p,a,c,v[0]);dot(s,q,c,v[1],3,"burn");return;
    case"Shaman/Enhancement":hit(s,p,a,c,v[0]);if(up(a))a.plus+=v[1];return;
    case"Shaman/Restoration":a.rush=3;free("Mana Tide");return;
    case"Mage/Arcane":hit(s,p,a,c,v[0]+v[1]*a.bl);a.bl=Math.min(3,a.bl+1);return;
    case"Mage/Fire":hit(s,p,a,c,v[0]);dot(s,q,c,v[1],2,"burn");return;
    case"Mage/Frost":hit(s,p,a,c,v[0]+(c.stun||c.daze?v[1]:0));return;
    case"Warlock/Affliction":dot(s,q,c,v[0],4,"siphon",i);return;
    case"Warlock/Demonology":a.def={n:v[0],t:3};free("Soul Link");return;
    case"Warlock/Destruction":{const b=c.dots.some(d=>d.kind==="burn");c.dots=c.dots.filter(d=>d.kind!=="burn");hit(s,p,a,c,v[0]+(b?v[1]:0));return}
    case"Druid/Balance":dot(s,q,c,v[0],3,"swarm");c.weak={n:Math.max(v[1],c.weak?.n||0),t:2};return;
    case"Druid/Feral Combat":hit(s,p,a,c,v[0]);dot(s,q,c,v[1],3,"bleed");return;
    case"Druid/Restoration":{const b=c.hots.length>0;if(b)c.hots=[];heal(s,p,c,v[0]+(b?v[1]:0)+inf);return}}
  switch(a.k){
    case"Warrior/Arms":hit(s,p,a,c,v[0]);if(up(c))c.wound=2;break;
    case"Warrior/Fury":hit(s,p,a,c,v[0]);heal(s,p,a,v[1]);break;
    case"Warrior/Protection":hit(s,p,a,c,v[0]);if(up(a))shield(s,p,a,v[1]);break;
    case"Paladin/Holy":heal(s,p,c,v[0]+inf);for(const x of s.t[p])if(x!==c)heal(s,p,x,v[1]);break;
    case"Paladin/Protection":hit(s,p,a,c,v[0]);if(up(a)){shield(s,p,a,v[1]);a.thorn=v[2]}break;
    case"Paladin/Retribution":hit(s,p,a,c,v[0]+v[1]*a.seal);a.seal=0;break;
    case"Hunter/Beast Mastery":a.pet=3;bite(s,p,a);break;
    case"Hunter/Marksmanship":hit(s,p,a,c,v[0],true);break;
    case"Hunter/Survival":hit(s,p,a,c,v[0]);dot(s,q,c,v[1],3,"bleed");break;
    case"Rogue/Assassination":for(let j=0;j<2;j++)hit(s,p,a,c,v[0]+(c.dots.length?v[1]:0));break;
    case"Rogue/Combat":for(let j=0;j<2;j++)hit(s,p,a,c,v[0]);a.rush=3;break;
    case"Rogue/Subtlety":hit(s,p,a,c,v[0]);if(up(c)){c.mark={n:0,t:2,by:p,top:v[1]};say(s,{e:"buff",p:q,i:c.id,t:"Marked",bad:1})}break;
    case"Priest/Discipline":c.inf=3;c.infn=v[0];say(s,{e:"buff",p,i:c.id,t:"Infused"});break;
    case"Priest/Holy":s.mend[p]=3;s.hn[p]=v[0];break;
    case"Priest/Shadow":a.form=1;a.done=0;say(s,{e:"buff",p,i,t:"Shadowform"});break;
    case"Shaman/Elemental":{const o=others();hit(s,p,a,c,v[0]);o.forEach((x,j)=>hit(s,p,a,x,v[j+1]));break}
    case"Shaman/Enhancement":a.fury=v[0];a.done=0;a.cd[1]=v[0]+1;say(s,{e:"buff",p,i,t:"Enraged"});break;
    case"Shaman/Restoration":heal(s,p,c,v[0]+inf);c.hots.push({n:v[1],t:2});break;
    case"Mage/Arcane":a.ap=2;a.done=0;say(s,{e:"buff",p,i,t:"Empowered"});break;
    case"Mage/Fire":hit(s,p,a,c,v[0]);a.comb=3;break;
    case"Mage/Frost":shield(s,p,a,v[0]);break;
    case"Warlock/Affliction":dot(s,q,c,v[0],3,"drain",i);break;
    case"Warlock/Demonology":shield(s,p,a,v[0]);a.pact=1;break;
    case"Warlock/Destruction":hit(s,p,a,c,v[0]+(c.dots.some(d=>d.kind==="burn")?v[1]:0));dot(s,q,c,v[2],2,"burn");break;
    case"Druid/Balance":shield(s,p,a,v[0]);s.moon[p]=3;s.mn[p]=v[1];say(s,{e:"buff",p,i,t:"Moonkin"});break;
    case"Druid/Feral Combat":hit(s,p,a,c,v[0]+(c.hp*2<c.max?v[1]:0));break;
    case"Druid/Restoration":for(const x of s.t[p])if(up(x)){heal(s,p,x,v[0]+(inf?2:0));x.hots.push({n:v[1],t:2})}break}}
function dot(s,q,c,n,t,kind,by){if(!up(c)||c.bop)return;if(q&&s.bf?.dot)n+=s.bf.dot;if(q&&s.dk&&s.who&&!s.who[0])n+=s.t[0][s.who[1]]?.g?.dotp||0;const src=s.raid&&q&&s.who&&!s.who[0]?s.who[1]:null;const lg=q&&s.who&&!s.who[0]&&s.t[0][s.who[1]]?.g?.long;if(lg&&/bleed|burn|arcane|swarm|poison|pain|rot|holy/.test(kind))t+=lg;c.dots=c.dots.filter(d=>d.kind!==kind);c.dots.push({n,t,kind,by,src});say(s,{e:"buff",p:q,i:c.id,t:{bleed:"Bleeding",burn:"Burning",drain:"Drained",poison:"Poisoned",shadow:"Cursed",arcane:"Arcane burn",bomb:"Marked",siphon:"Siphoned",hawk:"Hawk",swarm:"Swarmed",holy:"Consecrated",pain:"In pain",rot:"Corrupted"}[kind],bad:1})}
function bite(s,p,a){s.cur=2;const q=1-p,c=seen(s,q).sort((x,y)=>x.hp+x.sh-y.hp-y.sh)[0];a.pet--;if(!c)return;say(s,{e:"pet",p,i:a.id,to:[q,c.id]});if(s.trap[q]){s.trap[q]=0;say(s,{e:"trap",p,i:a.id});return}hit(s,p,a,c,val(a,2)[0])}
function begin(s){const p=s.turn,q=1-p;s.en[p]=Math.min(CAP,s.en[p]+GAIN);s.trap[p]=0;if(s.raid&&!p)R.turn(s);
  for(const c of s.t[p]){if(!up(c))continue;c.done=0;c.fh=0;c.hide=0;c.bop=0;c.thorn=0;c.ward=0;c.rapid=0;if(c.def&&--c.def.t<=0)c.def=null;c.cd=c.cd.map(x=>Math.max(0,x-1));
    for(const h of c.hots){heal(s,p,c,h.n);h.t--}c.hots=c.hots.filter(h=>h.t>0);
    for(const d of[...c.dots]){if(!up(c))break;d.t--;if(d.kind==="bomb"&&d.t>0)continue;lose(s,p,c,d.n,d.kind);if(d.kind==="drain"||d.kind==="siphon"){const w=s.t[q][d.by];if(w&&up(w))heal(s,q,w,d.kind==="siphon"?d.n:Math.floor(d.n/2))}}c.dots=c.dots.filter(d=>d.t>0);
    if(up(c)&&c.rush>0){c.rush--;s.en[p]=Math.min(CAP,s.en[p]+SPEC["Rogue/Combat"][4][1])}
    if(up(c)&&c.pet>0&&alive(s,q))bite(s,p,c)}if(!p&&s.dk)root.DECK.wake(s)}
function end(s){if(!s.turn)for(const c of s.t[0])c.cb=0;if(!s.turn&&s.dk)root.DECK.rest(s);const p=s.turn,q=1-p;s.wf[p]=Math.max(0,s.wf[p]-1);s.moon[p]=Math.max(0,s.moon[p]-1);
  for(const c of s.t[p]){c.stun=0;c.sheep=0;c.sil=0;c.fury=Math.max(0,c.fury-1);c.inf=Math.max(0,c.inf-1);c.wound=Math.max(0,c.wound-1);c.daze=0;c.zb=null;c.mute=0;c.ve=Math.max(0,c.ve-1);c.rk=Math.max(0,(c.rk||0)-1);if(c.up&&--c.up.t<=0)c.up=null;if(BOSS[c.k])c.n++;if(c.weak&&--c.weak.t<=0)c.weak=null}
  for(const c of s.t[q]){if(c.hm&&--c.hm.t<=0)c.hm=null;if(c.mark&&--c.mark.t<=0){const n=Math.min(c.mark.top,Math.round(c.mark.n));c.mark=null;if(n>0)lose(s,q,c,n,"mark")}}
  if(!p)for(const c of s.t[1])c.frail=0;if(over(s))return;s.turn=q;if(q===s.first)s.round++;begin(s)}
// How good a position looks for side p.
function side(s,p){let v=Math.min(6,s.en[p])*1.5+s.trap[p]*5+s.wf[p]*5+s.mend[p]*6+s.moon[p]*3.5;
  for(const c of s.t[p]){if(!up(c))continue;const r=role(c.k),miss=c.max-c.hp;if(r==="Boss"){v+=c.hp+(BOSS[c.k].main?0:9)+c.sh*.8+c.emp*3-c.daze*4-c.stun*5-c.mute*3-(c.hm?c.hm.n*c.hm.t*2.2:0)-(c.weak?c.weak.n*c.weak.t*1.6:0)-(c.mark?Math.min(14,c.mark.n)+3*c.mark.t:0);for(const d of c.dots)v-=Math.min(c.hp+c.sh,d.n*d.t)*.85+(d.kind==="drain"?d.n*.5:d.kind==="siphon"?d.n*d.t*.6:0);continue}v+=13-c.vul*2+c.hp+(r==="Healer"?3:r==="Tank"?2:2)+c.sh*.8-c.stun*(s.turn===p?0:6)-c.sil*3+c.hide*3+c.bop*5+c.plus*.8+c.thorn*.8+c.seal*3+c.fury*4.5+c.rush*2.5+c.inf*(4)+c.form*14+c.ap*6+c.comb*3.5+c.pact*11+c.pet*5+(c.up?c.up.n*c.up.t*.9-c.up.d*c.up.t:0)+(c.def?c.def.n*c.def.t*1.3:0)+c.ve*3+c.bl*3+c.sure*4
      -c.wound*1.5-(c.weak?c.weak.n*c.weak.t*.8:0)-(c.mark?Math.min(14,c.mark.n)+3*c.mark.t:0);
    for(const d of c.dots)v-=Math.min(c.hp+c.sh,d.n*d.t)*.85+(d.kind==="drain"?d.n*.5:d.kind==="siphon"?d.n*d.t*.6:0);for(const h of c.hots)v+=h.n*h.t*(miss>4?.7:.35);
    if(cls(c.k)==="Druid"&&!c.reb&&c.sw?.[1]==null)v+=s.t[p].some(x=>!up(x))?7:4;if(c.hp<8)v-=3}
  return v}
const score=(s,p)=>!alive(s,1-p)?1e4:!alive(s,p)?-1e4:side(s,p)-side(s,1-p)+(!p&&s.dk?root.DECK.worth(s):0);
// Tries orders of moves for one turn and keeps the most promising few at each step.
const NINE=[0,1,2].flatMap(i=>[0,1,2,3,4].map(m=>[i,m]));
function think(s,p,wide=10,noise=0){let beam=[{s,l:[],v:score(s,p)}],best=beam[0];const top=[beam[0]];
  for(let step=0;step<5;step++){const nx=[];
    for(const b of beam)for(const[i,m]of!p&&b.s.dk?root.DECK.moves(b.s):NINE)if(can(b.s,p,i,m))for(const to of aims(b.s,p,i,m)){const z=clone(b.s);act(z,p,i,m,to);nx.push({s:z,l:[...b.l,{i,m,to}],v:score(z,p)+(noise?(Math.random()-.5)*noise:0)})}
    if(!nx.length)break;nx.sort((a,b)=>b.v-a.v);beam=nx.slice(0,wide);top.push(...beam.slice(0,4));if(beam[0].v>best.v)best=beam[0]}
  return{l:best.l,top}}
// The stronger player also looks at the other side's best answer.
function deep(s,p,wide=8){const{top}=think(s,p,wide);let bl=[],bv=-1e9;for(const t of top.sort((a,b)=>b.v-a.v).slice(0,6)){const z=clone(t.s);if(!over(z)){end(z);if(!over(z)){for(const a of think(z,1-p,3).l)if(can(z,1-p,a.i,a.m))act(z,1-p,a.i,a.m,a.to);if(!over(z))end(z)}}const v=score(z,p);if(v>bv){bv=v;bl=t.l}}return bl}
// The computer picks its next turn early, so it can be shown. It plans as if the turn were already its own.
function plan(s,p,wide=10,noise=0){if(s.raid)return R.plan(s);const z=clone(s);if(z.turn!==p){for(const c of z.t[z.turn])c.done=1;end(z)}if(over(z))return[];return think(z,p,wide,noise).l}
// Carry out a planned step, or the nearest thing still possible. Returns the step used, or null if it was spoiled.
function fix(s,p,a){if(s.raid&&p)return R.fix(s,a);let{i,m,to}=a;const c=s.t[p][i];if(!up(c)||c.stun||c.done)return null;if(m&&(c.sil||c.cd[m-1]))m=0;if(!can(s,p,i,m)){if(m&&can(s,p,i,0))m=0;else return null}
  const l=aims(s,p,i,m);if(!l.length)return null;if(l[0]===null)return{i,m,to:null};if(to&&l.some(x=>x[0]===to[0]&&x[1]===to[1]))return{i,m,to};
  const foe=l.filter(x=>x[0]!==p),want=!to||to[0]!==p;const pool=want&&foe.length?foe:l.filter(x=>x[0]===p);if(!pool.length)return null;
  return{i,m,to:pool.sort((x,y)=>s.t[x[0]][x[1]].hp-s.t[y[0]][y[1]].hp)[0]}}
root.BT={scales,bm,mv,ALT,COMBO,combo,sets,pays,canRank,words2,FIGHTER,BIG,R1,R2,RANK,grown,gearUp,val,rank,CLS2,SPEC2,BOSS,R,card,lose,heal,shield,dot,hit,seen,say,die,CLS,SPEC,HP,BASIC,GAIN,CAP,RAGE,role,cls,cost,start,clone,up,alive,over,move,can,aims,act,end,think,deep,plan,fix,worth,score};
})(typeof globalThis!=="undefined"?globalThis:window);
