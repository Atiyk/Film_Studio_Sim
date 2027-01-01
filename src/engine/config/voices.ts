import type { Trait } from './story';

/**
 * What the two sides of a quarrel on set say to the producer. Every line has to be true of any film it can turn up on, so none of them names a scene,
 * a place or a thing. A side speaks its own line about the quarrel, then one that shows who they are. {other} is the person across from them.
 */
type Sides = [a: string[], b: string[]];
/** Keyed by the quarrel: 0 for two people who have stopped speaking, and the number of the case for the rest. */
export const QUARREL: Record<number, Sides> = {
  0: [[
    'I gave the note once, quietly. The third time was not quiet.', '{other} rewrote my scene at lunch and told me after.', 'We had a deal about how we would work. It lasted four days.', 'I say good morning. That is as far as it goes now.', 'Ask anyone who was in the room. I did not start it.',
    '{other} laughed during my take. On purpose.', 'I can do the scene or I can have the argument. Not both before lunch.', 'I am told I was difficult. I was told it by {other}, through an assistant.', 'We agreed on the scene last week. I was apparently the only one there.', 'I would like one day when nobody sighs at me.',
  ], [
    'It was one remark. I have apologized for it twice.', '{other} wants an audience for this. I want to finish the day.', 'I have nothing to say that I have not said to their face.', 'I have been waiting on set since six. You can ask who I was waiting for.', 'There are ninety people here watching two of us. I am as tired of it as they are.',
    'I moved my mark, once, and it became a philosophy.', '{other} hears a question and answers an insult.', 'I will work with anyone who turns up ready to work.', 'I did not raise my voice. I raised a point.', 'Give us a door that shuts and ten minutes. Or do not, and see.',
  ]],
  1: [[
    'The script stops. Mine ends.', 'I have cut it in my head forty times. It only works the new way.', 'Nobody will leave the theatre arguing about the ending on the page.', 'We found something while we were shooting. It would be a waste to ignore it.', 'I am not changing the story. I am letting it finish.',
    'It takes two days and one more setup. That is the whole request.', 'The last page was written before any of us had met these people.', 'Read the ending aloud. Then watch what we shot yesterday.', 'I can shoot what is written. You will hear the seats go up.', 'An ending should cost somebody something. This one does not.',
  ], [
    'Every scene before it was built to land there. Move it and you are left with corridor.', 'It is not an ending, it is a different film turning up late.', 'I wrote four endings. That is the one that was true.', 'They have had the script for a year. The idea came on Tuesday.', 'If they do that, the first act is a lie.',
    'Take my name off it or leave my ending on it.', 'It was in the script when {other} said yes to the script.', 'I am sure it is beautiful. It still makes no sense.', 'The whole thing is a promise. That is where it gets kept.', 'I would rather be dull than be wrong. Mine is neither.',
  ]],
  2: [[
    'If it is played warm, the last act tells you nothing.', 'It is a lovely performance. It belongs to somebody else.', 'I need the audience to be unsure. Nobody is unsure of that smile.', 'Two takes my way. They can have the rest.', 'We are giving away in minute ten what I need in minute ninety.',
    'The camera is close. It does not need help.', 'I asked for less. I got less, with feeling.', 'It is my job to know how the pieces fit. This one does not yet.', 'They are protecting the character. I need them to stop.', 'I cast them because they can be frightening. I would like to see it.',
  ], [
    'I know what is on the page. I read the same script.', 'If I play it cold, nobody will care what happens next.', 'I have carried this person around for a month. They are not made of ice.', 'I can do it that way. I cannot believe it that way.', 'The crew goes quiet when I do it mine. Ask them.',
    'People are kind when they are frightened. That is all I am doing.', 'I am not asking for the scene. I am asking for one look in it.', 'Every note I get has the word less in it.', 'If you wanted a statue there are cheaper ones.', 'Watch both on a big screen. Then tell me I am wrong.',
  ]],
  3: [[
    'The story has a middle, and I am standing in it.', 'I have no quarrel with anyone. I have a quarrel with page sixty.', 'You cannot follow two people through one door.', 'It was sold to me as my story, and it reads like it.', 'If the scenes are shorter it is because they are better.',
    'I am in every shot this week. That was the schedule, not a coup.', 'Adding lines will not make it anybody else’s film.', 'I like {other}. I like the script more.', 'An audience picks someone in the first five minutes. Leave them alone after that.', 'I did not count the pages. I hear somebody has.',
  ], [
    'I had eleven scenes when I signed. I have seven and a phone call.', 'I spend the whole third act listening.', 'I am not asking to win. I am asking to be there.', 'My character makes the choice, and we hear about it from somebody else.', 'You hired two leads. One of us is furniture this week.',
    'It is a better story with two people in it. It was, a month ago.', 'Nobody told me. I found out from the call sheet.', 'I can be cut down or I can be good. The contract says good.', 'I do not mind a small part. I mind a shrinking one.', 'Look at yesterday’s pages. Then look for me in them.',
  ]],
  4: [[
    'It is the one thing they will put in the trailer.', 'We have the crew, we have the light, and we will never be here again.', 'Small is a choice. This just looks like we ran out.', 'I have drawn it. Look at the drawings before you say no.', 'Nobody ever left a theatre talking about restraint.',
    'The film has earned one big moment. This is where it goes.', 'I have cut two other days to make room for it.', 'If it does not frighten the unit manager it is not big enough.', 'It is the same scene. You can see it from further away, that is all.', 'I would rather go down with that than get by with this.',
  ], [
    'In the drawings I am about the size of a thumbnail.', 'The scene is two people. I can be louder, but not than that.', 'It is very impressive. I do not know what I am doing in it.', 'We rehearsed it in a kitchen and everybody cried.', 'If you cannot see my face, you can save on me.',
    'They will remember the noise. They will not remember why.', 'I asked where I stand. I was given a grid reference.', 'It worked yesterday with nothing at all.', 'I took this for the script. That page has no script on it.', 'Somebody has to mean it. That is hard from half a mile away.',
  ]],
};
/** Said by one person who has been hurt. */
export const HURT = ['It only hurts when I act.', 'I can stand. I would not call it walking.', 'The doctor used the word rest four times.', 'I have worked on worse. I was younger.', 'Tell them I am fine. Then find me a chair.', 'I heard it before I felt it.', 'I can do the close-ups. Keep the rest of me out of it.', 'I would like to finish this film with the knees I started it with.', 'It was a good take, for what that is worth.', 'I told them it was slippery. I would like that written down.'];
/** Who they are, in a sentence. */
export const MANNER: Record<Trait, [string, string, string]> = {
  loyal: ['I came back for this studio. I will not forget who stood where.', 'I remember who backs me.', 'I have stayed on worse films out of friendship.'],
  ambitious: ['I am not here to make an ordinary one.', 'People will judge the next ten years of my work by this.', 'I did not come this far to be reasonable.'],
  easygoing: ['Either way, I will be here tomorrow.', 'I would rather have lunch than be right.', 'Say the word and I will let it go.'],
  perfectionist: ['We are close. Close is the worst place to stop.', 'I can live with late. I cannot live with nearly.', 'I will be thinking about it in ten years.'],
  temperamental: ['If I walk to the car, I may not walk back.', 'I am perfectly calm. Everyone keeps asking.', 'There is one more conversation in me, and it is loud.'],
  mercenary: ['I am paid until Friday either way.', 'My agent has read this part of the contract to me twice.', 'Add it to the bill, whichever it is.'],
  creative: ['I have done the usual version. So has everybody.', 'It is alive right now. Do not tidy it.', 'I would sooner try it and be embarrassed.'],
  outgoing: ['Half the crew agrees with me. I asked them.', 'I have told everyone, so you may as well hear it from me.', 'Somebody from the papers is on set today, by the way.'],
  private: ['I would rather this stayed in the room.', 'I do not enjoy asking.', 'Please do not make me say it in front of them.'],
  confident: ['I am right about this. I usually am.', 'I will take the blame if it fails. It will not.', 'You hired me to be sure.'],
  adaptable: ['I can make either one work. I am telling you which is better.', 'Tell me the plan and I will find a way into it.', 'I have changed my mind before. Not this time.'],
  reserved: ['I do not often say anything. I am saying this.', 'That is all I have. Think it over.', 'I have been quiet about it for a week.'],
};
/** Said when an offer is turned down, by the kind of person who would say it. {fee} is what they ask now. */
export const REFUSAL: Record<Trait | 'cold' | 'warm' | 'plain', [string, string]> = {
  cold: ['After last time, it would have to be a good deal more than that.', 'They have not forgotten your last film together.'],
  warm: ['They like you. They would like you more at {fee}.', 'They would hate to lose this one over money. So would you.'],
  plain: ['Their agent says the number is wrong and the script is fine.', 'They want the job, at {fee}.'],
  loyal: ['They expected better from people they have worked with.', 'They have been fair with you, and want the same back.'],
  ambitious: ['They think this is the last time they will be this cheap.', 'They have seen what the last person in this chair was paid.'],
  easygoing: ['They laughed, kindly, and said {fee}.', 'They are in no hurry. The price is {fee}.'],
  perfectionist: ['They sent back the offer with a correction in the margin. It says {fee}.', 'They mean to do it properly and be paid properly.'],
  temperamental: ['The line went dead. Their agent called back with {fee}.', 'They took it personally. {fee} would help.'],
  mercenary: ['They liked the script. They read the number first.', 'They have a figure. It is {fee}, and it has not moved.'],
  creative: ['They would do it for the script, nearly.', 'They love the idea. Their landlord has not read it.'],
  outgoing: ['They have already told people it was {fee}.', 'They were charming about it. It was still no.'],
  private: ['They said no, thank you, and nothing else.', 'A short note came back. It had one number in it.'],
  confident: ['They know what they are worth. They say it is {fee}.', 'They did not counter. They repeated themselves.'],
  adaptable: ['They could make it work at {fee}.', 'They are willing to bend. Not that far.'],
  reserved: ['There was a long pause, and then a no.', 'They asked for time, and came back with {fee}.'],
};
