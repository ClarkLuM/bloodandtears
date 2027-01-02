// The raids: every boss, what it does, and the loot you collect on the way. Ability names are the real ones
// (Method's and Warcraft Tavern's WoW Forever guides, 1 Jan 2027); the numbers are ours. tuneraid.mjs sets hp and power.
(root=>{
const{BOSS,R,up,seen,say,lose,heal,shield,dot,hit,die,card,CLS}=BT;
// A move: who it's aimed at (tank, rand, low, two, all, self) and what it does. The card text is written from these numbers.
const mv=(n,i,o)=>({n,i,t:"self",...o});
const B=(k,n,hp,pw,o)=>{BOSS["Boss/"+k]={k,n,hp,pw,main:1,rage:9,...o,m:o.m.map(x=>({...x}))}};
const A=(k,n,hp,pw,o)=>B(k,n,hp,pw,{main:0,...o});
const PACKPW={barrow:2.3,hyjal:2.7},PH=2.2;
const an=w=>(/^[aeiou]/.test(w)?"an ":"a ")+w,KIND={bleed:"bleed",burn:"burn",poison:"poison",shadow:"curse",arcane:"arcane burn"};
// o.to names the card it's aimed at, and o.tank is false when nobody on the team is tanking.
function text(x,o={}){const one=/tank|rand|low/.test(x.t),nm=one&&o.to,l=[],who=nm||{tank:o.tank===false?"whoever has the most health":"the tank",rand:"one of your cards",low:"your weakest card",two:"two of your cards",all:"your whole team"}[x.t],it=x.t==="all"||x.t==="two"||nm?"them":"it";
  if(x.split)l.push(`Deals ${x.split}, shared out between your cards`);if(x.h)l.push(`Hits ${who} for ${x.h}`+(x.sp?` and the others for ${x.sp}`:""));
  if(x.x)l.push((x.h?`Leaves ${an(KIND[x.x[2]])} on ${it}`:`Puts ${an(KIND[x.x[2]])} on ${who}`)+`: ${x.x[0]} a turn for ${x.x[1]} turns`);
  if(x.bomb)l.push(`Marks ${x.h?it:who}. It goes off for ${x.bomb[0]} after your next turn, unless a healer's mend lifts it`);
  if(x.vul)l.push(`${it==="them"?"They take":"It takes"} ${x.vul} more from every hit until a healer's mend lifts it`);
  if(x.stun)l.push(x.t==="all"?"Your whole team misses a turn":`${x.h||x.x?it==="it"?"It misses":"They miss":nm?nm+" misses":x.t==="tank"?o.tank===false?"Whoever has the most health misses":"The tank misses":x.t==="two"?"Two of your cards miss":"One of your cards misses"} your next turn`);
  if(x.sil)l.push("Only basic moves on your next turn");if(x.wound)l.push(`Healing on ${it} is halved for 2 turns`);if(x.weak)l.push(`${x.t==="all"?"Your team's":it==="them"?"Their":"Its"} hits deal ${x.weak[0]} less for ${x.weak[1]>1?x.weak[1]+" turns":"a turn"}`);
  if(x.sh)l.push(`Gains a ${x.sh} shield`);if(x.heal)l.push(`Heals ${x.heal}`);if(x.heals)l.push(`Heals the whole council for ${x.heals}`);if(x.mend)l.push(`Heals whoever is most hurt on its side for ${x.mend}`);if(x.bark)l.push("Whoever is most hurt on its side takes half damage on your next turn");if(x.emp)l.push(`Its hits deal ${x.emp} more from now on`);if(x.ward)l.push("Takes half damage until its next turn");
  if(x.add){const w=x.add.map(k=>BOSS["Boss/"+k].n);l.push(x.say||"Calls in "+(w[0]===w[1]?`two ${w[0]}s`:w.map(n=>(/^[AEIOU]/.test(n)?"an ":"a ")+n).join(" and ")))};if(x.en)l.push(`Your team gains ${x.en} energy`);if(x.frail)l.push(x.tired||"Sleeps, and takes double damage on your next turn");if(x.boom)l.push("Then it's gone");
  if(x.txt)l.push(x.txt);if(nm&&x.t==="tank"&&o.tank===false)l.push("With no tank, it goes for whoever has the most health");if(nm&&x.t==="low")l.push("It picks your weakest card");if(x.cast)l.push("Stun or sheep it to stop this");return l.join(". ")+"."}

// ---- helpers the boss calls in. They act each turn until they're killed. ----
A("totem-fire","Fire Totem",8,1,{i:"spell_fire_searingtotem",cyc:[[[0]]],m:[mv("Flame Nova","spell_fire_sealoffire",{t:"all",h:2})]});
A("totem-water","Water Totem",8,1,{i:"spell_nature_healingwavelesser",cyc:[[[0]]],m:[mv("Crushing Waters","spell_frost_frostward",{t:"rand",stun:1})]});
A("totem-wind","Wind Totem",8,1,{i:"spell_nature_windfury",cyc:[[[0]]],m:[mv("Furious Assault","spell_nature_bloodlust",{boss:2,txt:"The boss's hits deal 2 more from now on"})]});
A("totem-earth","Earth Totem",8,1,{i:"spell_nature_strengthofearthtotem02",cyc:[[[0]]],m:[mv("Raging Rumblers","spell_nature_earthquake",{t:"low",h:4})]});
A("tear","Corrupted Tear",8,1,{i:"inv_elemental_primal_water",cyc:[[[0]]],m:[mv("Attack","inv_elemental_primal_water",{t:"rand",h:3})]});
A("amethyst","Unstable Amethyst",11,1,{i:"inv_misc_gem_amethyst_02",cyc:[[[0],[1]]],m:[mv("Crackling","inv_misc_gem_amethyst_02",{txt:"About to burst. Break it first"}),mv("Burst","spell_arcane_blast",{t:"all",h:7,boom:1})]});
A("image","Arcane Image",7,1,{i:"spell_magic_lesserinvisibilty",cyc:[[[0]]],m:[mv("Arcane Cascade","spell_nature_wispsplode",{t:"all",h:1})]});
A("effigy","Guardian Effigy",11,1,{i:"inv_misc_statue_07",cyc:[[[0]]],m:[mv("Guard","inv_shield_06",{t:"low",h:4})]});
A("avatar","Avatar of Vengeance",14,1,{i:"spell_shadow_summonvoidwalker",guard:1,cyc:[[[0]]],m:[mv("Shadow Sphere","spell_shadow_shadowbolt",{t:"rand",h:4,txt:"While it lives, Sonya takes a quarter of the damage"})]});
A("imp","Fel Imp",6,1,{i:"spell_shadow_summonimp",cyc:[[[0]]],m:[mv("Firebolt","spell_fire_firebolt02",{t:"rand",h:3})]});
A("felguard","Enraged Felguard",12,1,{i:"spell_shadow_summonfelguard",cyc:[[[0]]],m:[mv("Strike","ability_warrior_cleave",{t:"tank",h:5})]});
A("felhunter","Felhunter",9,1,{i:"spell_shadow_summonfelhunter",cyc:[[[0]]],m:[mv("Spell Lock","spell_shadow_mindrot",{t:"rand",h:2,sil:1})]});
A("treant","Treant",7,1,{i:"ability_druid_forceofnature",cyc:[[[0]]],m:[mv("Attack","ability_druid_forceofnature",{t:"rand",h:2})]});
A("horror","Mist-Forgotten Horror",12,1,{i:"spell_shadow_unsummonbuilding",cyc:[[[0],[1]]],m:[mv("Writhing Agony","spell_shadow_curseofsargeras",{t:"all",h:2}),mv("Renewing Fog","spell_nature_regeneration",{heal:4})]});
A("ghost","Lost Ghost",6,1,{i:"spell_shadow_possession",cyc:[[[0],[1]]],m:[mv("Drifting","spell_shadow_possession",{txt:"Floating toward Kathris. Stop it before it gets there"}),mv("Reaches Kathris","spell_shadow_shadesofdarkness",{t:"all",h:5,boom:1})]});
A("stormwraith","Stormwraith",18,1,{i:"spell_nature_callstorm",cyc:[[[0],[1],[2]]],m:[mv("Lightning Aura","spell_nature_lightningshield",{t:"rand",x:[2,2,"arcane"]}),mv("Ruination","spell_shadow_curseofmannoroth",{t:"rand",weak:[3,2]}),mv("Storm Leap","spell_nature_thunderclap",{t:"rand",h:4})]});
A("spirit","Wild Spirit",7,1,{i:"spell_nature_spiritwolf",cyc:[[[0],[1]]],m:[mv("Stalking","ability_hunter_pet_wolf",{txt:"Has picked someone to chase"}),mv("Detonate","spell_nature_wispsplode",{t:"rand",h:8,sp:2,boom:1})]});
A("whelp","Onyxian Whelp",5,1,{i:"inv_misc_head_dragon_black",cyc:[[[0]]],m:[mv("Fireball","spell_fire_flamebolt",{t:"rand",h:2})]});

// ---- The Barrow Deeps ----
B("chillhowl","Chillhowl",70,1,{i:"ability_hunter_pet_bear",tip:"After Frigid Squall comes Furious Smash. Save a shield for it.",cyc:[[[0,1],[0,2],[3],[4]]],m:[
  mv("Rime Slam","spell_frost_frostshock",{t:"tank",h:5,vul:1}),mv("Snowlder Toss","spell_frost_frozencore",{t:"rand",h:5,sp:2}),mv("Stalagmite Upheaval","spell_frost_iceshard",{t:"two",h:4}),
  mv("Frigid Squall","spell_frost_icestorm",{t:"all",h:3,txt:"Furious Smash is next"}),mv("Furious Smash","ability_smash",{t:"all",h:8})]});
B("tangleclaw","Elder Tangleclaw",64,1,{i:"spell_nature_chainlightning",tip:"His totems do most of the harm. Break the worst one first.",at:[.35],cyc:[[[1],[0],[2],[0,5]],[[0,5],[1],[0],[2]]],ph:[[3]],m:[
  mv("Chain Lightning","spell_nature_chainlightning",{t:"rand",h:6,sp:3}),mv("Summon Totem","spell_fire_searingtotem",{add:["totem-fire","totem-water"]}),mv("Summon Totem","spell_nature_windfury",{add:["totem-wind","totem-earth"]}),
  mv("Totemic Resurgence","spell_shaman_dropall_01",{ph:1,add:["totem-fire","totem-earth"]}),mv("","",{}),mv("Claw","ability_druid_rake",{t:"tank",h:4})]});
B("khalith","Khalith",38,1,{i:"ability_hunter_pet_spider",pair:"arrax",tip:"When one spider dies, the other goes berserk. Bring them down together.",cyc:[[[0],[1],[2]]],m:[
  mv("Coiled Gallows","spell_nature_web",{t:"rand",stun:1}),mv("Ruinous Blight","spell_nature_corrosivebreath",{t:"all",h:2,x:[1,2,"poison"]}),mv("Bite","ability_hunter_pet_spider",{t:"rand",h:4})]});
B("arrax","Arrax",38,1,{i:"inv_misc_monsterspidercarapace_01",pair:"khalith",cyc:[[[1],[0],[1]]],m:[mv("Dreadful Pierce","ability_impalingbolt",{t:"tank",h:9}),mv("Bite","ability_hunter_pet_spider",{t:"tank",h:4})]});
B("well","Well of Sorrow",72,1,{i:"spell_shadow_lifedrain02",rage:8,tip:"Power Overwhelming makes a card hit harder while it hurts them. Use it, then lift it.",cyc:[[[0,3],[2],[1],[3,2]]],m:[
  mv("Power Overwhelming","spell_arcane_arcanepotency",{t:"rand",pow:1,x:[3,4,"shadow"],txt:"Its own hits deal 5 more for 4 turns"}),mv("Summon Tears","inv_elemental_primal_water",{add:["tear","tear"]}),
  mv("Merciless Flood","spell_frost_summonwaterelemental",{t:"all",h:4}),mv("Hydraulic Press","spell_frost_wizardmark",{t:"tank",h:7})]});
B("amethrax","Amethrax",78,1,{i:"inv_misc_gem_amethyst_02",tip:"Each crystal bursts the turn after it lands. Break it or brace for it.",cyc:[[[0],[2],[0,1],[3],[1]]],m:[
  mv("Crystal Breaker","ability_warrior_sunder",{t:"tank",h:6,x:[2,2,"bleed"]}),mv("Geode Pulse","spell_arcane_arcaneresilience",{t:"all",h:3,x:[1,2,"arcane"]}),
  mv("Amethyst Attunement","spell_arcane_starfire",{add:["amethyst"]}),mv("Amethyst Expulsion","inv_misc_gem_amethyst_01",{t:"rand",h:4,add:["amethyst"]})]});
B("dellynar","Del'lynar Songwood",82,1,{i:"spell_holy_magicalsentry",tip:"Arcane Orb is shared out, so it hurts less with everyone standing. Time Stop comes near the end.",at:[.3],ph:[[4]],cyc:[[[0],[1],[2],[3]],[[0],[3,1],[2]]],m:[
  mv("Arcane Orb","spell_arcane_blast",{t:"all",split:14,vul:1}),mv("Inexorable Advance","ability_warrior_charge",{t:"rand",h:7,sp:2}),mv("Arcane Cascade","spell_magic_lesserinvisibilty",{add:["image","image"]}),
  mv("Runic Tempest","spell_arcane_arcanetorrent",{t:"two",x:[2,3,"arcane"]}),mv("Time Stop","spell_holy_borrowedtime",{t:"all",stun:1,ph:1})]});
B("ravus","Ravus",44,1,{i:"spell_shadow_shadowfury",pair:"darlissa",love:1,tip:"Love Crazed: while both live, both hit 2 harder. Bring one down quickly.",cyc:[[[0],[1],[0]]],m:[
  mv("Ravish","ability_warrior_bloodfrenzy",{t:"tank",h:5}),mv("Passion Nova","spell_shadow_shadowfury",{t:"all",h:2})]});
B("darlissa","Darlissa",44,1,{i:"spell_shadow_soothingkiss",pair:"ravus",love:1,cyc:[[[0],[2],[1]]],m:[
  mv("Out With a Bang","spell_shadow_mindbomb",{t:"rand",bomb:[9,2]}),mv("Primal Attraction","spell_shadow_soothingkiss",{t:"rand",stun:1}),mv("Lash","spell_shadow_curse",{t:"rand",h:3})]});
B("sonya","Sonya Darkhallow",92,1,{i:"ability_rogue_shadowdance",tip:"At three points in the fight she melts into shadow. Kill the Avatar first when it comes.",at:[.75,.5,.25],ph:[[3,4],[3,5],[3,6]],cyc:[[[0],[1],[2]],[[0],[2],[1]],[[0,2],[1],[4]],[[0,2],[1],[4]]],m:[
  mv("Shadow Strike","ability_backstab",{t:"tank",h:5,vul:2}),mv("Fan of Knives","ability_rogue_fanofknives",{t:"all",h:3,x:[1,2,"bleed"]}),mv("Mark of the Raven","spell_shadow_haunting",{t:"rand",x:[3,2,"shadow"]}),
  mv("Enveloping Shadows","spell_shadow_twilight",{ward:1,ph:1}),mv("Shadow Barrage","spell_shadow_shadowbolt",{t:"two",h:5}),mv("Guardian Effigy","inv_misc_statue_07",{add:["effigy"]}),mv("Avatar of Vengeance","spell_shadow_summonvoidwalker",{add:["avatar"]})]});
B("umbrinoth","Umbrinoth",104,1,{i:"spell_shadow_metamorphosis",rage:11,tip:"A Nether Tear opens every fifth of his health. Don't let the demons pile up.",at:[.8,.6,.4,.2],ph:[[4],[5],[6],[7]],cyc:[[[0],[1],[2]],[[0],[1],[2]],[[0],[1,3],[2]],[[0],[1],[2,3]],[[0],[1],[2]]],m:[
  mv("Infernal Slash","ability_warrior_cleave",{t:"all",split:15}),mv("Rain of Chaos","spell_shadow_rainoffire",{t:"all",h:4}),mv("Mark of Doom","spell_shadow_auraofdarkness",{t:"rand",bomb:[13,2]}),mv("Cave In","spell_nature_earthquake",{t:"all",weak:[3,1]}),
  mv("Nether Tear","spell_shadow_summonimp",{ph:1,add:["imp","imp"]}),mv("Nether Tear","spell_shadow_summonfelguard",{ph:1,add:["felguard"]}),mv("Nether Tear","spell_shadow_summonfelhunter",{ph:1,add:["felhunter","imp"]}),mv("Might of the Legion","spell_shadow_demonform",{ph:1,emp:2,add:["felguard","imp"]})]});

// ---- Hyjal Summit ----
B("bandalar","Bandalar",72,1,{i:"ability_druid_treeoflife",thorn:1,tip:"Thorns Aura hurts whoever hits him. Heaven's Wrath always falls on your weakest card.",cyc:[[[0],[1,2],[3],[0]]],m:[
  mv("Wild Slash","ability_druid_mangle2",{t:"tank",h:7}),mv("Force of Nature","ability_druid_forceofnature",{add:["treant","treant"]}),mv("Entangling Roots","spell_nature_stranglevines",{t:"rand",stun:1}),mv("Heaven's Wrath","spell_holy_searinglight",{t:"low",h:8,sp:3})]});
B("gloomlurker","Old Gloomlurker",70,1,{i:"spell_shadow_twilight",fog:1,tip:"Unnerving Mist: you can't see what he'll do next. Keep everyone healthy.",cyc:[[[0],[1],[2],[0,1]]],m:[
  mv("Mournful Blow","ability_warrior_shieldbash",{t:"tank",h:7}),mv("Gruesome Wail","ability_warrior_warcry",{t:"all",h:4}),mv("Beseech the Mists","spell_frost_windwalkon",{add:["horror"]})]});
B("gharalis","Gharalis the Abyssal",76,1,{i:"inv_misc_fish_04",tip:"He grows stronger with every cycle, so don't drag it out.",cyc:[[[0],[1],[2],[3,4]]],m:[
  mv("Vicious Bite","ability_hunter_pet_crocolisk",{t:"tank",h:6,x:[2,2,"bleed"]}),mv("Boiling Scream","spell_fire_volcano",{t:"all",h:3,x:[1,2,"burn"]}),mv("Rotting Spit","spell_nature_acid_01",{t:"two",h:5}),
  mv("Reeking Miasma","spell_nature_nullifydisease",{t:"two",x:[2,2,"poison"]}),mv("Unstable Possession","spell_shadow_possession",{emp:2})]});
B("kathris","Kathris the Haunted",80,1,{i:"spell_shadow_haunting",tip:"Save a stun for Shriek. Stop her ghosts before they reach her.",at:[.3],ph:[[4]],cyc:[[[0],[1],[2],[3]],[[1],[5],[0,3]]],m:[
  mv("Shrouding Bolt","spell_shadow_shadowbolt",{t:"tank",h:6,emp:1}),mv("Shriek","spell_shadow_psychicscream",{t:"all",h:6,sil:1,cast:1}),mv("Tortured Mind","spell_shadow_mindsteal",{t:"rand",x:[2,3,"shadow"],weak:[3,2]}),
  mv("Haunt","spell_shadow_haunting",{t:"all",h:4}),mv("Soul Tether","spell_shadow_soulleech_3",{ph:1,add:["ghost","ghost"]}),mv("Soul Tether","spell_shadow_soulleech_3",{add:["ghost","ghost"]})]});
B("decay","Ancient of Decay",78,1,{i:"spell_nature_naturetouchdecay",tip:"Rotting Breath halves healing on whoever it hits. Putrefaction is the big one: stun it or brace.",cyc:[[[0],[1],[2],[0,1]]],m:[
  mv("Rotting Breath","spell_nature_corrosivebreath",{t:"tank",h:6,wound:1}),mv("Mycosis","spell_nature_nullifydisease",{t:"rand",x:[3,3,"poison"],vul:1}),mv("Putrefaction","spell_nature_abolishmagic",{t:"all",h:8,cast:1})]});
B("vaelorian","Vaelorian",30,1,{i:"ability_demonhunter_metamorphasistank",next:"basaltus",tip:"Three heroes, one after another. Each wakes when the last one falls.",cyc:[[[0],[1],[2]]],m:[
  mv("Chaos Brand","spell_fire_immolation",{t:"tank",h:4,x:[2,2,"burn"]}),mv("Fel Kindling","spell_fire_felflamering",{t:"two",x:[2,2,"burn"]}),mv("Chaotic Attack","spell_shadow_metamorphosis",{t:"all",h:4})]});
B("basaltus","Basaltus",32,1,{i:"inv_elemental_primal_earth",next:"astraea",cyc:[[[0],[1],[2]]],m:[
  mv("Avalanche Wave","spell_nature_earthquake",{t:"all",h:3}),mv("Boulder Toss","inv_stone_15",{t:"low",h:8}),mv("Curse of the Mountain","spell_nature_stoneclawtotem",{t:"rand",stun:1,x:[2,2,"shadow"]})]});
B("astraea","Astraea",32,1,{i:"spell_arcane_starfire",cyc:[[[1],[0],[2]]],m:[
  mv("Phasic Rend","spell_arcane_blast",{t:"tank",h:6,sp:2}),mv("Prismatic Aegis","spell_arcane_prismaticcloak",{t:"all",h:2,sh:12}),mv("Arcane Bloom","spell_arcane_arcanetorrent",{t:"rand",bomb:[10,2]})]});
B("sylvestris","Sylvestris Dusksong",66,1,{i:"ability_hunter_snipershot",tip:"Stormwraith lands when she's hurt. Everlasting Bond: if it dies, she loses health too.",at:[.75],ph:[[4]],cyc:[[[0],[1],[2],[3]],[[0],[2],[1],[3]]],m:[
  mv("Charged Shot","ability_hunter_aimedshot",{t:"tank",h:6}),mv("Rupture","ability_rogue_rupture",{t:"tank",h:2,x:[2,3,"bleed"]}),mv("Ricochet","ability_hunter_rapidkilling",{t:"rand",h:5,sp:3}),mv("Rain of Arrows","ability_marksmanship",{t:"all",h:4}),
  mv("Stormwraith lands","spell_nature_callstorm",{ph:1,add:["stormwraith"]})]});
B("anara","Anara Chillwind",80,1,{i:"spell_nature_starfall",tip:"Lunar Mark goes off in two turns. At half health she turns to shadow, and Singularity must be stopped.",at:[.5],ph:[[3]],cyc:[[[0],[1],[2]],[[5],[4],[6]]],m:[
  mv("Lunar Mark","spell_arcane_starfire",{t:"two",bomb:[7,2]}),mv("Starfall","ability_druid_starfall",{t:"all",h:5}),mv("Lunar Fire","spell_nature_starfall",{t:"tank",h:3,x:[3,2,"arcane"]}),mv("Lunar Cascade","spell_arcane_blast",{t:"all",h:5,ph:1}),
  mv("Umbral Mark","spell_shadow_shadowfury",{t:"two",bomb:[8,2]}),mv("Umbral Fire","spell_shadow_shadowwordpain",{t:"tank",h:3,x:[3,2,"shadow"]}),mv("Singularity","spell_shadow_twistedfaith",{t:"all",h:10,cast:1})]});
B("aelandra","Huntress Aelandra",22,1,{i:"inv_weapon_glave_01",first:"minderel",love:1,pair:"sylandris",tip:"Two huntresses first, and they hit harder side by side. Then the Elder himself.",cyc:[[[0],[1]]],m:[mv("Glaive","inv_weapon_glave_01",{t:"rand",h:4,sp:2}),mv("Lucent Beam","spell_holy_searinglight",{t:"rand",h:5})]});
B("sylandris","Huntress Sylandris",22,1,{i:"inv_weapon_glave_01",first:"minderel",love:1,pair:"aelandra",cyc:[[[1],[0]]],m:[mv("Glaive","inv_weapon_glave_01",{t:"tank",h:5}),mv("Lunar Rage","spell_nature_starfall",{t:"rand",h:2,x:[2,2,"arcane"]})]});
B("minderel","Elder Minderel",52,1,{i:"spell_nature_faeriefire",cyc:[[[0],[1],[2],[3]]],m:[
  mv("Prismatic Affliction","spell_arcane_prismaticcloak",{t:"all",x:[2,2,"poison"],weak:[2,1]}),mv("Cyclone","spell_nature_earthbind",{t:"rand",h:3,stun:1}),mv("Faerie Fire","spell_nature_faeriefire",{t:"tank",h:5,vul:2}),mv("Crystallize","spell_frost_frost",{sh:12,t:"all",h:2})]});
B("stillwind","Tracker Stillwind",84,1,{i:"ability_hunter_explosiveshot",tip:"He swaps between fire and frost arrows. Fire burns, frost freezes.",cyc:[[[0],[1,2],[6],[3],[4,5]]],m:[
  mv("Burning Blade","spell_fire_immolation",{t:"tank",h:5,x:[2,2,"burn"]}),mv("Serrated Barb","ability_hunter_barbedshot",{t:"two",h:2,x:[1,3,"bleed"]}),mv("Multi-Shot","ability_upgrademoonglaive",{t:"rand",h:4}),
  mv("Biting Chill","spell_frost_arcticwinds",{t:"all",h:4}),mv("Freezing Arrow","spell_frost_chillingbolt",{t:"rand",stun:1}),mv("Chilling Blade","spell_frost_freezingbreath",{t:"tank",h:5}),mv("Pierce Armor","spell_shadow_vampiricaura",{t:"tank",h:3,vul:3})]});
// The four druids. In the game they share one health pool; here each has its own, so who you bring down first matters.
B("mave","Mave Whisperwind",26,1,{i:"spell_nature_tranquility",aura:1,tip:"Always stop Mave's Tranquility: it heals all four. The others hit harder while Mave stands, and Baelin takes double damage after each Maul.",cyc:[[[0],[2],[1]]],m:[
  mv("Sunfire","spell_fire_immolation",{t:"rand",h:2,x:[1,2,"burn"]}),mv("Tranquility","spell_nature_tranquility",{heals:6,cast:1}),mv("Rejuvenation","spell_nature_rejuvenation",{mend:5})]});
B("baelin","Baelin Ashleaf",34,1,{i:"ability_druid_maul",cyc:[[[0],[1],[2]]],m:[
  mv("Rake","ability_druid_rake",{t:"tank",h:3,x:[1,2,"bleed"]}),mv("Maul","ability_druid_maul",{t:"tank",h:8}),mv("Bear form ends","ability_racial_bearform",{frail:1,tired:"Worn out, and takes double damage on your next turn"})]});
B("starsong","Lady Starsong",28,1,{i:"spell_arcane_arcane03",cyc:[[[1],[0],[2]]],m:[
  mv("Starsurge","spell_arcane_arcane03",{t:"rand",h:5}),mv("Moonfire","spell_nature_starfall",{t:"low",h:1,x:[2,2,"arcane"]}),mv("Mass Insect Swarm","spell_nature_insectswarm",{t:"all",x:[1,3,"poison"]})]});
B("sendariel","Elder Sendariel",30,1,{i:"ability_druid_forceofnature",cyc:[[[2],[0],[1]]],m:[
  mv("Forces of Nature","ability_druid_forceofnature",{add:["treant"]}),mv("Hurricane","spell_nature_cyclone",{t:"two",h:2}),mv("Barkskin","spell_nature_stoneclawtotem",{bark:1})]});
B("nythus","Nythus the Dreambound",100,1,{i:"inv_misc_head_dragon_green",rage:10,tip:"Unstable Dream fills your energy, then he sleeps and takes double. Save your big moves for it.",cyc:[[[0],[1],[2,3],[3],[4]]],m:[
  mv("Breath of Decay","spell_nature_corrosivebreath",{t:"tank",h:6,vul:1}),mv("Emerald Lightning","spell_nature_chainlightning",{t:"rand",h:6,sp:3}),mv("Crushing Brambles","spell_nature_stranglevines",{t:"rand",stun:1}),mv("Rootbound Agony","spell_nature_thorns",{t:"all",h:3}),
  mv("Unstable Dream","spell_nature_sleep",{en:3,frail:1})]});
B("wildking","The Wild King",112,1,{i:"ability_druid_demoralizingroar",rage:11,tip:"Three forms, then all of them at once. Keep your stuns for the spirits, and heal through Dreamfall.",at:[.65,.45],ph:[[7],[8]],cyc:[[[0,6],[1],[2],[3,4]],[[5],[0,6],[2],[1]],[[2,6],[1,9],[0],[3,5]]],m:[
  mv("Cosmic Wrath","spell_arcane_starfire",{t:"tank",h:7}),mv("Chain Lightning","spell_nature_chainlightning",{t:"rand",h:5,sp:3}),mv("Savage Slam","ability_druid_bash",{t:"rand",h:4,stun:1}),mv("Dire Laceration","ability_druid_lacerate",{t:"tank",h:4,x:[2,2,"bleed"],wound:1}),
  mv("Malignancy","spell_nature_nullifypoison",{t:"two",x:[2,2,"poison"]}),mv("Convoke the Spirits","spell_nature_spiritwolf",{add:["spirit"]}),mv("Dreamfall","spell_nature_sleep",{t:"all",h:1}),mv("Convoke the Spirits","spell_nature_spiritwolf",{ph:1,add:["spirit"]}),mv("Wild Form","ability_druid_berserk",{ph:1,emp:1,t:"all",h:3}),mv("Assimilation","spell_nature_regeneration",{heal:6})]});

// ---- Onyxia ----
B("onyxia","Onyxia",165,1,{i:"inv_misc_head_dragon_black",rage:15,tip:"Three phases: on the ground, in the air with her whelps, then back down with a roar. Deep Breath gives you a turn's warning.",at:[.65,.4],ph:[[4],[8]],cyc:[[[0],[1,2],[3]],[[5,9],[6],[7],[5]],[[0],[10],[1,2],[11,3]]],m:[
  mv("Flame Breath","spell_fire_fire",{t:"tank",h:6,x:[2,2,"burn"]}),mv("Cleave","ability_warrior_cleave",{t:"tank",h:4,sp:2}),mv("Tail Sweep","inv_misc_monstertail_03",{t:"low",h:4}),mv("Wing Buffet","inv_misc_monsterscales_14",{t:"all",h:4}),
  mv("Takes to the air","ability_mount_drake_bronze",{ph:1,add:["whelp","whelp"],say:"Flies up and calls two whelps"}),mv("Fireball","spell_fire_flamebolt",{t:"rand",h:6,sp:2}),mv("Deep Breath","spell_shadow_burningspirit",{txt:"She breathes in. Fire covers the room next turn"}),mv("Breath","spell_fire_incinerate",{t:"all",h:10}),
  mv("Lands","spell_shadow_deathscream",{t:"all",h:4,ph:1}),mv("Whelps","inv_misc_head_dragon_black",{add:["whelp","whelp"]}),mv("Bellowing Roar","spell_shadow_psychicscream",{t:"two",stun:1}),mv("Lava eruption","spell_fire_volcano",{t:"rand",h:5})]});
// The first fight, for learning: Hogger, gentle and always in the same order.
B("hogger","Hogger",34,1,{i:"inv_misc_monsterhead_04",rage:20,tip:"He only knows three tricks. Watch the sign above him and you'll be fine.",cyc:[[[0],[1],[2],[0],[1],[0]]],m:[
  mv("Vicious Slice","ability_backstab",{t:"tank",h:5,x:[2,3,"bleed"]}),mv("Maddening Call","spell_shadow_unholyfrenzy",{t:"all",h:5,cast:1}),mv("Enrage","ability_physical_taunt",{emp:1})]});
for(const b of Object.values(BOSS))for(const x of b.m)x.d=o=>text(x,o),x.v=[],x.c=1,x.on=x.t;
// Patrols between bosses: the raid's own helpers, fought as a group for an extra drop.
for(const[n,l]of Object.entries({barrow:["felguard","felhunter","imp"],hyjal:["treant","horror","stormwraith"]}))for(const k of l){const b=BOSS["Boss/"+k];B(k+"p",b.n,1,PACKPW[n],{...b,hp:Math.round(b.hp*{felguard:PH,felhunter:PH,imp:PH*.8,treant:PH*1.3,horror:PH*.9,stormwraith:PH*.8}[k]),pw:PACKPW[n],main:1,pack:1,rage:8,tip:"A patrol. Take them down one at a time."});BOSS["Boss/"+k+"p"].k=k+"p"}
const TUNED={"chillhowl":[70,2.09],"tangleclaw":[55,1.904],"khalith":[37,2.29],"arrax":[37,2.29],"well":[132,2.855],"amethrax":[114,3.245],"dellynar":[123,3.746],"ravus":[80,4.501],"darlissa":[80,4.501],"sonya":[164,7.144],"umbrinoth":[220,4.634],"bandalar":[49,2.77],"gloomlurker":[68,3.109],"gharalis":[92,3.75],"kathris":[106,3.356],"decay":[82,2.52],"vaelorian":[22,5.017],"basaltus":[22,5.017],"astraea":[22,5.017],"sylvestris":[118,5.137],"anara":[66,2.882],"aelandra":[15,3.332],"sylandris":[15,3.332],"minderel":[24,3.332],"stillwind":[108,4.15],"mave":[21,2.934],"baelin":[26,2.934],"starsong":[22,2.934],"sendariel":[22,2.934],"nythus":[190,5.2],"wildking":[200,5.2],"onyxia":[100,2.6],"hogger":[34,1.0]};for(const k in TUNED)[BOSS["Boss/"+k].hp,BOSS["Boss/"+k].pw]=TUNED[k]; // [health, power] from tuneraid.mjs
// Turns the tuned power into the numbers on the cards, once, when a fight starts.
const base=JSON.parse(JSON.stringify(BOSS));
function power(k,f){const b=BOSS[k],o=base[k],n=v=>Math.max(1,Math.round(v*o.pw*f));b.m.forEach((x,i)=>{const y=o.m[i];for(const q of["h","sp","split"])if(y[q])x[q]=q==="split"?n(y[q]):Math.min(Math.round((y.t==="all"?21:26)*Math.max(1,f)),n(y[q])); // no single move can wipe a healthy team
  if(y.bomb)x.bomb=[Math.min(24,n(y.bomb[0])),y.bomb[1]];if(y.x)x.x=[y.x[0]>1?n(y.x[0]):1,y.x[1],y.x[2]]})}

const FIGHT={"pack-barrow":["felguardp","felhunterp","impp"],"pack-hyjal":["treantp","horrorp","stormwraithp"],khalith:["khalith","arrax"],ravus:["ravus","darlissa"],battalion:["vaelorian","basaltus","astraea"],minderel:["aelandra","sylandris","minderel"],council:["baelin","starsong","sendariel","mave"]};
const NAME={council:"Council of Thorns","pack-barrow":"A demon patrol","pack-hyjal":"A wild patrol",khalith:"Khalith the Dreadspinner",ravus:"Ravus and Darlissa",battalion:"Time-Lost Battalion",minderel:"Elder Minderel",bandalar:"Bandalar, Summit Guardian"};
const RAIDS={
 hogger:{n:"Hogger",path:["hogger"],learn:1},
 barrow:{n:"The Barrow Deeps",path:["chillhowl","tangleclaw","khalith","well","amethrax","dellynar","ravus","sonya"],bonus:"umbrinoth"},
 hyjal:{n:"Hyjal Summit",path:["bandalar"],wings:[["The Undergrove",["gloomlurker","gharalis","kathris"]],["Verdant Labyrinth",["decay","battalion","sylvestris"]],["Southern Peaks",["anara","minderel","stillwind"]]],end:["council","nythus","wildking"]},
 onyxia:{n:"Onyxia's Lair",path:["onyxia"]}};
// Loot: real drops, one pick after each win (loot.js). What an item does on a card, and the words for it.
const L=root.LOOT,ITEM={};for(const[b,l]of Object.entries(L.by))for(const x of l)ITEM[x[0]]={id:x[0],n:x[1],ic:x[2],slot:x[3],kind:x[4],who:x[5],fx:x[6],b};
// The real items with the strangest effects, turned into something that changes how a card plays. They drop less often than the rest.
const RARE={278217:{cleave:1},278224:{chill:3},278957:{chill:3},18202:{rend:3},18203:{swift:1},278665:{mute:1},278229:{leech:3},278551:{spread:1},278218:{again:3},278216:{thorn:3},228162:{bless:1},17075:{exec:1},278661:{surge:1},276786:{critE:1},278440:{quick4:1},278460:{long:2},278963:{long:2},278969:{long:2}};
for(const i in ITEM){const x=ITEM[i],f=x.fx,o={},t=(root.TIP||{})[i]||{},bare=!t.s&&!t.e&&!t.a;if(RARE[i]){x.rare=1;x.fx={...RARE[i]};continue}for(const q of["first","regen","wis","sh"])if(f[q])o[q]=f[q];if(i==="17064")o.en=2;
  if(bare){const p=(f.hit||0)*7+(f.spec||0)*3+(f.heal||0)*3;if(p)o.pw=p;if(f.hp)o.hp=f.hp;if(f.less)o.less=f.less}x.fx=o}
const DROPS=Object.keys(ITEM).length; // ordinary drops, without the set pieces
// Tier 1 sets, one for every class: six pieces from six bosses. The bonuses follow the real ones for 2, 4 and 5 pieces, turned into card moves.
const KIT={Tank:[{less:1},{pw:15}],Healer:[{pw:10},{pw:10}],Damage:[{pw:8},{crit:8}]};
const FULL={"Manaflare Regalia":{fresh:1},"Demonheart Raiment":{tap:1},"Vestments of Conviction":{fresh:1},"Raiments of Conviction":{first:4},"Grovekeeper Eclipse":{cheap:1},"Grovekeeper Rage":{less:1},"Grovekeeper Raiment":{fresh:1},"Wildstalker Armor":{fresh:1},"Grimstitch Armor":{cheap:1},"Battlegear of Glory":{wis:1},"Battleplate of Glory":{save:1},"Justice Armor":{fresh:1},"Justice Battleplate":{bless:1},"Justice Battlegear":{cheap:1},"The Spiritcaller's Storm":{fresh:1},"The Spiritcaller's Rage":{cheap:1},"The Spiritcaller":{fresh:1}};
const SETS=L.tier.map(t=>{const z={n:t.n,sp:t.sp,ids:t.it.map(x=>x[0]),bonus:[[2,KIT[BT.role(t.sp[0])][0]],[4,KIT[BT.role(t.sp[0])][1]],[6,FULL[t.n]]]};t.it.forEach((x,i)=>{ITEM[x[0]]={id:x[0],n:x[1],ic:x[2],slot:x[3],kind:x[4],fx:{},b:L.drop[i],set:z}});return z}),setOf=k=>SETS.find(s=>s.sp.includes(k));
// Tokens: shared by three classes, and turned into the set piece of whoever gets it.
L.tok.forEach((l,d)=>l.forEach(x=>{ITEM[x[0]]={id:x[0],n:x[1],ic:x[2],slot:ITEM[SETS[0].ids[d]].slot,kind:"",cls:x[3],fx:{},b:L.drop[d],token:d+1}}));
const piece=(k,id)=>ITEM[id].token?setOf(k).ids[ITEM[id].token-1]:id;
const worn=ids=>{const o=new Map;for(const i of ids||[])if(ITEM[i].set)o.set(ITEM[i].set,(o.get(ITEM[i].set)||0)+1);return o};
// A set piece is luck: a boss that carries tokens drops one about two times in five, and it might be for classes you didn't bring. It leans towards your team a little.
const LUCK=.4;
const ORDER="Warrior Paladin Hunter Rogue Priest Shaman Mage Warlock Druid".split(" "),wears=(k,id)=>ITEM[id].token?ITEM[id].cls.includes(k.split("/")[0]):ITEM[id].set?ITEM[id].set.sp.includes(k):ITEM[id].who[ORDER.indexOf(k.split("/")[0])]==="1";
const FX={pw:n=>`Moves are ${n}% stronger`,crit:n=>`+${n}% critical strike`,first:n=>`First hit each turn deals ${n} more`,hp:n=>`${n} more health`,less:n=>`Takes ${n} less from every hit`,sh:n=>`Starts each fight with a ${n} shield`,en:n=>`Start each fight with ${n} extra energy`,wis:()=>"1 extra energy every second turn",regen:n=>`Heals ${n} every turn`,cheap:()=>"Biggest spec move costs 1 less energy",fresh:()=>"Biggest spec move needs no rest",tap:()=>"Life Tap gives 1 more energy",save:()=>"Once a fight, a killing blow leaves it on 1 health",
 // Rare items that change a move.
 cleave:()=>"Basic attack also hits every other enemy for half",chill:n=>`Basic attack makes the target's hits ${n} weaker this turn`,rend:n=>`Basic attack makes the target bleed for ${n} a turn for 2 turns`,swift:()=>"Basic attack costs no energy",mute:()=>"Basic attack interrupts: the target can't use a Stoppable move",leech:n=>`First hit each turn heals you for ${n}`,spread:()=>"Basic heal also heals the most hurt teammate for half",again:n=>`Basic attack strikes again for ${n}`,thorn:n=>`Anyone who hits you takes ${n}`,bless:()=>"First class move needs no rest",exec:()=>"Hits deal half again as much to targets below a quarter health",surge:()=>"After your biggest spec move, your next hit always crits",critE:()=>"Your critical strikes give you 1 energy, once a move",quick4:()=>"Second spec move needs no rest",long:n=>`Bleeds, burns, poisons and swarms last ${n} more turns`};
// ---- What makes one run different from the next ----
// Raid buffs: pick one of three, and it lasts the whole raid. Real buffs from the class trainers and talents; what they do here is ours.
// Per card: pw crit hp less sh thorn regen. For the team: en (energy at the start), wis (energy every third turn), bas (basic attacks), dot, kin (combos), anc (first to fall gets up).
const BUFF={
 fort:{n:"Power Word: Fortitude",i:"spell_holy_wordfortitude",d:"Everyone has 5 more health.",hp:5},
 mark:{n:"Mark of the Wild",i:"spell_nature_regeneration",d:"Everyone takes 1 less from every hit.",less:1},
 true:{n:"Trueshot Aura",i:"ability_trueshot",d:"Everyone's moves are 10% stronger.",pw:10},
 pack:{n:"Leader of the Pack",i:"spell_nature_unyeildingstamina",d:"Everyone has 10% more crit.",crit:10},
 devo:{n:"Devotion Aura",i:"spell_holy_devotionaura",d:"Everyone starts each fight with a 7 shield.",sh:7},
 thorn:{n:"Thorns",i:"spell_nature_thorns",d:"Anyone who hits your team takes 2.",thorn:2},
 rejuv:{n:"Rejuvenation",i:"spell_nature_rejuvenation",d:"Everyone heals 1 every turn.",regen:1},
 int:{n:"Arcane Intellect",i:"spell_holy_magicalsentry",d:"Your team starts each fight with 3 extra energy.",en:3},
 wis:{n:"Blessing of Wisdom",i:"spell_holy_sealofwisdom",d:"Your team gains 1 extra energy every third turn.",wis:1},
 shout:{n:"Battle Shout",i:"ability_warrior_battleshout",d:"Basic attacks deal 2 more.",bas:2},
 curse:{n:"Curse of the Elements",i:"warlock_curse_shadow",d:"Your bleeds, burns, poisons and curses deal 1 more a turn.",dot:1},
 earth:{n:"Strength of Earth Totem",i:"spell_nature_earthbindtotem",d:"Every team combo also deals 5 more.",kin:5},
 anc:{n:"Ancestral Spirit",i:"spell_nature_regenerate",d:"The first of you to fall in each fight gets back up with 10 health.",anc:1}};
// A raid buff, or something from a camp, a bottle or a plate (bag.js).
const boon=b=>BUFF[b]||root.BAG?.any(b);
// Boss twists: every boss gets one each run. hp and pw change its health and its hits; the rest is handled by name.
const HELP={barrow:["imp","felhunter"],hyjal:["treant","treant"],onyxia:["whelp","whelp"]};
const TWIST={
 heavy:{n:"Glass jaw",i:"ability_smash",d:"Hits a fifth harder, but has a fifth less health.",hp:.8,pw:1.2},
 thick:{n:"Thick hide",i:"inv_misc_monsterscales_14",d:"Has a quarter more health, but its hits are a fifth weaker.",hp:1.25,pw:.8},
 calls:{n:"Calls for help",i:"ability_warrior_battleshout",d:"A helper joins it in rounds 3 and 6. It has a tenth less health.",hp:.9,solo:1},
 spikes:{n:"Spiked armor",i:"spell_nature_thorns",d:"Anyone who hits it takes 1. It has a tenth less health.",hp:.9},
 drain:{n:"Bloodthirsty",i:"spell_shadow_lifedrain02",d:"Heals for a sixth of the damage it deals. It has a tenth less health.",hp:.9},
 haste:{n:"Short temper",i:"spell_nature_bloodlust",d:"Goes berserk three rounds early. It has a tenth less health.",hp:.9,rage:3},
 mist:{n:"Shrouded",i:"spell_shadow_twilight",d:"You can't see what it does next. Its hits are a tenth weaker.",pw:.9,solo:1},
 last:{n:"Cornered",i:"ability_warrior_endlessrage",d:"Hits much harder below a third of its health. It has a tenth less health.",hp:.9},
 ward:{n:"Warded",i:"spell_holy_powerwordshield",d:"Gains a shield every third round. Its hits are a tenth weaker.",pw:.9},
 rich:{n:"Hoarder",i:"inv_misc_bag_10",d:"Has a little more health, and drops one more item to choose from.",hp:1.06}};
// Which twists suit a boss: some need it to fight alone, and a few would only repeat what it already does.
const twists=f=>{const b=RAID.boss(f),one=!FIGHT[f];return Object.keys(TWIST).filter(t=>!(TWIST[t].solo&&!one)&&!(t==="spikes"&&b.thorn)&&!(t==="mist"&&b.fog)&&!(t==="calls"&&/onyxia|umbrinoth|wildking|sylvestris/.test(f)))};

// ---- Stats ----
// Every card has four: how hard its moves work, its chance of a critical strike, its health, and armour (fighters) or spirit (casters and healers).
// They start from the class and grow with the real numbers on the gear. Power is a percentage: 125 means moves are a quarter stronger.
const CASTS=/Mage|Warlock|Priest|Balance|Elemental|Holy|Restoration/,caster=k=>CASTS.test(k),STR=/Warrior|Paladin|Feral|Enhancement/;
const BASEC={Rogue:25,Hunter:20,Warrior:12,Shaman:12,Mage:12,Warlock:10,Druid:10,Paladin:10,Priest:8},BASEA={Warrior:600,Paladin:600,Shaman:400,Hunter:400,Rogue:250,Druid:300};
// Where each spec starts, from specraid.mjs: the ones that were behind start a little stronger.
const BASEP={"Warrior/Arms":101,"Warrior/Fury":97,"Warrior/Protection":96,"Paladin/Holy":106,"Paladin/Protection":92,"Paladin/Retribution":101,"Hunter/Beast Mastery":116,"Hunter/Marksmanship":92,"Hunter/Survival":109,"Rogue/Assassination":101,"Rogue/Combat":113,"Rogue/Subtlety":104,"Priest/Discipline":96,"Priest/Holy":109,"Priest/Shadow":101,"Shaman/Elemental":98,"Shaman/Enhancement":107,"Shaman/Restoration":96,"Mage/Arcane":88,"Mage/Fire":91,"Mage/Frost":89,"Warlock/Affliction":115,"Warlock/Demonology":103,"Warlock/Destruction":110,"Druid/Balance":85,"Druid/Feral Combat":112,"Druid/Restoration":93};
const PNAME=k=>BT.role(k)==="Healer"?"Healing Power":caster(k)?"Spell Power":"Attack Power";
const TIPS=root.TIP||{},tipOf=id=>{const t=TIPS[id]||{};if(!t.S){t.S={};for(const l of t.s||[]){const m=/^\+(\d+) (\w+)$/.exec(l);if(m)t.S[m[2]]=+m[1]}}return t};
// What one item adds to one card.
function gain(k,id){const x=ITEM[id],t=tipOf(id),q=t.S,e=t.e||{},n=a=>q[a]||0,g={pw:0,crit:0,hp:n("Stamina")/6,ar:0,spi:0};if(x.token)return g;const c=k.split("/")[0],heals=BT.role(k)==="Healer",cr=((e.cr||0)+(e.hi||0))*3;
  if(caster(k)){g.pw=n("Intellect")*.45+(heals?Math.max(e.he||0,(e.sp||0))*.38:(e.sp||0)*.55);g.spi=n("Spirit")*.7+(e.m5||0)*1;g.crit=cr+n("Intellect")*.06}
  else{const st=STR.test(k);g.pw=n(st?"Strength":"Agility")*.85+n(st?"Agility":"Strength")*.35+(e.ap||0)*.4+(t.d?t.d[2]*.12:0);g.crit=cr+n("Agility")*(c==="Rogue"||c==="Hunter"?.12:.08);g.ar=Math.min(t.a||0,1100)+(e.df||0)*25+(e.bl||0)*150}
  const f=x.fx;if(f.pw)g.pw+=f.pw;if(f.hp)g.hp+=f.hp;return g}
const shown=g=>({pw:Math.round(g.pw),crit:Math.round(g.crit),hp:Math.round(g.hp),ar:Math.round(g.ar),spi:Math.round(g.spi)});
// A card's whole sheet with what it's wearing. Everything the fight needs is in here.
function sum(ids,k,bf){const o={pw:BASEP[k]||100,crit:BASEC[k.split("/")[0]],hp:0,ar:BASEA[k.split("/")[0]]||0,spi:caster(k)?10:0};const add=f=>{for(const q in f)if(!/^(pw|hp)$/.test(q))o[q]=(o[q]||0)+f[q]};
  for(const i of ids||[]){const g=gain(k,i);for(const q in g)o[q]+=g[q];add(ITEM[i].fx)}
  for(const[z,n]of worn(ids))for(const[c,f]of z.bonus)if(n>=c)for(const q in f)o[q]=(o[q]||0)+f[q];
  Object.assign(o,shown(o));o.crit=Math.min(75,o.crit);if(!caster(k))o.less=Math.min(4,(o.less||0)+Math.floor(o.ar/900));
  for(const b of bf||[]){const f=boon(b),c=caster(k);if(!f)continue;for(const q of["pw","crit","hp","less","sh","thorn","regen"])if(f[q])o[q]=(o[q]||0)+f[q];o.pw+=(c?f.pwc:f.pwf)||0;if(!c)o.crit+=f.critf||0}
  o.r1=o.pw>=need(k,0)?1:0;o.r2=o.pw>=need(k,1)?1:0;return o}
// The power a move needs for rank 2: 25 more than the card starts with for the first class move, 50 for the second.
const need=(k,n)=>(BASEP[k]||100)+BT.RANK[n];
// Everything on a sheet that isn't one of the four stats.
const extras=o=>{const{pw,crit,hp,less,...x}=o;return words(x)};
const words=f=>Object.keys(FX).filter(k=>f[k]).map(k=>FX[k](f[k]));
// Where it's worn: one thing per slot, like in the game. Two rings, two trinkets, and two one-handed weapons for classes that dual wield. A two-handed weapon needs both hands.
const spot=id=>{const s=ITEM[id].slot;return/^(Main Hand|One-Hand|Two-Hand)$/.test(s)?"Weapon":/^(Ranged|Thrown|Relic)$/.test(s)?"Ranged":/Off/.test(s)?"Off hand":s},room=id=>/Finger|Trinket/.test(ITEM[id].slot)?2:1;
const DUAL=/^(Warrior|Rogue|Hunter|Shaman\/Enh)/,is=(id,s)=>ITEM[id].slot===s,hand=id=>/Weapon|Off hand/.test(spot(id));
const least=(l,k)=>k?l.slice().sort((a,b)=>worth(k,a)-worth(k,b))[0]:l[0];
// Everything that has to come off before this can go on.
const replaces=(ids,id,k="")=>{ids=(ids||[]).filter(x=>x!==id);if(!hand(id)){const l=ids.filter(x=>spot(x)===spot(id));return l.length>=room(id)?[least(l,k)]:[]}
  const H=ids.filter(hand);if(is(id,"Two-Hand"))return H;const two=H.filter(x=>is(x,"Two-Hand"));if(two.length)return two;const off=H.filter(x=>spot(x)==="Off hand"),main=H.filter(x=>spot(x)==="Weapon");
  if(spot(id)==="Off hand")return off.length?off:main.length>1?[least(main.filter(x=>is(x,"One-Hand")),k)]:[];
  if(!DUAL.test(k))return main;if(is(id,"Main Hand")){const m=main.filter(x=>is(x,"Main Hand"));return m.length?m:H.length>1?[least(main,k)]:[]}return H.length>1?[least(main.filter(x=>is(x,"One-Hand")).concat(off),k)]:[]};
const give=(ids,id,k)=>{const o=replaces(ids,id,k);return[...(ids||[]).filter(x=>x!==id&&!o.includes(x)),id]};
// How much a card gets out of an item, used to keep the three drops useful.
const LIKE={Tank:{pw:.11,crit:.08,hp:.9,ar:.0045,spi:0},Healer:{pw:.16,crit:.07,hp:.6,ar:0,spi:.1},Damage:{pw:.16,crit:.2,hp:.45,ar:.0016,spi:.07}},PLUS={first:1.6,regen:1.5,sh:.7,en:2,wis:4,pw:.2,hp:.5,less:4};
const MEMO={},worth=(k,id)=>MEMO[k+id]??=wears(k,id)?ITEM[id].token?7:Object.entries(gain(k,id)).reduce((a,[q,n])=>a+n*LIKE[BT.role(k)][q],0)+(ITEM[id].set?5:0)+(ITEM[id].rare?suits(k,id)?3.5:0:Object.entries(ITEM[id].fx).reduce((a,[q,n])=>a+(q==="pw"||q==="hp"?0:n*(PLUS[q]||1)),0)):0;
// A rare item is only worth having if the card has the move it changes.
const suits=(k,id)=>{const f=ITEM[id].fx,h=BT.role(k)==="Healer";return f.spread?h:f.cleave||f.chill||f.rend||f.again||f.mute||f.swift&&!h?!h:f.long?/Balance|Feral|Elemental|Survival|Subtlety|Assassination|Mage\/Fire|Destruction/.test(k):true};
function offer(f,team,gear,own=gear,luck=LUCK){if(!L.by[f])return[];const have=new Set(gear.flat()),l=L.by[f].map(x=>x[0]).filter(x=>!have.has(x)&&(!ITEM[x].rare||Math.random()<.5)&&team.some(k=>worth(k,x)>=2.6)).sort(()=>Math.random()-.5),out=[];
  for(const k of team.slice().sort(()=>Math.random()-.5)){const x=l.find(x=>!out.includes(x)&&worth(k,x)>=2.5);if(x)out.push(x)}for(const x of l)if(out.length<3&&!out.includes(x))out.push(x);
  // A boss always shows three. When it has too little for this team, fill up with the next best of its own loot, even if it's only good for a crystal.
  if(out.length<3){const best=x=>Math.max(...team.map(k=>worth(k,x)));for(const x of L.by[f].map(x=>x[0]).filter(x=>!have.has(x)&&!out.includes(x)).sort(()=>Math.random()-.5).sort((a,b)=>best(b)-best(a)))if(out.length<3)out.push(x)}
  const d=L.drop.indexOf(f);if(d>=0&&Math.random()<luck){const use=x=>team.some((k,i)=>wears(k,x[0])&&![...(own[i]||[]),...(gear[i]||[])].includes(piece(k,x[0]))),l=L.tok[d].flatMap(x=>use(x)?[x,x,x]:[x]),t=l[Math.random()*l.length|0][0];if(out.length>2)out.splice(1,1,t);else out.push(t)}return out}
const pick=(s,i,m,l)=>l[(Math.imul(s.seed+s.round*31+i*17+m*7,2654435761)>>>8)%l.length];
function aim(s,i,m,t){const l=seen(s,0);if(!l.length)return null;const c=t==="tank"?l.find(x=>BT.role(x.k)==="Tank")||l.slice().sort((a,b)=>b.hp+b.sh-a.hp-a.sh)[0]:t==="low"?l.slice().sort((a,b)=>a.hp+a.sh-b.hp-b.sh)[0]:pick(s,i,m,l);return[0,c.id]}
// What the boss and its helpers will do next turn. Same answer every time for the same battle, so it can be shown.
R.plan=s=>{const out=[];for(const c of s.t[1]){if(!up(c)||c.off)continue;const b=BOSS[c.k];let l;if(b.at&&c.ph<b.at.length&&c.hp<=c.max*b.at[c.ph])l=b.ph[c.ph];else{const y=b.cyc[Math.min(c.ph,b.cyc.length-1)];l=y[c.n%y.length]}
  for(const m of l){const t=b.m[m].t;out.push({i:c.id,m,to:t==="all"||t==="self"?null:aim(s,c.id,m,t)})}}return out};
R.fix=(s,a)=>{const c=s.t[1][a.i];if(!c||!up(c)||c.off||c.stun)return null;const x=BOSS[c.k].m[a.m];if(x.cast&&(c.daze||c.mute))return null;if(!a.to)return a;const t=s.t[0][a.to[1]];if(up(t)&&t.hide&&x.t!=="two"){say(s,{e:"miss",p:0,i:t.id});return null}if(up(t)&&seen(s,0).includes(t))return a;const to=aim(s,a.i,a.m,x.t);return to?{...a,to}:null};
R.act=(s,i,m,to)=>{const a=s.t[1][i],b=BOSS[a.k],x=b.m[m],q=s.t[0];say(s,{e:"move",p:1,i,m,to,n:x.n,ic:x.i});s.mul=a.daze>1?.5:a.daze?.67:1;
  let l=x.t==="all"?q.filter(up):to?[q[to[1]]]:[];if(x.t==="two"){const o=seen(s,0).filter(c=>c!==l[0]);if(o.length)l.push(o[(s.round+i)%o.length])}
  if((x.h||x.split)&&s.trap[0]){s.trap[0]=0;say(s,{e:"trap",p:1,i});if(!b.main)l=[];else s.mul*=.34}
  const n=q.filter(up).length,first=l[0];
  for(const c of l){if(x.split)hit(s,1,a,c,Math.ceil(x.split/n));if(x.h)hit(s,1,a,c,x.h);if(!up(a))break;if(!up(c)||c.bop)continue;
    if(x.x)dot(s,0,c,x.x[0],x.x[1],x.x[2]);if(x.pow)c.inf=Math.max(c.inf,4);if(x.bomb)dot(s,0,c,x.bomb[0],x.bomb[1],"bomb");if(x.vul){c.vul=Math.min(3,c.vul+x.vul);say(s,{e:"buff",p:0,i:c.id,t:"Takes more",bad:1})}
    if(x.stun){c.stun=1;say(s,{e:"stun",p:0,i:c.id})}if(x.sil){c.sil=1;say(s,{e:"buff",p:0,i:c.id,t:"Silenced",bad:1})}if(x.wound)c.wound=2;if(x.weak)c.weak={n:x.weak[0],t:x.weak[1]}}
  if(x.sp&&first)for(const c of q)if(c!==first&&up(c)&&up(a))hit(s,1,a,c,x.sp);
  s.mul=1;if(!up(a))return;
  if(x.sh)shield(s,1,a,x.sh);if(x.heal)heal(s,1,a,x.heal);if(x.emp)a.emp+=x.emp;if(x.boss)for(const c of s.t[1])if(up(c)&&BOSS[c.k].main)c.emp+=x.boss;if(x.ward)a.ward=1;if(x.heals)for(const c of s.t[1])if(up(c)&&!c.off)heal(s,1,c,x.heals);if(x.mend||x.bark){const c=s.t[1].filter(c=>up(c)&&!c.off&&BOSS[c.k].main).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];if(x.mend)heal(s,1,c,x.mend);else{c.ward=1;say(s,{e:"buff",p:1,i:c.id,t:"Barkskin"})}}if(x.frail)a.frail=1;
  if(x.en)s.en[0]=Math.min(BT.CAP,s.en[0]+x.en);if(x.ph){a.ph++;a.n=-1}
  for(const k of x.add||[]){let j=s.t[1].findIndex(c=>!up(c)&&!BOSS[c.k].main);if(j<0){if(s.t[1].length>=(s.raid==="council"?5:3))break;j=s.t[1].length}const c=card("Boss/"+k,j);c.n=-1;s.t[1][j]=c;say(s,{e:"add",p:1,i:j})}
  if(x.boom){a.hp=0;say(s,{e:"die",p:1,i})}};
// The bits of a hit that only count in a raid.
R.hit=(s,p,a,c,n)=>{if(!p){const g=a.g||{};n+=(a.fh?0:g.first||0)+(s.cur===0&&s.bf?.bas||0);if(s.t[1].some(x=>x!==c&&up(x)&&BOSS[x.k].guard))n=Math.ceil(n*.25);if(c.ward)n=Math.ceil(n*.5);if(c.frail)n*=2;return n}
  const b=BOSS[a.k];n+=a.emp+(s.tw==="last"&&b.main&&a.hp*3<a.max?Math.max(3,Math.round(b.pw)):0)+(s.round>=s.rage?(s.round-s.rage+1)*2:0)+(b.love&&s.t[1].some(x=>x!==a&&up(x)&&BOSS[x.k].k===b.pair)?2:0);if(!b.aura&&s.t[1].some(x=>up(x)&&BOSS[x.k].aura))n*=1.15;n=Math.round(n*(s.mul||1));return n+c.vul-(c.g?.less||0)};
R.thorns=(s,p,a,c)=>{if(p)return;const b=BOSS[c.k],n=b.thorn&&s.cur!==1?b.thorn:b.main&&s.tw==="spikes"?1:0;if(n)lose(s,0,a,n,"thorn")};
R.lift=(s,c)=>{const b=c.dots.find(d=>d.kind==="bomb")||c.dots.slice().sort((x,y)=>y.n*y.t-x.n*x.t)[0];if(b)c.dots=c.dots.filter(d=>d!==b);else if(c.vul)c.vul=0;else if(c.weak)c.weak=null;else if(c.wound)c.wound=0;else if(c.sil)c.sil=0;else return;say(s,{e:"buff",p:0,i:c.id,t:"Lifted"})};
R.daze=(s,c,n=1)=>{c.daze=Math.max(c.daze,n);say(s,{e:"buff",p:1,i:c.id,t:"Dazed"})};
R.turn=s=>{if(s.bf?.wis&&s.round%3===0)s.en[0]=Math.min(BT.CAP,s.en[0]+1);
  if(s.tw==="ward"&&s.round%3===0)for(const c of s.t[1])if(up(c)&&!c.off&&BOSS[c.k].main)shield(s,1,c,Math.round(c.max*.09));
  if(s.tw==="calls"&&(s.round===3||s.round===6)){const r=s.home,k=HELP[r]?.[s.round===3?0:1];let j=s.t[1].findIndex(c=>!up(c)&&!BOSS[c.k].main);if(j<0&&s.t[1].length<3)j=s.t[1].length;if(k&&j>0){s.t[1][j]=card("Boss/"+k,j);say(s,{e:"add",p:1,i:j})}}
  for(const c of s.t[0])if(up(c)&&c.g){if(c.g.wis&&s.round%2===0)s.en[0]=Math.min(BT.CAP,s.en[0]+1);
  // Spirit builds up every turn. At 100 it turns into 1 energy.
  if(c.g.spi&&(c.wise+=c.g.spi)>=100){c.wise-=100;s.en[0]=Math.min(BT.CAP,s.en[0]+1);say(s,{e:"buff",p:0,i:c.id,t:"+1 energy"})}if(c.g.regen)heal(s,0,c,c.g.regen)}};
// A boss has fallen: wake the next one, or send the one left behind berserk.
R.fell=(s,c)=>{const b=BOSS[c.k],t=s.t[1],wake=x=>{x.off=0;x.n=s.turn?-1:0;say(s,{e:"buff",p:1,i:x.id,t:"Joins the fight"})};
  if(b.next){const x=t.find(y=>BOSS[y.k].k===b.next);if(x)wake(x)}if(b.first&&!t.some(y=>up(y)&&BOSS[y.k].first)){const x=t.find(y=>BOSS[y.k].k===b.first);if(x&&x.off)wake(x)}
  if(b.pair&&!b.love){const x=t.find(y=>up(y)&&BOSS[y.k].k===b.pair);if(x){x.emp+=3;say(s,{e:"buff",p:1,i:x.id,t:"Berserk"})}}
  if(b.k==="stormwraith"){const x=t.find(y=>up(y)&&BOSS[y.k].k==="sylvestris");if(x)lose(s,1,x,10,"thorn")}};
function start(team,f,gear=[],hard=1,seed=Math.random()*1e6|0,bigs=[],o={}){const T=TWIST[o.tw]||{},bf=(o.buffs||[]).map(boon).filter(Boolean),all=q=>bf.reduce((a,b)=>a+(b[q]||0),0);const l=(FIGHT[f]||[f]).map(k=>"Boss/"+k);for(const k of Object.keys(BOSS))power(k,hard*(o.deck?root.DECK.TUNE.pw:1)*(BOSS[k].main?(T.pw||1)*(o.hex||1):base[l[0]].pw));
  const s=BT.start(team,[]);s.raid=f;s.rage=BOSS[l[0]].rage-(T.rage||0);s.tw=o.tw||null;s.home=o.home||Object.keys(RAIDS).find(r=>JSON.stringify(RAIDS[r]).includes('"'+f+'"'));s.bf={bas:all('bas'),dot:all('dot'),wis:all('wis')};s.kin=all('kin');s.anc=all('anc');s.seed=seed;s.mul=1;
  s.t[1]=l.map((k,i)=>{const c=card(k,i);c.hp=c.max=Math.round(c.max*(1+(hard-1)*.8)*(T.hp||1)*(o.deck?root.DECK.TUNE.hp:1));if(f!=="council"&&BOSS[k].k!=="arrax"&&BOSS[k].k!=="darlissa"&&BOSS[k].k!=="sylandris"&&!BOSS[k].pack&&i)c.off=1;return c});
  s.t[0].forEach((c,i)=>{const g=sum(gear[i],c.k,o.buffs);if(o.tal)root.DECK.gift(g,o.tal.filter(x=>x[0]===i).map(x=>x[1]));c.sw=o.sw?.[i]||null;c.rkd=o.rk?.[i]||null;BT.gearUp(c,g);c.big=bigs[i]&&BT.BIG[BT.cls(c.k)]?1:0;c.max=Math.max(5,c.max+(g.hp||0)+(o.hp||0));c.hp=c.max;c.sh=Math.min(25,g.sh||0);s.en[0]=Math.min(BT.CAP,s.en[0]+(g.en||0))});s.en[0]=Math.min(BT.CAP,s.en[0]+all('en'));if(o.deck)root.DECK.open(s,o.deck);return s}
root.RAID={BUFF,TWIST,twists,need,extras,BASEP,gain,shown,PNAME,caster,suits,DROPS,piece,LUCK,SETS,setOf,worn,start,RAIDS,FIGHT,NAME,ITEM,wears,words,sum,spot,replaces,give,worth,offer,base,text,name:f=>NAME[f]||BOSS["Boss/"+f].n,boss:f=>BOSS["Boss/"+(FIGHT[f]||[f])[0]]};
})(typeof globalThis!=="undefined"?globalThis:window);
