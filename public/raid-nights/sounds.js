// One sound recipe, and one kind of effect, for every ability and every boss attack.
// Guildie moves: Class.1 and Class.3 are class moves; Class/Spec.0 basic, .0h its healing side, .2 capstone, .4 second spec move.
// Boss moves: key.position, as in raid.js. Parts are explained in sfx.js. Levels are evened out by soundcheck.mjs (levels.js).
(()=>{const T=`
# Warrior
Warrior.1 phys whoosh:.7~1.4 thud:.8@.22 clang:.7@.24*.6
Warrior.3 phys roar:1.25~.9 drum:.8@.05*.6
Warrior/Arms.0 phys slash:.8 thud:1.1@.06*.5
Warrior/Arms.2 blood whoosh:.5~.8 slash:.6@.14~1.5 boom:.9@.2*.6 spit:.6@.24*.5
Warrior/Arms.4 phys slash:.9 slash:.75@.13 slash:.6@.26~1.3 whoosh:.8@.05*.5~1.6
Warrior/Fury.0 phys slash:1.15~.8 thud:1.3@.05*.5
Warrior/Fury.2 blood slash:.7 spit:.55@.07 heart:1.2@.14*.8
Warrior/Fury.4 blood heart:1~.8 roar:.9@.16*.7 rise:.5@.1*.5
Warrior/Protection.0 phys clang:.75~1.3 stone:.6*.7
Warrior/Protection.2 phys gong:1.9~.5*.8 thud:.7 clang:.6@.02*.7
Warrior/Protection.4 phys drum:.7 drum:.8@.14 horn:1.1@.24~.8*.8
# Paladin
Paladin.1 holy choir:1.2~1.1 ting:.6@.05*.6
Paladin.3 holy whoosh:.6~.7 clang:.5@.13 bell:.5@.15~.8
Paladin/Holy.0 holy bell:1.5~.4 whoosh:1.5*.4
Paladin/Holy.0h holy bell:1.2~.5 bell:1.5@.1~.6
Paladin/Holy.2 holy choir:1~1.3 bell:1@.1 bell:1.5@.24
Paladin/Holy.4 holy bell:2~.4 spark:1.3*.7 blast:2.2@.04*.35~.5
Paladin/Protection.0 holy clang:1.1*.7 bell:.9@.03*.4~.5
Paladin/Protection.2 holy gong:1.5~.7*.7 thud:.8@.02 choir:.9@.1*.7
Paladin/Protection.4 holy stone:.7 ting:.5@.05 choir:.75@.06~.8
Paladin/Retribution.0 holy slash:.7~1.2 bell:.75@.05*.5~.5
Paladin/Retribution.2 holy swell:.7~.5 boom:1.1@.26*.8 bell:.5@.27 choir:1.5@.28*.6~.7
Paladin/Retribution.4 holy slash:.95 cash:.5@.05 cash:.75@.13 bell:.67@.2*.6~.6
# Hunter
Hunter.1 frost chain:.9*.8 ice:1.1@.2 clang:1.4@.3*.5~.5
Hunter.3 phys hawk:.7*.7~.5 tick:1.1*.6~.7 cash:1.4@.3
Hunter/Beast_Mastery.0 phys arrow:.9 growl:1.6@.12*.5~.5
Hunter/Beast_Mastery.2 blood roar:1.5~.7 bite:.9@.25 bite:.8@.42
Hunter/Beast_Mastery.4 phys hawk:1 wings:1.6@.12*.6~.6 slash:1.5@.4*.7
Hunter/Marksmanship.0 phys arrow:1.15 thud:1.6@.2*.4
Hunter/Marksmanship.2 phys creak:1.5~.5*.6 arrow:.7@.24 whoosh:2@.28*.6 thud:1@.42
Hunter/Marksmanship.4 phys blast:1.7~.5*.8 crackle:.8@.03~.5 ting:.8@.16*.5
Hunter/Survival.0 phys arrow:1.4*.9 slash:1.3@.14*.5
Hunter/Survival.2 blood slash:1.1 slash:.95@.1 slash:.8@.2 spit:.7@.3*.7
Hunter/Survival.4 poison hiss:1.2~.4 bite:1.5@.13 spit:1.2@.2*.5
# Rogue
Rogue.1 shadow drop:.7~1.3 whisper:.7@.12*.7
Rogue.3 phys whoosh:1.1~.5 thud:1.25@.1 wood:.8@.12*.6
Rogue/Assassination.0 poison slash:1.4~.7 water:1.5@.08*.3~.4
Rogue/Assassination.2 poison slash:1.25 slash:1.45@.09 gas:1.3@.16*.6~.5
Rogue/Assassination.4 poison water:.8~.7 hiss:.8@.14~.7 slash:1.7@.3*.5
Rogue/Combat.0 phys slash:.95~.6 clang:1.3@.1~.8
Rogue/Combat.2 phys heart:1.5~.6 rise:.9@.1*.6 slash:1.3@.26 slash:1.1@.38
Rogue/Combat.4 phys clang:1.9~.5 whoosh:1.4@.07*.5 slash:1.2@.16 chain:1.3@.2*.4~.5
Rogue/Subtlety.0 shadow slash:1.2~.7*.8 whisper:1.2@.05*.4~.5
Rogue/Subtlety.2 shadow whisper:.6*.8 heart:.8@.2 slash:.55@.5~1.3 curse:.7@.52*.7
Rogue/Subtlety.4 blood slash:.85~1.2 spit:.9@.07 water:.55@.15*.6
# Priest
Priest.1 holy choir:1.35~.7*.7 ting:.45@.04~1.5 swell:1.6*.5~.5
Priest.3 holy chime:.9~1.2 leaves:.6@.1*.3
Priest/Discipline.0 holy bell:1.35~.4 spark:1@.03*.4~.6
Priest/Discipline.0h holy bell:1~.5 bell:1.335@.1~.6
Priest/Discipline.2 holy rise:1.3~1.4 choir:1.6@.15*.8 spark:1.5@.3*.6
Priest/Discipline.4 holy bell:1.8~.3 bell:1.8@.15~.3 bell:2.1@.3~.5 whoosh:2*.3~2
Priest/Holy.0 holy bell:1.6~.35 chime:1.6@.03*.4~.4
Priest/Holy.0h holy chime:.7~.7*.7 bell:.9@.2~.6
Priest/Holy.2 holy chime:1.1~1.6 chime:1.65@.3*.6~1.2
Priest/Holy.4 holy swell:1.2~.4 choir:1.3@.2 blast:2.5@.2*.4~.6 chime:2@.24*.5
Priest/Shadow.0 shadow curse:1.3~.5 whoosh:.8*.4
Priest/Shadow.2 shadow dark:.8~1.3 whisper:.5@.1 warp:.6@.3*.6
Priest/Shadow.4 shadow heart:.7 drain:1.2@.15*.7 curse:.9@.2*.5
# Shaman
Shaman.1 storm wood:.6 wind:1.2@.05~1.1 howl:1.1@.15*.4
Shaman.3 water wood:.75 water:1@.08~1.3 chime:.7@.2*.4
Shaman/Elemental.0 storm zap:1.35~.6 crackle:1.6@.08*.7~.7
Shaman/Elemental.2 storm zap:.9 thunder:1@.08 zap:1.3@.26*.7 zap:1.6@.4*.5
Shaman/Elemental.4 fire stone:.9 flame:1.3@.06 crackle:1@.15*.7
Shaman/Enhancement.0 storm wood:.7 zap:1.5@.04*.7~.7 drum:1.2@.08*.5
Shaman/Enhancement.2 storm howl:.8~1.1 wind:.8@.1*.6 thunder:.8@.35*.6
Shaman/Enhancement.4 storm whoosh:.9~.6 stone:1.1@.11 zap:.7@.12 stone:.9@.22 zap:1@.23
Shaman/Restoration.0 nature water:1.4*.6~.6 zap:1.8@.08*.3~.5
Shaman/Restoration.0h water water:1.2~.7 bell:1.1@.14*.7~.5
Shaman/Restoration.2 water tide:1~1.2 chime:.8@.3 splash:1.1@.34*.5
Shaman/Restoration.4 water wood:.9 tide:.7@.06 rise:1.1@.2*.7~1.2
# Mage
Mage.1 arcane warp:1.7~.5*.6 baa:1@.2
Mage.3 arcane rise:.8~1.6 spark:.7@.1 spark:1.2@.35*.8
Mage/Arcane.0 arcane pulse:1.5~.4 spark:1.7*.4~.4
Mage/Arcane.2 arcane swell:.9~1 pulse:1@.35*.6 spark:.9@.4
Mage/Arcane.4 arcane warp:.8~.8 blast:1.5@.1*.5 pulse:.7@.1*.6
Mage/Fire.0 fire flame:1.7~.5 blast:1.9@.08*.3~.4
Mage/Fire.2 fire flame:.8~.7 blast:1@.16 flame:1.2@.3 crackle:.7@.34
Mage/Fire.4 fire tide:.5*.5~.5 flame:.6@.05 blast:.65@.32~1.3
Mage/Frost.0 frost ice:1.3~.7 whoosh:1.7*.4
Mage/Frost.2 frost ice:.6~1.6 swell:.6*.6~.6 stone:1.5@.3*.6 ting:.7@.32~1.4
Mage/Frost.4 frost ting:1.8~.5 arrow:1.9@.04*.5 shatter:1@.2~.7
# Warlock
# The once-a-raid moves: Class.5
Warrior.5 blood roar:.8~1.6 drum:.6@.1 drum:.7@.26 slash:.6@.5~1.4 boom:.7@.56*.6
Paladin.5 holy choir:.8~1.6 gong:1.4@.05~1*.6 bell:.8@.3 bell:1.2@.42 bell:1.8@.54
Hunter.5 phys whoosh:1.5~.4 arrow:.9@.12 arrow:1.05@.24 arrow:1.2@.34 arrow:1.4@.43
Warlock.5 shadow kiss:.45~1.2 stone:.7@.1 swell:.5@.15~1 bell:.5@.6*.8
Druid.5 leaf swell:.8~1.5 leaves:.7@.2~1.2 chime:.8@.3 chime:1@.5 chime:1.4@.7 heart:.7@.1*.5
Warlock.1 shadow drain:.8 heart:.9@.1*.7
Warlock.3 shadow stone:1.6*.6 kiss:.6@.1 bell:.75@.16*.8~.7
Warlock/Affliction.0 shadow dark:1.5~.5 whoosh:.7*.5
Warlock/Affliction.2 shadow wail:.6~.9 drain:.6@.15 crackle:.5@.2*.4
Warlock/Affliction.4 shadow drain:1.5~1.2*.8 whisper:.9@.1*.5 heart:1.1@.35*.5
Warlock/Demonology.0 shadow growl:2~.5*.8 blast:1.8@.12*.6~.4
Warlock/Demonology.2 shadow roar:.8~.9 dark:.6@.2 stone:.6@.45 choir:.5@.45*.6
Warlock/Demonology.4 shadow chain:.7~1.3 heart:.6@.15 dark:1@.2*.5~.7
Warlock/Destruction.0 shadow blast:2~.4*.6 dark:1.8@.03*.5~.4
Warlock/Destruction.2 fire flame:1*.8 blast:1.25@.14 crackle:.9@.2~1.4
Warlock/Destruction.4 fire crackle:1.3~.5 swell:.5~.3*.6 blast:.85@.2 thud:.6@.2
# Druid
Druid.1 nature heart:.8*.7 choir:.8@.2~1.2 rise:1@.25*.6 leaves:.8@.4*.4
Druid.3 leaf creak:.7~.9 wood:.5@.2 wood:.6@.3 leaves:.5@.3*.4
Druid/Balance.0 moon moon:1.5~.4*.7 whoosh:1.3*.3
Druid/Balance.2 moon growl:.9~.9 moon:1.2@.2 spark:1.1@.4*.5
Druid/Balance.4 poison buzz:1.1~1 buzz:1.5@.15*.6
Druid/Feral_Combat.0 phys growl:1.45~.5 slash:.66@.12
Druid/Feral_Combat.2 blood growl:1~.6 bite:.65@.2 bite:.55@.34 spit:.5@.36*.5
Druid/Feral_Combat.4 blood slash:1 slash:1.15@.06 slash:.9@.12 growl:1.7@.05*.4~.5
Druid/Restoration.0 nature leaves:1.2~.6 wood:1.5@.04*.5
Druid/Restoration.0h leaf leaves:.9~.7 bell:.8@.08*.7~.5
Druid/Restoration.2 leaf leaves:.7~1.6 chime:.6@.08~1.6 chime:1.2@.35*.5
Druid/Restoration.4 leaf swell:1.4~.3*.6 chime:1.8@.14~.5 leaves:1.4@.16*.5~.6
# Helpers
totem-fire.0 fire wood:.55 flame:1.1@.05~.8 blast:1.6@.1*.5
totem-water.0 water wood:.65 splash:.6@.06 tide:.5@.1*.6~.7
totem-wind.0 storm wood:.8 wind:1.7@.05~.8 drum:1.1@.15*.5 drum:1.3@.25*.5
totem-earth.0 stone wood:.45 rumble:1.3@.04~.7 rocks:1.1@.1*.6
tear.0 water splash:1.4~.7 water:1.7@.06*.6
amethyst.0 arcane crackle:1.5~1.2 ting:1.2@.1*.5 ting:1.4@.3*.5
amethyst.1 arcane shatter:.9~1.5 blast:1.4@.03*.7
image.0 arcane warp:1.4~.6 spark:1.6@.05*.6~.6
effigy.0 stone rumble:1.8~.4 stone:.55@.16 stone:.7@.26*.7
avatar.0 shadow swell:.7~.4*.7 dark:.5@.1 warp:.45@.2*.6
imp.0 fire kiss:.8 kiss:1.1@.08 crackle:1.7@.14~.5 flame:2@.16*.5~.3
felguard.0 phys growl:.8~.5*.7 slash:.5@.12~1.2 clang:.55@.16*.4
felhunter.0 shadow hiss:.5~.5 warp:1@.1*.7 bite:1.2@.06*.5
treant.0 leaf creak:1.2~.5 wood:.7@.14 leaves:1@.15*.5
horror.0 shadow wail:.45~.8 curse:.6@.1*.7
horror.1 nature tide:.6~1.1*.6 gas:.5@.1*.5 heart:.5@.25*.5
ghost.0 shadow wail:1~1 wind:1.5*.3
ghost.1 shadow shriek:.7~.5 dark:.7@.15 thud:.5@.2
stormwraith.0 storm zap:.8~.6 crackle:1.2@.06*.6 pulse:.5@.1*.3
stormwraith.1 shadow thunder:.7*.6 curse:.5@.12
stormwraith.2 storm whoosh:.5~1.1 thunder:1.3@.24~.7
spirit.0 nature howl:1.5~.6 whoosh:1.2@.15*.3
spirit.1 moon swell:1.8~.3 blast:1.1@.16*.8 howl:1.9@.18*.4~.5
whelp.0 fire growl:2.6~.3*.6 flame:1.9@.08~.5 wings:1.9*.3~.5
# The Barrow Deeps
chillhowl.0 frost thud:.55 ice:.8@.06 rumble:1.6@.05*.5~.5
chillhowl.1 frost whoosh:.55~1.3 splash:.7@.24 thud:.8@.24*.7
chillhowl.2 frost rumble:1.1~.7 rocks:1.5@.12*.6 shatter:.7@.24
chillhowl.3 frost wind:.7~1.5 wind:1.1@.2*.6 ice:1.6@.3*.5~1.5
chillhowl.4 phys roar:.6~.8 boom:.7@.35~1.2 boom:.9@.55*.7
tangleclaw.0 storm zap:1 zap:1.25@.13*.8 thunder:1.1@.2*.7
tangleclaw.1 fire drum:1 drum:1@.12*.7 wood:.5@.24 flame:.9@.26*.7~.7
tangleclaw.2 storm drum:1.2 drum:.9@.12*.7 wood:.6@.24 wind:1.4@.26*.8~.7
tangleclaw.3 nature drum:.7 drum:.85@.1 drum:1@.2 roar:1.1@.28*.6 rumble:1@.3*.5
tangleclaw.5 blood growl:1.2~.5*.7 slash:.72@.1 slash:.62@.18
khalith.0 poison hiss:1.5~.5 whoosh:1.9@.1*.5 creak:1.9@.2~.6*.6
khalith.1 poison gas:.7~1.1 hiss:.7@.1*.5
khalith.2 poison hiss:2~.3*.5 bite:1@.1 tick:1.5*.4~.5
arrax.0 blood tick:.8*.6~.5 arrow:.5@.14*.6 thud:.7@.24 spit:.5@.26*.6
arrax.1 poison tick:1.3*.5~.4 bite:.75@.1 hiss:1@.18*.4~.5
well.0 arcane swell:.5~1.2 water:.5@.2 pulse:.6@.45*.6
well.1 water water:.7~1.4 fall:1.2@.1*.6~1.2
well.2 water tide:.55~1.7 splash:.5@.5~1.5 rumble:.9@.3*.5
well.3 water tide:1.6~.4 boom:1@.16*.7 splash:.9@.17 creak:.5*.4~.6
amethrax.0 stone stone:.45 shatter:1.1@.05*.7 rocks:.8@.1*.5
amethrax.1 arcane gong:.8~.7*.7 pulse:.4@.1 rumble:.7@.05*.6
amethrax.2 arcane rumble:1.4*.5~.6 ting:.9@.1 ting:1.1@.2 ting:1.35@.3
amethrax.3 arcane boom:.8~.6*.7 shatter:1.6@.1*.7 ting:.7@.2*.6
dellynar.0 arcane warp:.5~1.4 blast:.75@.3*.7 spark:.8@.3*.4
dellynar.1 phys drum:.9~.6 drum:.9@.11~.6 drum:.9@.22~.6 stone:.55@.34
dellynar.2 arcane fall:1.6~.9 warp:1.9@.15*.4 spark:1.9@.2*.5
dellynar.3 arcane wind:.9*.5 pulse:1.2@.05~1.2 zap:1.9@.2*.5 spark:.5@.1
dellynar.4 arcane tick:.7~1.1 tick:.5@.36*.8~1.3 gong:.6@.55*.7
ravus.0 blood whoosh:.65*.6 slash:.58@.1 growl:1.4@.06*.6 heart:1.3@.16*.5
ravus.1 shadow kiss:.5*.6 blast:1.3@.1*.7 dark:1.2@.1 choir:.6@.12*.5~.7
darlissa.0 shadow kiss:1 tick:1.8@.1*.6~.7 swell:.8@.15*.5~.6
darlissa.1 shadow kiss:1.3*.8 moon:.8@.08~.9 heart:1@.3*.5
darlissa.2 blood wings:2.2~.4*.6 kiss:.7@.14 slash:.95@.2~.7
sonya.0 shadow drop:1~.6*.5 slash:.5@.1~.9 dark:1.1@.12*.5~.5
sonya.1 phys slash:1.6 slash:1.75@.05 slash:1.5@.1 slash:1.9@.15 ting:1.5@.18*.4
sonya.2 shadow shriek:.45~.5*.8 wings:1.2*.6~.7 curse:.8@.2
sonya.3 shadow drop:.5~1.7 dark:.5@.1~1.3 whisper:.8@.25*.5
sonya.4 shadow blast:1.6~.4*.6 blast:1.4@.13~.4*.6 blast:1.2@.26~.5*.7 dark:1.4*.4
sonya.5 stone rumble:1.5~.5 stone:.4@.15~1.5 choir:.4@.2*.6~.6
sonya.6 shadow warp:.4~1.3 roar:.5@.25 dark:.65@.3
umbrinoth.0 fire whoosh:.45~1.1 slash:.42@.17~1.6 flame:.75@.2*.7
umbrinoth.1 fire drop:.9~.9*.6 blast:1.15@.15*.5~.5 blast:.95@.29*.5~.5 blast:.8@.42*.6~.6
umbrinoth.2 shadow heart:.55 heart:.5@.3 swell:.5@.1*.8 curse:.9@.45*.7~.6
umbrinoth.3 stone rumble:.6~1.2 rocks:.7@.15~1.4 boom:.6@.3
umbrinoth.4 shadow warp:.7~.8 kiss:.4@.25*.4 kiss:.5@.36*.4 flame:1.8@.28*.4~.5
umbrinoth.5 shadow warp:.55~.9 clang:.4@.28*.7 growl:.7@.3*.8
umbrinoth.6 shadow warp:.9~.7 hiss:.6@.2*.6 bite:.8@.34*.7
umbrinoth.7 shadow horn:.6~1.4 roar:.45@.2~1.2 drum:.5@.1 drum:.5@.4
# Hyjal Summit
bandalar.0 blood slash:.68 slash:.78@.11 leaves:.7@.12*.5 thud:.75@.13*.5
bandalar.1 leaf horn:1.5~.5*.6 creak:.9@.12 leaves:1.3@.2 creak:1.3@.3*.6
bandalar.2 leaf creak:1.6~.5 creak:1.1@.1~.8 leaves:.45@.15*.6
bandalar.3 holy swell:1~.3*.6 bell:.4@.18 blast:1.05@.18*.6 choir:1.8@.2*.7
gloomlurker.0 phys whoosh:.4~1 thud:.5@.2~1.5 splash:.8@.22*.4
gloomlurker.1 shadow wail:.35~1.3 roar:.7@.1*.5~1.3
gloomlurker.2 shadow wind:.5~1.3 whisper:.45@.15 gas:.45@.2*.5
gharalis.0 blood growl:.6~.5 bite:.5@.16~1.4 splash:1.2@.2*.4
gharalis.1 fire gas:1.5~.9 shriek:.35@.1*.9 hiss:.9@.1*.5
gharalis.2 poison growl:1.5*.4~.4 spit:.45@.1~1.4 splash:.55@.2*.5
gharalis.3 poison gas:.55~1.5 curse:.55@.2*.4~1.2
gharalis.4 shadow dark:.55~1.2 rise:.4@.15 heart:.45@.3*.7
kathris.0 shadow blast:1.45*.5~.6 dark:1.05@.05 wail:.8@.1*.5~.7
kathris.1 shadow shriek:1~1.3 wind:1.9*.4
kathris.2 shadow whisper:1~1.2 curse:1.1@.15 tick:.6*.4
kathris.3 shadow wail:1.2~.9 choir:.45@.1*.6
kathris.4 shadow chain:.5~1 drain:.9@.15 wail:.7@.2*.5
kathris.5 shadow chain:.6~1.1 drain:.7@.1 heart:.65@.25*.7
decay.0 poison creak:.5*.7~.7 gas:.8@.1 tide:.45@.1*.5
decay.1 poison spit:.8 water:.45@.1*.7 buzz:.6@.1*.4
decay.2 poison rumble:.8*.6 gas:.4@.1~1.6 boom:.55@.4*.7 spit:.4@.42
vaelorian.0 fire slash:.82~1.1 flame:1.05@.07 crackle:1.1@.2*.5
vaelorian.1 fire spark:.5*.5 flame:1.45~.8 flame:1.6@.18*.8~.7
vaelorian.2 shadow roar:.95~.5 blast:.9@.16 warp:1.3@.17*.5
basaltus.0 stone rumble:.75~1.4 rocks:.9@.1~1.6 rocks:.6@.3
basaltus.1 stone whoosh:.35~1.3 boom:.75@.28 rocks:1.3@.32*.6~.7
basaltus.2 stone gong:.4~1*.6 rocks:.5@.1*.5 curse:.4@.15*.7
astraea.0 arcane slash:1.35 warp:2.2@.04*.6~.5 ting:1@.1*.5
astraea.1 arcane chime:1.3~.8 ting:.35@.1~1.6 swell:1.1*.5~.6
astraea.2 arcane moon:1.1~.9 pulse:1.8@.2*.4~1.2 spark:1.35@.3*.5
sylvestris.0 storm creak:1.8~.4*.5 zap:1.45@.1*.5 arrow:.8@.2 thud:.9@.34*.6
sylvestris.1 blood slash:1.05~1.4 spit:.65@.1 heart:.95@.2*.6
sylvestris.2 phys arrow:1.25 ting:1.3@.18*.8 ting:1.6@.3*.6 thud:1.5@.4*.4
sylvestris.3 phys arrow:1.6*.7 arrow:1.45@.07*.7 arrow:1.7@.14*.7 arrow:1.35@.21*.7 arrow:1.55@.28*.7
sylvestris.4 storm wings:.7~1 hawk:.5@.1*.8 thunder:.6@.45*.8
anara.0 moon bell:.55~1.2 moon:.67@.1
anara.1 moon fall:2.2~1.2 fall:1.8@.2*.8 spark:2@.1*.5~1.5
anara.2 moon moon:1~.7 flame:1.9@.1*.5~.6 bell:1.15@.15*.4
anara.3 moon fall:1~.7 tide:1.3@.1*.6 moon:1.35@.3
anara.4 shadow bell:.33~1.4 curse:.75@.1
anara.5 shadow dark:1.15~.7 flame:.7@.08*.6 whisper:1.1@.2*.3
anara.6 shadow swell:.3~2 rumble:.5@.1~1.5 warp:.3@.4~1.4
aelandra.0 phys whoosh:1.35~1.6 ting:.9@.2*.6 slash:1.55@.22
aelandra.1 holy choir:2~.6*.6 bell:1.7@.05 tide:1.9*.3
sylandris.0 phys whoosh:1.55~1.3 slash:1.42@.17 clang:1.25@.19*.5~.6
sylandris.1 moon roar:1.8*.4~.5 moon:1.6@.1~.7 spark:1.45@.15*.4
minderel.0 arcane chime:.75~.8 gas:1.1@.15*.5 warp:1.2@.1*.3
minderel.1 storm wind:1.3~1 wind:2@.15*.7 leaves:1.6@.1*.5~1.3
minderel.2 arcane spark:1.15~1.4 chime:2.2@.1*.5~.7
minderel.3 frost ice:1~1.7 ting:.55@.15 stone:1.8@.3*.4 ting:.85@.32*.6
stillwind.0 fire clang:.8~.5*.5 flame:1.2@.06 slash:.88
stillwind.1 blood arrow:1.05 crackle:.7@.15*.6~.4 slash:.98@.2*.7 spit:1@.24*.4
stillwind.2 phys arrow:1.3*.8 arrow:1.1@.1*.8 arrow:.95@.2*.8
stillwind.3 frost wind:1.6~.9 ice:1.9@.15*.7~1.3
stillwind.4 frost arrow:1.2*.8 ice:1.45@.18 stone:1.9@.32*.5
stillwind.5 frost slash:1.3 ice:.9@.05 shatter:1.9@.12*.4~.6
stillwind.6 phys arrow:.6 clang:1.05@.17 crackle:.4@.19*.6~.3
mave.1 nature choir:.67~1.7 leaves:1.1@.1*.3~1.6 chime:.5@.3*.6
starsong.0 arcane swell:1.5~.3*.5 blast:1.7@.15*.6 moon:2@.16~.5 spark:.6@.18*.5
baelin.1 phys growl:.75~.5 thud:.6@.14~1.3 slash:.52@.15*.6
sendariel.0 leaf wood:.9 creak:.8@.06 creak:1@.2*.8 leaves:1.5@.25*.7
starsong.2 poison buzz:.8~1.4 buzz:1.25@.1*.8 buzz:1.8@.25*.5
baelin.0 blood slash:.76~1.3 growl:1.15@.05*.5 spit:.75@.15 slash:.7@.2*.6
sendariel.2 leaf creak:.6~1 wood:.4@.15 stone:.8@.25*.5 leaves:.55@.1*.4
mave.0 fire flame:1.3~.6 chime:1.4@.05*.4 pulse:.9@.12*.4
mave.2 nature leaves:1.3*.4 chime:1.1@.1*.5~1.2 choir:1.2@.1*.3
baelin.2 phys growl:.55~.4 whoosh:.6@.1*.5 thud:.4@.3*.5
starsong.1 arcane moon:1.3 spark:1.2@.08*.5
sendariel.1 storm wind:.9~1.2 wind:1.6@.15*.6 leaves:.8@.1*.6
nythus.0 poison roar:.55*.6~1 gas:.6@.1~1.3 creak:.4@.1*.6
nythus.1 storm zap:.6~1.1 thunder:.9@.1 leaves:1.9@.2*.3 zap:.75@.25*.6
nythus.2 leaf creak:1.4~.6 rocks:1.8@.1*.4 wood:.42@.24 thud:.65@.25 leaves:.4@.2*.5
nythus.3 leaf rumble:1.2~.6 creak:.55@.1~1.2 curse:.65@.2*.5
nythus.4 moon moon:.5~1.7 choir:.55@.3*.7~1.2 whisper:.55@.5*.3
wildking.0 arcane swell:.65~.5 blast:.7@.24 bell:.45@.25*.7 spark:.4@.28*.5
wildking.1 storm zap:1.1 zap:.85@.1 thunder:.75@.2~1.1
wildking.2 phys roar:.75~.5 boom:.85@.22 stone:.5@.23*.7
wildking.3 blood slash:.48 slash:.56@.09 slash:.45@.18~1.4 growl:.55@.05*.6
wildking.4 poison water:.35~1.2 gas:.9@.1*.7 buzz:.5@.2*.5
wildking.5 nature howl:.9 howl:1.2@.14*.8 drum:.6*.7
wildking.6 moon fall:.7~1.6 moon:.6@.2*.7~1.2
wildking.7 nature howl:.6~1.2 howl:.9@.15*.8 horn:.8@.1*.6 wind:.6*.5
wildking.8 nature roar:.65~1.4 howl:.7@.2*.6 wings:.5*.6 drum:.45@.5
wildking.9 leaf heart:.5*.8 tide:.8@.15 chime:.55@.35*.7
# Onyxia
onyxia.0 fire roar:.85*.6~.6 tide:.4@.1*.8 flame:.5@.15~1.6
onyxia.1 phys whoosh:.6 slash:.5@.12~1.4 bite:.6@.16*.6 thud:.55@.18*.6
onyxia.2 phys whoosh:.3~1.6 thud:.45@.34 rocks:1@.36*.5
onyxia.3 storm wings:.5~1.1 wind:.45@.15*.8
onyxia.4 phys wings:.6 wings:.55@.5*.9~1.1 roar:1.05@.1*.5
onyxia.5 fire tide:.9*.4~.5 flame:.95@.05*.8 blast:.55@.3~1.2
onyxia.6 fire tide:.3~2.2 growl:.45@.2~1.5 crackle:.45@.5*.5
onyxia.7 fire flame:.4~2 blast:.5@.1~1.9 roar:.5@.1*.5~1.4 flame:.7@.5*.7
onyxia.8 phys wings:.45~.9 boom:.5@.42~1.3 rocks:.75@.48*.5
onyxia.9 fire growl:2.3~.3 growl:2.7@.12~.3 growl:2.1@.24~.3 wings:2.1*.5
onyxia.10 shadow roar:.4~1.9 rumble:.55@.1~1.3*.6 horn:.45@.1*.5~1.4
onyxia.11 fire rumble:.65 blast:.6@.25 splash:.4@.3 flame:.85@.3*.6
# Hogger
hogger.0 blood growl:1.35~.4 slash:.9@.13 spit:.85@.18*.5
hogger.1 shadow growl:1.7~.4 howl:1.35@.15~.9 howl:1.7@.3*.5~.7
hogger.2 blood growl:1.1~.4 roar:1.35@.16~1.1 drum:1.3@.2*.7 drum:1.3@.35*.7
# Moves learned from a trainer: Class.a0 to a2, in the order of ALT in engine.js
Warrior.a0 blood slash:1.3~1.2 spit:.9@.1*.7 spit:.7@.24*.5
Warrior.a1 storm drum:.5 thunder:1.5@.05*.7~.6 clang:.5@.02*.5
Warrior.a2 blood whoosh:.45~1.1 slash:.5@.2~.7 drop:.6@.26*.7
Paladin.a0 holy swell:.8~.8 flame:.9@.25*.5 bell:.65@.3*.6
Paladin.a1 holy chime:1.5~.5 bell:1.8@.08*.5~.5
Paladin.a2 holy whoosh:.8~.9 gong:1.2@.2*.7 clang:.8@.21*.6
Hunter.a0 poison whoosh:1.6~.5 hiss:1@.12 spit:1.1@.16*.5
Hunter.a1 phys whoosh:.9~.6*.5 arrow:1.4@.05 arrow:1.05@.17 arrow:.75@.3 thud:1.3@.36*.5
Hunter.a2 phys drop:.9~.7 thud:.5@.15*.6 heart:.7@.35*.4
Rogue.a0 blood slash:1.6~.7 slash:1.2@.09~.8 heart:1.3@.25*.6
Rogue.a1 phys whoosh:1.5~.4 whoosh:1.2@.13~.4 whoosh:1.8@.26~.4
Rogue.a2 phys thud:1.5 clang:.45@.03*.5 ting:.6@.1*.5
Priest.a0 shadow curse:1.25~.8 whisper:1.1@.1*.7
Priest.a1 holy choir:.9~1.3 chime:1@.15 chime:1.25@.3
Priest.a2 shadow shriek:1.15~.9 wail:.8@.1*.5
Shaman.a0 leaf rocks:1.1~.6 boom:1@.06*.6 zap:.6@.1*.4
Shaman.a1 water tide:1.3~.8 chime:.8@.14 chime:1.05@.3 chime:1.4@.44*.7
Shaman.a2 leaf wood:.5 stone:.7@.08 rocks:.6@.15*.6~.8
Mage.a0 arcane ting:1.5~.5 warp:.9@.05~.5 clang:2@.16*.3~.4
Mage.a1 fire blast:1.5~.5 crackle:1.3@.08*.5~.5
Mage.a2 frost wind:1.4~1.3 ice:1.3@.15 ice:1@.32 ice:1.6@.48*.7
Warlock.a0 shadow gas:.8~.9 dark:1.1@.08*.6 spit:.5@.2*.4
Warlock.a1 shadow drain:1.1~1.2 heart:.8@.25*.7
Warlock.a2 shadow curse:.7~.9 fall:.9@.1*.5~.7
Druid.a0 arcane moon:1.2~.8 flame:1.7@.15*.5~.6
Druid.a1 leaf leaves:1.3~.7 spark:1.5@.08*.5 chime:1.7@.15*.4
Druid.a2 leaf pulse:.9~1.1 rise:1.2@.1*.6 leaves:.8@.25*.5
# Cards for the draw-a-hand fights, in the order of BT.ALT (deck.js)
Warrior.a3 phys whoosh:.9~.6 slash:.7@.1 thud:.9@.12*.8
Warrior.a4 phys chain:1.5~.4*.5 slash:1.35@.06 thud:1.4@.1*.6
Warrior.a5 phys whoosh:.6~.9 slash:.9@.14 slash:1.05@.24*.8
Warrior.a6 phys whoosh:1~.6 whoosh:1.15@.16~.6 whoosh:1.3@.32~.6 slash:.8@.2 clang:.9@.36*.5
Warrior.a7 phys roar:1~1 horn:1.4@.1~.6*.5 drum:.7@.05*.6
Warrior.a8 blood heart:.8~.8 spit:.5@.1 growl:1.1@.18*.6
Warrior.a9 phys clang:.6~.6 crunch:.5@.05*.7 chain:1@.1~.5*.5
Warrior.a10 phys clang:.5~.8 thud:1@.02 drum:1.2@.12*.4
Warrior.a11 phys stone:.9 clang:.85@.04~1.1*.8
Warrior.a12 blood whoosh:1.3~.4 slash:1.2@.08 creak:.7@.14~.5*.4
Warrior.a13 blood growl:.9~.9 heart:1@.1 rise:.8@.3*.5
Warrior.a14 phys creak:.8~.4*.5 whoosh:.5@.2 boom:1.1@.36*.8 thud:.6@.36
Warrior.a15 blood whoosh:.45~1.2 arrow:.6@.16*.6 slash:.5@.3~1.2 spit:.5@.36
Warrior.a16 phys clang:1.1~.5 slash:1@.14 clang:.8@.24*.7 slash:.8@.32
Warrior.a17 storm shriek:.6~1.1 wind:1@.1*.5
Warrior.a18 blood slash:.95 slash:.8@.14 slash:1.1@.28 growl:1.2@.1*.5
Warrior.a19 phys thud:1.1 wood:.7@.02*.7 ting:.5@.06~.6*.5
Warrior.a20 phys boom:1.3~.5*.7 stone:.5@.02 gong:1.2@.08~.7*.5
Warrior.a21 phys clang:1.2~.5 slash:.75@.12 thud:.9@.15*.6
Warrior.a22 phys gong:.7~1.2 stone:.45@.05 stone:.5@.2*.7 drum:.5@.3
Paladin.a3 holy bell:.7~.8 thunder:1.4@.08*.5 clang:.7@.1*.5
Paladin.a4 holy slash:.85 bell:1.1@.08~.6 swell:1.3@.1*.4
Paladin.a5 holy swell:1.2~.3 blast:1.7@.15*.7 chime:1.4@.2~.7
Paladin.a6 holy choir:1.05~.9 bell:.85@.3 bell:1.07@.42
Paladin.a7 holy gong:1.2~.8*.7 choir:1.5@.05~1.5 spark:.8@.2*.5
Paladin.a8 holy horn:1.6~.4*.5 bell:.9@.15 clang:.9@.2~.5*.4
Paladin.a9 holy moon:.9~.8*.6 chime:1.2@.2~1.2
Paladin.a10 holy bell:.55~1.1 heart:.9@.1*.7 choir:.8@.2*.6
Paladin.a11 holy spark:1.4~.8 bell:1.6@.1~.6 whoosh:1.6@.05*.3
Paladin.a12 holy thunder:.8~1.2 choir:.7@.1 blast:.9@.25*.7
Paladin.a13 holy choir:.65~1.4 drum:.7@.1*.4 bell:.5@.3*.6
Paladin.a14 holy rise:1~.8 bell:2@.3~.7 ting:.9@.32
Paladin.a15 holy page:.8~1*.6 choir:1.1@.2 chime:.9@.4*.7
Paladin.a16 holy clang:1.3~.6 swell:1@.05*.6 gong:2@.12~.5*.5
Paladin.a17 holy whoosh:1.4~.4 bell:1.35@.07~.5 thud:1.3@.07*.5
Paladin.a18 holy fall:.8~1 choir:.55@.15*.7
Paladin.a19 holy slash:1.15 chain:1.1@.08*.5 bell:.75@.14~.5*.6
Hunter.a3 arcane arrow:1.2 warp:1.8@.08~.4*.7 spark:1.3@.15*.6
Hunter.a4 phys creak:1.2~.7*.6 arrow:.6@.36 thud:.8@.52
Hunter.a5 phys arrow:.8 boom:1.8@.14~.4*.6 drum:.9@.2*.5
Hunter.a6 phys slash:1.1 bite:1@.1 growl:1.3@.05~.5*.4
Hunter.a7 fire tick:.9~.5 flame:1@.16 crackle:1.2@.25
Hunter.a8 fire tick:1.2~.4 blast:1@.14 rocks:1.3@.24*.5
Hunter.a9 poison arrow:1.3 hiss:.9@.12 tick:1.9@.2*.5
Hunter.a10 phys arrow:1.1 arrow:1.3@.08 arrow:.95@.16 arrow:1.2@.24 arrow:1@.32 thud:1.1@.4*.5
Hunter.a11 phys hawk:1.2~1.2 wings:1.2@.1*.7
Hunter.a12 phys whoosh:1.8~.4 wood:1.2@.1 wood:1.5@.2 leaves:1.1@.1*.6
Hunter.a13 nature arrow:1 swell:.7@.1~.5*.4 whisper:.8@.15
Hunter.a14 phys roar:.9~.8 drum:.6@.2 bite:.7@.3*.6
Hunter.a15 stone boom:.9~.8 rumble:1.2@.05*.7 growl:.7@.1*.5
Hunter.a16 phys horn:1.2~.7*.7 arrow:.85@.2*.6 choir:.9@.2*.3
Hunter.a17 poison arrow:1.5 hiss:1.5@.1~.6 drain:1.4@.15*.6
Hunter.a18 phys clang:1.5~.4 slash:1.3@.1 whoosh:1.2@.05*.4
Hunter.a19 phys hawk:.9~.4*.5 thud:.85@.12 steps:1.2@.2*.5
Hunter.a20 phys wood:.6 clang:1@.05~.5*.6 whoosh:.8@.1~1
Rogue.a3 phys slash:1.3~.8 thud:1.5@.06*.4
Rogue.a4 blood slash:.7 slash:.85@.08 spit:.8@.14 boom:1.7@.1~.4*.4
Rogue.a5 blood drop:1.3~.5*.5 slash:.95@.12 spit:1@.16*.6
Rogue.a6 shadow whisper:.9~.6 slash:.62@.18~1.2 thud:.7@.2 heart:1@.3*.5
Rogue.a7 blood chain:1.7~.5*.6 creak:1.4@.08~.6*.6 spit:.65@.3
Rogue.a8 phys thud:1.7~.6 wail:1.5@.06~.4*.4
Rogue.a9 storm steps:1.6~.6 wind:1.6@.05~.7*.7
Rogue.a10 phys whoosh:1.3~.5 whoosh:1@.14~.5*.7 wood:1.4@.2*.4
Rogue.a11 shadow gas:1.5~.5 whoosh:1.1@.05*.6 wail:1.1@.15~.5*.4
Rogue.a12 poison slash:1.7~.6 hiss:1.7@.06~.4*.7
Rogue.a13 frost heart:.7~1 ting:1.2@.2~.8 whisper:1@.3*.6
Rogue.a14 poison chain:.8~.6 gas:1.1@.1~.7 crunch:.7@.05*.5
Rogue.a15 phys slash:1 slash:1.2@.07 slash:.9@.14 slash:1.3@.21 clang:1.1@.25*.5
Rogue.a16 blood slash:1.5~.5 slash:1.5@.1~.5 rise:1.2@.15*.6 heart:1.2@.2*.6
Rogue.a17 shadow drop:.8~.5*.6 thud:.6@.12 gong:1.8@.14~.5*.4
Rogue.a18 shadow wail:.9~.6*.6 slash:1@.14 whisper:.7@.2*.6
Rogue.a19 shadow page:1.2~.6 chain:1.3@.1~.5*.5 drop:.6@.3
Priest.a3 holy swell:1.8~.25 bell:1.45@.1~.5 blast:2.1@.1*.4
Priest.a4 fire choir:1.25~.5*.5 flame:1.1@.12 bell:.8@.15*.6
Priest.a5 shadow pulse:.6~.6 blast:1.1@.16*.8 dark:1.1@.18*.7
Priest.a6 holy choir:.95~1.5 chime:.75@.2~1.2 bell:.6@.4*.6
Priest.a7 holy spark:1.1~.5 chime:1.45@.08~.7
Priest.a8 holy heart:.6~.8 choir:1.45@.25 bell:1.25@.35*.7
Priest.a9 holy flame:1.5~.6*.5 swell:1@.05~.6*.5 bell:.95@.25
Priest.a10 shadow curse:.55~.7 boom:.7@.2*.8 bell:.35@.2*.8
Priest.a11 shadow gas:.6~.8 buzz:.7@.1~.9*.6 drain:.7@.3*.6
Priest.a12 holy whoosh:1.9~.4*.6 chime:2@.06~.6 warp:1.9@.05~.4*.3
Priest.a13 holy drum:.8*.5 choir:.8@.05~1.1 clang:.7@.15*.3 bell:.7@.35
Priest.a14 holy moon:1.3~.7 ting:.7@.3*.7
Priest.a15 holy page:1~.8*.7 bell:1.05@.2 swell:.9@.2*.4
Priest.a16 water water:1.1~1 choir:1.15@.1*.7 chime:1.05@.4*.5
Priest.a17 holy whoosh:1~.5 bell:.45@.14~1 thud:1@.14*.6
Priest.a18 shadow drain:.9~.8 drain:1@.16~.8*.7 whisper:.6@.1*.7
Priest.a19 shadow shriek:1.8~.25*.6 warp:.5@.08~.7 dark:.6@.1*.5
Shaman.a3 storm swell:1.5~.2*.5 zap:1.1@.12 thunder:1.7@.14~.5*.6
Shaman.a4 storm zap:1 zap:1.2@.12 zap:1.45@.24 thunder:.9@.1*.5
Shaman.a5 frost stone:1.1 ice:1.2@.03 shatter:1.5@.1*.5
Shaman.a6 water tide:.85~1 chime:.7@.3 water:.9@.1*.6
Shaman.a7 water water:1.6~.6 bell:1.3@.1~.6
Shaman.a8 storm crackle:1~1.2 zap:1.7@.1~.5*.5 pulse:.8@.15*.4
Shaman.a9 fire wood:.65 flame:1.4@.07~.7 crackle:1.5@.12
Shaman.a10 fire wood:.5 rumble:1@.05*.7 flame:.7@.1 rocks:.8@.2*.5
Shaman.a11 stone wood:.6 stone:.5@.06 rocks:.5@.1~.9
Shaman.a12 storm wood:.9 zap:.6@.08~.5 drain:1.7@.1~.5*.5
Shaman.a13 stone wood:.55 drum:.55@.08 drum:.5@.24 rumble:.9@.1*.5
Shaman.a14 fire blast:1.2 flame:1@.1 rumble:1.5@.05*.5
Shaman.a15 storm drum:1 drum:1.2@.1 drum:.8@.2 rise:.7@.15 thunder:1.3@.35*.5
Shaman.a16 storm wind:1~.7 slash:1.4@.15*.5 zap:1.6@.2*.5
Shaman.a17 stone stone:.6 rocks:1@.06*.8 clang:.65@.12*.4
Shaman.a18 leaf wind:1.3~.6*.5 leaves:1@.1 chime:.95@.2
Shaman.a19 water splash:.9~.7 water:1.3@.1 spark:.9@.25*.4
Mage.a3 fire flame:.9~.5 whoosh:.7@.05*.6 blast:.9@.22 crackle:1.1@.3*.6
Mage.a4 frost whoosh:1.5~.5*.6 ice:1@.06 shatter:1.2@.2*.6
Mage.a5 arcane pulse:1.2~.6 pulse:1.5@.14~.6 pulse:1.8@.28~.6 spark:1@.3*.5
Mage.a6 frost ice:.8 shatter:.8@.05 wind:1.2@.05*.4
Mage.a7 arcane blast:1.8~.7 spark:.8@.04 warp:1.3@.05~.5*.5
Mage.a8 fire rise:.6~.5*.5 flame:.5@.14~1.4 blast:.7@.2*.8
Mage.a9 arcane swell:1.1~.7 warp:.7@.05*.5 ting:1.1@.2*.6
Mage.a10 arcane warp:2~.3 whoosh:2@.05~.4 spark:1.6@.18*.6
Mage.a11 arcane ting:.8 ting:1@.1 ting:1.25@.2 swell:1.6@.1*.4
Mage.a12 arcane page:.9~.7 rise:1.1@.1 chime:1.55@.25*.6
Mage.a13 frost flame:1.3~.4 ice:1.4@.06 blast:1.4@.2*.6 shatter:1.7@.24*.5
Mage.a14 arcane moon:1.7~.5 ting:1.6@.2~.5
Mage.a15 arcane swell:.5~.8*.6 zap:.5@.3 blast:.8@.32 pulse:.5@.36*.6
Mage.a16 fire blast:1.05 whoosh:.6@.02~1 flame:.8@.1*.6
Mage.a17 fire flame:1.8~.4 crackle:1.6@.05~.7
Mage.a18 frost ice:.5~1.2 stone:.7@.08 shatter:.6@.2*.4
Mage.a19 frost shatter:2~.6 rise:1.5@.1*.4 ice:1.7@.15
Warlock.a3 shadow swell:.9~.3*.5 blast:1.3@.16*.7 dark:1.3@.18
Warlock.a4 fire crackle:.8~.7 flame:1.15@.05 curse:1.5@.1*.3
Warlock.a5 shadow shriek:1~.7 curse:.9@.08*.6
Warlock.a6 shadow howl:.6~1.2 wail:.5@.1~1 dark:.7@.1*.5
Warlock.a7 shadow drain:.6~1.3 wail:1.3@.2*.5 kiss:.5@.5*.6
Warlock.a8 fire spit:1.4*.6 crackle:1.9@.04~.5 flame:1.6@.06~.5*.7
Warlock.a9 fire flame:.65 blast:1.6@.1*.4 blast:1.3@.24*.4 blast:1.5@.36*.4
Warlock.a10 fire roar:.7~.8*.5 flame:.55@.08~1.4 boom:.8@.1*.6
Warlock.a11 arcane curse:1.1~.7 pulse:.7@.1*.6 zap:1.7@.2*.3
Warlock.a12 shadow wail:.7~.5 boom:1.4@.1~.5*.6 drain:1@.2*.5
Warlock.a13 blood heart:1~1 drain:1.3@.1*.6 growl:1.8@.2*.3
Warlock.a14 shadow swell:.8~.6*.6 dark:.9@.1 warp:.6@.15*.4
Warlock.a15 shadow curse:.8~.6 whisper:.5@.1~1.3 heart:.7@.3*.6
Warlock.a16 shadow whisper:1.3~1 baa:.5@.15~.6*.3 curse:1.3@.2*.5
Warlock.a17 shadow growl:1.3~.4 shatter:.7@.15*.5 drain:.5@.18 swell:1.4@.3*.5
Warlock.a18 fire whoosh:.4~1 boom:.6@.3 rocks:.7@.34 flame:.6@.36*.7
Warlock.a19 fire swell:.6~.7*.6 flame:.75@.25 blast:.75@.36 crackle:.7@.4
Warlock.a20 shadow dark:2~.3 blast:1.9@.06*.6 crackle:1.3@.1*.5
Druid.a3 nature swell:1.3~.2*.5 leaves:1.6@.05 blast:2@.12*.4 zap:1.4@.12*.3
Druid.a4 leaf leaves:1.1~.6 chime:1.15@.1~.9 rise:1.6@.05*.3
Druid.a5 leaf choir:.9~.8*.6 leaves:.7@.1 bell:.7@.35
Druid.a6 leaf creak:1.3~.6 wood:.9@.1 tick:.7@.15*.5
Druid.a7 leaf growl:1~.5*.4 drum:.9@.05*.5 chime:.85@.15 leaves:.9@.2
Druid.a8 leaf creak:.5~.8 rocks:1.2@.1*.5 wood:.45@.3
Druid.a9 phys growl:.8~.5 thud:.75@.14 slash:.6@.16*.6
Druid.a10 blood slash:1.25 slash:1.05@.05 spit:.9@.1 growl:1.6@.02~.4*.4
Druid.a11 phys whoosh:.75~.7 slash:.7@.1 slash:.8@.18 growl:.9@.05*.4
Druid.a12 leaf leaves:.6~.8 creak:1.1@.1*.6 swell:1.2@.1*.3
Druid.a13 moon moon:.8~.9 blast:1@.3*.6 spark:.7@.32
Druid.a14 storm wind:.6~1.5 thunder:.8@.2*.6 leaves:.8@.1*.5
Druid.a15 blood growl:1.2~.3*.6 bite:.5@.12 bite:.6@.24 spit:.45@.26
Druid.a16 blood slash:.55~1.1 spit:.6@.1 creak:.6@.1~.6*.4
Druid.a17 phys growl:.6~.5*.6 thud:.55@.12 drum:.6@.13
Druid.a18 leaf bell:.95~.6 leaves:1@.1~1.3 water:.8@.2*.4 chime:1@.35*.6
Druid.a19 leaf rise:1.3~.5 leaves:1.5@.05 bell:1.9@.25~.6
`;const S={},E={};for(const l of T.split("\n")){if(!l.trim()||l[0]==="#")continue;const[k,e,...r]=l.split(" "),n=k.replace("_"," ");if(S[n])throw Error("twice: "+n);S[n]=r.filter(x=>!x.endsWith("*0")).join(" ");E[n]=e}
window.SOUNDS=S;window.ELEMENT=E;
// The sound for a move: who (a class and spec, or Boss/key), which move, and whether a healer's basic is aimed at a friend.
window.soundKey=(k,m,mend,sw)=>m>=10?k.split("/")[0]+".a"+(m-10):sw?.[m]!=null?k.split("/")[0]+".a"+sw[m]:k.startsWith("Boss/")?k.slice(5).replace(/^(felguard|felhunter|imp|treant|horror|stormwraith)p$/,"$1")+"."+m:m===1||m===3||m===5?k.split("/")[0]+"."+m:k+"."+m+(m===0&&mend&&S[k+".0h"]?"h":"")})();
