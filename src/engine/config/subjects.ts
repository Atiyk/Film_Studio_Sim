/**
 * What documentaries are about. Everything here was made up for the game, and inside the game it really happened: there are subjects, records and people who were
 * there, and nobody in it is a character.
 *
 * One line is one film: who a portrait is of | what it is about | what it asks | what it is made from | an expert | somebody who was there | words for a title |
 * finished titles. New lines go at the end of a theme, because saved films point at them by number.
 */
export const SUBJECTS: Record<string, string> = {
  music: `
a session singer heard on ninety hit records|the studio singers who were never credited|who was paid, who was not, and who knew|the original session tapes|a music historian|a former recording engineer|Session/Backing Track/Credit|Uncredited Voices/Ninety Number Ones
the last builder of pipe organs in the valley|a craft that took a town three hundred years to learn|what is lost when nobody is left to teach it|workshop film shot over two winters|an organ scholar|a church organist|Organ/Pipe/Workshop|Three Hundred Years of Air/The Organ Builders
a radio host who played only local bands|the pirate station that ran from a fishing boat|how eleven volunteers kept it on the air|recordings listeners made at home|a broadcasting historian|the boat’s old engineer|Pirate Station/Frequency/Transmitter|Eleven on the Dial/Music from the Boat
a conductor who taught in prisons for thirty years|the orchestra formed inside Hallam Prison|what happened to its players after their release|concert film and letters home|a criminologist|a former first violin|Orchestra/Concert/Overture|The Hallam Orchestra/Second Violin, Cell Nine
a drummer who lost her hearing at forty|how she learned to play again through the floor|what it means to hear with the whole body|her own practice tapes|a hearing specialist|her oldest bandmate|Drum/Vibration/Silence|Through the Floor/Loud and Quiet
the founder of a festival that went bankrupt twice|the summer the gates were thrown open|where the money went|footage nobody had developed|an accountant who studied the books|a stagehand|Festival/Field/Headliner|Nobody Paid to Get In/Three Days in a Field`,
  political: `
a town clerk who counted votes for forty-four years|an election settled by three ballots|whether all of them were counted|the county’s own boxes of records|an election lawyer|a poll worker|Ballot/Recount/Count|Three Votes/Counting Dunmore County
a mayor elected at nineteen|her single term in a city of half a million|how much one person could change in four years|council tapes and her own diaries|a political scientist|a former opponent on the council|Mayor/Term/Council|The Youngest Mayor/Four Years at City Hall
a speechwriter who worked for both parties|the speech that was never given|who decided to put it away, and why|nine drafts kept in a garage|a historian of the presidency|a former press secretary|Draft/Speech/Podium|The Ninth Draft/Words Not Spoken
a tenant who organized a rent strike from her kitchen|the eighteen-month strike at Calder Court|how four hundred families held together|home movies and court papers|a housing researcher|a neighbor who crossed the line|Rent Strike/Landlord/Kitchen Table|Calder Court/Nobody Pays in May
a diplomat who kept every dinner menu|a treaty that was settled over six weeks of dinners|what was agreed that was never written down|the diplomat’s private papers|a treaty scholar|an interpreter from the talks|Treaty/Table/Communique|The Seating Chart/Six Weeks in Geneva Street
a whistleblower who still lives in the same town|the water report that was buried for nine years|who read it first and said nothing|the report, and the letters attached to it|a public health investigator|a retired plant manager|Report/Water Tower/Signature|Nine Years in a Drawer/The Water Report`,
  sports: `
a marathon runner who started at seventy-one|her fourth race in a single year|what a body can be taught late in life|race film and her training notes|a sports doctor|the runner who finished behind her|Marathon/Starting Line/Mile|Seventy-One and Counting/The Long Way Round
the last coach of a mill town’s football club|the season before the mill and the club both closed|what a team is for when it cannot win|local television tapes|a labor historian|the club’s final captain|Season/Mill/Home Game|Last Season at Delmar/The Mill Team
a goalkeeper banned for a match he says he did not throw|the night the lights went out at the Coronet Ground|who stood to gain from the result|betting records released last year|a match-fixing investigator|a former linesman|Match/Floodlight/Goalkeeper|Lights Out at the Coronet/The Ninetieth Minute
a climber who fixed ropes for other people’s records|the porters and guides of the Harran Wall|whose names are left off the plaques|expedition film and payroll books|a mountaineering historian|a guide’s eldest son|Rope/Summit/Wall|The People Who Carried It/Below the Summit
a shortstop from a league nobody reported|seven seasons of professional baseball, hidden in plain sight|why the newspapers never came|scorebooks and a shoebox of photographs|a sports archivist|a third base coach|Scorebook/League/Diamond|Seven Seasons/Not in the Box Score
a swimming teacher in a town without a pool|how a flooded quarry became a school|what the town gave up to build a real one|Super 8 film shot by parents|an engineer|one of the first pupils|Quarry/Pool/Lane|Learning to Float/Deep End`,
  historical: `
a baker whose family kept a ledger for two centuries|one street through two hundred years of war and weather|how ordinary people paid for bread in bad years|the ledgers themselves|an economic historian|the baker’s granddaughter|Ledger/Loaf/Street|The Price of Bread/Two Hundred Years on Baker Street
the keeper of an archive that burned|the fire at the Ostrava Record Office|what was saved, and who chose|photographs taken that night|a paper conservator|a firefighter who was there|Archive/Fire/Shelf|What We Carried Out/The Burned Shelves
a seamstress who found a map sewn into a coat|the escape line that ran through eleven farmhouses|how it stayed secret for sixty years|the coat, and the letters inside it|a wartime historian|a farmer’s son|Coat/Farmhouse/Stitch|Eleven Farmhouses/The Lining
a diver who spent thirty years on one wreck|the sinking of the passenger ship Aldersey|why half of the lifeboats were never lowered|sonar surveys and survivors’ statements|a naval architect|a descendant of the ship’s cook|Lifeboat/Wreck/Manifest|The Aldersey/Half the Boats
a teacher who recorded the last speakers of a language|nine people who can still hold the conversation|what goes with a language when it goes|four hundred hours of recordings|a linguist|one of the nine|Word/Dictionary/Conversation|Nine Speakers/A Word for Snow on Water
the restorer of a painted ceiling|the painter whose name was scraped off it|who he was and whom he offended|X-rays and three centuries of bills|an art historian|a fellow restorer|Ceiling/Signature/Plaster|Under the Plaster/The Scraped Name`,
  animals: `
a vet who works alone across nine islands|one winter of calls by boat and by plane|how long one person can go on doing it|a year of filming on the islands|a marine biologist|a crofter with forty sheep|Island/Winter/Call-Out|Nine Islands/The Island Vet
a beekeeper who moves four hundred hives by night|the long drive that feeds half the country|what happens if the bees do not come back|film from inside the hives|an entomologist|an almond farmer|Hive/Queen/Night Drive|Four Hundred Hives/The Bees Go North
a retired poacher who now guards the herd|the elephants of the Mbali corridor|whether old enemies can share one river|camera traps left out for three years|a conservation scientist|a former partner from the hunting years|Herd/River/Corridor|The Guard/Across the Mbali
a falconer hired to keep an airport safe|the birds that live between the runways|who was there first|runway cameras and nest recordings|an ornithologist|a control tower supervisor|Falcon/Runway/Nest|Cleared for Landing/Between the Runways
the last mule driver on a mountain route|eleven animals, one path and a new road|what the road will take and what it will bring|a summer on the trail|a rural economist|a village shopkeeper|Mule/Path/Pass|The Last Mule Train/Eleven Mules
a fisherman who counts eels|a migration nobody has ever seen from end to end|where they go, and why fewer return|tags, traps and sixty years of notebooks|a freshwater biologist|the fisherman’s daughter|Eel/River/Notebook|The Eel Counter/Where the River Goes`,
  exploration: `
a pilot who mapped the ice by hand|the survey flights of the Kelvin Basin|what the first maps left out|flight film and handwritten charts|a glaciologist|the plane’s old mechanic|Chart/Ice/Survey|White on the Map/The Kelvin Flights
a caver who has spent four hundred nights underground|the search for a way through the Marrow System|why the last mile has beaten everybody|helmet cameras and survey notes|a geologist|a member of the rescue team|Cave/Passage/Last Mile|Four Hundred Nights/The Way Through
a cook on nine polar expeditions|what happens to a crew when the sun does not come up|who holds them together|a winter’s worth of kitchen diaries|a psychologist who studies isolation|a former base commander|Winter/Base/Galley|The Polar Cook/Dark Until August
a ship’s engineer on a vessel that maps the seabed|a mountain range nobody knew was there|how much of the planet is still unseen|live sonar and film from five miles down|an oceanographer|a deckhand on a first voyage|Seabed/Sonar/Ridge|Five Miles Down/Mountains Nobody Saw
the grandson of a guide the history books left out|an expedition remembered under the wrong name|who found the way, and who signed for it|oral history and the expedition’s own log|a historian of empire|an elder of the guide’s village|Guide/Expedition/Log|The Man in the Photograph/Who Led the Way
an engineer who built a probe in a school gym|a small spacecraft that is still sending|what it has seen since everybody stopped listening|forty years of signals|an astronomer|a member of the original class|Probe/Signal/Orbit|Still Sending/Built in the Gym`,
  crime: `
a detective who never closed one file|the disappearance of the Larkin payroll|who opened the safe from the inside|police photographs and the file itself|a forensic accountant|a bank clerk on duty that day|Payroll/Safe/File|The Larkin Payroll/Opened from the Inside
a man released after twenty-six years|a conviction that rested on one witness|what the witness really saw|trial transcripts and new interviews|a defense attorney|a member of the jury|Witness/Verdict/Case|Twenty-Six Years/One Witness
a forger who fooled four museums|the paintings that are still on the wall|why the museums would rather not know|the forger’s own account, on camera|a pigment chemist|a retired curator|Forgery/Canvas/Museum|Still on the Wall/After the Master
a customs officer who followed one container|a shipment that changed owners nineteen times|who was left holding it|shipping records from six countries|a trade investigator|a crane operator|Container/Cargo/Manifest|Nineteen Owners/Box 4471
a journalist who was sued into silence|the company that sold houses it did not own|how nine hundred families signed|contracts, recordings and bank statements|a fraud examiner|a former salesman|Contract/House/Signature|Sign Here/Nine Hundred Houses
the sister of a woman who was never identified as missing|a case closed in a single afternoon|what was not looked for|letters the department never answered|a cold-case researcher|a retired desk sergeant|Case/Afternoon/Letter|Closed by Five/Nobody Filed a Report`,
  medical: `
a midwife who has delivered four thousand babies|a night service for a city that never built a ward|who pays when care is given for free|two hundred nights on call|a public health doctor|one of the first babies|Night Call/Ward/Midwife|Four Thousand/The Night Service
a surgeon who kept a record of every mistake|the notebook that changed a hospital|why it took twenty years to publish|the notebook, page by page|a patient safety researcher|a former head nurse|Notebook/Mistake/Operating Room|Every Mistake/The Surgeon’s Notebook
a patient in the first trial of a new drug|the thirty-one people who agreed to go first|what they were told, and what they were not|trial records and family film|a medical ethicist|one of the trial’s nurses|Trial/Dose/Volunteer|The First Thirty-One/Informed Consent
a doctor who reopened a shut hospital with volunteers|the winter the Brennan Clinic had no heat|how long goodwill can run a ward|film from inside the clinic|a hospital administrator|a volunteer driver|Clinic/Winter/Volunteer|The Brennan Clinic/Open All Winter
a man who woke after eleven years|a family that had learned to live without him|who they all are to each other now|home video from before and after|a neurologist|his younger brother|Morning/Brother/Eleven Years|Awake/The Eleventh Morning
a researcher who followed one outbreak to one well|the summer fever of Harrow Flats|why the warnings were ignored|maps drawn door to door|an epidemiologist|a neighbor who kept a diary|Well/Fever/Map|The Well at Harrow Flats/Door to Door`,
  war: `
a radio operator who kept a copy of every message|the last nine days of the siege of Karsk|what headquarters knew and when|the messages, read aloud|a military historian|a civilian who sheltered below the city|Message/Siege/Radio|Nine Days in Karsk/Every Message
a photographer who never published one picture|a single roll of film from the Winter Line|who is in the picture, and why it was held back|the negatives|a photo editor|a soldier from the same unit|Negative/Roll of Film/Picture|Frame Nineteen/The Winter Line, Unseen
a nurse who wrote to the families of the dead|eleven hundred letters and the answers that came back|what people need to be told|the letters themselves|an archivist|a daughter who got one|Letter/Reply/Family|Eleven Hundred Letters/Dear Mrs. Aldous
a deminer who works the fields behind his own house|a war that ended thirty years ago and is still in the ground|how long a valley takes to be safe|a year with the clearing team|an explosives engineer|a farmer waiting for one field|Field/Mine/Harvest|Thirty Years in the Ground/The Cleared Field
a pilot who became friends with the man he shot down|one afternoon over the Strait of Ayr|how the two of them remember it|gun-camera film from both planes|an air force historian|a ground crew chief|Strait/Afternoon/Wingman|The Other Pilot/One Afternoon over Ayr
the keeper of a cemetery for soldiers with no names|the effort to give back two hundred of them|what a name is worth to people who never met them|records, rings and DNA|a forensic anthropologist|a great-niece|Name/Cemetery/Ring|Known Unto Us/Two Hundred Names`,
  ambition: `
an inventor with four hundred patents and no money|the machine that everybody uses and nobody credits|who bought it, and for how little|the workshop notebooks|a patent lawyer|a former business partner|Patent/Machine/Workshop|Four Hundred Patents/The Man Who Made It
the designer of a tower that was never finished|the forty-story frame over Port Ames|why the money stopped at floor twenty-two|site film and bank letters|a structural engineer|a steelworker on the crew|Tower/Floor/Crane|Floor Twenty-Two/The Unfinished Tower
a chess teacher at a school with no books|five students and one national title|what winning asked of each of them|two years of matches|a grandmaster|the school’s principal|Opening/Title/Chessboard|Five from Dunmore/The Opening
a chef who gave her stars back|the year she cooked for twenty people a night|what she wanted instead|film from a working kitchen|a restaurant critic|a sous-chef|Kitchen/Star/Table|Returning the Stars/Twenty Covers
a founder of an airline with one plane|nineteen months of flying into small towns|whether it was ever going to work|cockpit film and unpaid bills|an aviation analyst|the airline’s only mechanic|Airline/Runway/Ticket|One Plane/Nineteen Months in the Air
a dancer who auditioned for the same company nine times|the ninth audition|what happens after the answer|rehearsal film from four cities|a company director|a rival who got in|Audition/Company/Ninth Time|The Ninth Time/Thank You, Next`,
  dance: `
a ballroom champion who taught the blind|a dance class that has met every Tuesday for fifty years|what the students hear in the floor|film of the class from every decade|a movement scientist|the class’s first student|Tuesday/Ballroom/Floor|Every Tuesday/Fifty Years of Tuesdays
the last member of a banned folk troupe|a dance that was illegal for twenty-six years|how it was passed on without music|police files and a wedding film|a folklorist|a neighbor who kept watch|Troupe/Wedding/Step|The Forbidden Step/Without Music
a choreographer recovering from a stroke|a new piece made one arm at a time|what the body keeps|a year of rehearsals|a physical therapist|her lead dancer|Rehearsal/Left Hand/Piece|One Arm at a Time/The Left Side
a breakdancer who became a judge at sixty|the crew that started in a laundromat|who got rich and who did not|tapes swapped by mail|a hip-hop historian|the laundromat’s owner|Crew/Laundromat/Battle|Spin Cycle Kings/The Laundromat Crew
a pointe shoe maker with forty dancers on her books|a shoe that lasts a single night|what it costs the people who wear it|a season in the workshop|an orthopedic surgeon|a retired principal dancer|Shoe/Ribbon/Stitch|One Night Only, Size Six/The Shoemaker’s Season
the caller at a mountain square dance|a hall that two rival families built together|why they still will not speak off the floor|home movies since the fifties|a local historian|the fiddle player|Caller/Hall/Partner|Swing Your Neighbor/The Dance Hall at Burl Creek`,
  survival: `
the only survivor of the Halden avalanche|seventeen hours under the snow|what kept one person breathing|rescue radio and phone messages|an avalanche researcher|the dog handler who found him|Avalanche/Seventeenth Hour/Rescue|Seventeen Hours/Under Halden
a sailor who drifted for a hundred and four days|a small boat, two hooks and a tarpaulin|how he counted time|the log he kept on the sail|a survival instructor|the captain who picked him up|Raft/Log/Hundredth Day|One Hundred and Four Days/The Sail Log
one of four students lost in a desert they had been told was a road|nine days on the Carrow Flats|which decisions saved them|their own phone videos|a search coordinator|a pilot who flew over twice|Desert/Ninth Day/Road|The Road That Wasn’t/Nine Days on the Flats
a miner trapped with six others|the collapse at Number Five|what was said down there|messages sent up the borehole|a mine safety inspector|the wife of another miner|Mine/Borehole/Seven Men|Number Five/Seven Men Below
a mother who walked her children out of a flood|the night the Orrin levee failed|why nobody had been warned|home video and emergency calls|a flood engineer|a neighbor with a boat|Levee/Flood/Rooftop|The Orrin Levee/Up to the Roof
a fire lookout who stayed|the eleven-day fire on Tanner Ridge|when to leave, and who decides|tower cameras and radio traffic|a fire scientist|a homeowner who came back|Fire/Lookout/Ridge|Eleven Days on Tanner Ridge/The Lookout`,
  romance: `
a woman who answered a personal ad in 1971|four couples who met through the same newspaper column|whether any of it was luck|the original ads and fifty years of photographs|a sociologist|the column’s last editor|Personal Ad/Column/Couple|Must Like Dogs and Trains/Box Number 19
a registrar who has married nine thousand couples|a single year at a city marriage office|what people say in the last minute before|twelve months of filming in one room|a family historian|a couple who came back twice|Registrar/Marriage Office/Vow|Nine Thousand Weddings/Next Couple, Please`,
  friendship: `
a man who swapped houses with a stranger in 1984|a friendship kept up across a closed border|what each of them never told the other|letters with lines blacked out|a postal historian|a daughter who carried the letters|Border/Letter/House Swap|Across the Line/Your House, My House
the oldest member of a card game that began in the army|a game that has run for sixty-one years|who still turns up, and who they keep a chair for|film of the last fifty games|a social psychologist|the newest player|Card Game/Empty Chair/Thursday|Thursday Cards/Six Chairs`,
  family: `
a foster mother to a hundred and twelve children|the house on Maple Street that never locked its door|where they all went, and who came home|height marks on a kitchen door|a social worker|one of the first children|Kitchen Door/House/Foster Home|One Hundred and Twelve/The Open House
a man who found four sisters at the age of fifty|an adoption agency that kept two sets of books|who arranged it|the agency’s own index cards|a genealogist|a former secretary|Sister/Index Card/Adoption|Four Sisters/Two Sets of Books`,
  comingofage: `
a girl filmed once a year from six to eighteen|twelve summers in a town that is getting smaller|when she decided to go|one day of film from every year|a child psychologist|her best friend|Summer/Twelfth Year/Town|Twelve Summers/Once a Year, in June
the class president of a school with nine pupils|the last graduating class of Dunmore Flats|what a town is without a school|a full year in the building|an education researcher|the school’s only teacher|Class/Graduation/Schoolhouse|Class of Nine/Last Bell at Dunmore Flats`,
  marriage: `
a woman who has married the same man four times|four weddings and the years between|why they keep coming back|all four wedding videos|a marriage counselor|their eldest son|Wedding/Divorce/Fourth Time|Four Weddings, One Couple/Till Next Time
a matchmaker with a notebook of six hundred names|arranged marriages in one neighborhood over forty years|what makes two strangers stay|the notebook, and the couples in it|an anthropologist|a groom who said no|Matchmaker/Notebook/Introduction|Six Hundred Names/The Introduction`,
  workplace: `
a night cleaner who unionized an office tower|the strike that started on the thirty-first floor|what it won and what it cost|security film and meeting notes|a labor lawyer|a building manager|Strike/Night Shift/Tower|The Thirty-First Floor/After Hours
the last switchboard operator in the state|the day the exchange went silent|what the operators had heard|recorded calls and staff film|a telephone historian|a former supervisor|Switchboard/Exchange/Operator|Number, Please/The Last Operator`,
  school: `
a principal who slept in his own school for a year|the school the district had decided to close|how the numbers were turned around|classroom film from the whole year|an education economist|a student who had left|Principal/Attendance/School Year|The Principal Sleeps Here/One Hundred and Eighty Days
a teacher whose lessons were banned|a parents’ vote that split a small town|who had read the books|meeting recordings from both sides|a constitutional lawyer|a parent who changed sides|Lesson/School Board/Book List|The Reading List/Item Nine on the Agenda`,
  legal: `
a public defender on her last hundred cases|one courtroom over a single year|what justice looks like at eleven minutes a case|court recordings and hallway interviews|a legal scholar|a retired judge|Docket/Defender/Courtroom|Eleven Minutes/The Last Hundred Cases
a juror who wrote a letter of apology|a verdict that twelve people still argue about|what happened in the jury room|new interviews with nine of the twelve|a trial consultant|the court’s bailiff|Juror/Verdict/Apology|Nine of Twelve/The Juror’s Letter`,
  mob: `
an accountant who testified against his own family|the trial that broke the Corsair Street ring|what protection really meant|wiretaps played in court|a federal prosecutor|a restaurant owner who paid every week|Wiretap/Ring/Testimony|Corsair Street/The Accountant
a priest who buried both sides|eleven funerals in one parish|why nobody would say what everybody knew|parish records and police film|a crime reporter|a florist|Funeral/Parish/Silence|Eleven Funerals/Both Sides of the Aisle`,
  heist: `
a vault designer who could not explain the open door|the weekend robbery at Port Lucerne|how they got in without breaking anything|alarm records and the thieves’ own tools|a security engineer|a guard who was on duty|Vault/Weekend/Alarm|Nothing Was Broken/The Lucerne Weekend
a thief who returned what he took|forty stolen violins and where they turned up|why he kept them in tune|auction records and a prison interview|an instrument dealer|a violinist who got hers back|Violin/Auction/Thief|Forty Violins/Kept in Tune`,
  mystery: `
an amateur who has spent thirty years on one cipher|the Ravensea letters, mailed to strangers since 1958|who is still sending them|every known letter, side by side|a cryptographer|a postal inspector|Cipher/Letter/Postmark|The Ravensea Letters/Return to Sender, 1958
a lighthouse keeper’s daughter|three keepers who left a table set for dinner|what can and cannot be known about that night|the station log and weather records|a maritime historian|the son of the relief boat’s captain|Lighthouse/Table/Log|Dinner for Three/The Relief Boat`,
  detective: `
a retired detective with one question left|a case solved twice, with two different culprits|which confession was true|both taped confessions|a forensic psychologist|the second suspect’s brother|Confession/Culprit/Second Case|Solved Twice/Two Confessions
a volunteer who puts names to unclaimed bones|a hobby that has closed fourteen cases|what families want to hear|case files and kitchen-table interviews|a forensic artist|a sheriff who doubted it|Case File/Sketch/Volunteer|Fourteen Names/The Kitchen Table Detective`,
  espionage: `
a typist who was a spy for both sides|the ministry office where every second desk was a plant|who knew about whom|files opened last year|an intelligence historian|a former case officer|Typist/Ministry/Double Agent|Every Second Desk/The Typist
a tunneler who listened to a city for eleven months|a listening post that was found before it was switched on|who gave it away|recordings made in the tunnel|a signals expert|a guard from the other side|Tunnel/Tape/Listening Post|Eleven Months Below/The Listening Post`,
  revenge: `
a man who spent twenty years looking for his brother’s killer|what he did on the day he found him|whether it is possible to stop|his own recordings of the search|a restorative justice worker|the other man’s wife|Brother/Search/Twentieth Year|The Day I Found Him/Twenty Years Looking
the daughter of a factory owner who burned his own town|a fire, a lawsuit and a long memory|what the town did when he came back|insurance papers and church records|a fire investigator|a former foreman|Fire/Lawsuit/Factory|He Came Back in Spring/The Town He Burned`,
  superhero: `
a man who has patrolled the same street in a cape since 1989|the volunteers who dress up to keep a neighborhood safe|whether it helps|patrol film and police call records|a criminologist|a police captain|Cape/Patrol/Night Street|Cape on Fourth Street/Nobody Asked Him To
an artist who drew a famous hero and signed it away|the contract that built an industry|who was paid|original pages and court testimony|a comics historian|a former editor|Contract/Page/Ink|Drawn and Signed Away/The Ink Man`,
  supernatural: `
a medium who admitted how it was done|the séance business at its height|why people came back after the truth was out|stage props and client letters|a professional skeptic|a client who still believes|Séance/Table/Client|Knock Twice/The Honest Medium
the owner of a house with a famous ghost|a haunting that saved a town from going broke|who started the story|visitor books since 1932|a folklorist|a former tour guide|Haunting/House/Visitor Book|Room Nine, Seasonal Rates/The Town That Kept Its Ghost`,
  space: `
a flight controller on the night the signal dropped|the forty-one minutes before the crew was heard again|what was decided on the ground|the original loop recordings|an aerospace engineer|a member of the crew|Signal/Capsule/Control Room|Forty-One Minutes/Loss of Signal
a seamstress who sewed suits for the moon program|the women who stitched what machines could not|what one missed stitch would have meant|factory film and inspection cards|a museum curator|a floor supervisor|Suit/Stitch/Moon|Sewn by Hand/Twenty-One Layers`,
  dystopia: `
a clerk who kept a list of banned words|the office that corrected a country’s newspapers|who did the correcting|proof pages with the cuts marked|a media historian|an editor who refused|Banned Word/Office/Proof|The Correction Office/Words Removed
a resident of a town where every street had a camera|ten years of being watched, and what was seen|who was looking|footage released by court order|a privacy lawyer|a former operator|Camera/Street/Monitor|Ten Years on Camera/Who Was Watching`,
  timetravel: `
a physicist who threw a party for people from the future|the serious science of a question everybody laughs at|what the equations do and do not allow|lecture film and an unopened guest book|a philosopher of science|the only guest|Party/Equation/Guest Book|Nobody Came/The Time Lectures
a keeper of time capsules|a town that forgot where it buried its own|what people thought we would need to know|the contents, one by one|an archivist|a child who signed the note|Time Capsule/Note/Anniversary|Do Not Open Until Now/Buried by Us`,
  fantasy: `
a carver who has spent forty years on one wooden castle|a handmade kingdom in a garage|who will look after it next|forty years of photographs|a folk art curator|his next-door neighbor|Castle/Garage/Kingdom|The Kingdom in the Garage/Forty Years of Towers
the inventor of a language with two thousand speakers|people who fell in love in words that were made up|when something invented becomes real|recordings from thirty meetings|a linguist|a child raised in it|Language/Dictionary/Speaker|Two Thousand Speakers/Made-Up Words`,
  medieval: `
a mason building a castle with old tools only|a twenty-five-year job with no machines|what the builders knew that we forgot|film from every stage of the walls|an archaeologist|an apprentice who stayed|Castle/Stone/Tower|Twenty-Five Years of Stone/By Hand
the last bell founder in the county|a church that had been silent for a century|how you cast a note|the foundry’s own recipe book|a metallurgist|a parish volunteer|Bell/Foundry/Note|Casting a Note/The Bell Founder`,
  western: `
a rancher whose family has held one valley for six generations|a drought, a pipeline and a vote|whose water it is|a year on the ranch|a water lawyer|a neighbor who sold|Ranch/Water/Valley|Six Generations/The Water Vote
a rodeo clown with nineteen broken bones|the people who stand between the bull and the rider|why they do it|arena film and hospital records|a sports surgeon|a rider he saved|Rodeo/Bull/Barrel|Nineteen Bones/The Man in the Barrel`,
  mythology: `
a villager who has played the same god for fifty years|a mountain festival older than its own church|what the masks mean to the people under them|three festivals filmed ten years apart|a scholar of religion|the next in line for the mask|Mask/Festival/God|Fifty Years a God/Under the Mask
an islander who tells a flood story that turned out to be true|a legend, a seabed survey and a drowned village|how far back a memory can go|sonar maps and recorded storytellers|a marine archaeologist|a fisherman|Flood/Legend/Village|The Drowned Village/It Was Always Down There`,
  rebellion: `
a student who stood in front of the trucks|the nine-day occupation of Dawn Square|who gave the order to clear it|film smuggled out in bread|a human rights lawyer|a soldier who put down his rifle|Square/Ninth Day/Order|Dawn Square/Film in the Bread
a printer who ran a newspaper from a cellar|the underground press of an occupied city|how it reached nine thousand doors|every surviving issue|a newspaper historian|a boy who delivered it|Press/Cellar/Front Page|The Cellar Press/Nine Thousand Doors`,
  adventure: `
a woman who rowed an ocean at sixty-three|a hundred and thirty days with one oar to spare|what she was rowing away from|cameras fixed to the boat|a marine weather forecaster|the daughter who tracked her|Ocean/Oar/Crossing|One Spare Oar/The Long Row
the driver of a mail truck across a desert|a road that moves with the wind|how the mail gets there anyway|six crossings on film|a geographer|a teacher at the far end|Mail Truck/Desert/Crossing|The Road Moves/Desert Mail`,
  disaster: `
a dispatcher who stayed at the switchboard|the day the Redwater dam gave way|who had been told|emergency calls and engineers’ memos|a dam engineer|a shopkeeper downstream|Dam/Warning/Switchboard|Redwater/The Memo of May Ninth
a pilot who landed without engines|the nineteen minutes of Flight 212|what the crew did, second by second|cockpit tape and passengers’ photographs|an accident investigator|a passenger in row nine|Engine/Flight/Landing|Nineteen Minutes/Row Nine`,
  holiday: `
a cook who feeds six hundred strangers every November|a town that sets one table down its main street|how it started, and who pays|three years of dinners|a food historian|the guest who came first|Table/Main Street/Dinner|Six Hundred Places/The Long Table
a parade balloon pilot|ten months of work for three hours in the air|what happens when it rains|workshop film and weather radio|a parade historian|a rope handler on his first year|Parade/Balloon/Rope|Three Hours in November/Hold the Rope`,
  christmas: `
a postal worker who answers letters to Santa|a hundred thousand letters and a room of volunteers|what children ask for when nobody is checking|the letters themselves|a child psychologist|a woman whose letter was answered|Letter/Mail Room/Volunteer|Care of the North Pole/A Hundred Thousand Letters
a tree farmer in a year with no snow|eleven months of work for four weeks of sales|whether the farm will see another winter|a full year on the hill|a climate scientist|a family who come every year|Tree Farm/Snow/Winter|The Christmas Farm/Eleven Months to December`,
  summer: `
a lifeguard on the same beach for fifty summers|one stretch of sand and everybody who grew up on it|what has changed, and what the sea has taken|home movies lent by three hundred families|a coastal scientist|a woman he pulled out in 1974|Beach/Lifeguard/Tide|Fifty Summers/The Same Sand
the director of a camp for children who have lost a parent|eight days in August|what they can say there and nowhere else|a single session, filmed by the campers|a grief counselor|a camper who came back to work there|Camp/August/Campfire|Eight Days in August/Camp Winnetoba`,
  redemption: `
a robber who became the bank’s head of security|a job offer that divided a boardroom|whether people change, and who gets to say|bank film from both halves of his life|a parole specialist|the teller he once threatened|Bank/Second Chance/Job Offer|Hired by the Bank/The Other Side of the Counter
a doctor who lost her license and went back to study|the patient who spoke up for her|what it takes to be trusted again|hearing recordings and ward film|a medical ethicist|the patient’s husband|License/Hearing/Patient|Starting Over at Forty-Eight/The Hearing`,
};
