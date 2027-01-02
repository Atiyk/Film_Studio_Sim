/**
 * What stands in the way in each story, written for the game like everything else in `stories.ts`.
 *
 * `TURNS` holds one line for each idea there, in the same order: the second half of a pitch, about that idea and nothing else. It names nobody, so it is
 * true whoever is in the film. `MORE` adds ideas to a theme, in the same shape with the turn last and its mood in front: `L` is too light for horror or a
 * thriller, `G` too grave for a comedy or a musical, and `.` suits anything. New ones go at the end of a theme, because saved films point at ideas by number.
 */
export const TURNS: Record<string, string> = {
  romance: `
The bride never stopped paying for the flowers.
The answers have become the only thing worth writing for, and they are meant for somebody else.
Every reply arrives an hour before sunrise, and the bakery is about to change hands.
The passenger has nowhere to be until morning, and neither of them wants to say why.
Peace depends on nobody in the room finding out.`,
  friendship: `
The answer is something a true friend should have noticed months ago.
One of them has spent thirty years hoping it stayed underground.
There is one bathroom, one key and no going back to the life before.
It takes most of July before either of them admits to liking the company.
Winning means trusting the one person who knows how to cheat them.`,
  family: `
By the second week, three of them would rather lose the house.
The old man has come for help, and will not say what he has done.
The twins have rules of their own, and the sister is not planning to go.
Keeping the lie alive costs more than telling the truth ever would.
None of them will say, and all of them have noticed that the others will not.`,
  comingofage: `
Leaving was the plan. Somebody worth staying for was not.
Half the town already knows, and the other half reads the paper at breakfast.
Nobody has ever climbed back down with everyone watching.
The voice knows things about the town that have not happened yet.
The owner has already sold the seats.`,
  marriage: `
By the third night there are two versions of how they met.
The neighbors are following the same advice, and it is working for them.
They signed for a good reason, and it is still sitting in the file.
The spouse has read all the letters, and prefers the man who wrote the others.
The first wife was invited, and she has accepted.`,
  workplace: `
The mistake can only be put right by somebody who wants it kept.
The reason is in the lost property cupboard, and it is still ticking.
Hanging up is company policy, and the supervisor is listening.
The robots never make a mistake, which turns out to be the problem.
Whoever it is has signed every check with a name from the founder’s grave.`,
  school: `
The class has worked out what happened to the last teacher before anybody else has.
Everyone who voted as a joke now expects to be let down.
Passing would mean telling a whole school who has been sweeping it.
The secret is a recording that sold four million copies.
The friend who broke it cannot afford to be caught, and has said nothing.`,
  sports: `
Nobody on the team has spoken since the day it was dropped.
The players have already been told where they will be sent next season.
The other fighter has no idea, and hits just as hard.
The one person who could beat those times is the one who set them.
The wrecking crew comes on Friday, and the kid will not give a name.`,
  music: `
The man who took the credit is about to be honored for it.
The concert is in a month, and only one of them can read music.
The note comes a little earlier each night.
The brothers have not agreed on a tempo, or on anything, since 1994.
The owner has not played a note since giving it away.`,
  dance: `
The only dancer good enough is the one who walked out.
Everybody in the company knows who should have had the part.
Management has other plans for the floor, and they involve a forklift.
The last person who danced it never walked again.
She has said yes to the wrong thing, and the song is four minutes long.`,
  medical: `
Each time, the injuries are a little worse and the story a little better.
The only people still sleeping are the ones who stopped drinking the water.
Both families are in the same waiting room, and have started sharing their food.
The paperwork all leads back to one signature, and it belongs to an old friend.
The day staff will say nothing was ever wrong.`,
  legal: `
The confession protects somebody, and the client would rather serve twenty years than say who.
Speaking up would free one person and convict another.
The only other copy is kept by the lawyer who won.
The mayor owns both sides of the fence.
Winning has never cost a client anything before, and this time it would.`,
  political: `
The words were written to win an election, and not to be believed.
The lender knows where the first campaign got its money.
The letter would end a government, and somebody is already looking for it.
The people who made the appointment did not expect to be asked any questions.
The people who pay for the polls would prefer that nobody looked.`,
  crime: `
The gallery’s expert has noticed something wrong, and is a better judge than most.
Neither of them has looked in the trunk.
The answer has a name on it, and the name belongs to a regular.
The owner comes back for the bag before the spin cycle ends.
Whoever is taking them has the same list, and has started at the top.`,
  mob: `
The boss has just asked for the books to be ready by Sunday.
None of the uncles believes that anybody has ever simply left.
The measurements match somebody who has been kind.
Each side has promised protection, and only one of them means it.
The owners would rather not be written about.`,
  heist: `
The last person who tested the vault never mentioned what was missing from it.
Falling for it would be easier than admitting who is being played.
The crew has worked out who stopped the lift, and who has the only key.
One of the crews has a badge.
The last time, somebody in the audience never came back.`,
  mystery: `
Every form is in order, and every witness saw him drown.
The last entry is in the librarian’s own hand.
Something is answering the light.
The groom is not the first to disappear from a wedding in this family.
Everybody who opens it seals it again and will not say why.`,
  detective: `
The wrong person has served nineteen years for it.
The notes say not to trust the client, and then they say not to trust the notes.
By midnight three more guests have signed in the same way.
Somebody has been waiting years for a person who reads the labels.
The witnesses have never met, and every one of them is sure.`,
  espionage: `
Somebody has found a way for both sides to lose.
The only person who could vouch for the agent wrote the obituary.
The other player has been told to lose, and is refusing.
The answers spell a meeting place, and the date is today.
The ambassador has invited the person the warning is about.`,
  revenge: `
They are generous, they pay on time, and they have no idea who is holding the hammer.
The guilty man has become gentle, and his family is grateful for the visits.
The crossing takes forty minutes, and the passenger wants to talk.
The critic has one week to live, and has come to apologize.
The new owner loves the horse too, which makes it harder.`,
  superhero: `
The next one to pay for it is somebody at home.
The new one has the crowd, the police and a much cleaner record.
Somebody else has been using the gaps between the seconds.
Whoever tore it is still out there, and expects a hero.
The next one on the air is about the radio station.`,
  supernatural: `
The date is later than any of them expected.
Something in the walls has started to wake up hungry.
The guest has been waiting since 1911, and would like to know what took so long.
One set of prints always stops beside the bed.
Nobody has ever heard what comes after twelve.`,
  space: `
The message is a warning, and it ends with the pilot’s own name.
The new orders make perfect sense, and that is what is wrong with them.
The seeds were packed by people who did not expect anybody to arrive.
The crew aboard has been dead for thirty years, and somebody has made coffee.
Each voice says the other one is lying, and both of them know the password.`,
  dystopia: `
A person who has been erased cannot be arrested, or helped.
Every book that is sold comes back with one page marked.
The couple who live there have asked for only one thing, and it is not to be helped.
The bread is the easy part. Every loaf has a number.
The school has noticed too, and never makes a mistake twice.`,
  timetravel: `
One of them has a good reason to stay.
The older one remembers every attempt, and has started to cheat.
Two of the passengers bought tickets for the day of the crash.
The couple have just asked for a divorce.
The caller is crying, and the voice is familiar.`,
  fantasy: `
The great sorcerers are all queuing outside, and not one of them can light a candle.
It has said a name three nights running, and the name belongs to the king.
Both armies are following copies of the same map.
The queen has opinions about the route, and about the company.
The army has come a long way, and brought its own anvil.`,
  medieval: `
The raiders were once under the same banner, and remember why it was lost.
The other side has a stonemason too, and has started in the same place.
The king laughs at every word, and the council does not.
The prince is alive, and does not want to be found.
The page describes the day it will be found, and that is today.`,
  western: `
Half the jury rode with them, and the other half was robbed.
The preacher has buried three of the town’s children and married the rest.
The pupil learned everything from the best teacher in the territory.
The town would rather die of thirst than hear what is down there.
The company pays by the mile, and sends somebody to check.`,
  historical: `
The last painter to be honest is still in the tower.
The one word is a street name, and by morning the whole city will have read it.
The ambassador has danced with the real one, and is looking forward to another.
The empire counts its prisoners by the same calendar.
The captain knows how to read as well, and there are three weeks of sea left.`,
  mythology: `
The gods have never lost a case, or read one.
The child has come to fetch somebody, and will not say who.
He won, and now he wants to know what comes next.
It was never the one doing the killing.
The last believer has met somebody whose god answers.`,
  war: `
The next supply drop holds a note that asks for the same thing in return.
Each side believes that the other one sent it.
The general drew it.
There are nine miles of wire between them and the lines, and one tune both sides know.
The answers keep getting questions back.`,
  rebellion: `
The governor’s handwriting is known in every prison in the city.
The people on the other side of it have been told never to trust a guard.
The sergeant sent to stop the show has started laughing in the wrong places.
The other needle belongs to somebody in the palace.
Both drivers are old friends, and neither will slow down.`,
  survival: `
Only four people knew where the rope was tied.
They ask too few questions, and they have seen the child’s face.
The truck in the mirror has been following since the last town.
The chalk spells a name, and it is the same name each time.
One of the stories is true, and it is the worst one.`,
  adventure: `
The guide has never said what happened to the last person to follow it that far.
The temple was not robbed. It was emptied on purpose.
Somebody there has signed for every parcel since.
The other half of the clue has a much better equipped expedition.
The other balloon has a cannon, and a head start.`,
  exploration: `
The crew’s belongings are aboard, and some of them belong to divers who are still at the surface.
The locals have been trying to tell visitors for two hundred years.
It is a heartbeat, and it gets faster toward the present.
The plant wilts a little every day, and the buyers have reached the river first.
The crew has begun to count the days differently from one another.`,
  animals: `
The dog has been collecting something from each of them.
The town grew up over the place it remembers.
The whole force is out looking, and most of them learned to ride on him.
The goose has never been south either, and will not admit it.
The dam was built by the otter’s best friend’s father.`,
  disaster: `
The mayor has heard three warnings this year, and paid for all of them.
The only harbor that could take them has closed its gates.
The maps were drawn for the ceremony, and the real ones are under water.
The last inspector wrote the same report and was told to rewrite it.
Somebody in the control room knows what is coming, and wants it quiet.`,
  holiday: `
Nobody has told them who else is coming.
They have saved a chair, and somebody has already made up a nickname.
By midnight there is a choir, a proposal and a goat.
It has been seen on the news in two of them, and is picking up speed.
The last card is blank, and the guests arrive at six.`,
  christmas: `
Everyone who hears it remembers the same winter differently.
One family remembers the last one too well, and runs the town.
The key belongs to the child’s father, who has been gone since spring.
It is four feet tall, and both of them have already promised it.
The address is a house that burned down, and somebody there has left a light on.`,
  summer: `
The inspector has come to hand out an award for safety.
The owners of the money have the same guidebook.
Half the camp has a phone, and the label has offered a reward.
The other driver knows every child by name, and one grown-up too.
The right owner has seen the reviews, and is on the way.`,
  redemption: `
They already know, and are waiting to see how long it takes.
The crime it describes has somebody else in prison for it.
The neighbor remembers everything, and has baked a cake.
Sixty people are on the runway, and one of them knows about the last flight.
The hero would rather not be found, and certainly not by the press.`,
  ambition: `
The star’s illness has a cause, and it is in the dressing room.
The investor was there on the night it was written down.
The other side of the board has been studying the wrong player for a year.
The great man has never said thank you, and has just said goodbye.
The traders think they have found a genius, and would like to shake hands.`,
};

export const MORE: Record<string, string> = {
  romance: `
.|a clockmaker who keeps other people’s appointments|somebody begins returning the same watch every Friday, perfectly repaired|find out what the customer is really trying to fix|Pocket Watch/Appointment/Friday|Every Friday at Four/Running Late for You|The watch stopped at the hour of a goodbye neither of them has explained.
L|a subtitler of foreign love films|a visiting director falls for lines that were never in the script|own up before the premiere|Subtitle/Premiere/Translation|Loosely Translated/What She Said, Roughly|The director has started writing the next film around them.
.|a ferry pilot who crosses the same water forty times a day|a passenger buys a return ticket and never gets off|ask what is wrong with both shores|Ferry/Return Ticket/Tide|Neither Shore/Forty Crossings|On one side is a wedding and on the other a job, and the last boat is at ten.`,
  friendship: `
.|a piano mover with a bad back|the partner of twenty years books one last job without saying it is the last|carry a grand piano up nine floors without letting go|Piano/Staircase/Moving Van|Mind the Corner/Ninth Floor, No Elevator|Somewhere around the sixth floor, one of them is going to have to talk about it.
L|the worst player on a pub quiz team|the other three win the lottery with a ticket bought together|ask for a quarter of it without losing all of them|Ticket/Quiz/Jackpot|Name Three Friends/A Quarter Each|Nobody can find the ticket, and everybody remembers a different person holding it.
.|a retired detective with one friend left|the friend confesses to a crime nobody has reported|decide how much a confession is worth between friends|Confession/Porch/Favor|Between You and Me/Nobody Asked You|Two years of retirement have not made it any easier to leave things alone.
G|the one who stayed home from the trip|four friends come back a day early and walk in step|find out what they left behind in the woods|Trip/Fifth Friend/Woods|They Came Back Early/The One Who Stayed Home|They remember everything about the friendship, and get one small thing wrong.
G|a night nurse with an old school friend on the ward|the friend begins to write letters in a dead classmate’s hand|read the last one before it is finished|Letter/Classmate/Handwriting|In Her Hand/The Last Letter Home|There were four of them in that class, and the letters have reached the fourth.`,
  family: `
.|a real estate agent from a large family|a stubborn father puts the family home on the market with a rival agent|sell it before he does, or stop him|For Sale Sign/Open House/Key|Three Bedrooms, One Regret/Sold by Owner|He will not say why, and the first couple through the door seem to know him.
L|the black sheep of a family of undertakers|the whole family goes down with food poisoning on the busiest day of the year|run four funerals without mixing them up|Funeral/Hearse/Lily|Four Funerals Before Lunch/Dearly Departed, Nearly|The dead are on time, and two of the widows turn out to be the same woman.
G|a judge in a small county|a younger brother walks into court under another name|decide whether to recognize him|Brother/Verdict/Alias|No Relation/The Younger Brother|Everyone who knew him as a boy is sitting in the gallery.
G|a foster parent with one rule about the attic|the youngest child starts leaving a place at the table for somebody|find out who has been eating the food|Attic/Empty Place/Third Child|Set Another Place/The Rule About the Attic|The plate is always clean in the morning, and the house has no mice.
G|a daughter home to sell her mother’s house|every clock in it has been stopped at the same minute|get the last box out before dark|Clock/Mother’s Room/Last Box|Seven Minutes Past/What Mother Kept|The neighbors stopped their clocks as well, and have not said why.`,
  comingofage: `
.|a caddy at a club that does not let caddies in|a member bets a fortune on a shot only the caddy thinks can be made|decide whose game to play|Caddy/Fairway/Wager|Carry Your Own Bag/The Summer I Kept Score|Saying so out loud would cost the job, and a place at college.
.|the youngest driver on a demolition derby circuit|the car that made the family famous is found in a river|find out who was at the wheel|Derby/River/Engine|What We Pulled Out/Seventeen and Dented|The license number matches a story every adult in town has told a little differently.
L|a teenager paid to take other people’s driving tests|the examiner offers a real one|pass as nobody but themselves|License/Examiner/Parallel Park|Mirror, Signal/Passing for Me|Eleven satisfied customers are waiting at the front desk.`,
  marriage: `
.|a judge of other people’s gardens|the winning rose turns out to have been planted by a husband who said he hated flowers|find out who he grew it for|Rose/Hedge/Blue Ribbon|Best in Show, Worst in Bed/The Other Garden|He has won under that name for eleven summers.
G|a pilot who was supposed to be on the plane|the plane goes down with a name on the passenger list that belongs at home|come back from the dead and ask why|Passenger List/Front Row/Black Box|Late for the Funeral/Seat 4A|The funeral has been arranged, and there is already somebody new in the front row.
L|a wedding planner with one serious rival|the biggest client of the year hires them both, as a happy couple|stay married until the cake is cut|Planner/Seating Chart/Cake|Double Booked/Till Lunch Do Us Part|The two of them separated in March, and have told nobody, least of all their mothers.`,
  workplace: `
L|an office peacemaker|the company is split in two by a wall down the middle of the floor|keep one job on each side of it|Wall/Stapler/Cubicle|Two Desks/Hot Desk|The two halves are about to compete for the same contract, and both have asked for the same presentation.
.|the last typist in a law firm|a dictation tape holds a voice from after the funeral|type it up before the partners hear it|Typist/Dictation/Carbon Copy|Take a Letter/Dictated but Not Read|It changes a will, and the firm is in it.
L|an exit interviewer who has never been asked a question|the same employee resigns every Monday|find out what would make one person stay|Exit Interview/Monday/Resignation|It’s Not You, It’s Accounts/Two Weeks’ Notice, Again|The answer has been on every form, and everyone who read it has since left.`,
  school: `
L|a driving instructor at a school for the very rich|the students bet on who can make the instructor quit|outlast them until graduation|Lesson Plan/Wager/Diploma|Stop Signs/The Long Parking Lesson|One of them has put real money on the instructor staying.
.|a night guard at a boarding school|the roll call comes out one name too long|find the extra student before the parents arrive|Roll Call/Dormitory/Lantern|One Too Many/Lights Out at St. Brannock’s|Every child can describe the new one, and no two of them agree.
.|a debate champion who wakes up without a voice|the final is moved to this weekend|win an argument without saying a word|Debate/Rebuttal/Podium|The Silent Rebuttal/Opposed|The only person willing to do the talking has been on the other side for three years.
G|a new music teacher at a remote school|the children sing a verse that is not in any hymn book|learn what the last verse does|Hymn/Verse/Choir Loft|The Last Verse/Quiet in the Choir Loft|Each time they sing it, there is one desk fewer.`,
  sports: `
.|a referee with a perfect reputation|a tape turns up of the one call that was wrong|decide who deserves to know before the final|Whistle/Replay/Final|The Wrong Call/Extra Time|The player it cost is playing on Saturday, for the last time.
L|the mayor of a town too small for a team|a clerical error enters it in the national cup|find eleven people who can run|Cup/Cleats/Goalkeeper|Population Eleven/Somebody Has to Be in Goal|The first match is against the champions, and the goalkeeper is also the priest.
.|a cyclist hired to lose|the star crashes on the last mountain|decide whether to stop pedaling|Mountain/Lead Jersey/Breakaway|Domestique/The Last Man Up|Nobody has ever paid that much for second place and meant it kindly.`,
  music: `
.|a jingle writer with one unfinished symphony|a tune written for a soap commercial becomes the anthem of a strike|choose whose song it is|Jingle/Anthem/Soap|Clean Hands/Everybody Knows the Tune|The soap company has lawyers, and the strikers have a second verse.
L|the singer in a wedding band that hates weddings|a rock star’s ex books them for revenge|play the one song he cannot bear|Wedding Band/Set List/Encore|Any Requests/The Divorce Album|He is in the third row, and has started to sing along.
.|an opera prompter who knows every part|the soprano stops mid-aria and looks down|sing from under the stage|Aria/Prompter/Curtain|The Voice in the Box/Prompt Corner|The audience thinks it is the best she has ever been, and so does she.`,
  dance: `
.|a competition judge who once threw a contest|the partner who was cheated enters under a new name|score the dance honestly this time|Scorecard/Tango/Partner|Out of Ten/The Judges Are Crying|Nobody else on the panel knows why the pencil is shaking.
L|a bodyguard with two left feet|the client will only leave the house to dance|learn the cha-cha in a bulletproof vest|Bodyguard/Cha-Cha/Vest|Armed and Unrhythmic/Cover Me, It’s a Waltz|Whoever wants the client dead turns out to lead beautifully.
.|the oldest member of a street crew|a music video steals the routine they made up at fifteen|dance it once more, where everybody can see|Routine/Sidewalk/Crew|We Made That Up/Forty Is Just Two Twenties|One of the crew sold it, and is the only one who can still do the lift.`,
  medical: `
G|a hospice musician|a patient asks for a song that was never recorded|find the one other person who knew it|Lullaby/Ward/Last Request|The Song on Ward Six/Play It Slowly|The other person has been on the same ward all week, two doors down, and will not visit.
.|a flying doctor in a country the size of Europe|a call comes in from a farm that has been empty for years|land and see who is ill|Runway/House Call/Fever|House Call/Four Hundred Miles to the Patient|The patient knows the plane, the doctor’s name and what happened the last time.
L|a hospital clown nobody finds funny|the sternest surgeon in the building is admitted|get one laugh before the operation|Clown/Stethoscope/Red Nose|Nil by Mouth/This Won’t Hurt a Bit|The surgeon has asked for only one thing, and that is a different clown.`,
  legal: `
.|an interpreter in a murder trial|the accused says something in court that only one person understands|decide whether to translate it|Interpreter/Oath/Witness Box|The Exact Words/Nothing but the Truth|It would clear the accused, and it names somebody in the room.
L|a divorce lawyer who still believes in love|both halves of the same couple come in, an hour apart|lose both cases|Divorce/Retainer/Waiting Room|Irreconcilable/Conflict of Interest|The fee for losing is nothing, and the firm closes on Friday.
.|a retired judge|an old verdict arrives in the mail, marked like a school essay|answer the teacher|Verdict/Red Ink/Gavel|See Me/Overruled|The handwriting belongs to the man who was sentenced, and he was right about everything else.`,
  political: `
L|a small-town mascot|a write-in campaign puts the costume on the ballot|win without taking off the head|Mascot/Ballot/Costume|Vote Beaver/The Honorable Beaver|The opponent wants a debate, and the costume has no mouth.
.|a bodyguard to a president nobody likes|the crowd at the gates starts shouting the bodyguard’s name|decide which way to face|Gate/Bodyguard/Crowd|The Man Beside the Man/Facing Out|The president has noticed, and has begun to ask for advice.
.|a translator at the last meeting before a war|one insult could be softened into an apology|choose the word|Apology/Cease-Fire/Table|One Word Softer/The Interpreter’s Peace|Somebody on the other side speaks both languages, and has looked up.`,
  crime: `
.|a locksmith called out at three in the morning|the client is standing in somebody else’s house|open one more door|Locksmith/Door/Spare Key|The Wrong House/Three in the Morning|What is behind it has been missing from the news for a week.
.|an honest customs officer|a shipment of coffins is one over|count them again in front of the man who sent them|Coffin/Manifest/Pier|One Over/Nothing to Declare|He has already asked after the officer’s children, by name.
L|the world’s most polite burglar|the victims start leaving thank-you notes|find out who has been improving the crimes|Burglar/Thank-You Note/Doormat|Wipe Your Feet/Sorry for the Intrusion|Whoever it is has better manners, and is taking much more.`,
  mob: `
.|a priest who hears the whole neighborhood’s sins|two confessions describe the same murder, a day before it happens|stop it without breaking a vow|Confession/Collar/Sunday|Bless Me, Nobody/Saturday’s Confession|Both men are in the front pew, and one of them gives generously.
L|a speech coach|a mob boss needs to sound kind by his daughter’s wedding|find something nice for him to say|Speech/Toast/Father of the Bride|Say It Nicely/The Kindest Man in Jersey|He has started to mean it, and the other families have noticed.
.|the driver for three generations of one family|the grandson asks to be driven to the police|take the long way round|Driver/Rear-View Mirror/Detour|The Long Way Round/Sunday Driver|The old man rang first, and has asked to hear the car turn back.`,
  heist: `
L|a retired bank teller with an excellent alibi|the bank that took the house moves its vault across the street|dig in time for bingo|Tunnel/Alibi/Bingo|Full House/Under the Bingo Hall|The tunnel comes up eleven feet short, in the middle of a police retirement party.
.|a forger of keys|the crew is caught and the loot is still inside the building|go back to work there on Monday as if nothing happened|Key/Monday/Loading Bay|Back to Work on Monday/Business as Usual|The head of security has been promoted, and would like to get to know everyone.
.|a wine expert who has lost all sense of taste|a collector asks which of two bottles is the fake|steal them both before he opens one|Bottle/Cellar/Cork|Notes of Blackcurrant and Fraud/The Cellar Job|The fake is the better wine, and the man who made it is pouring.`,
  mystery: `
.|a piano teacher in a quiet street|one pupil plays a tune that was only ever heard at a crime scene|find out who has been humming it|Tune/Lesson/Metronome|Humming in the Next Room/Practice Makes|The child learned it at home.
.|a proofreader of obituaries|one arrives for somebody who is sitting across the office|find the writer before the date on it|Obituary/Deadline/Galley|Survived By/Corrections and Regrets|The details are perfect, down to what the colleague has never told anyone.
L|the caretaker of a model village|the tiny figures have been moved overnight into a murder|find out which real house it happened in|Model Village/Figure/Hedge|One to Twenty-Four/Small Town, Smaller Body|The next morning there is a tiny caretaker.`,
  detective: `
.|a detective’s ghostwriter|the detective dies with the last chapter unwritten and the case unsolved|find an ending that is true|Manuscript/Last Chapter/Byline|The Ghostwriter’s Alibi/Chapter Thirteen|The publisher wants it by Friday, and the killer has read the draft.
L|a private eye who shares an office with another, and no clients|a husband and a wife each hire one of them|tail a colleague all over town|Keyhole/Trench Coat/Office Door|Mutual Surveillance/Your Tail or Mine|The only person either of them has caught doing anything is the other.
.|a police diver|the car pulled out of the lake is the diver’s own|find out who was driving it that night|Lake/Diver/License Plate|Cold Entry/The Bottom of It|It was reported stolen on a night there is no good story for.`,
  espionage: `
L|a spy’s elderly parent|a parcel meant for somebody else explodes in the garden|find the family’s only child before the professionals do|Parcel/Garden Gate/Passport|Mother’s Maiden Name/The Spy Who Never Calls|The family had always been told it was insurance, and the neighbors have begun to move like experts.
.|a sound engineer who bugs embassies|one of the microphones starts talking back|work out who else is in the wall|Microphone/Wall/Reel|Testing, One, Two/The Other Listener|The voice knows the next order before it is given.
.|a double who stands in for a minister|the real minister does not come back from lunch|go on being him until somebody notices|Double/Minister/Motorcade|The Understudy Minister/Two Chairs Away|The people who took him have not noticed either.`,
  revenge: `
.|a locksmith in mourning|the man who ordered the fire needs a safe opened|open it with him inside the room|Safe/Ash/Combination|The Last Combination/Left Three Times|What he wants out of it is proof that somebody else gave the order.
.|a retired stunt driver|the producer who buried the accident makes a film about it|take the wheel one last time|Stunt/Rollover/Brake Line|Do It for Real/No Second Take|The young driver in the other car has been told it is only a rehearsal.
.|a town doctor|the officer who razed the village is carried in with a fever|keep him alive until the trial|Fever/Trial/Officer|The Doctor’s Patience/The Patient in Bed Nine|Half the town has offered to sit with him tonight.`,
  superhero: `
L|a retired sidekick|the hero gets a much younger one|save the city without being credited|Sidekick/Cape/Spotlight|And Also Starring/The Other One in the Photo|The villain is the only person who still remembers the name.
.|an insurance adjuster for damaged cities|the numbers show that one hero is causing the disasters|file the claim|Claim/Crater/Policy|Policy Void/The Cost of Heroes|He can hear a heartbeat change from across town.
.|a boxer nobody can hurt|an old opponent turns up with the same gift and a cough|find the others before it spreads|Glove/Bruise/Round|Unbruised/The Last Clean Punch|The gift is real, and so is what comes after it.`,
  supernatural: `
.|a tour guide in a house that is not really haunted|one visitor stays behind after every tour|count the group again|Tour/Visitor/Velvet Rope|Please Stay With the Group/Gift Shop Closed|The visitor is in the oldest photograph on the wall, smiling at the guide.
L|a medium who makes it all up|the dead start turning up to complain|put right forty years of bad advice|Medium/Seance/Table|One Knock for Yes/Is There Anybody Here|They want it done by Sunday, and they have brought their lawyers.
.|the eldest in a family that never spends a night apart|a knock at the door is answered in the wrong voice|work out who came in|Knock/Porch Light/Spare Key|Who Let You In/Eight at the Table|It knows the family rules, and has asked to add one.`,
  space: `
.|the cook on a mining ship|the crew wakes two at a time instead of all together|find out who set the clocks|Galley/Sleeper/Airlock|Wake Me Last/Shift Change|Every pair has been told that the one before it went mad.
.|a teacher on the first school beyond Earth|the children begin to draw the same planet|find out who has been teaching at night|Classroom/Crayon/Orbit|What the Children Drew/Lesson Four|The planet is real, and it is getting closer.
.|a repair pilot with one seat to spare|two lifeboats answer the same signal|choose, and then live with the one who is saved|Lifeboat/Spare Seat/Signal|One Seat/Room for One More|The one left behind was telling the truth, and keeps talking.`,
  dystopia: `
.|a matchmaker for the state|the system pairs the matchmaker with a wanted man|marry him or turn him in|Match/Registry/Curfew|Ninety-Nine Percent/Approved for Love|He has seen the file, and says the numbers have been wrong for years.
.|a demolition worker in a city with one tree left|the order comes for the street it stands on|lose the paperwork for one more spring|Permit/Tree/Crane|The Last Green Street/Spring Is Not Scheduled|The tree has started to spread, under the concrete, toward the ministry.
.|a voice actor who reads the daily announcements|one morning the recording says something nobody recorded|find out who else has the voice|Announcement/Loudspeaker/Microphone|Good Morning, Citizens/The Second Voice|People have begun to do what it says.`,
  timetravel: `
L|the night manager of a hotel where one room is always 1962|a bride checks out of it in her dress|get her back before the ceremony|Room Key/Wedding Dress/Checkout|Late Checkout/Room 62|She likes it here, and the groom has just called the front desk.
.|a cold-case detective|an emergency call comes in from thirty years ago|keep the caller talking|Call/Switchboard/Case File|Please Stay on the Line/Thirty Years on Hold|Each thing the caller does changes a photograph on the office wall.
.|a night janitor at a laboratory|the same broken cup is in the bin every morning|find out which night keeps ending badly|Cup/Corridor/Mop Bucket|The Cup in the Bin/Again at Midnight|There are two sets of footprints in the wet floor, and both pairs of shoes are the janitor’s.`,
  fantasy: `
.|a tax collector for a tiny kingdom|a giant asks for a receipt|go up the mountain and find out what the king has been doing with the money|Giant/Receipt/Mountain|Received with Thanks/The Giant’s Share|The giant has kept his side of a bargain the king would like forgotten.
.|an innkeeper where three worlds meet|a guest leaves a door open|close it from the other side|Inn/Lantern/Third Door|Mind the Door/The Inn at Three Corners|Something has already come through, and has paid for a week in advance.
L|a retired dragon slayer with a fear of heights|the last dragon asks for help moving house|carry an egg across four kingdoms|Egg/Dragon/Hoard|Handle With Flame/This Side Up|Every hero in the country has heard there is a dragon on the road, and a reward.`,
  medieval: `
.|a hangman who wants to retire|the next name on the list is the queen’s|delay it until the king comes to his senses|Rope/Scaffold/Pardon|The Reluctant Hangman/Until the King Wakes|She has confessed, and has asked the hangman to believe it.
.|a bell founder|the abbey orders a bell that must never be rung|find out what it is meant to warn of|Bell/Abbey/Bronze|The Silent Bell/Cast in Winter|The last one is at the bottom of the lake, with the village that rang it.
L|a squire to the worst knight in the kingdom|the knight is accidentally challenged to a duel by a champion|win it from inside the same suit of armor|Duel/Squire/Gauntlet|Half a Knight/Visor Down|The champion has asked for a wrestling match to decide a tie.
G|a gravedigger in a plague year|one of the graves is empty every morning|sit up beside it for a single night|Grave/Plague/Spade|One Grave Too Many/The Spade and the Bell|The village has known since the first week, and has been paying somebody.`,
  western: `
.|an undertaker in a town of gunfighters|two rivals order their coffins on the same morning|measure them both and keep them talking|Coffin/Noon/Measure|Two Pine Boxes/A Long Time Till Noon|One of them is paying for the other’s.
.|a ferry owner with a shotgun|a posse and its prisoner arrive on opposite banks|decide who crosses first|Ferry/Posse/Crossing|High Water/Nobody Crosses Tonight|The river is rising, and the prisoner seems to know who is holding the rope.
L|a cattle drive’s terrible new cook|the cowhands vote the cook in as sheriff to save their stomachs|keep the peace in a town that has never had any|Skillet/Badge/Cattle|Beans and Order/The Sheriff of Burnt Coffee|The outlaws rather like the cooking.`,
  historical: `
.|a cartographer’s apprentice|the king wants a coastline that does not exist|draw it well enough to send a fleet|Coastline/Fleet/Compass|The Invented Shore/Here Be Nothing|A younger brother is on the first ship.
.|a nurse at the end of a great war|a soldier with no memory is claimed by three families|find out who he would rather be|Soldier/Three Letters/Armistice|The Man in Bed Twelve/Claimed|He remembers more than he has said, and is waiting to see who loves him best.
G|a midwife accused of witchcraft|the judge’s own child is about to be born|name a price, or help|Midwife/Trial/Cradle|The Judge’s Child/Salt and Linen|The judge has sent a carriage, and has not told the court.`,
  mythology: `
.|a potter who makes offerings for the temple|the clay figures start walking out at night|follow them to whoever is calling|Clay/Kiln/Temple|Feet of Clay/The Kiln God|They are building something, and there is a space in it shaped like the potter.
L|the messenger of the gods|a letter of complaint is addressed to all of them|get nine signatures before the world ends|Messenger/Sandal/Olive|Reply to All/Signed, Zeus|Nobody on the mountain has read anything since the flood.
.|a ruler turned into a river|a drought brings the whole family down to the banks|be recognized before the water is gone|River/Crown/Drought|What the River Wanted/The River Remembers|The heir has come to dam it.
G|a shepherd who sleeps in a ruined temple|the altar is wet again after a thousand years|find out who has started to pray there|Altar/Temple/Offering|The Altar at Dusk/Something Older|Whatever answers has been hungry for a very long time.`,
  war: `
.|a bomb disposal officer on a last week|the device is in the house the officer grew up in|sit down beside it and think|Fuse/Cellar/Blue Wire|The House on Canal Street/Last Week of April|Somebody has written a greeting inside the casing.
.|the cook of a submarine|the captain stops giving orders|feed forty men and keep a secret|Submarine/Galley/Periscope|Eggs at Ninety Fathoms/Forty for Dinner|The crew has begun to follow the cook, and an enemy ship has begun to follow them.
.|an army engineer at a river crossing|the order comes to blow a bridge with a brother on the far side|be the one who waits|Bridge/Detonator/Brother|Both Banks/The Second Bridge|Their mother is on the last train across.`,
  rebellion: `
.|an actor who plays the dictator|the dictator is shot on the night of the gala|go on with the speech|Actor/Balcony/Speech|The Part of a Lifetime/Stand-In for a Tyrant|Half the cabinet wants only what is written, and the crowd has gone very quiet.
.|a prison librarian|the same book comes back with a different page missing each week|work out what the pages spell|Library Card/Missing Page/Warden|Overdue/Page Ninety|The warden has asked to borrow it next.
L|the clock keeper of a village that runs half an hour behind|an official is sent to put it right|waste a year of the man’s time|Clock Tower/Official/Siesta|Half an Hour Behind/The Slow Revolution|He has started to like the extra half hour, and so has the next village.`,
  survival: `
.|a cleaner on an oil platform|the last helicopter leaves without doing a count|stay alive until somebody reads the list|Platform/Helicopter/Flare|Minus One/The Count|The platform was emptied for a reason, and it is due at dawn.
.|a schoolteacher on a snowbound bus|the driver goes for help and his coat comes back|keep nineteen children warm until morning|Bus/Snowdrift/Roll Call|Nineteen Children/The Coat|There are tracks around the bus, and they have been around it twice.
.|a mountain guide with a guilty secret|the client asks for the route that killed the last one|turn round before the ridge|Ridge/Guide Rope/Summit|The Same Route/Above the Ridge|The client is carrying the dead man’s ice axe.`,
  adventure: `
.|a forger of antique globes|one of the fakes leads an expedition to a real island|get there before they find out how|Globe/Island/Forgery|The Counterfeit Island/Made-Up Latitudes|The name on the harbor wall is the forger’s own.
L|a librarian who has never left town|a book is returned two hundred years late with a treasure marked in it|collect the fine|Overdue Book/Bookmark/Treasure|Fine and Punishment/Two Hundred Years Overdue|The borrower’s family would rather pay in bullets.
.|a stunt pilot with a broken altimeter|a dying explorer pays for one last landing|put the plane down where the map is blank|Landing Strip/Altimeter/Blank Map|Set Her Down/The Blank Part of the Map|Somebody has cleared a runway there, and lit it.`,
  exploration: `
.|a deep-sea pilot built for two|the second seat is taken by the man who sank the last one|go back down with him|Trench/Hatch/Ballast|Eleven Thousand Meters/The Second Seat|Something at the bottom has kept the lights on.
.|the interpreter for a lost expedition|the people who rescue them have been expecting somebody else|explain what the visitors are not|Expedition/Campfire/Interpreter|The Ones Who Came Instead/Not Who You Were Waiting For|The somebody else is two days behind.
.|a mapmaker on a planet with no nights|the shadows begin to point the wrong way|walk toward what is casting them|Shadow/Noon/Beacon|Long Shadows at Noon/The Country Without Night|The last mapmaker is standing in one of them.`,
  animals: `
L|a parrot rehomed for bad language|the new owner hears it repeat a murder confession|find out who used to own it|Parrot/Perch/Confession|Polly Saw It/Who’s a Guilty Boy|The parrot has been on television since, and somebody was watching.
.|a wolf tracker hired to clear a valley|the pack leads the tracker to a lost child|decide what to tell the ranchers|Wolf/Valley/Collar|What the Wolves Kept/The Tracker’s Lie|The child does not want to leave them.
L|a racing pigeon with no sense of direction|the owner bets the house on the longest race of the year|get home before he moves out|Pigeon/Loft/Long Way Home|As the Crow Flies, Roughly/Left at the Lighthouse|The bird has made friends in Portugal.
G|a shepherd on a small island|the flock stops going near one field|keep the dogs away from it until morning|Flock/Field/Shepherd|Nothing Grazes There/The North Field|In the morning there is one sheep too many.
G|a vet at a failing zoo|every animal turns to face the same empty cage|find out what the last owner kept there|Cage/Keeper/Zoo|The Empty Cage/They All Look East|The lock on it has been broken from the inside.`,
  disaster: `
.|a lift operator in the tallest building in the city|the power fails with the lift full and the roof on fire|talk eight strangers down the shaft|Shaft/Cable/Eighth Passenger|Floor Ninety-One/Going Down|One of the eight lit it.
G|a train dispatcher at the end of a shift|two freights are signed onto the same line|find eleven minutes that do not exist|Dispatcher/Signal Box/Freight|Eleven Minutes/Single Track|The town between them has one road out, and it crosses the rails.
.|a harbor pilot|a ship with no crew is drifting toward the refinery|get aboard it in the dark|Harbor/Anchor/Ghost Ship|No Answer from the Bridge/Drift|The engines are running, and somebody has locked the wheel.`,
  holiday: `
L|a turkey farmer who has become fond of one|the president’s office calls to say it has been chosen for a pardon|get it to the capital with an entire state hungry|Turkey/Pardon/Highway|The Pardon/Gobble and Go|The bird is carsick, and there is a rival turkey with a publicist.
L|an actor hired to be somebody’s grandchild for the weekend|the real one turns up|share a bunk bed and a grandmother|Grandchild/Bunk Bed/Gravy|Guest Towels/The Better Grandchild|She knew from the first hug, and has written it into the will.
.|a toll collector on the busiest night of the year|every driver pays for the one behind|find out who started it|Toll/Headlight/Exact Change|The Car Ahead/Exact Change Only|The first one paid for somebody who never came through.`,
  christmas: `
L|a department-store window dresser|one of the mannequins moves between midnight and morning|finish the display before the unveiling|Window/Mannequin/Snow Globe|Behind the Glass/Do Not Touch the Reindeer|It has better taste, and wants a credit.
.|a snowplow driver on the 24th|a hospital, a wedding and a prison all need the road at once|clear one and then the others|Snowplow/Road/Radio|One Road Open/The Long Night on Route 9|They all turn out to be waiting for the same passenger.
.|the last miner in a closed mine|the lights on the old pit tree come on by themselves|go down and see who is home|Pit/Lamp/Shift|The Christmas Shift/Lights in Number Four|The town counted everybody out, thirty years ago, and counted wrong.`,
  summer: `
L|a lemonade seller with a business plan|the town bans street trading for the sake of a royal visit|sell one glass to the queen|Lemonade/Parasol/Permit|Pulp Fiction Stand/By Royal Refreshment|The head of security is the older sister who ran the stand last year.
.|a beach photographer|the same stranger is in the background of forty summers|find out why nobody ever noticed|Photograph/Deck Chair/Stranger|Somebody in the Background/Wish You Weren’t Here|He has not aged, and he is closer to the camera every year.
.|a teenager who rows summer people to an island|one party of six comes back as five|row out again before the fog|Rowboat/Island/Sixth Oar|Five Came Back/The Sixth Passenger|All five insist there were never six.
G|a caretaker closing up a summer colony|lights come on in the houses already shut for the winter|check the last nine doors|Shutter/Ninth House/Season|After the Season/Nine Doors on Gull Lane|In every house the table has been laid, and the chairs are still warm.`,
  redemption: `
.|a tow-truck driver|the wreck on the hook is the car that ruined everything|find out where it has been for ten years|Tow Truck/Wreck/Hook|Towed Away/The Same Car Twice|The woman who has been driving it lost somebody that night too.
.|a fallen television preacher|one viewer writes every week as if nothing happened|deserve the letter|Pulpit/Letter/Collection Plate|Still Watching/A Congregation of One|She sent her savings, and has never asked for them back.
.|a bare-knuckle fighter who has given it up|a boy hurt in the last fight asks to be trained|teach him everything except how to hit|Fist/Apprentice/Bell|Open Hands/Teach Me to Stop|The boy has a date, a name and no intention of stopping.`,
  ambition: `
.|a chef with one star and no sleep|the inspector turns out to have been dead for a year|find out who has been eating at table six|Star/Table Six/Apron|Table for a Ghost/One Star|The reviews were kind, and somebody wants to be paid for them.
L|the second-best elevator salesman in the country|the best one retires and recommends somebody else|sell a lift to a man with one floor|Salesman/Elevator/Handshake|Going Up, Probably/Second Best|The somebody else is twelve, and is very good.
.|a ghostwriter for a famous novelist|the novelist wins the prize for the book they fought over|write the acceptance speech|Prize/Ghostwriter/Speech|With Thanks to No One/The Wrong Name on the Cover|There is a line in it the novelist has not read.`,
};
