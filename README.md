# NeuroShine

Autism information for people in the United States: signs by age, a health diary with a report for the doctor,
food advice and reminders, treatments, a care finder, support for parents, benefits and guardianship, and optional user accounts. Plain HTML, CSS and JavaScript,
with a small Node server.

- **Install once:** `npm install` (only the AI assistant needs it)
- **Run it:** `node server/server.js` (Node 22.13 or newer), then visit http://localhost:5178
- **Run it from VS Code:** open this folder, then choose Run > Run Without Debugging (Ctrl+F5). It starts the server and opens Chrome.
  Opening an `.html` file directly shows the pages, but accounts and the chat need the server.
- **Test it:** `npm test`
- **Publish it on Render:** New > Blueprint, then choose this repository. Render reads `render.yaml` and updates the site after every push to `main`.
  The free plan erases accounts and bookings on every restart and can't send email. `render.yaml` says which lines to change for a paid plan with a disk.
- **Publish it elsewhere:** accounts need a Node host with HTTPS and a disk that survives restarts.
  Set `HOST=0.0.0.0`, `PUBLIC_HTTPS=1`, `TRUST_PROXY=1` and `DATA_DIR` to the disk.

## Specialists and hospitals near a town

On Find care, people in the US choose what they need, such as Pediatric neurology, and type a city or ZIP code. `server/nearby.js` finds:

- **Doctors and therapists**, live from the government's free provider directory (NPI Registry). It needs internet but no key. Only the place and the kind of doctor are sent, and answers are kept in memory for a day.
- **Hospitals**, from Medicare's list, saved in `server/hospitals-us.json` (October 2026). Refresh it about once a year with the steps at the top of `server/update-hospitals.js`.

"Near" compares ZIP codes, so it's a rough order and not a distance. The directory shows who is registered, not who is good or taking patients, and the page says so.

## Accounts

Accounts are stored in `accounts.db` in `%USERPROFILE%\.spectrumspark`, outside this folder so OneDrive doesn't copy them.
Passwords are stored as salted scrypt hashes. Sign-in lasts 12 hours, or 30 days with "Keep me signed in".
People can save hospitals from Find care. Saved lists use the `id` in `js/data-centers.js`, so never change or reuse one.
The link at the top right opens sign-in. After signing in or signing up, people go to the chat page (`next` in `js/account.js`), or back to Find care if they were saving a hospital.
There is no "change password" form on the account page. The server still has the route (`/api/password`) if you want it back. Emails aren't checked at sign-up.

**Forgotten passwords** (`forgot.html`, `server/reset.js`): people enter a 6-digit code and choose a new password. Saving it signs them in, and signs out every other device.

- With email set up (see Email alerts), the site emails the code. It works for 15 minutes.
- Without it, run `node server/reset.js` in this folder, type the account's email, and give the person the code yourself. It works for 1 hour.
  Make sure you know who is asking, because the code lets them into that account.

## Health diary

`health.html` and `js/health.js`: a seizure timer, entries by voice or typing, medicine history, and a report to print or copy for the doctor.

- **It stays in the visitor's browser** (`ss-health` in localStorage). The server never receives it. Keep it that way: see the note about medicine details below.
- Because of that, it doesn't follow people to another device, and clearing the browser deletes it. "Save a copy" and "Open a saved copy" are for that.
- Voice notes, pictures and videos (`js/clips.js`) are in the same browser, in IndexedDB (`ss-health-files`). The diary holds only their ids. Never upload them: they show children and their health.
  Limits: 10 files in an entry, 10 minutes of voice, 3 minutes of video, 200 MB for a chosen file. Recording needs `https://` or `localhost`.
  A copy with files is one `.diary` file (`pack()` and `unpack()`), and a copy without them is `.json`.
- `read()` turns a sentence into a filled-in form with plain rules, in English. It never saves by itself. No AI is used.
- The Speak button uses the browser's own speech service, which may send audio to Google or Apple. Firefox doesn't have one, so the button is hidden there.
- The dose box only repeats what the person typed. Don't add suggestions.

## Parent support

`parents.html`: a kind word (`js/parents.js`) and an encouragement chat. Daily steps and star charts are on Achievements.

- **The chat** is the same assistant with `mode: "parent"`. Its extra rules and free answers are in `server/parent-support.js`. It's never saved to an account.

## Achievements

`achievements.html`: daily rewards, a motivation helper, a child's milestones, careers, buddies, mentors and social gatherings.

- **Rewards** (`js/rewards.js`, browser only, `ss-parent` in localStorage): a little adventure each day (`FUN`), five small steps (`STEPS`), star charts, and a sticker book (`STICKERS`, drawn in `js/art.js`). Every 5 sparks, the child chooses a sticker. No streaks, nothing is lost, and no random prizes. Keep it that way.
- **Motivation helper**: the same chat as Parents, with `mode: "parent"` or `mode: "child"` (words to say to a child). Both are in `server/parent-support.js`. The kind words are in `js/parents.js`: a new one on every visit.
- **Careers** (`#careers`) are plain text in the page. US benefits are on `treatments.html#benefits`, and guardianship is on `future.html`.

- **Milestones** (`js/achievements.js`) stay in the visitor's browser (`ss-milestones` in localStorage). The server never receives them. Each one lights a star, and there is no target age or score. Keep it that way.
- **Buddies, mentors and gatherings** are in `server/community.js` (page: `js/community.js`), and they are stored on the server.
  - Only signed-in people who are on the list can see it. Email addresses are shared after both people say yes.
  - Get-togethers appear only after the owner approves them on **Check hospitals**. Without an owner (see below), none will ever appear.
  - A report hides the person or event until the owner decides. Check that page often, and before inviting real families decide who will do it.
- Days are only added up. There's no streak to lose, on purpose.

## Bookings and registered hospitals

These are in the three-dot menu beside the account button. The rules are in `server/services.js`.

1. Someone who works at a hospital opens **For hospitals** and registers it. One form makes their account and adds the hospital (one hospital per account). After that, signing in opens their dashboard.
2. **You check it.** Patients can't see a hospital until you approve it on the **Check hospitals** page (`owner.html`).
   - To become the owner, create your account on the site, then run `node server/owner.js` in this folder and type that account's email. Nobody can do this through the website.
     `node server/owner.js off you@example.com` takes it away.
   - **Check hospitals** then appears in your three-dot menu. You can approve a hospital, refuse it, or take it off the site, with a message to its staff.
   - Call the hospital on the number from its official website first. Anyone can type a hospital's name, and emails aren't checked.
   - After a change, the page shows what the details were when you last approved them. If staff change something while you're looking, you have to check it again.
   - The commands still work too: `node server/hospitals.js` lists the hospitals, and `node server/hospitals.js approve 1` or `hide 1` changes one.

   If staff change the name, address, phone, website or description, the hospital is hidden until you approve it again. Patients with a booking keep seeing the address from when they booked.
   Opening hours, arrival details and what patients can book change straight away. Only patients with an accepted appointment see the hours and arrival details.
3. A patient sends a request for a checkup, a room or an urgent visit. **Book an appointment directly** on the booking page lists the registered hospitals.
   In **Appointments**, staff accept it with a date, time and doctor's name, or decline it. They can also send updates, such as a room number (up to 30 per booking).
   The patient sees all of it in **My bookings**. An open dashboard looks for news every minute.
4. On or after the day, the hospital marks **Patient has seen the doctor**. Only then does the **Open WhatsApp** button appear, and only if the patient agreed.
   Staff attach the prescription in WhatsApp themselves. The file never reaches this site. Sending automatically would need a WhatsApp Business account.

The hospitals in `js/data-centers.js` haven't registered, so requests can't be sent to them. People can still fill in the form for one:
the page writes the request, and they call or copy it into the hospital's website. Nothing from that form is saved here.

### Open times

On **For hospitals**, a registered hospital that offers checkups can add open times. A patient who picks one is confirmed straight away.

- Each time holds one patient. If two people press the button together, only one gets it.
- Times can be booked until 1 hour before. One person can hold 3 at a hospital, and a hospital can have 500 open.
- If the patient cancels, the time opens again. If the hospital cancels or moves the booking, the old time doesn't come back.
- Times use the time zone of the computer they were added on.

### Booking helper

On `book.html`, people can write what they need ("a checkup for my 6-year-old next Tuesday") and the helper fills in the form, then asks for what's missing.
It never sends a booking: the person checks the form and presses the button. The code is in `server/booking-helper.js`.

- **Free rules** read dates, ages, names, places and phone numbers in English. They work without an AI account.
- **The AI** (the same account as the chat) is used for free writing the person starts with, other languages, and answers the rules didn't understand.
  Each use counts towards `AI_DAILY_LIMIT`. Its answers are checked, and anything that doesn't fit the form is dropped.
- **Privacy:** phone numbers are removed before a message goes to the AI. Names in free writing are not. Nothing is saved or logged.

### Email alerts

Off until you connect an email account. The site sends from that address, so people will see it. A separate address just for the site is best.

1. With Gmail, turn on 2-Step Verification, then make an app password at https://myaccount.google.com/apppasswords
2. In a terminal, in this folder, run `node server/email.js` and follow the questions. It sends you a test email, then saves the details in
   `%USERPROFILE%\.spectrumspark\email.json`. Never put them in this folder or share them. `node server/email.js off` deletes them.
3. Patients turn alerts on in **My bookings**, hospital staff in **For hospitals**, and you in **Check hospitals**. Each confirms their address with a code first.

- Hospitals hear about new requests, cancellations, and whether you approved them. You hear when a hospital is waiting. Patients hear when a booking is confirmed, changed or turned down, or the hospital sends an update.
- The emails say only that there is news, never who, where or why. Keep it that way: email isn't private.
- If sending fails, the server tries up to three times in about 15 minutes. Stopping the server loses any waiting emails. The pages always have the news.
- On a web host, set `MAIL_USER`, `MAIL_PASSWORD` and `SITE_URL` (and `MAIL_HOST`, `MAIL_FROM` if it isn't Gmail) as secrets instead.
  The mail server must accept encrypted connections on port 465 (`MAIL_PORT`). Gmail allows about 500 emails a day, so a busy site needs an email service.
- The code is in `server/email.js` (sending) and `server/alerts.js` (who gets what). There are no text message alerts.

## Assistant ("Ask a question")

The chat is on its own page, `ask.html`, with basic first aid below it. It uses Claude, Anthropic's AI, when an account is connected, and a free helper that searches
the site's own pages when it isn't, or when the AI is busy or over its limit. Both are in `server/assistant.js`, including the AI's rules
(`SYSTEM`), the fixed emergency messages (`DANGER`) and the medicine limits (`AMOUNT_REPLY`). Both learn from the site's pages and lists at startup, so restart the server after editing them.

- **Connect it on a web host:** create a key in the Anthropic Console and set it as the secret `ANTHROPIC_API_KEY`. Never put a key in this folder.
- **Cost:** each AI answer is billed to that account. `AI_DAILY_LIMIT` (default 100) caps answers per day, but the count restarts with the server,
  so set a spending limit in the Console too. Each visitor can ask 30 questions per 15 minutes.
- **Medicine limits:** questions about amounts, timing or maximums get a fixed answer and never reach the AI. The word lists are in English,
  so in other languages only the AI's own rules and a check on its answer apply.
- **Turn the AI off:** set `AI=off`. The free helper keeps working.
- **Privacy:** questions go to Anthropic to be answered and are never logged here. Signed-in people can save their chats to their account (the last 50). They can be about health, so treat `accounts.db` as private.

| To change | Edit |
|---|---|
| Signs for each age | `js/data-ages.js` |
| About page wheel | `js/about.js` |
| Food advice and home comforts | `food.html` |
| Sample days and reminders | `js/food.js` |
| US benefits, careers, guardianship (check once a year: limits and ages change) | `treatments.html`, `achievements.html`, `future.html` |
| Encouragement; daily steps, adventures and stickers | `WORDS` in `js/parents.js`; `STEPS`, `FUN` and `STICKERS` in `js/rewards.js` |
| Parent chat answers | `server/parent-support.js` |
| Find care needs ("What do you need?") | `NEEDS` and `NEAR` in `js/app.js`, `KINDS` in `server/nearby.js` |
| Hospitals and programs, US and other countries (restart the server after adding one) | `js/data-centers.js` |
| State early intervention numbers | `js/data-states.js` |
| Countries and their regions | `js/data-world.js` |
| Autism organizations outside the US | `js/data-orgs.js` |
| Account rules and storage | `server/server.js` |
| Chat answers and safety rules | `server/assistant.js` |
| Chat page and first aid steps | `ask.html`, `js/chat.js` |
| Three-dot menu | `MORE` in `js/app.js` |
| Booking, hospital and chat history pages | `book.html`, `bookings.html`, `hospitals.html`, `myhospital.html`, `owner.html`, `history.html`, `js/services.js` |
| Booking helper: questions, rules and the AI's instructions | `server/booking-helper.js` |
| Emergency numbers | `emergency.html` |

The signs checker was taken off the site and kept in `removed/`, which the server never serves. To restore it, move
`check.html` back to the main folder and `checker.js` back to `js/`, then link to it. Keep its answers in the browser:
saving them would bring health-privacy laws into play.

Everyday help was replaced by Food and reminders. Its page, topics and the code that drew it are in `removed/` too.

Food, water and medicine reminders are stored only in each visitor's browser. Keep it that way: storing medicine
details on the server would raise the same privacy questions.

## Before going public

1. Ask a qualified clinician to review the content.
2. Re-check phone numbers at least twice a year. State source: https://ectacenter.org/contact/ptccoord.asp
3. Don't copy questions from M-CHAT-R/F, AQ or RAADS-R without the authors' permission. The site links to the official M-CHAT-R/F instead.
4. Set up email so people can reset their own passwords, and have a lawyer check the benefits and guardianship page and the privacy text now that the site stores personal details
   and sends chat questions to an AI company. Ask the clinician to try the assistant too.
5. Bookings hold health details about named people, so get legal advice on health-privacy law (HIPAA in the US, the DPDP Act in India)
   before any real hospital or patient uses them. You will probably need signed agreements with each hospital, and backups.
