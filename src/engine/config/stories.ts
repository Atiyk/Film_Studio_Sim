import type { Archetype } from './story';
import { PART, PEOPLE, SETTINGS } from './people';
import { MORE, TURNS } from './plots';
import { SUBJECTS } from './subjects';

/**
 * The catalogue that titles and premises are drawn from. Everything here was written for the game.
 *
 * Each theme has adjectives, places and ideas. One idea is one line: who the lead is | what sets the story off |
 * what they have to do | words for a title | finished titles. A title and a premise built from the same idea and the
 * same place therefore describe the same film. Title words are single things you could put "the" or "a" in front of.
 */
/** `turn` is what stands in the way: the second half of a pitch, about this idea and nothing else. */
export interface Idea { who: string; event: string; want: string; nouns: string[]; titles: string[]; turn: string; other: Other | null }
/** The person opposite the lead. `as`: the parts that suit them. `key`: what the story calls them. `gender` when it has said he or she. */
export interface Other { as: Archetype[]; gender: 'm' | 'f' | null; key: string; note: string }
/** What a documentary is about, from `subjects.ts`. */
export interface Subject { who: string; gender: 'm' | 'f' | null; topic: string; question: string; material: string; expert: string; witness: string; nouns: string[]; titles: string[] }
export interface Place { prep: string; name: string; /** Somewhere any story of the theme can happen. Only these are given to a new one. */ open: boolean }
export interface StoryKit { adjectives: string[]; places: Place[]; ideas: Idea[] }

const RAW: Record<string, [string, string, string]> = {
  romance: ['Tender/Borrowed/Reckless/Unsent/Crooked/Late', 'on Orchard Street/at the Ferry Landing/on Platform Nine/in Marlow Bay/at the Lantern Hotel/on the Night Train', `
a florist who no longer believes in weddings|a bride orders flowers for a ceremony called off ten years ago|find out who is still waiting at the altar|Bouquet/Florist/Wedding Order|Flowers for Nobody/Peonies in October
a letter writer for hire|the same stranger answers every letter sent to someone else|confess who has been holding the pen|Letter/Reply/Inkwell|Yours, Not Mine/The Ghost of a Good Line
a night baker who sleeps through the day|a customer starts leaving notes in the empty bread baskets|stay awake long enough to meet them|Bakery/Recipe/Morning|Crumbs of You/Awake for Breakfast
a cab driver new to the city|the last fare of the night asks to be driven anywhere at all|decide whether to turn the meter back on|Fare/Detour/Meter|Anywhere You Like/The Scenic Route Home
a translator at a peace conference|two rival delegates begin flirting through the headset|choose which words to leave out|Interpreter/Whisper/Headset|Lost for Your Words/Say It in Portuguese`],
  friendship: ['Loyal/Unlikely/Old/Stubborn/Noisy/Faithful', 'on Route 12/at the Old Diner/on Pepper Lane/at the Bowling Alley/in Lower Finch/at the Boat Shed', `
a bus driver with one true friend|the friend books a one-way ticket and tells nobody|find out why before the coach leaves|Ticket/Bus/Goodbye|Save Me a Window Seat/Same Time Thursday
the last member of a childhood gang still in town|a time capsule turns up with somebody else's secret inside|bring everyone back to open it together|Capsule/Treehouse/Pact|We Buried It Here/The Finch Street Five
a retired nurse with a spare room|the wrong lodger arrives with eleven suitcases|decide what to do when both refuse to leave|Lodger/Suitcase/Spare Room|Eleven Suitcases/House Rules for Two
a widowed gardener|a teenager is sentenced to a summer of weeding|teach someone who does not want to learn|Garden/Greenhouse/Weed|What the Roses Heard/Dirt Under Our Nails
a champion card player|an old partner turns up asking for one more tournament|forgive the worst hand ever played|Partner/Deal/Trump Card|Hearts Are Trumps/Play It Where It Falls`],
  family: ['Crowded/Broken/Little/Loud/Borrowed/Untidy', 'on Maple Street/at the Family Farm/in Aldous Falls/on Quarry Road/at the Lake House/in Apartment 4C', `
the eldest of five feuding siblings|their mother leaves the house to whoever can keep them all under its roof for a month|get everyone through thirty dinners|House/Inheritance/Table|Thirty Dinners/Pass the Salt, {c}
a mechanic raising a teenager alone|a grandparent nobody has mentioned pulls into the garage|explain twenty years of silence|Garage/Grandfather/Engine|Things We Can Fix/A Knock in the Engine
a school cook with three part-time jobs|a long-lost sister moves in with twins|make room for a family nobody planned|Kitchen/Sister/Bunk Bed|Room for Two More/The Loud Side of the House
a hotel cleaner who sends every paycheck home|the family arrives for a visit and expects a mansion|keep up the story for one weekend|Mansion/Postcard/Visit|Love from the Penthouse/Everyone Thinks We're Rich
a beekeeper with an empty nest|all four grown children come home on the same day|learn what each of them is running from|Hive/Homecoming/Honey Jar|The Children Are Back/What the Bees Knew`],
  comingofage: ['Restless/Young/Awkward/Bright/Barefoot/Growing', 'at the Quarry/on Junction Road/at Lake Orrin/in East Harrow/at the Water Tower/on Tanner Hill', `
a sixteen-year-old counting the days until escape|the town's only bus service is canceled|find another way out or a reason to stay|Bicycle/Bus Stop/Road|Forty Miles of Nothing/The Year I Almost Left
a kid with a paper route and a secret|a front page story turns out to be about their own street|deliver the news or hide it|Paper Route/Front Page/Secret|Rain on the Sunday Edition/Bad News Before Breakfast
a small-town diver afraid of heights|the summer dare moves to the highest ledge yet|admit the truth or jump|Dare/Ledge/Dive|Higher Than the Pines/Count to Three and Go
a lonely ham radio fan|a voice answers from somewhere that is not on any map|find out who else is listening|Radio/Frequency/Voice|Talking to Nobody at Midnight/Over and Out, Kid
a shy projectionist's assistant|the theatre is given one summer to live|fill it every night until September|Projector/Matinee/Marquee|Admit Two/The Last Reel at Harrow`],
  marriage: ['Married/Quiet/Second/Separate/Careful/Unwritten', 'at the Guest House/in Separate Rooms/on Cedar Court/at the Honeymoon Suite/in Fairmount/on Anniversary Island', `
a newlywed with second thoughts|the honeymoon hotel is snowed in for a week|find out who exactly is on the other side of the bed|Honeymoon/Ring/Suitcase|Snowed In with a Stranger/For Better, for Weather
a couples counselor whose own marriage is failing|a client turns out to be sleeping next door|take some very public advice|Counselor/Vow/Sofa|Physician, Heal Thy Spouse/We Hear You're Unhappy
a divorce clerk with a perfect record|two people come in asking to have their divorce undone|bend every rule in the filing cabinet|Divorce/Clerk/Signature|Sign Here, and Here/Undo Us
a retired sailor back on dry land|thirty years of letters turn out to have crossed with somebody else's|win back a spouse who hardly knows them|Letter/Sailor/Harbor|Married by Mail/The Long Shore Leave
a pastry chef forty years into a marriage|a surprise party reveals a first wedding nobody mentioned|decide what four decades are worth|Anniversary/First Wife/Cake|Forty Candles, Two Rings/Before You, There Was`],
  workplace: ['Corporate/Temporary/Overtime/Casual/Unpaid/Night-Shift', 'on the Ninth Floor/in Accounts/in the Break Room/at the Depot/at Branch 57/on the Loading Dock', `
an overlooked office temp|a clerical error makes them head of the company|run a firm nobody else understands either|Temp/Promotion/Memo|Acting Chief of Everything/Please Hold for the Boss
a night-shift manager|the day shift stops turning up and nobody will say why|keep the doors open around the clock|Night Shift/Time Card/Key Ring|Somebody Has to Lock Up/The Graveyard Crew
a call center veteran one week from quitting|an angry caller asks for help and means it|stay on the line|Call/Headset/Complaint|Your Call Is Important/Press Nine for a Person
a factory line inspector|the robots arrive with a farewell card|prove that people do it better|Assembly Line/Machine/Farewell Card|Handmade by Humans/Clocking Off
the only accountant at a failing toy company|the books balance for the first time in years|find out who is quietly paying the bills|Ledger/Toy Factory/Invoice|Batteries Not Included, Ever/Petty Cash`],
  school: ['Honor/Senior/Held-Back/Extra/Gifted/Suspended', 'in Room 14/at Westlake High/in the Back Row/in the Science Wing/at St. Brannock\'s/on the Late Bus', `
a substitute teacher in over their head|the regular teacher does not come back|keep one class from being sent home for good|Substitute/Chalkboard/Lesson|Whoever You Are, Sit Down/Third Period Is on Fire
the least popular student in the senior class|a prank vote makes them class president|use the job before anyone takes it back|President/Prom/Locker|Write-In Candidate/Hall Pass to the Top
a caretaker who never finished school|a student spots them doing the honors problems at night|sit the exam they walked out on|Caretaker/Exam/Equation|After the Bell/The Mop and the Theorem
the strictest teacher in the district|the students enter them in a talent show|let one secret out|Talent Show/Detention/Red Pen|See Me After Class/{s} Sings
a scholarship kid at an expensive academy|the honor code is broken in their name|clear it without giving up a friend|Honor Code/Blazer/Scholarship|Borrowed Blazer/A Matter of Conduct`],
  sports: ['Undefeated/Losing/Home/Final/Reserve/Winless', 'in the Cheap Seats/at Center Court/in Lane Six/at Delmar Field/in the Visitors\' Locker Room/at Mile Twenty', `
a washed-up relay runner|the old team needs a fourth for one race|pass the baton to the person who dropped it|Relay/Baton/Fourth Runner|Lane Six at Dusk/Hand It Over
a coach on a nine-game losing streak|the league plans to fold the club at the end of the season|win once, anywhere, against anyone|Losing Streak/Whistle/Season|Nine in a Row/Somebody Score
a boxing gym's bookkeeper|the headline fighter vanishes on the morning of the weigh-in|step into the ring for three rounds|Weigh-In/Glove/Corner|Three Rounds with Nobody/Bookkeeper, Southpaw
a swimmer who retired at nineteen|a daughter begins beating every record they set|coach the one rival who matters|Record/Stopwatch/Pool|Two Seconds Under/Cold Water, Early
a groundskeeper at a doomed ballpark|a pitcher nobody has scouted keeps practicing after dark|get one honest look from the big leagues|Ballpark/Pitcher/Night Game|Grass Stains/Throw It Past Me`],
  music: ['Electric/Unsung/Loud/Minor-Key/Unplugged/Golden', 'in the Blue Room/at Studio B/on Side Two/on Tin Pan Row/at the Velvet Hour/in Delta Junction', `
a session guitarist nobody can name|a lost tape proves who really played the famous solo|step out from behind the glass|Session/Solo/Tape|Uncredited/The Hands on the Record
a singer who lost the high notes|a choir of beginners asks for lessons|learn to sing lower and mean it more|High Note/Choir/Voice Lesson|A Third Below/Sing It Broken
a piano tuner with perfect pitch|a concert grand plays one note no hand has struck|find who is behind the wall|Piano Tuner/Grand Piano/Middle C|Slightly Out of Tune/One Note at Midnight
the long-suffering drummer for two feuding brothers|the band is offered a reunion if the brothers will share a bus|keep the beat and the peace|Drummer/Reunion Tour/Tour Bus|Four Bars from Murder/The Drummer Hears Everything
a street busker with a borrowed cello|its real owner stops to listen|play well enough to keep it one more week|Cello/Busker/Coin|Borrowed Strings/For Whatever You Can Spare`],
  dance: ['Barefoot/Slow/Restless/Midnight/Breathless/Unpartnered', 'in the Ballroom/at the Barre/at the Palmetto Club/in Rehearsal Hall Three/on the Pier/at the Mill Social', `
a ballroom teacher with a bad knee|a dance marathon offers enough to save the school|find a partner who can carry them both|Marathon/Partner/Ballroom|Forty Hours on Our Feet/Lead with the Left
a self-taught dancer from a mill town|a famous company loses its lead a week before opening|learn in six days what others learn in ten years|Understudy/Slipper/Audition|Six Days to Opening/Mill Town Pirouette
a tap dancer turned bus mechanic|the depot's empty floor turns out to have the best sound in the city|get forty drivers to keep time|Depot/Tap Shoe/Rhythm|Heel, Toe, Diesel/Steel Floors
a choreographer who no longer speaks|a new dancer answers in movement|finish the piece they left undone|Choreographer/Silence/Duet|What the Body Said/A Duet for One
a wedding dance instructor|the groom cannot dance and the bride cannot stop crying|get everyone through the first song|First Dance/Waltz/Two-Step|Step on My Feet/One, Two, Three, Sorry`],
  medical: ['Clinical/Sterile/Critical/Silent/Feverish/Incurable', 'in Room 306/on the Fever Ward/at St. Alban\'s/in the Night Clinic/on Ward Nine/at the Border Hospital', `
an exhausted emergency surgeon|the same patient is brought in three nights running with a different name|find out who keeps trying again|Patient/Night Surgeon/Chart|Three Names, One Scar/No Known Allergies
a rural doctor|a whole valley stops sleeping|find the cause before the roads close|Sleepless Valley/House Call/Remedy|Nobody Slept in March/The Last House Call
a transplant coordinator|two families turn out to be waiting on one heart|make the call nobody should make alone|Heart/Donor/Waiting List|Four Hours on Ice/Next of Kin
a disgraced pathologist|the bodies keep contradicting the paperwork|speak up for people who no longer can|Pathologist/Autopsy/Morgue|Cause of Death: Pending/The Dead Are Very Clear
a nursing student on a first night shift|the monitors go quiet and the patients do not|get the ward through until morning|Ward/Night Nurse/Monitor|Until the Day Shift/Quiet on Ward Nine`],
  legal: ['Hostile/Sworn/Material/Hung/Sealed/Reasonable', 'in Courtroom Four/on the Record/in Chambers/at the County Courthouse/in the Jury Room/in Dawson County', `
a public defender with two hundred open cases|a client insists on pleading guilty to a crime that never happened|prove somebody innocent against their will|Plea/Defender/Confession|Guilty, Your Honor/Two Hundred Clients
a juror who recognizes the accused|the vote comes down to eleven against one|explain without saying how they know|Juror/Verdict/Twelfth Chair|Eleven Said Yes/The Twelfth Chair
a court stenographer|one line vanishes from a transcript that sent someone away|put it back|Stenographer/Transcript/Missing Line|Strike That/Let the Record Show
a small-claims judge|a dispute over a fence uncovers a town-sized fraud|hold a very small court very firmly|Fence/Small Claim/Gavel|Forty Feet of Fence/Judge {s}'s Busy Week
an attorney who has never lost|the star witness begins to tell the truth|decide which client deserves a defense|Witness/Cross-Examination/Oath|The Witness Improves/Winning Badly`],
  political: ['Loyal/Unelected/Public/Clean/Anonymous/Provisional', 'at the Capitol/in the Second Term/in Closed Session/at the Embassy Ball/on the Campaign Bus/in Precinct 19', `
an idealistic speechwriter|the candidate starts believing the speeches|keep a promise nobody meant to make|Speech/Candidate/Promise|Words for a Better Man/Applause Line
a mayor with an old debt|the lender runs for the same office|win without anybody opening the books|Mayor/Debt/Ballot|A Favor in Precinct 19/Paid for by Friends
a night cleaner at the ministry|a shredded resignation can be pieced back together|decide who should read it|Resignation/Shredder/Minister|Strips of Paper/What the Cleaner Read
an interim president chosen by accident|the seventy-two-hour appointment is extended|govern as if it were permanent|Interim/President/Oath of Office|Seventy-Two Hours of Power/Nobody Voted for This
a pollster who is never wrong|the numbers say something impossible|find the million people nobody has asked|Pollster/Margin/Swing Vote|Within the Margin/Undecided`],
  crime: ['Cold/Dirty/Petty/Marked/Quiet/Unregistered', 'on Canal Street/at Pier 40/in Dead End/in the Fourth Precinct/on Vine and Ninth/at the Starlite Motel', `
a small-time forger|a painting they faked hangs in a national gallery|steal it back before it is cleaned|Forger/Forgery/Signature|A Very Good Copy/Not the Original
a getaway driver trying to quit|the last passenger refuses to get out|drive until one of them talks|Getaway/Passenger/Back Seat|Engine Running/Keep Both Hands on the Wheel
a pawnbroker with a strict no-questions policy|a wedding ring comes in for the third time|ask one question|Pawnshop/Ring/Pawn Ticket|No Questions After Nine/Third Time the Ring Came In
a laundromat owner|a duffel bag of cash goes through the hot wash|return it clean|Laundromat/Duffel Bag/Spin Cycle|Hot Wash/Eighty Grand, Tumble Dry
a parole officer two months from a pension|every name on the list goes missing at once|find them before the department does|Parole Officer/List/Pension|Eleven Missing Men/Check In by Friday`],
  mob: ['Made/Crooked/Sworn/Silent/Gilded/Respectable', 'at the Docks/on Mulberry Lane/at the Back Table/in Little Palermo/at the Social Club/on Olive Hill', `
a bookkeeper for the wrong family|the numbers show who has been stealing, and it is the boss|balance the books and stay alive|Bookkeeper/Tribute/Second Ledger|Short by a Million/Numbers for the Boss
the reluctant heir to a crime dynasty|a funeral puts three uncles at the same table|leave the business without leaving in a box|Heir/Funeral/Three Uncles|My Three Uncles/Sorry for Your Loss, Boss
a tailor to dangerous men|a customer asks for a suit to be buried in, by Saturday|warn the right person|Tailor/Pinstripe/Black Suit|Measured Twice/A Suit for Saturday
an informant tired of lying|both sides ask for a wire on the same dinner|decide who gets the recording|Informant/Wire/Dinner|Both Ends of the Wire/Bread, Wine, Microphone
a cook in a restaurant that never has customers|a food critic walks in by mistake|earn an honest review|Restaurant/Critic/Sunday Gravy|Table for Nobody/Four Stars on Mulberry`],
  heist: ['Perfect/Inside/Quick/Double/Elegant/Impossible', 'on the Casino Floor/in Gallery Six/at the Grand Meridian/under Banker\'s Row/at the Auction House/on the Midnight Express', `
a retired safecracker|a museum hires them to prove it cannot be robbed|resist an open door|Safecracker/Vault/Open Door|Fourteen Tumblers/Invited to Steal
a con artist with one honest friend|the mark turns out to be running the same con|out-lie a better liar|Con Artist/Mark/Switch|Your Move, Professor/Two Fakes and a Diamond
an elevator engineer|a crew needs ninety seconds between floors|stop the car and keep a conscience|Elevator/Ninety Seconds/Blueprint|Between Floors/Going Down, Eventually
a security guard on the worst night of the year|three separate crews arrive for the same necklace|keep any of them from getting it|Necklace/Night Guard/Third Crew|After You, Thieves/A Crowded Robbery
a magician whose best trick went wrong|a banker asks how to make a train car disappear|perform it once, for real|Magician/Vanishing Trick/Train Car|Watch the Other Hand/Now You Have It`],
  mystery: ['Hidden/Missing/Unopened/Curious/Locked/Second', 'in Hollow Hill/in the Locked Room/in Ravensea/at Gull House/on Foxglove Lane/at the Winter Regatta', `
an insurance investigator|a drowned man files a claim|find out who is still signing the forms|Claim/Drowned Man/Policy|Signed by the Deceased/A Reasonable Number of Bodies
a librarian who finds a coded diary|every entry is dated next month|read ahead without changing the ending|Diary/Cipher/Librarian|Due Back on the Ninth/Entries for November
a lighthouse keeper's replacement|the logbook records a ship that never sailed|learn what the last keeper was signaling|Logbook/Lighthouse/Signal Lamp|No Ship at All/The Keeper Before Me
a wedding guest nobody invited|the groom disappears between the vows and the cake|solve it before they are thrown out|Guest/Groom/Wedding Cake|Who Are You With?/Nobody Saw the Groom
a village postmaster|the same sealed parcel is mailed to every house in turn|open it or pass it on|Parcel/Postmaster/Return Address|Do Not Open/The Parcel Goes Round`],
  detective: ['Unsolved/Patient/Private/Rain-Soaked/Retired/Discreet', 'on Harbor Lane/in the Cold File/in Division Nine/at the Hotel Monarch/on Lamplight Row/in Port Saville', `
a detective on the edge of retirement|the first case they ever closed is reopened|prove themselves wrong|First Case/Retirement/Evidence Box|Case Number One/The Wrong Man, Thirty Years On
a private investigator with a failing memory|a client says they have already been paid to stop|follow their own notes backward|Notebook/Client/Trail|Notes to Myself/Did I Solve This?
a hotel detective on the night desk|a guest checks in under the name of a murder victim|find out who is enjoying the joke|Night Desk/Checkout/Guest Book|No Vacancy at the Monarch/Checkout Is at Eleven
a rookie assigned to lost property|three unclaimed umbrellas all hide the same key|treat the smallest case like the biggest|Umbrella/Lost Property/Key|Three Umbrellas/Claimed by No One
a police sketch artist|every witness describes the artist|draw a different face or draw the truth|Sketch/Likeness/Portrait|Something Around the Eyes/A Fair Likeness`],
  espionage: ['Burned/Double/Silent/Deep/Diplomatic/Deniable', 'at Vienna Station/at Checkpoint East/at the Embassy/in Safe House 9/on the Lisbon Ferry/in Kestrel Bay', `
a translator recruited as a spy|both governments send the same instructions|work out who is really giving orders|Translator/Instruction/Handler|Two Masters/Mistranslated
a disavowed field agent|their obituary runs in three countries on the same morning|prove they are alive to someone who will not shoot|Obituary/Agent/Dead Drop|Survived by No One/Late of the Service
a chess champion on a foreign tour|a hotel board is set up mid-game, with a message in the position|win slowly enough to get someone out|Gambit/Chess Player/Endgame|Black to Move in Vienna/Forty Moves to the Border
a retired codebreaker|a children's crossword starts printing old field codes|reach the setter before somebody else does|Crossword/Codebreaker/Clue|Seven Down/A Six-Letter Word for Traitor
an embassy cook|the ambassador's dinners are the only safe line of communication|send a warning in five courses|Ambassador/Menu/Fifth Course|Dinner for the Enemy/Compliments to the Asset`],
  revenge: ['Bitter/Owed/Cold/Unforgiven/Patient/Bloody', 'in Blackwater/on the Red Road/in Saint Mercy/at the Gallows Inn/in Copper Ridge/at Widow\'s Point', `
a carpenter with a buried past|the men who burned the old house hire them to build a new one|decide what goes inside the walls|Carpenter/House/Nail|Built to Burn/Measure, Cut, Wait
a survivor who has waited eleven years|the last name on the list has lost all memory of the crime|decide whether that counts|List/Eleventh Year/Name|He Does Not Remember Me/Ten Down
a ferry worker|a passenger wears a brother's stolen watch|get an answer before the far shore|Watch/Crossing/Ferry|My Brother's Watch/One Way Across
a prizewinning chef|the critic who ruined the family books a table for one|serve the meal of a lifetime|Reservation/Chef/Dessert|Table for One, Knives for Two/Best Served
a horse trainer thrown off the land|the stolen foal grows into the favorite for the season's biggest race|take back what was theirs without harming the horse|Foal/Trainer/Favorite|The Horse Remembers/Back to the Red Road`],
  superhero: ['Radiant/Fallen/Masked/Iron-Willed/Unlikely/Unmasked', 'in Meridian City/on the Skyline/at Zero Hour/in Bastion Bay/over New Corinth/at the Lightning Yard', `
a paramedic who wakes up with impossible strength|every life saved seems to cost another one|learn where the strength is coming from|Paramedic/Pulse/Mantle|Stronger Than Yesterday/Pulsebreaker
a masked guardian the city no longer trusts|someone in the same mask starts doing the job better|win back a name|Mask/Guardian/Impostor|Whoever Wears It/The Second Vigil
a tram driver who can stop time for nine seconds|a disaster needs ten|find the missing second|Ninth Second/Conductor/Standstill|Nine Seconds/Hold Everything
a seamstress to the city's heroes|a costume comes back for mending with nobody left to wear it|put it on|Seamstress/Costume/Cape|Who Mends the Cape?/Stitch
a teenager who can hear every radio in the world|one station is broadcasting tomorrow's emergencies|get grown-ups to listen|Frequency/Static/Signal|Kid Static/All Channels`],
  space: ['Distant/Outer/Silent/Weightless/Drifting/Starless', 'on the Far Side/aboard the Halcyon/at Europa Deep/at Tether Station/beyond Ceres Gate/on Colony Six', `
the pilot of a failing deep-space hauler|a distress call arrives in the pilot's own voice|decide whether to answer it|Distress Call/Hauler/Echo|This Is You Speaking/Eleven Minutes of Air
a radio engineer on a distant moon|Earth goes quiet for a day and comes back wrong|convince the crew that home has changed|Moon/Relay/Silence|Earth Calling, Slightly Off/The Day Home Went Quiet
a botanist on a generation ship|the oldest tree aboard begins to flower out of season|find out what it knows about the journey|Orchard/Generation/Seed|Four Hundred Years of Apples/A Garden Going Somewhere
a salvage diver among dead satellites|a derelict turns out to have its lights on|get inside before the claim jumpers do|Derelict/Salvage/Airlock|Lights On at Ceres/Finders in the Dark
a mission controller with one crew left to bring home|two of the three signals stop agreeing|choose which voice to trust|Mission/Descent/Third Signal|Bring Them Down/Say Again, Halcyon`],
  dystopia: ['Obedient/Numbered/Broken/Permitted/Forbidden/Gray', 'in the Gray Zone/in District Null/in the Last City/on Level Zero/in Sector Thirteen/in the Quiet Quarter', `
a records clerk in a city that erases people|a file arrives with the clerk's own name on it|misplace themselves|Clerk/File/Erasure|Filed Under Nobody/The Department of Forgetting
a smuggler of banned books|the censor becomes the best customer|find out what the censor is looking for|Censor/Library/Banned Book|Overdue in the Last City/Read This and Burn It
a repairer of household cameras|one apartment has never been recorded|keep it that way|Camera/Repairman/Blind Spot|Nobody Is Watching Room Six/Blind Spot on Nine
a ration baker|the city's flour turns out to be counted twice|feed the people who are not on the list|Ration/Baker/Second Count|Bread for the Uncounted/Half a Loaf
a child assessor|a perfect score belongs to someone who does not exist|find the child before the school does|Assessment/Perfect Score/Pupil|Every Child Is Exceptional/Zero Marks Off`],
  timetravel: ['Borrowed/Backward/Recurring/Unfinished/Tomorrow\'s/Late', 'in the Leap Second/in the Hour Before/in 1987/at Clockmaker\'s Row/on the 6:15/at the Observatory', `
a watchmaker stuck in the same Tuesday|a customer remembers it too|get two people to Wednesday|Watchmaker/Tuesday/Pocket Watch|See You Tuesday/Wednesday Never Comes
a physicist who meets an older self|the advice turns out to be wrong|fail in a completely new way|Experiment/Older Self/Paradox|Don't Listen to Me/The Last Person I'd Trust Is Me
a train conductor|the 6:15 begins arriving before it departs|get everyone off at the right year|Conductor/Timetable/Last Train|Now Arriving, Yesterday/Mind the Decade
a wedding photographer|a print shows guests who have not been born yet|keep the marriage together for their sake|Photograph/Negative/Guest|Smile for Your Grandchildren/Developing
an antique dealer|an old answering machine takes messages from next week|return one call|Answering Machine/Message/Antique|You Have One New Tomorrow/Leave It After the Tone`],
  supernatural: ['Hollow/Pale/Whispering/Restless/Unquiet/Uninvited', 'at Wither House/on the Third Stair/in Blackmoor/at the Drowned Church/in Saltgrave/at Room Zero', `
a skeptical ghost hunter|the equipment finally works, and every reading points at them|find out when they died|Ghost Hunter/Reading/Haunting|You First/All the Needles Moved
the last tenant of a house that breathes|the breathing stops|find out what was keeping it alive|Tenant/House/Breath|The House Held Its Breath/Inhale
a night porter at a seaside hotel|a room that was bricked up a century ago calls for service|take up the tray|Porter/Bricked-Up Room/Room Service|Towels for Room Zero/Somebody Rang
a sleepwalker|the footprints at dawn belong to more than one person|stay awake for one full night|Sleepwalker/Footprint/Dawn|Two Sets of Prints/It Walks When I Do
a bell ringer in a flooded village|the church rings from under the water|answer before it reaches thirteen|Bell/Flooded Church/Thirteenth Toll|Twelve, and Then One More/The Bell Under Saltgrave`],
  fantasy: ['Enchanted/Forgotten/Silver/Wandering/Moonlit/Unmagical', 'in the Glass Forest/in Everwinter/in the Ninth Realm/at Thistlecrown/beyond the Hollow Sea/in Ember Vale', `
an apprentice witch with no talent for magic|every spell in the kingdom fails except the smallest|cast the only one that still works|Witch/Apprentice/Spell|Worst Witch in Thistlecrown/One Small Spell
the last keeper of a sleeping dragon|the dragon begins to talk in its sleep|learn whether it is dreaming or warning|Dragon/Keeper/Slumber|Let It Sleep/What the Dragon Muttered
a mapmaker in a land that moves|a border village turns up on the wrong side of the war|draw a road home|Map/Border/Wandering Road|The Land Got Up and Left/Draw Me a River
a thief of small enchantments|a stolen teacup turns out to hold a queen|carry her across the kingdom without spilling|Teacup/Queen/Enchantment|Do Not Spill the Queen/Her Majesty in Porcelain
a blacksmith who makes only spoons|a prophecy describes a sword in unfortunate detail|disappoint an entire army|Prophecy/Blacksmith/Spoon|The Chosen Spoon/Forged by Mistake`],
  medieval: ['Exiled/Crowned/Broken/Pilgrim/Rusted/Sworn', 'at Castle Dunmere/on the Holy Road/at Greywall/in the Lists of Arden/at Ravenhold/in Oxmoor', `
a disgraced knight|a village pays in turnips for protection|make a stand nobody will sing about|Knight/Village/Turnip|Paid in Turnips/No Songs for Oxmoor
a stonemason caught in a siege|the weak spot in the wall is their own mistake|mend it from the wrong side|Siege/Stonemason/Wall|One Loose Stone/The Mason of Greywall
a jester who can read|the king's letters are not saying what the council claims|tell the truth as a joke|Jester/King/Sealed Letter|Laughing at the Council/The Only Fool Who Read It
a falconer's apprentice|a bird returns with a ring from a lost prince|ride north before the council hears|Falconer/Ring/Prince|North with the Falcon/A Ring from Ravenhold
a monk who copies books|a page appears in handwriting centuries too early|hide the book or finish it|Manuscript/Monk/Marginal Note|In the Margins/The Scribe's Mistake`],
  western: ['Lawless/Lonesome/Dusty/Crooked/Unbranded/Sunburnt', 'at Dry Creek/on Red Mesa/in Perdition Gulch/on the Abilene Line/in Contention Wells/at Two Graves', `
a sheriff without a badge|the outlaw gang asks for a fair trial|find twelve people willing to sit|Sheriff/Jury/Badge|Twelve Good Men, or Nine/Law Enough
a drifter with a wanted poster|the face on the poster belongs to the new preacher|decide what a second life is worth|Drifter/Poster/Preacher|A Better Class of Sinner/Five Hundred Dollars Alive
a schoolteacher on the stage line|the coach is robbed by a former pupil|finish the lesson|Stagecoach/Schoolteacher/Pupil|Hands Up, Teacher/A Lesson at Two Graves
a well digger in a dry year|the only water lies under the graveyard|ask the dead for a favor|Well/Drought/Graveyard|Dig Where They Lie/Water at Two Graves
a railroad surveyor|the line is drawn straight through the last free town|bend it without being shot|Surveyor/Railroad/Spur Line|A Bend in the Iron/Straight Through Contention`],
  historical: ['Gilded/Forgotten/Imperial/Unfinished/Candlelit/Provincial', 'in Lisbon, 1755/at the Winter Palace/in the Old Republic/at the Court of Navarre/in Occupied Antwerp/on Gaslight Square', `
a court painter|the queen asks to be painted as she truly is|survive the unveiling|Portrait/Queen/Court Painter|An Honest Likeness of the Queen/Paint Me Old
a printer in an occupied city|the enemy orders ten thousand posters|leave one word wrong|Printer/Poster/Misprint|Ten Thousand Lies/One Letter Out of Place
a servant who can forge a hand|the duchess dies an hour before signing a treaty|keep up the pretense until Friday|Treaty/Duchess/Lady's Maid|The Duchess Until Friday/Signed in Her Absence
a clock keeper at a doomed observatory|the empire decides to abolish a week|keep the true date in secret|Calendar/Observatory/Missing Week|The Week They Took Away/True Time
a ship's surgeon|a slave ship's passenger list is copied out twice|get both versions to a court that will read them|Surgeon/Ship's List/Voyage|Two Lists/Testimony of the Tide`],
  mythology: ['Mortal/Golden/Wrathful/Ancient/Thunderstruck/Unworshipped', 'in the Underworld/under Olympus/on the River of the Dead/at the Gates of Dawn/in the Labyrinth/at World\'s Navel', `
a mortal cheated by the gods|a loophole turns up in the oldest oath of all|sue heaven and win|Oath/Loophole/Mortal|Mortal v. Heaven/Signed in Lightning
a ferryman on the river of the dead|a living child climbs aboard with the correct fare|row against the current for once|Ferryman/Coin/River|Two Coins for the Way Back/Against the Black River
an oracle who has run out of visions|a king marches to war on a guess|admit it before the battle|Oracle/Vision/King|I Made That One Up/The Oracle Shrugged
the architect of a labyrinth|the monster asks for a window|decide who the walls are for|Labyrinth/Architect/Monster|A Window for the Bull/Left at Every Turn
a goddess with one worshipper left|the worshipper starts to have doubts|earn a prayer the hard way|Goddess/Prayer/Last Believer|Small Miracles, Reasonable Rates/Goddess of One`],
  war: ['Fallen/Brave/Forgotten/Unarmed/Shell-Shocked/Mud-Stained', 'on Hill 203/at the Beachhead/in No Man\'s Land/at Fort Ellery/on the Winter Line/in Saint-Aubry', `
a field medic|an enemy medic begins leaving supplies between the trenches|find out who is keeping them all alive|Medic/Trench/Supply Crate|Bandages at Dawn/The Other Side's Doctor
a radio operator behind the lines|the ceasefire order arrives a day early, on their set alone|get both armies to believe it|Ceasefire/Radio Operator/Order|The War Is Over, Pass It On/Eleven Hours Early
a mapmaker drafted to the front|the hill everyone is dying for is drawn in the wrong place|tell a general|Hill/Mapmaker/Contour Line|Two Hundred Yards East/The Hill That Wasn't
a bugler too young to serve|the regiment's last call falls to them|bring the company home in the dark|Bugler/Regiment/Last Post|Blow It Softly/Home by Bugle
a mail clerk at the rear|letters keep arriving for a company that no longer exists|answer them|Mail Clerk/Letter Home/Lost Company|Answered on Their Behalf/Return to Sender, Winter Line`],
  rebellion: ['Burning/Defiant/Forbidden/Unbowed/Barefoot/Scarlet', 'at the Barricade/in the Lower City/on Dawn Square/at Gate Seven/in Ironmarket/on the Governor\'s Lawn', `
a factory worker turned courier|a message meant for the governor is a plea for help|decide whether to deliver it|Courier/Governor/Message|Carry It Anyway/Word from the Lower City
a guard who switches sides|the first order from the new side is to go back|open the gate twice|Guard/Gate/Turncoat|Gate Seven/The Wrong Uniform
a puppeteer banned from the square|the crowd starts repeating the puppet's lines|stay one joke ahead of the police|Puppeteer/Puppet/Punchline|The Puppet Said It/Strings
a washerwoman who sews flags at night|every flag in the city turns up a different color|find who is stitching the other ones|Flag/Needle/Washerwoman|Red Thread/Ten Thousand Flags
a railway switchman|the troop train is due at midnight and so is the school train|throw one switch|Switchman/Troop Train/Midnight Switch|The Two Trains at Ironmarket/Throw the Switch`],
  survival: ['Stranded/Frozen/Breathless/Shipwrecked/Bitter/Thirsty', 'on the Ice Shelf/at Forty Below/on the Salt Flats/on Mercy Ridge/in Canyon Nine/at the Bottom of the Well', `
a climber separated from the team|a rope from above is cut from below|get down before the weather finds out|Rope/Climber/Summit|Cut from Below/Four Pitches to the Ground
a parent stranded far from help|the last flare brings the wrong rescuers|keep a child walking until morning|Flare/Rescue/Long Walk|Keep Walking, Kid/The Wrong Boat Came
a truck driver on an ice road|the road opens up behind them|go forward, slowly|Ice Road/Truck Driver/Crack|Don't Touch the Brakes/Thin by Morning
a caver with a dying lamp|someone has left fresh chalk marks in an unexplored passage|follow them|Cave/Lamp/Chalk Mark|Somebody Was Here First/Nine Hundred Feet Under
the sole hand on a drifting yacht|a second castaway climbs aboard with a different story each day|share the water with a liar|Castaway/Drift/Water Ration|Half the Water/He Said He Could Swim`],
  adventure: ['Uncharted/Daring/Wild/Runaway/Great/Improbable', 'in the Lost Valley/on Serpent Island/at the Edge of the Map/in the Temple of Winds/up the Black Orinoco/at Fort Marigold', `
a mapmaker with a stolen map|the real owner offers to come along|keep two steps ahead of their own guide|Map/Compass/Guide|This Map Is Stolen/X Marks Nothing
a museum guard who dreams of ruins|a statue is returned with sand still in its eyes|take it back where it belongs|Statue/Museum Guard/Idol|Return the Idol/Closing Time at the Temple
a mail pilot over the jungle|a parcel is addressed to a city that fell a thousand years ago|find the front door|Mail Pilot/Lost City/Airmail Parcel|Airmail to Nowhere/Signature Required
the cook for a pair of treasure-hunting twins|the twins vanish with half of the clue|finish the hunt with a rolling pin and a mule|Treasure/Mule/Half Clue|Cook, Mule, Gold/The Expedition Gets Hungry
a balloonist in debt|a wager offers a fortune for a crossing nobody has survived|land anywhere at all|Balloon/Wager/Crossing|Ballast/Forty Days Aloft`],
  exploration: ['Unmapped/Deep/Farthest/First/Unlit/Northern', 'in the Trench/on the North Face/below Station Kelvin/at the Pole/up the Unnamed River/at Camp Zero', `
a diver chasing a rumor|a sunken wreck turns out to be younger than the ship it was named for|go one dive deeper than is safe|Wreck/Diver/Depth|Six Hundred Feet of Rumor/Younger Than the Sea
a cartographer past the edge of the known|the compass agrees with the locals and not with the map|throw the map away|Cartographer/Compass/Blank Space|Here the Map Ends/Blank Space
a glaciologist at a winter station|the ice core contains a sound|listen to it all the way down|Ice Core/Glacier/Winter Station|A Sound Two Miles Down/The Ice Is Talking
a botanist's porter|the professor dies with the discovery unwritten|carry a flower home alive|Orchid/Porter/Specimen|Carry the Orchid/Bloom at Nine Thousand Feet
the navigator of a polar airship|the sun fails to rise on the day it should|find true north by memory|Airship/Navigator/True North|The Sun Is Late/Dead Reckoning at the Pole`],
  animals: ['Clever/Wild/Small/Loyal/Unwanted/Runaway', 'at the Sanctuary/on Burrow Lane/on the Migration/at Pound Number 3/in Otter Creek/at the Winter Circus', `
a dog catcher with a soft heart|six households claim the same stray|let the dog choose a porch|Stray/Porch/Dog|Nobody's Dog/Six Names for One Dog
a wildlife vet|an old elephant walks into town and will not leave|find what it came back for|Elephant/Vet/Waterhole|The Elephant Came Back/Peanuts for a Queen
a retired police horse's groom|the city sells the stables on a Friday|ride out before the truck arrives|Stable/Police Horse/Groom|Officer Buttercup Retires/One Horse, No Permit
a lighthouse keeper with a bossy goose|a flock lands that has forgotten the way south|lead them, on foot if necessary|Goose/Flock/Feather|South, More or Less/A Goose in Charge
a river guide raising an orphaned otter|the river is dammed upstream|carry the otter home the long way|Otter/River/Dam|Out of Water/Upriver`],
  disaster: ['Rising/Total/Sudden/Black/Unstoppable/Seismic', 'on the Faultline/at Ground Level/behind the Seawall/in Tunnel Nine/at Cape Hollis/on the 40th Floor', `
a seismologist no one believed|the small quakes begin to keep time|empty a city that is watching a parade|Tremor/Parade/Aftershock|The Ground Kept Time/Everybody Off the Street
a ferry captain|the storm arrives with the holiday crowd aboard|turn into the wave|Storm/Captain/Wave|Into the Wave/Nine Hundred Aboard
a tunnel engineer|the river finds the new subway on its opening day|walk four hundred people out in the dark|Tunnel/Flood/Subway|Four Hundred in the Dark/Opening Day at Tunnel Nine
a dam inspector on a last visit|the crack is wider than it was at breakfast|wake a valley that has heard it all before|Dam/Crack/Valley|Wider Since Breakfast/Get to High Ground
a weather presenter|the forecast on the teleprompter is not theirs|go off script on live television|Forecast/Weather Presenter/Front|A Chance of Everything/Stay Indoors Tonight`],
  holiday: ['Annual/Awkward/Uninvited/Grateful/Overcooked/Mandatory', 'at Aunt Dottie\'s/at the Kids\' Table/at Gate 22/on Cranberry Court/at the Airport Hotel/in Plymouth, Ohio', `
a host with too few chairs|every invitation is accepted for the first time in nine years|seat thirty enemies|Chair/Host/Seating Plan|Thirty for Dinner/Bring Your Own Chair
an estranged cousin|a wrong turn leads to the wrong family's reunion, and they are nicer|leave before the group photo|Cousin/Reunion/Group Photo|Somebody Else's Reunion/The Wrong Aunt Dottie
an airline agent|the last flight home is canceled with a full gate|give two hundred strangers a holiday|Gate/Standby/Layover|Now Boarding Nobody/Happy Layover
a parade balloon handler|the biggest balloon gets away|chase a sixty-foot turkey across three counties|Parade/Balloon/Turkey|Runaway Turkey/Let Go of the Rope
a widower cooking for the first time|the recipe cards are written as clues|find what was left behind|Recipe Card/Oven/Leftover|Baste Every Twenty Minutes/A Pinch of Whatever`],
  christmas: ['Merry/Secret/Silver/Snowbound/Regifted/Reluctant', 'on Evergreen Lane/on the North Road/at Tinsel Town Mall/in Frostwick/at the Snow Globe Diner/at Pinecone Lodge', `
a toy repairer|a broken music box plays a carol nobody has written yet|find who is meant to sing it|Music Box/Toy Repairer/Carol|The Unwritten Carol/Mend by Christmas Eve
a traveler stuck in the wrong town|the town has canceled Christmas and will not say why|give it back by the 24th|Traveler/Canceled Christmas/Snowdrift|Frostwick Says No/Stuck in Frostwick
a mall Santa with a parole hearing|a child asks for something only a locksmith could arrange|behave until the 26th|Mall Santa/Wish List/Red Suit|Santa Has a Record/Good Until the 26th
a tree seller with a rival across the street|the last truck brings a single tree|share it with the enemy|Tree Lot/Last Tree/Ribbon|One Tree Left/Needles
a postal worker in the dead letter office|a letter to Santa carries this year's date and last century's stamp|deliver the answer|Dead Letter/Stamp/Sleigh|Postmarked the North Pole/Dear Sir, Regarding the Pony`],
  summer: ['Endless/Sunburnt/Lazy/Salt-Stained/Humid/August', 'at Camp Winnetoba/on the Shore/at Exit 9/at the Boardwalk/at the Tip Top Motel/on Pelican Key', `
a lifeguard who cannot swim|the regular guard quits on the busiest day of the year|keep everyone in the shallow end|Lifeguard/Shallow End/Whistle|Nobody Go Past Your Knees/High Chair
a cousin who only said yes to a road trip|the borrowed car turns out to be a getaway car|reach the beach before the news does|Road Trip/Borrowed Car/Map|Are We Wanted Yet?/Six States by Sunday
a camp cook hiding from a record deal|the campers recognize the voice|get through the talent show|Camp Cook/Canoe/Campfire|Hot Dogs and Hit Records/The Cook Can Sing
an ice cream vendor|a rival truck arrives playing the same tune in a minor key|win the war for one street|Ice Cream Truck/Heatwave/Jingle|Double Scoop/Ninety-Nine Degrees and Melting
a motel owner with a broken sign|the wrong name brings in the right guests|decide whether to fix it|Motel/Vacancy/Neon Sign|Vacancy at the Tip Top/The Sign Says Otherwise`],
  redemption: ['Hard/Quiet/Unearned/Second/Honest/Weathered', 'at the Halfway House/on Grace Street/in Parole/at Shepherd\'s Mission/in Millbrook/on Cell Block D', `
a parolee with one job offer|the employer turns out to be the victim's family|stay long enough to say it|Parolee/Job/Apology|Start on Monday/Something I Should Have Said
a disgraced priest|a confession arrives by mail with no return address|do right by a stranger|Confession/Priest/Envelope|Forgive Me, Whoever You Are/A Collar in the Drawer
a retired prison guard|a former inmate buys the house next door|share a fence|Prison Guard/Neighbor/Hedge|Good Fences on Grace Street/Visiting Hours Are Over
a drunk who used to be a pilot|the only plane out of a flood has nobody to fly it|do it sober|Pilot/Runway/Sober Morning|Forty-One Days Dry/Clear the Runway
a journalist who made it all up|one invented hero turns out to be real|write an honest story|Retraction/Reporter/Correction|We Regret the Error/Corrections and Clarifications`],
  ambition: ['Hungry/Brilliant/Ruthless/Golden/Overnight/Self-Made', 'in the Corner Office/on the Top Floor/on Opening Night/at Pemberton & Lowe/on Billion Street/at the Gilded Hour', `
a gifted understudy|the star is never ill, and then is|decide what a chance is worth|Understudy/Leading Role/Dressing Room|Break a Leg, {c}/In the Wings
a founder who will not lose|the first investor asks for the original idea back|admit whose idea it was|Founder/Investor/Pitch|Somebody Had to Say It First/Garage Money
a chess prodigy's older sibling|the prodigy quits an hour before the final|sit down in the empty chair|Prodigy/Sibling/Final|The Slower One/Sit Down and Play
a perfumer's assistant|the famous scent turns out to be the assistant's|sign their own bottle|Perfume/Bottle/Assistant|Top Note, Heart, Base/Nobody Signs the Bottle
a window cleaner at a trading house|the desk inside starts betting on hand signals through the glass|cash out before the wind changes|Window Cleaner/Hand Signal/Trading Floor|Streak/Forty Floors Up, No Net`],
};

const lines = (text: string) => text.trim().split('\n');
const other = (line: string): Other | null => {
  if (line === '-') return null;
  const [who, key, more] = line.split('|');
  const gender = /^[mf]/.test(who!) ? (who![0] as 'm' | 'f') : null;
  return { as: [...who!.replace(/^[mf]/, '')].map((x) => PART[x as keyof typeof PART]), gender, key: key!, note: [/^(somebody|eldest child)$/.test(key!) ? (key === 'somebody' ? 'Somebody' : 'The eldest child') : `The ${key}`, more].filter(Boolean).join(' ') };
};
const idea = (line: string, turn: string, second: string): Idea => { const [who, event, want, nouns, titles] = line.split('|'); return { who: who!, event: event!, want: want!, nouns: nouns!.split('/'), titles: titles!.split('/'), turn, other: other(second) }; };
const place = (p: string, open: boolean): Place => { const [prep, ...rest] = p.split(' '); return { prep: prep!, name: rest.join(' '), open }; };
export const STORIES: Record<string, StoryKit> = Object.fromEntries(Object.entries(RAW).map(([theme, [adjectives, places, ideas]]) => [theme, {
  adjectives: adjectives.split('/'),
  places: [...places.split('/').map((p, i) => place(p, SETTINGS[theme]!.split('|')[0]!.includes(String(i)))), ...SETTINGS[theme]!.split('|')[1]!.split('/').map((p) => place(p, true))],
  ideas: [
    ...lines(ideas).map((line, i) => idea(line, lines(TURNS[theme]!)[i]!, lines(PEOPLE[theme]!)[i]!)),
    ...lines(MORE[theme]!).map((line, i) => { const cut = line.lastIndexOf('|'); return idea(line.slice(line.indexOf('|') + 1, cut), line.slice(cut + 1), lines(PEOPLE[theme]!)[i + lines(ideas).length]!); }),
  ],
}]));

/**
 * Which ideas only work one way, one mark for each idea in order: L is too light for a horror film or a thriller, and
 * G is too grave for a comedy or a musical. Themes that are not listed suit anything.
 */
const MOOD: Record<string, string> = {
  romance: '..L.L', friendship: '..L.L', family: '..LL.', comingofage: '....L', marriage: '.LL..',
  workplace: 'L.GL.', school: '.L.L.', sports: '.L...', music: '.L.L.', dance: '..L.L',
  medical: 'G.GG.', legal: '..GL.', crime: '...LG', mob: '..G.L', heist: '.L...',
  mystery: '..G..', detective: '...L.', espionage: '....L', revenge: 'GG...', superhero: 'G....',
  supernatural: '.G.G.', fantasy: 'L..LL', medieval: 'L.L..', historical: '....G', mythology: 'L...L',
  war: '...GG', rebellion: '..L.G', survival: 'GG...', adventure: '...LL', animals: 'L..L.',
  disaster: '..GG.', holiday: 'LL.L.', christmas: '..LL.', summer: 'L.LL.', redemption: 'GG...',
};
export const IDEA_MOOD: Record<string, string> = Object.fromEntries(Object.keys(RAW).map((theme) => [theme, (MOOD[theme] ?? '.....') + lines(MORE[theme]!).map((line) => line[0]).join('')]));

export const DOCS: Record<string, Subject[]> = Object.fromEntries(Object.entries(SUBJECTS).map(([theme, text]) => [theme, lines(text).map((line) => {
  const [who, topic, question, material, expert, witness, nouns, titles] = line.split('|') as [string, string, string, string, string, string, string, string];
  const said = `${who} ${topic} ${material} ${/\b(he|him|his|she|her)\b/.exec(`${expert} ${witness}`)?.[0] ?? ''}`;
  return { who, topic, question, material, expert, witness, nouns: nouns.split('/'), titles: titles.split('/'), gender: /\b(her|she|woman|mother|sister|daughter|girl|seamstress|midwife)\b/.test(said) ? 'f' : /\b(his|he|him|man|men|son|grandson|priest)\b/.test(said) ? 'm' : null };
})]));

/** The ideas with something to be afraid of in them, by position. A horror film keeps to these where its theme has any. */
export const DREAD: Record<string, string> = {
  supernatural: '0123457', survival: '01234567', family: '489', friendship: '189', school: '068', mythology: '1358', mystery: '0123456', medical: '0146', summer: '678',
  animals: '1689', medieval: '468', space: '01234567', christmas: '0147', exploration: '023467', revenge: '01257', detective: '1245', timetravel: '1467', dystopia: '0124', holiday: '47', fantasy: '16', historical: '267', rebellion: '36', war: '456', marriage: '06', romance: '5', comingofage: '36', workplace: '167', music: '2', dance: '36', crime: '45', western: '136',
};
