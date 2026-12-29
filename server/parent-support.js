// The motivation chat on parents.html and achievements.html. assistant.js uses it when a message comes from there.
// Mode "parent" encourages the parent. Mode "child" gives kind words to say to the child.
// TOPICS are the free answers, used when the AI is off or busy. SYSTEM is what the AI is told on top of the site's rules.
"use strict";

// First match wins, so keep the more specific ones first.
const TOPICS = [
  [/\b(guilt\w*|my fault|blame|bad (mom|mother|mum|dad|father|parent)|failing|failed|not (a )?good enough)\b/i,
    `**You didn't cause this, and you aren't failing.** Autism isn't caused by anything you did as a parent. Worrying about doing it right is a sign of how much you care.
- Think of one thing you did for your child this week. It counts, even if it was small.
- You don't have to be calm every time. Saying sorry afterwards teaches something good too.
- If the guilt won't lift, tell your doctor. That's a health matter, not a weakness.`],
  [/\b(seizures?|epilep\w*|episodes?)\b/i,
    `**Living with seizures is frightening, and being on alert all day is tiring.** A plan can take some of that weight off.
- Ask the doctor for a written seizure plan, and give a copy to the school and family.
- Write each one in the [Health diary](health.html), so you don't have to hold it all in your head.
- Agree who takes over for a night, so you can sleep.
- The Epilepsy Foundation helpline is 800-332-1000. They talk with parents too.`],
  [/\b(alone|lonely|isolat\w*|no ?(one|body) (understands|helps|gets it)|no friends|left out|on my own)\b/i,
    `**Feeling alone with this is very common, and it can change.** Someone who has been there often helps most.
- Look for a parent near you under [Find a buddy](achievements.html#buddy).
- Parent to Parent USA can match you with a trained parent for free. The link is on the same page.
- Start small: one message to one person today is enough.`],
  [/\b(marriage|husband|wife|partner|spouse|divorce|relationship|in-?laws|relatives|family (doesn|don|won|blames?|says?))\b/i,
    `**Different people take this in at different speeds.** That doesn't mean they don't care.
- Pick a quiet time and talk about one need, not everything: “I need two hours on Saturday.”
- Share one short page or video instead of explaining it all yourself.
- With relatives, it's fine to say: “This is what helps. Please do it this way.”
- A counselor can help you both. Ask your doctor or insurer for one.`],
  [/\b(sibling|siblings|other (child|kid|son|daughter|children|kids)|brother|sister)\b/i,
    `**Siblings do well with honest words and some time of their own.**
- Give each child 10 minutes that are only theirs, even twice a week.
- Tell them the truth in simple words: “Loud sounds hurt his ears.”
- Let them feel cross or sad without fixing it.
- The Sibling Support Project runs groups called Sibshops: [see where](https://siblingsupport.org/).`],
  [/\b(school|teacher|iep|bull(y|ied|ying)|suspend\w*)\b/i,
    `**Fighting for your child at school takes energy. You have rights, and free help.**
- Ask for things in writing, and keep dated copies.
- Bring someone to meetings, even just to take notes.
- Your state's Parent Center helps for free: [find it here](https://www.parentcenterhub.org/find-your-center/).
- You can stop a meeting and ask for another day.`],
  [/\b(future|when i('|’)?m (gone|old)|after i die|grow(s|n)? up|what will happen|who will (care|look after))\b/i,
    `**Nearly every parent of an autistic child lies awake over this.** Taking one step usually makes it feel smaller.
- Write one page about your child: what they love, what calms them, who to call. That's the start of a letter of intent.
- Read [Guardianship and planning](future.html), one part at a time. For work and college, see [Careers](achievements.html#careers).
- Many autistic adults live good lives, with very different amounts of support.`],
  [/\b(money|bills?|afford|expensive|cost\w*|insurance|job|work)\b/i,
    `**Money worries on top of care are heavy. Some help may be there already.**
- Call 211 in the US. They look up local help with bills, food and care.
- See [US benefits](treatments.html#benefits) for Medicaid, SSI and other programs.
- Ask the hospital for its financial help form before you pay a large bill.`],
  [/\b(tired|exhaust\w*|burn(t|ed)? ?out|burnout|no sleep|can('|’)?t sleep|sleepless|drained|worn out|no break|need a break|overwhelm\w*|too much|give up|can('|’)?t (cope|do this|go on|take it|take (it|this) anymore)|stress\w*)\b/i,
    `**This is hard, and you've been carrying a lot.** Being worn out doesn't mean you love your child any less.
- Right now: put your feet on the floor and breathe out slowly, five times.
- Today: drop one thing that can wait.
- This week: ask one person for one clear thing, like “Can you take the kids from 2 to 4?”
- Ask about respite care, which gives you a real break. Search with the [Respite Locator](https://archrespite.org/caregiver-resources/respitelocator/).
If you feel hopeless or unable to keep anyone safe, call or text 988. They help stressed parents too.`],
  [/\b(angry|anger|shout\w*|yell\w*|snapp?ed|lost my temper|frustrat\w*|scream(ed)? at)\b/i,
    `**Losing your temper sometimes is human. What you do next matters most.**
- If you feel it building, make sure your child is safe and step into another room for a minute.
- Afterwards, say it simply: “I shouted. I'm sorry. I love you.”
- Look at what came before it: noise, no sleep, no food? Change one of those first.
- If you're afraid you might hurt someone, call Childhelp at 800-422-4453, any time. They talk with parents and don't judge.`],
  [/\b(sad|cry\w*|depress\w*|grie(f|ve|ving)|hopeless|down|anxi\w*|worr\w*|scared|afraid)\b/i,
    `**It's all right to feel this.** Loving your child and finding this hard can both be true.
- Tell one person today, in plain words: “I'm finding this hard.”
- Do one ordinary, kind thing for yourself: a shower, a walk, a call.
- If it lasts more than two weeks, or you can't sleep or eat, see your doctor.
If you have thoughts of hurting yourself, call or text 988 now.`],
  [/\b(proud|happy|good (day|news)|progress|finally|first (word|time|step)|said (his|her|their)|smiled|did it|great)\b/i,
    `**That's wonderful, and you were part of it.** Enjoy it properly.
- Save it as a [milestone](achievements.html#milestones), so you can read it on a harder day.
- Tell your child exactly what they did: “You put on your shoes by yourself.”
- Tell someone who will be glad with you.`],
  [/\b(motivat\w*|encourag\w*|inspire|keep going|cheer|kind words|something nice|today)\b/i,
    `**You're still here, still learning, still trying. That's what your child needs most.**
- Small steps count. One new word, one calm dinner, one form sent.
- Your child doesn't need a perfect parent. They need you, rested when you can be.
- Pick one step from [Today's rewards](achievements.html#rewards) and leave the rest.`]
];
const HELLO = "Hello. This is a place for you, not just your child. You can tell me about your day, or ask for something: a kind word, how to get a break, or how to handle a hard moment.";
const OTHER = `Thank you for telling me. I'm a simple helper, so I may not have the right words for this.
- For a person who listens, look at [Find a buddy](achievements.html#buddy).
- For questions about autism and care, use [Ask](ask.html).
- To talk to someone now, call or text 988 in the US. They're there for stress too, not only emergencies.`;

// find: the site's own search, for questions that aren't about how the parent feels.
function reply(q, find) {
  if (/^\s*(hi|hello|hey|namaste|thanks|thank you|ok|okay)\b[\s!.]*$/i.test(q)) return HELLO;
  const t = TOPICS.find(([re]) => re.test(q));
  if (t) return t[1];
  return /\?\s*$|^\s*(what|how|where|when|which|who|why|can|does|is|are)\b/i.test(q) ? find(q) : OTHER;
}

// ---------- Words for the child ----------
// Plain and literal, about trying, choosing and resting. Never about acting less autistic, and never a threat or a bribe.
const CHILD_TOPICS = [
  [/\b(die|dying|dead|suicid\w*|kill\w*|disappear|not be here|(hurt|harm|cut|hit)(s|ing|ting)? (my|him|her|them)sel(f|ves))\b/i,
    `**This needs a person, not a cheer.** Take it seriously, even if it was said in anger.
- Stay with your child, and move anything dangerous out of reach.
- Say: “I'm glad you told me. I'm staying with you.”
- Call or text 988 in the US, any time. Call 911 if they may act on it now.`],
  [/\b(bull(y|ied|ying)|teas(e|ed|ing)|left out|no friends|lonely|mean to|laugh(ed|ing)? at)\b/i,
    `**Say:** “That was unkind, and it wasn't your fault. I'm on your side.”
- Ask what happened, and write it down with the date.
- Tell the school in writing, and ask what they'll do.
- Do something they love together tonight.`],
  [/\b(finish\w*|finally|proud|won|win|first time|learn(ed|t)|managed|did (it|well|great|something)|good (day|news|job)|great)\b/i,
    `**Say:** “You did it. I saw how you kept going.”
- Name the exact thing: “You put on both shoes by yourself.”
- Let them enjoy it their way. Jumping, flapping or a quiet smile all count.
- Save it as a [milestone](achievements.html#milestones), and light a star.`],
  [/\b(meltdown|cry(ing)?|upset|angry|anger|mad|scream\w*|overwhelm\w*|too loud|shut ?down)\b/i,
    `**Say very little:** “You're safe. I'm here.”
- Turn down noise and light, and give them space.
- Wait. Questions and praise can come later.
- Afterwards, say: “That was hard. It's over now. I still love you.”`],
  [/\b(dentist|doctor|clinic|hospital|needle|shot|vaccine|blood|haircut|scared|afraid|scary|frightened|worried|nervous|anxious|new)\b/i,
    `**Say:** “It's okay to feel scared. I'll be with you the whole time.”
- Tell them what will happen, in order: “First we wait. Then they look in your mouth. Then we go home.”
- Agree on a stop sign, like a raised hand.
- Bring something they love, and plan a quiet time after.`],
  [/\b(school|class|teacher|homework|test|exam)\b/i,
    `**Say:** “You don't have to get everything right today. Try one thing, and ask for a break if you need it.”
- Show them the plan for the day in pictures or words.
- Tell them exactly who can help, and where.
- Say when you'll see them again: “I'll be at the gate at three.”`],
  [/\b(lost|lose|losing|fail\w*|mistake|wrong|couldn('|’)?t|can('|’)?t do|not good at)\b/i,
    `**Say:** “Losing feels bad. You played the whole game, and that took effort.”
- Let them feel cross for a while. You don't have to fix it.
- Tell them about a mistake you made this week.
- Try again another day, with an easier step.`],
  [/\b(eat|food|taste|dinner|lunch|vegetable\w*)\b/i,
    `**Say:** “You can look at it, smell it or touch it. You don't have to eat it.”
- Put a tiny piece beside a food they already like.
- Thank them for any step, even looking.
- Stop while it's still calm.`],
  [/\b(start|starting|won('|’)?t|doesn('|’)?t want|don('|’)?t want|refus\w*|stuck|tired|bored|chores?|motivat\w*|tidy|clean up)\b/i,
    `**Say:** “Let's do the first bit together. Then you choose what's next.”
- Make it very small: one toy, one sock, one line.
- Give two real choices: “Shoes first, or coat first?”
- If they still say no, they may be tired or hurting. A break is fine.
- A [star chart](achievements.html#stars) can help with one thing at a time.`],
  [/\b(sad|unhappy|down|cheer|kind words?|encourag\w*|confiden\w*|something nice|today)\b/i,
    `**Say:** “You matter to me just as you are. I like being with you.”
- Sit nearby and join in what they're doing, without changing it.
- Name one thing you enjoyed with them today.
- If the sadness lasts more than two weeks, tell their doctor.`]
];
const CHILD_OTHER = `**Say:** “I'm on your side. We can take this one step at a time.”
- Use few words, and give them time to answer.
- Praise the trying, not only the result.
- Tell me a little more, such as “They're scared of the dentist”, and I can suggest better words.`;

const SYSTEM = `This visitor is on the Parent support or Achievements page. They are a parent or carer of an autistic person, and they want encouragement for themselves.
- Begin with how they feel, in one plain, warm sentence. Don't repeat their words back at length and don't praise every message.
- Then offer one to three small, practical steps they could take today. Ask at most one question.
- Never suggest that autism is a tragedy, that they caused it, or that their child is a burden. Don't compare families.
- If they sound worn out for a long time, suggest respite care, their own doctor, or another parent through the "Find a buddy" part of achievements.html.
- If they may hurt themselves, their child or anyone else, lead with 911, 988 (call or text) or Childhelp at 800-422-4453, and suggest putting the child somewhere safe and stepping away for a moment.
- You are an AI and not a counselor. Say so if they treat you as one. All the site's rules still apply, including the medicine limits.`;

const CHILD_SYSTEM = `This visitor is a parent or carer on the Achievements page. They want encouraging words to say to their autistic child, or to read aloud.
- Start with one or two short sentences in quotes that they can say as they are. Use plain, literal words that a young child understands, unless they give an age. No idioms, sarcasm or baby talk.
- Then give two or three small things that help in that moment. Keep the whole answer short.
- Praise trying, choosing, resting and asking for help. Never praise hiding autistic traits, eye contact, sitting still or being "normal", and never suggest punishment, threats or holding back food, comfort or a favorite thing.
- Never compare the child with other children. If the child doesn't speak, suggest pictures, signs or quiet company too.
- If the child talks about dying or hurting themselves, or someone may be hurting them, don't write a cheer. Lead with staying close, 988 (call or text) and 911, or Childhelp at 800-422-4453.
- You are an AI, not a therapist. All the site's rules still apply, including the medicine limits.`;
function childReply(q) {
  if (/^\s*(hi|hello|hey|namaste|thanks|thank you|ok|okay)\b[\s!.]*$/i.test(q)) return "Hello. Tell me what your child is facing, such as a haircut, a new school or a hard day, and I'll suggest kind words to say.";
  const t = CHILD_TOPICS.find(([re]) => re.test(q));
  return t ? t[1] : CHILD_OTHER;
}

// What assistant.js uses, by the page's data-mode
const MODES = { parent: { system: SYSTEM, reply }, child: { system: CHILD_SYSTEM, reply: childReply } };
module.exports = { MODES, TOPICS, CHILD_TOPICS };
