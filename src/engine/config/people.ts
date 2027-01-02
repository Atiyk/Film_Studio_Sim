/**
 * The second person in each story in `stories.ts`, written for the game like the rest of it.
 *
 * One line for each idea there, in the same order: who can play them | the words the story uses for them | anything more to say about them. The letters are the
 * kinds of part that suit them, best first (see `PART` below), and `m` or `f` in front is for stories that have already said he or she. A dash is a story with nobody in
 * particular opposite the lead. When somebody in the film has one of those parts, they are that person: the cast list says so, and if the premise speaks
 * of them it uses their name. New lines go at the end of a theme, with the ideas.
 */
export const PART = { L: 'love', R: 'rival', A: 'antagonist', C: 'coprotagonist', B: 'bestfriend', F: 'family', M: 'mentor', W: 'wildcard', K: 'comic', N: 'confidant', U: 'authority', O: 'foil', S: 'sidekick' } as const;
export const PEOPLE: Record<string, string> = {
  romance: `
fLCW|bride|who is still ordering flowers
LC|stranger|who answers every letter
LC|customer|who leaves notes in the baskets
LCW|passenger|who will not say where to
LC|delegate|who started it
LCW|stranger|who keeps mending the watch
LCW|director|who falls for the subtitles
LCW|passenger|who never gets off`,
  friendship: `
BC|friend|with a one-way ticket
BCWN|old friend|whose secret it is
CBWL|lodger|with eleven suitcases
CFWL|teenager|sentenced to the weeding
CRWB|old partner|who knows how to cheat
CB|partner|of twenty years
BCKR|teammate|who swears somebody else had the ticket
BCA|friend|who confessed
BCWL|friend|who came back first
BCLF|friend|who writes at night`,
  family: `
FRC|sibling|who would rather lose the house
mFMW|old man|who has come for help
fFCW|sister|with twins and no plans to go
FL|relative|who expects a mansion
FC|eldest child|who will not say what happened
mFM|father|who is selling the house
FCK|cousin|who ate the same lunch
mFCA|younger brother|with another name
FNCW|youngest child|who sets the table
NFWL|neighbor|who stopped the clocks`,
  comingofage: `
LBCW|somebody|worth staying for
NBFU|neighbor|whose name is in the story
RBL|friend|who made the dare
WMLC|voice|on the radio
AUM|owner|who has sold the seats
MAWR|member|with a fortune on one shot
FAMU|relative|who remembers the car
MUAW|examiner|who offers a real test`,
  marriage: `
LC|other half|on the far side of the bed
LRCB|client|who lives next door
LCW|client|who wants the divorce undone
LCF|spouse|who read all the letters
RWFA|first spouse|who has accepted the invitation
mLCFA|husband|who said he hated flowers
LFRA|other half|who should have been at home
LRC|rival planner|who used to be half of the couple`,
  workplace: `
RAWU|colleague|who wants the mistake kept
BCNW|day-shift manager|who has stopped turning up
CLWF|caller|who means it
RAUC|engineer|who built the robots
NWAC|colleague|who signs the checks
CLRB|colleague|from the other side of the wall
ANUL|partner|who owns the firm
CLWK|employee|who resigns every Monday`,
  school: `
CFWB|student|who worked it out first
RBCW|student|who started the joke
CBFM|student|who noticed
CKWB|student|who filled in the form
BCR|friend|who broke the honor code
CRWK|student|who bet on the instructor staying
NUWC|matron|who counts the children
RLCO|other speaker|who has always argued the other side
NUWA|matron|who locks the chapel`,
  sports: `
RCBL|old teammate|who dropped the baton
CFWB|captain|who still wants to win
RAC|other fighter|who hits just as hard
fFCR|daughter|who keeps breaking the records
CWFL|pitcher|who will not give a name
RCAW|player|the call cost
mKWNM|priest|who keeps goal
RAC|star|who was supposed to win`,
  music: `
mARM|man|who took the credit
CLKB|singer|who can read music
WLNC|player|behind the wall
mRCFA|elder brother|who sets the wrong tempo
MLCW|owner|who gave up playing
AURL|lawyer|for the soap company
mLWRK|rock star|in the third row
fRCAL|soprano|who stops mid-aria`,
  dance: `
LCR|dancer|who walked out
RCAL|dancer|who should have had the part
AUKR|manager|with the forklift
CLBF|new dancer|who answers in movement
fCLFK|bride|who cannot stop crying
RCLA|old partner|under a new name
LCWK|client|who will only go out to dance
BRCA|old friend|who sold the routine`,
  medical: `
LWCR|patient|with three names
NFCL|patient|who has stopped drinking the water
CFWL|parent|who has started sharing the food
BNAM|old friend|whose signature it is
WNCM|patient|who stayed awake
LFWC|patient|two doors down
WCMF|patient|who knows the plane
RULC|surgeon|who wants a different clown`,
  legal: `
CWLF|client|who will not say who
RCAO|juror|who wants to go home
RAUN|lawyer|who won
AUR|mayor|who owns both sides of the fence
WCAL|witness|who begins to tell the truth
CWAL|accused|who said it
LCRW|client|who came in second
mWCAM|man|who was sentenced`,
  political: `
CARL|candidate|who believes every word
RAM|lender|who knows where the money came from
AUNR|minister|who wants the letter back
AUNM|official|who made the appointment
UARN|client|who pays for the polls
RAUO|opponent|who wants a debate
CUAW|president|nobody likes
WRLA|other interpreter|who has looked up`,
  crime: `
RUAL|expert|who has noticed something
CWLA|passenger|who will not get out
LNWR|regular|whose name is in the ring
AWRC|owner|of the bag
ARWN|other hunter|with the same list
WLCA|client|in somebody else’s house
mAMRN|man|who asks after the children
RWLA|other burglar|who takes much more`,
  mob: `
AMF|boss|who wants the books by Sunday
FAM|uncle|who has never known anybody to leave
BLNM|customer|who has been kind
ALUR|handler|who means it
WRLC|critic|who walked in by mistake
mAWFM|man|in the front pew
mACFM|boss|who has started to mean it
FCWB|grandchild|who wants to go to the police`,
  heist: `
ARUW|last tester|who never mentioned it
RLCA|mark|who is running the same con
ARCL|crew leader|who has worked it out
RUAC|officer|with a badge and a crew
AWCR|banker|who wants the train car gone
BSCK|old colleague|who digs in the wrong direction
AUR|head of security|who wants to get to know everyone
mARML|man|who made the fake`,
  mystery: `
LWAF|next of kin|who saw him drown
NWLM|reader|who borrowed it last
ANMW|harbor master|who remembers the ship
LFWA|relative|who has seen it before
NWAB|neighbor|who sealed it again
FAWL|parent|who taught the tune
NCBL|colleague|who is sitting across the office
WNRA|visitor|who was there the day before`,
  detective: `
WCRM|prisoner|who served nineteen years
WALC|client|who has paid twice
RAWU|guest|who signed first
NWLF|stranger|who has been waiting years
WNLR|witness|who is surest of all
AUNR|publisher|who wants it by Friday
RLC|other detective|who shares the office
UNRB|partner|who took the first report`,
  espionage: `
AMUR|handler|who sent the same orders twice
BMNL|old colleague|who wrote the obituary
RLCA|other player|who refuses to lose
MRNW|setter|who writes the clues
AURL|guest|the warning is about
FC|child|who never sold insurance
WLCA|voice|on the other end of the microphone
ARUN|minister|who is still at lunch`,
  revenge: `
AFM|employer|who is generous and pays on time
AWM|guilty man|who has forgotten
AWR|passenger|who wants to talk
ARM|critic|who has come to apologize
RALO|new owner|who loves the horse too
mAMR|man|who ordered the fire
CFSR|young driver|in the other car
AUR|officer|with the fever`,
  superhero: `
FLBC|somebody|at home who will pay for the next one
ARC|new guardian|with the better record
ARWC|other driver|who uses the gaps between the seconds
ARW|villain|who tore the costume
NFBM|parent|who cannot hear it
RAWC|villain|who remembers the name
mAMR|hero|who is causing it
RMBW|old opponent|with the same gift and a cough`,
  space: `
NCSU|engineer|who heard it too
NRUC|shipmate|who believes the orders
NMFU|archivist|who knows who packed the seeds
WALC|survivor|who made the coffee
WCAR|astronaut|who says the other one is lying
CRWL|shipmate|from the pair before
FNUC|parent|who recognizes the planet
WRAC|pilot|who was left behind`,
  dystopia: `
NCLU|colleague|who brought the file
ALUC|censor|who marks the pages
LWCN|neighbor|who has never been recorded
NCLS|miller|who noticed the numbers
UARN|principal|who never makes a mistake twice
mLCWA|wanted man|who has seen the file
LNCF|neighbor|who waters the tree
UANL|engineer|who keeps the recordings`,
  timetravel: `
LCWR|customer|who remembers it too
MARC|older self|who has started to cheat
WLNC|passenger|who bought a ticket for the crash
LFNC|guest|who has not been born yet
LFWC|caller|whose voice is familiar
fLWCK|bride|who likes it there
WCLF|caller|from thirty years ago
NRSW|other janitor|in the same shoes`,
  supernatural: `
NLSC|assistant|who reads the dials
FLNW|neighbor|who heard it stop
WALC|guest|who has been waiting since 1911
LFNW|other sleepwalker|who stops beside the bed
NMWF|sexton|who counts the strokes
WALF|visitor|in the photograph
KACR|ghost|with the longest complaint
FCLB|sibling|who answered the door`,
  fantasy: `
RMAK|great sorcerer|who cannot light a candle
mAUMR|king|whose name it is
RCLW|scout|with a copy of the same map
fCLWK|queen|who was in the teacup
CKWR|hero|in the prophecy
mCWKA|giant|who wants a receipt
WACL|guest|who left the door open
CKWS|dragon|who is moving house`,
  medieval: `
RAW|raider|who served under the same banner
RALC|other stonemason|who has started in the same place
mANRU|king|who laughs at every word
mWLCF|prince|who does not want to be found
NMWR|other copyist|who saw the page first
fLCAW|queen|who asks to be believed
mAUNM|abbot|who ordered the bell
CKMF|knight|who said yes by accident
fNAWL|widow|who pays the sexton`,
  western: `
ARWC|outlaw|who wants a fair trial
ARWM|preacher|with the face on the poster
CRAL|pupil|who learned everything
fUNFA|widow|who owns the graveyard
LCNF|last homesteader|who will not sell
RACW|gunfighter|who is paying for both
WLAC|prisoner|who knows who is holding the rope
CKAR|outlaw|who likes the cooking`,
  historical: `
fACLU|queen|who wants the truth
NLBC|typesetter|who knows what the word means
WLAR|ambassador|who has danced with the real one
AUNM|inspector|from the capital
WCLN|passenger|whose name was copied twice
FBRC|younger sibling|on the first ship
LCW|soldier|with no memory
AURN|judge|who has sent a carriage`,
  mythology: `
ARUK|god|who swore the oath
CFWB|child|with the correct fare
mAURM|king|who won on a guess
WCAL|monster|who never killed anybody
CLWK|worshipper|who has started to have doubts
NMFL|priest|who counts the offerings
RKUA|god|who will not read it
FRAC|heir|who has come to dam the river
NAWF|villager|who has started to pray`,
  war: `
RCWL|enemy medic|on the other side of the wire
NUSB|runner|who has to carry it
UAMR|general|who drew the hill
MNBF|sergeant|who taught them the tune
LWNC|soldier|who keeps answering
NSBC|sergeant|who holds the lamp
AUMR|captain|who has gone quiet
mFCBR|brother|on the far side`,
  rebellion: `
AUWM|governor|who wants out
RAMN|commander|who gives the first order
ARUK|sergeant|who laughs in the wrong places
LWNC|stranger|who sews the other flags
BCFR|driver|of the school train
NLAU|minister|who wrote the speech
AURN|warden|who wants to read it next
UCLR|official|who likes the extra half hour`,
  survival: `
BRAW|climber|who was the last to touch the rope
AWN|rescuer|who asks too few questions
WARC|other driver|who has followed since the last town
WNLR|caver|who left the chalk
WALC|castaway|with a different story each day
WNCA|stowaway|who was not counted either
WLNF|passenger|who saw the coat first
WARF|client|with the dead man’s ice axe`,
  adventure: `
RWMA|guide|who owns the map
NMWL|curator|who knows about the sand
WLNC|stranger|who signs for the parcels
ARSK|other hunter|with the better half of the clue
RALK|other balloonist|with a cannon
WLNM|harbor master|who knows the name
RAWF|borrower’s heir|who would rather pay in bullets
MCWF|explorer|who is paying for the landing`,
  exploration: `
NMSC|dive partner|who saw it first
MCNL|guide|who agrees with the compass
NCRL|engineer|who heard it twice
RAUL|buyer|who got to the river first
RNCU|shipmate|who counts the days differently
mRAMC|man|in the second seat
WLUC|host|who was expecting somebody else
MWNA|last mapmaker|who stands in a shadow`,
  animals: `
LCFR|owner|who swears the dog is theirs
NMFC|old keeper|who knows where it is going
RUSB|officer|who learned to ride on him
LNCK|ornithologist|who cannot fly either
BFRC|best friend|whose father built the dam
WARK|listener|who was watching
CFW|child|who does not want to leave
RLFK|other owner|with a faster bird
FNWL|farmhand|who will not go near it
NAWL|keeper|who still cleans the cage`,
  disaster: `
AURN|mayor|who has paid for three warnings
AUNF|harbor master|who closed the gates
NSUR|surveyor|who has the real maps
MNRW|last inspector|who was told to rewrite it
NARU|producer|who wants it kept quiet
AWRL|passenger|who lit it
NCSR|driver|of the first freight
WALR|stowaway|who locked the wheel`,
  holiday: `
LFRC|guest|who should not meet the others
LCFK|stranger|who saved a chair
LCWK|passenger|with the goat
SCKL|driver|who can see it from here
LFNM|guest|who is always early
RKLC|publicist|for the other turkey
fFMWK|grandmother|who knew from the first hug
LWNC|driver|who never came through`,
  christmas: `
LNWF|customer|who remembers it best
AULF|mayor|who canceled it
FCAL|parent|who has been gone since spring
RLK|rival seller|across the street
WLFN|stranger|who left the light on
LWRK|night guard|who sees it move
LWCA|passenger|they are all waiting for
WMFN|last miner|who was never counted out`,
  summer: `
URLM|inspector|who brought the award
CBKA|cousin|who rented the car
RBKL|camper|who knows every word
RLAK|other driver|who knows every name
RAUK|right owner|who has seen the reviews
fRFUB|older sister|who ran the stand last year
mWALN|stranger|who never ages
NALW|guest|who says there were five
WNLF|last guest|who has not left`,
  redemption: `
FMAC|employer|who already knows
WAFN|stranger|who wrote the letter
RWAC|neighbor|who remembers everything
WRLC|passenger|who knows about the last flight
WCLR|hero|who would rather not be found
fLCWR|woman|who lost somebody that night
fLWCM|viewer|who writes every week
mCFSR|boy|with a date and a name`,
  ambition: `
RALM|star|who is never ill
RAMC|investor|who was there that night
FRC|prodigy|who walked out
mAMR|great man|who has just said goodbye
RALU|trader|who wants to shake hands
NRAF|ghost|who writes the reviews
RCKF|twelve-year-old|who is very good
RAMC|novelist|who wins the prize`,
};
/**
 * Where a story of each theme can happen whatever the story is: which of the theme's own places are a town, a street or a district and not one room, by position,
 * and a few more. A title may use the place, and then so does the premise.
 */
export const SETTINGS: Record<string, string> = {
  romance: '03|in Port Clement/on Lantern Hill/in Old Veranda',
  friendship: '24|in Birchwater/on Tully Street/in Nine Elms',
  family: '023|in Pell Harbor/on Chestnut Hill/in Little Denby',
  comingofage: '1235|in Carrow Lake/in Sorrel Park/in Junction City',
  marriage: '24|on Juniper Drive/in Bellwether/in North Haven',
  workplace: '4|in Tower Two/on Commerce Street/in Midvale',
  school: '14|at Larkspur Academy/at Dunmore High/at Public School 88',
  sports: '3|in Steel Valley/in Port Ames/in Carson Heights',
  music: '35|in Bell Harbor/on Melody Row/in Memphis Springs',
  dance: '4|in Mill Town/on Ballard Street/in Palmetto City',
  medical: '25|at Mercy Point/in Cold Harbor/at Lakeside General',
  legal: '5|in Marrow County/in Fort Sutter/in the Ninth District',
  political: '05|in the Capital/in Harding City/on Embassy Row',
  crime: '04|in Southport/on Dock Road/in Cutter Heights',
  mob: '135|in Brickyard Hill/on Corsair Street/in Old Harbor',
  heist: '|in Monte Verano/on Diamond Row/in Port Lucerne',
  mystery: '024|in Little Fenwick/on Marrowbone Lane/in Cold Ashby',
  detective: '045|in Bay City/on Sexton Street/in Gullhaven',
  espionage: '5|in Trieste/in West Berlin/on the Dalmatian Coast',
  revenge: '01245|in Hard Water/in Ashford Gap/on Hangman’s Ridge',
  superhero: '034|in Halcyon City/on the East Side/in Port Titan',
  space: '04|in Deep Orbit/in the Belt/beyond Saturn',
  dystopia: '012345|in New Concord/in the Walled City/in Block Forty',
  timetravel: '|in Elsewhere, Ohio/on Meridian Street/in Greenwich Falls',
  supernatural: '24|in Hollow Creek/in Gravesend Bay/on Cinder Hill',
  fantasy: '012345|in the Far Kingdoms/under Old Mountain/in Merrowdale',
  medieval: '01245|in the North March/in Wolvesey/at Stonebridge',
  western: '01245|in Broken Wagon/in Sawtooth Valley/on the Cimarron',
  historical: '2|in the Old Empire/in the River Provinces/in Saint Aurelia',
  mythology: '3|on the Wine-Dark Sea/in Old Thessaly/under the Mountain',
  war: '045|in the Ardent Forest/on the Eastern Front/in Valmont',
  rebellion: '124|in Free Harbor/in the Old Quarter/in Redgate',
  survival: '|in the High North/on the Barrens/in Widow Valley',
  adventure: '0145|in the Amber Isles/in the High Desert/on the Spice Coast',
  exploration: '134|in the Southern Ocean/beyond the Ice/in Uncharted Water',
  animals: '14|in Badger Hollow/in Long Meadow/on Marsh Island',
  disaster: '04|in Port Rosalind/in Gulf City/in Redwater',
  holiday: '35|in Maple Junction/on Pilgrim Road/in Harvest, Indiana',
  christmas: '013|in Candlewick/in Snowfield/on Mistletoe Street',
  summer: '15|in Sandy Hollow/on Gull Island/at Lake Winsome',
  redemption: '14|in Second River/on Calvary Road/in Lowell Springs',
  ambition: '4|in the Big City/on Founders Row/in Silver Heights',
};
