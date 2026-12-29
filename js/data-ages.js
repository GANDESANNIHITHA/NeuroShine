// Age-by-age guide. Skills are based on CDC developmental milestones ("what most children can do by
// this age", 75% or more). Signs are based on the CDC's signs-of-autism list, DSM-5-TR areas and NIMH.
window.AGES = [
  {
    id: "newborn", short: "0–3 mo", label: "Newborn to 3 months",
    lead: "Autism can't be recognized in a newborn. No blood test, scan or behavior at this age can show it. This is a time for getting to know your baby and for routine checkups.",
    most: ["Calms when spoken to or picked up", "Looks at your face", "Smiles when you talk or smile (by about 2 months)", "Makes sounds other than crying", "Reacts to loud sounds", "Watches you as you move"],
    signsTitle: "Worth telling the doctor about",
    signsNote: "These are general development and hearing concerns. They are not signs of autism by themselves.",
    signs: ["Doesn't react to loud sounds", "Doesn't watch things or faces as they move", "Doesn't smile at people by 2 to 3 months", "Very floppy or very stiff body", "Ongoing trouble with feeding or sleeping"],
    doNow: ["Keep every well-baby visit, and make sure the newborn hearing screen was done.", "Tell the doctor if a brother or sister is autistic. About 1 in 5 younger siblings is also diagnosed, so your baby can be watched more closely.", "Talk, sing and hold your baby face to face. It helps every baby's development."],
    help: ["Pediatrician", "Hearing test (audiology)", "Early intervention, if a delay is found"]
  },
  {
    id: "infant", short: "4–11 mo", label: "4 to 11 months",
    lead: "Some families notice the first differences late in the first year. They are often quiet ones: less back-and-forth, or less response to a name.",
    most: ["Smiles to get your attention and chuckles (4 months)", "Makes sounds back when you talk (4 months)", "Laughs and takes turns making sounds (6 months)", "Looks when you call their name (9 months)", "Shows several facial expressions (9 months)", "Smiles or laughs at peek-a-boo (9 months)"],
    signsTitle: "Signs to raise",
    signs: ["Avoids or doesn't keep eye contact", "Doesn't respond to their name by 9 months", "Doesn't show expressions such as happy, sad, angry or surprised by 9 months", "Little back-and-forth with sounds or smiles", "Loses babbling or social smiles they used to have"],
    doNow: ["Ask for a hearing test. Hearing loss can look the same.", "Ask for a developmental screening. The American Academy of Pediatrics recommends one for every child at 9 months.", "Call your state's early intervention program. You don't need a diagnosis or a doctor's referral."],
    help: ["Early intervention (birth to 3)", "Hearing test", "Coaching for parents in playful, face-to-face interaction"]
  },
  {
    id: "toddler", short: "1 yr", label: "12 to 23 months",
    lead: "Pointing, showing and waving matter as much as words at this age. Autism can sometimes be diagnosed by 18 months.",
    most: ["Plays games such as pat-a-cake (12 months)", "Waves bye-bye (12 months)", "Shows you an object they like (15 months)", "Points to show you something interesting (18 months)", "Tries to say three or more words besides “mama” and “dada” (18 months)"],
    signsTitle: "Signs to raise",
    signs: ["Uses few or no gestures by 12 months, such as waving goodbye", "Doesn't play simple back-and-forth games by 12 months", "Doesn't share interests by 15 months, such as showing you a toy", "Doesn't point to show you something interesting by 18 months", "Flaps hands, rocks or spins often", "Focuses on parts of objects, such as wheels", "Loses words, gestures or social skills at any point"],
    doNow: ["Ask for the autism screening recommended at the 18-month checkup.", "Lost skills? Call the doctor this week rather than waiting for the next visit.", "Call early intervention now. Services can start before any diagnosis."],
    help: ["Early intervention", "Speech-language therapy", "Play-based early programs such as ESDM or JASPER", "Parent coaching"]
  },
  {
    id: "two", short: "2–3 yrs", label: "2 to 3 years",
    lead: "By age 2, a diagnosis from an experienced professional is considered reliable. Many children still wait much longer, so it pays to push now.",
    most: ["Notices when others are hurt or upset (2 years)", "Looks at your face to see how to react (2 years)", "Says at least two words together, such as “more milk” (2 years)", "Says about 50 words (30 months)", "Notices other children and joins them to play (3 years)"],
    signsTitle: "Signs to raise",
    signs: ["Doesn't notice when others are hurt or upset by 2 years", "Doesn't notice other children or join their play by 3 years", "Repeats words or phrases over and over (echolalia)", "Lines up toys and gets upset if the order changes", "Plays with a toy the same way every time", "Gets very upset by small changes", "Reacts unusually to sounds, smells, tastes, textures or lights"],
    doNow: ["Ask for the autism screening recommended at the 24-month checkup, even if 18 months was fine.", "Join the waitlist for an evaluation, and ask to be called about cancellations.", "Before the 3rd birthday, ask early intervention to plan the move to preschool special education."],
    help: ["Early intervention until 3, then your school district", "Speech therapy, including picture or tablet communication (AAC)", "Occupational therapy", "Developmental and behavioral therapy"]
  },
  {
    id: "preschool", short: "4–5 yrs", label: "4 to 5 years",
    lead: "Differences often show up in play, conversation and change. Some children talk a lot, yet find back-and-forth conversation hard.",
    most: ["Pretends to be someone or something else (4 years)", "Comforts others who are hurt or sad (4 years)", "Follows rules and takes turns in games (5 years)", "Sings, dances or acts for you (5 years)", "Keeps a conversation going for three or more exchanges (5 years)"],
    signsTitle: "Signs to raise",
    signs: ["Doesn't pretend to be someone else in play by 4 years", "Doesn't sing, dance or act for you by 5 years", "Talks at length on one topic, with little back-and-forth", "Must follow certain routines", "Has very strong or unusual interests", "Covers ears, avoids certain clothes, or eats only a few foods", "Has frequent meltdowns around change or noise"],
    doNow: ["Write to your public school district and ask for a full special education evaluation. It's free, even if your child isn't enrolled.", "Ask your pediatrician for a referral to a developmental pediatrician or child psychologist.", "Keep a one-week log of hard moments: what happened before, during and after."],
    help: ["Preschool special education with an IEP", "Speech and occupational therapy", "Parent training in behavior support", "Feeding or sleep help if needed"]
  },
  {
    id: "school", short: "6–12 yrs", label: "6 to 12 years",
    lead: "Some children aren't noticed until school gets busier and friendships get more complicated. Girls, and children who do well in class, are missed more often.",
    most: ["Makes and keeps friends", "Understands that others may think or feel differently", "Copes with everyday changes", "Follows group rules and conversation"],
    signsTitle: "Signs to look for",
    signs: ["Finds it hard to make or keep friends, or is often left out", "Takes words literally; jokes and sarcasm confuse them", "Has one-sided conversations about a favorite topic", "Is upset by changed plans or “unfair” rules", "Is overwhelmed by the cafeteria, assemblies or bus", "Holds it together at school, then falls apart at home", "Copies other children closely to fit in"],
    doNow: ["Ask the school in writing for an evaluation, and keep a copy with the date.", "Ask the teacher what they see at recess and lunch, not only in class.", "Ask your doctor about anxiety, ADHD, sleep and learning at the same time."],
    help: ["IEP or 504 plan", "Social skills groups", "CBT adapted for autism, for anxiety", "Occupational therapy for sensory needs", "Bullying safety plan"]
  },
  {
    id: "teen", short: "13–17 yrs", label: "13 to 17 years",
    lead: "Social rules get harder to read and hiding differences gets more tiring. Anxiety or low mood may be the first thing anyone notices.",
    most: ["Builds closer friendships", "Manages more of their own time and schoolwork", "Handles less structured social time"],
    signsTitle: "Signs to look for",
    signs: ["Feels different, or works hard to act “normal” (masking)", "Finds group chats, dating and unwritten rules confusing", "Needs a long time alone to recover after school", "Struggles to plan, organize or start tasks", "Has deep, focused interests", "Avoids school, or has growing anxiety or low mood"],
    doNow: ["Ask for an evaluation with someone who sees autistic teens. Say if you think your teen masks.", "Ask directly about mood and safety. In a crisis, call or text 988.", "If there's an IEP, ask about transition planning. Federal law requires it by age 16, and some states start at 14.", "Ask your state about Medicaid waiver waitlists now. Some last years."],
    help: ["Therapist who knows autism", "PEERS social skills program", "Transition planning and job exploration", "Medical care for anxiety, depression, ADHD or sleep"]
  },
  {
    id: "adult", short: "18–64 yrs", label: "18 to 64 years",
    lead: "Many adults grew up before autism was well understood. Some recognize themselves when their child is diagnosed. The CDC estimates about 1 in 45 US adults is autistic.",
    most: null,
    signsTitle: "Signs adults describe",
    signs: ["Small talk, hints and office politics are confusing or exhausting", "Being told you're blunt, intense or “too quiet”", "Planning or rehearsing conversations in advance", "Strong need for routine; sudden changes feel overwhelming", "Deep interests you can focus on for hours", "Lights, noise, crowds or fabrics that others ignore are hard to bear", "Shutdowns, meltdowns or long burnout after coping for too long", "Feeling this way since childhood"],
    doNow: ["Ask your doctor or insurer for a psychologist, neuropsychologist or psychiatrist who evaluates adults for autism.", "Write down childhood examples. Ask a parent or sibling, and look for old school reports.", "Ask about anxiety, depression, ADHD and trauma too. They can overlap with autism or look like it."],
    help: ["Adult evaluation", "CBT or other therapy adapted for autism", "Workplace accommodations under the ADA", "State vocational rehabilitation", "Autistic peer groups"]
  },
  {
    id: "older", short: "65+ yrs", label: "65 and older",
    lead: "Autism lasts a lifetime, but most older autistic adults were never diagnosed. Retirement, loss or a move can take away routines that made life manageable.",
    most: null,
    signsTitle: "Signs to look for",
    signs: ["Lifelong social differences, often explained as “shy” or “eccentric”", "Distress when long-standing routines end", "Sensory discomfort in hospitals or shared living", "Being isolated after losing a partner who handled social life", "Trouble describing pain or feelings to doctors"],
    doNow: ["Tell the doctor whether these traits are lifelong or new.", "New confusion, memory loss or a change in personality is not autism. It needs a medical check soon.", "Ask for longer appointments, written instructions and a quiet room."],
    help: ["Adult evaluation, if it would help", "Geriatric and mental health care", "Area Agency on Aging (Eldercare Locator: 800-677-1116)", "Support for carers"]
  }
];
