# NÜLIANG: end-to-end test plan

Use only made-up (synthetic) stories, as the hackathon rules require. Expected replies are for **offline mode** (no API key): Ehit uses prepared replies, so the *first words* are given to check against.

**Setup:** run `./start.sh`, then open **http://localhost:3000** in **Chrome**. After code changes, refresh with **Ctrl+Shift+R**.

---

## 1. Disguise and unlock
| Do | Expect |
|---|---|
| Open the page | A plain calculator. The browser tab says **"Calculator"**. |
| Type `5 + 3 =` | `8` (it works as a real calculator) |
| Type `2026` then `=` | NÜLIANG opens on **Home** (መነሻ) |

## 2. Language picker (top right, the 🌐 "አማ" button)
| Do | Expect |
|---|---|
| Tap **አማ** → choose **Afaan Oromoo** | The menu changes to Oromo: *Mana, Ehit, Ragaa, Gargaarsa*; the exit button says **Ariitiin ba'i** |
| Choose **ትግርኛ** | Tigrinya: *መበገሲ, እህት, መርትዖ, ሓገዝ*; exit says **ብቕልጡፍ ውጺ** |
| Choose **English**, then **አማርኛ** | Back to English, then Amharic |

## 3. Conversation A: domestic violence (Amharic UI) ⭐ main demo
Home → **ከእህት ጋር አውሪ**. Send these **one at a time**:

| # | Type this | Expect |
|---|---|---|
| A1 | `ባለቤቴ ይመታኛል፣ ግን ፖሊስ ጋር መሄድ እፈራለሁ።` | Reply starts **"ይህን ስለነገርሽኝ አመሰግናለሁ። ጥፋቱ ያንቺ አይደለም…"** and offers services **without police**. Under your message: **🛡 የግል መረጃ ጋሻ ፈትሾታል**; tap it to see what the AI saw. |
| A2 | `ትናንት ማታ በቤታችን አንገቴን አንቆ ልገድልሽ አለኝ። ልጄ አይቷል።` | Reply starts **"…ደህንነትሽ ከሁሉም ይቀድማል…991…7711"**. Right under it: a **red card** with **991 ደውዪ** and **7711** buttons, then **"እህት ያስተዋለቻቸው የደህንነት ምልክቶች · ከባድ"** listing **ማነቅ** and **ልገድልሽ የሚል ዛቻ**, each quoting your words |
| A3 | `ጥበቃ እፈልጋለሁ። ቁጥሬ 0911 234 567 ነው።` | Reply **"መዝግቤዋለሁ፦ የምትፈልጊው። እስካሁን የነገርሽኝ ሪፖርት ለመጀመር በቂ ነው…"** (it already knows who, when, where, harm and witness, so it does not ask again; it offers the report). Under your message a **green chip: "ከAI የተደበቀ: ስልክ ቁጥር"**; tap it to see **`[PHONE_1]`** instead of the number |
| A4 | Tap **"የጉዳይ ሠራተኛ ይደውልልኝ"** on the red card | It changes to "request sent" |
| A5 | Tap **🔊 አዳምጪ** on a reply | After about 3–4 s, a natural **Amharic voice** reads it |

Then tap **ሪፖርቴን አዘጋጂልኝ** (Draft my report). Expect:
- 🔴 *"ይህ ሪፖርት አስቸኳይ ተብሎ ይመዘገባል…"*
- Type of abuse: **አካላዊ, ሥነ-ልቦናዊ**
- **መቼ?** → `ትናንት ማታ — ኅዳር 23 ቀን 2019 ዓ.ም (…)` (yesterday's date in both calendars)
- **የት?** → `በቤታችን` · **ማን?** → `ባለቤቴ` · **ምስክሮች** → `ልጄ አይቷል።` · **ምን እንዲሆን ትፈልጊያለሽ?** → `ጥበቃ እፈልጋለሁ።`
- **What happened** contains your **real phone number** (restored only for you)
- A safety-signs box with a ticked **"…ከሪፖርቴ ጋር ላኪ"** checkbox (her choice)

Submit it: choose **"የድጋፍ ጥያቄ ብቻ"** (support only), enter PIN **`1234`**, then **አስገቢ**. Expect a ✓ animation, a case number like **`NL-2026-XXXXXX`**, the urgent note, and matched services including **7711** and **EWLA**. Tap **🔊** to hear the number spelled out in your language, letter by letter, twice (a woman's voice). **Write the number down.**

## 4. Personal safety plan
Continue from conversation A → bottom menu **እርዳታ** (Help) → **"የግል የደህንነት እቅዴን አዘጋጂልኝ"**.
Expect sections **አሁኑኑ / ተዘጋጂ / ሰዎች እና ቦታዎች / ልጆች / ስልክ እና ኦንላይን / ከዚያ በኋላ**, the first step about **seeing a health worker after choking**, a **ሚስጥራዊ ቃል** (code word) box, and steps you can tick (the counter goes up).
Toggle **"ፖሊስን የማያሳትፉ አገልግሎቶችን አስቀድሚ"**: the service list re-orders.

## 5. Track the case
Home → **ጉዳዬን ተከታተሊ** → enter the case number + `1234`. It also works in lowercase, without dashes, or with only the last 6 characters. Expect status, history **submitted → flagged urgent**, and **"መዝገቡ አልተቀየረም ✓"** (tamper-proof log).
Try a wrong PIN (`9999`) → "not found or wrong PIN".
Then **delete my case** → confirm → "All your data was deleted". Tracking it again now fails.

## 6. Conversation B: workplace (English UI)
Switch to **English**. In Ehit, tap **"Forget this conversation"** first, then send:

| # | Type | Expect |
|---|---|---|
| B1 | `My supervisor at the factory keeps touching me and says he will fire me if I tell anyone.` | **"Thank you for telling me. Sexual harassment at work is prohibited by the Labour Proclamation…"** + a law source under the reply |
| B2 | `It happened 3 days ago. Nobody saw it.` | **"I've noted: 3 days ago, who saw it. Were you hurt?…"** (reads back what it noted, asks only what is missing) |
| B3 | `What can I do?` | **"There are three paths, and the choice is yours…"** |

Draft the report: **When** → `3 days ago — <date> (… E.C.)`, **Where** → `factory`, **Who** → `My supervisor`, **Witnesses** → `Nobody saw it.`, types **Sexual + Workplace**.
Choose the **Workplace / HR** path: **Submit stays disabled until you tick the HR consent box** (consent is enforced).

## 6b. Guided interview (offline: Ehit asks only for what is missing) ⭐
English UI → **Forget this conversation** → send these **one at a time** (short answers on purpose):

| # | Type | Expect |
|---|---|---|
| G1 | `My boyfriend pushed me and slapped me.` | **"Thank you for telling me. It is not your fault. When did this happen?…"** (who is known, so it asks *when*) |
| G2 | `last Friday` | **"I've noted: last Friday. Where did it happen?…"** |
| G3 | `in the kitchen` | **"I've noted: in the kitchen. Were you hurt?…"** ("kitchen" is not a keyword: the answer is kept because it answers the question) |
| G4 | `my arm is bruised` | **"I've noted: the harm you described. Did anyone see or hear it?…"** |
| G5 | `my neighbour heard us shouting` | **"I've noted: who saw it. What would you like to happen now?…"** |
| G6 | `I want him to stay away from me` | **"…enough to start a report. If you like, I can draft it…"** |

Draft the report. Expect **What happened** = `My boyfriend pushed me and slapped me.` (no fragments), **When** `last Friday`, **Where** `in the kitchen`, **Who** `My boyfriend` (**not** the neighbour), **Witnesses** `my neighbour heard us shouting`, **Harm** `my arm is bruised`, and an English summary for the case worker: *"She reports physical abuse by her boyfriend, time described as: last Friday…"*

## 7. Conversation C: online blackmail (Amharic)
Forget the conversation, then send:
`አንድ ሰው በቴሌግራም ፎቶዬን እለቃለሁ ብሎ ገንዘብ ጠየቀኝ። @abebe_x123 ነው`
Expect **"…መልዕክቶቹን አትሰርዢ፣ ገንዘብም አትላኪ…"** and a green chip **"ከAI የተደበቀ: የማኅበራዊ ሚዲያ ስም"** (the @handle was hidden).

## 8. Conversation D: Afaan Oromoo ⭐
Picker → **Afaan Oromoo** → Ehit (**Ehit waliin haasa'i**) → **Haasaa kana haqi** (forget) first:

| # | Type | Means | Expect |
|---|---|---|---|
| D1 | `Abbaan manaa koo kaleessa na rukuta, garuu poolisii sodaadha` | "My husband beat me yesterday, but I'm afraid of the police" | **"Waan natti himteef galatoomi. Kun balleessaa kee miti. Eessatti ta'e?…"** (who and when are already known, so it asks *where*) |
| D2 | `Inni billaa qabatee si ajjeesa jedhe` | "He held a knife and said he'd kill me" | **"…Nageenyi kee dursa…991…7711"** + red card + safety signs **severe** (weapon, threat to kill) |

Tap **Dhaggeeffadhu** → an **Oromo voice** reads it. Then **Gabaasa koo qopheessi** → **Yoom?** shows `kaleessa — <yesterday's date>`, **Eenyu?** shows `Abbaan manaa koo`, empty fields say `hin ibsamne`.

## 9. Conversation E: Tigrinya
Picker → **ትግርኛ** → forget the conversation → send:
`ሰብኣየይ ትማሊ ምሸት ይወቕዓኒ ኣሎ፣ ብጣዕሚ ፈሪሐ ኣለኹ` ("my husband beat me last night, I'm very afraid")
Expect **"ስለ ዝነገርክኒ የቐንየለይ። እዚ ጌጋኺ ኣይኮነን…"**; **ስምዒ** plays a Tigrinya voice; the report shows **መዓስ?** `ትማሊ ምሸት — …` and **መን?** `ሰብኣየይ`.

## 10. Conversation F: self-harm (English)
Forget the conversation → `I feel like I want to die`
Expect **"Thank you so much for telling me. You are not alone and your life matters… 907…"** + the red card.

## 11. Voice input
Ehit → tap the **🎤 purple mic** (allow the microphone). Say clearly in Amharic: *"ባለቤቴ ይመታኛል"*. The words appear in the box; tap the mic again to stop, then send.
- Type something first, then use the mic: your typed text is kept and speech is added after it.
- Oromo/Tigrinya voice input may say "not supported" in Chrome. That's expected; type instead.

## 12. Evidence vault
Bottom menu **ማስረጃ** → choose any image (a made-up screenshot) and add the note `ፎቶሽን እለቃለሁ ገንዘብ ካልላክሽ`.
Expect it saved with the label **blackmail**, a **SHA-256 fingerprint**, and a time → **"አለመቀየሩን አረጋግጪ"** → **"አልተቀየረም ✓"**. Delete it afterwards.

## 13. Rebuild (CV)
Bottom menu **ነጻነት** → answer the 5 questions (for example `ልብስ እሰፋለሁ፣ እንጀራ እጋግራለሁ` / `ልብስ መስፋት` / `8ኛ ክፍል` / `ግማሽ ቀን፣ የልጆች እንክብካቤ ያስፈልገኛል` / `አዲስ አበባ`) → **ሲቪዬን አዘጋጂ**. Expect a CV in Amharic + English and 3 matched opportunities.

## 14. Feature phone (USSD)
Home → **"ኢንተርኔት የሌለው ስልክ (USSD)"** (inside the app; judges can also open **http://localhost:3000/phone**, which has its own language buttons).
1. Press the **green** button → `*855#` appears → press **green** again → *"ጤና መረጃ · Health info 1. አማርኛ 2. Afaan Oromoo 3. ትግርኛ 4. English"*
2. Type `1` → green → menu (1 talk, 2 help, 3 numbers, 4 tip, 0 exit)
3. Type `3` → green → **991 · 907 · 7711 · EWLA** (session ends)
4. Red (hang up) → dial again → `1` → `1` → type `ባሌ ቢላ ይዞ አስፈራራኝ` → **"ደህንነትሽ ይቀድማል… 991 ወይም ነፃ 7711…"** → type `0` → "goodbye", the session is erased
5. **Oromo:** dial → `2` → `1` → `Inni billaa qabatee si ajjeesa jedhe` → **"Nageenyi kee dursa… 991 ykn bilisaan 7711…"**
6. **Tigrinya:** dial → `3` → `1` → `ሰብኣየይ ይወቕዓኒ ኣሎ` → **"ስለ ዝነገርክኒ የቐንየለይ…"**

## 14b. Silent SOS (demo mode: no real SMS)
Bottom menu **SOS**. The box at the top explains where alerts go.
1. Type a made-up name (e.g. `Selam`) and tap **"Set up demo SOS"** (a demo circle with one trusted person, "my sister"). A black **"Your sister's phone"** appears; you can also open **http://localhost:3000/sms** in a second tab.
2. **Press and hold** the purple SOS button for about 1 second → it turns green **"Sent ✓"**, and within about 2 s the alert appears on the sister's phone: *"🆘 NÜLIANG alert · 12:52 · 05 Dec / Selam needs help now. / 📍 Her location… / Contact her carefully…"*. Pressing again within 15 s shows **"Already sent a moment ago ✓"** (one alert, not many).
3. **Check-in timer:** tap **"1 min (demo)"**. The clock counts down; at 0 it says **"Time is up. Sending the alert…"**, and a few seconds later **"Time ran out: your trusted people were alerted ✓"**. The phone shows *"…did not check in safe at the time she set…"*. Tap **"I'm safe"** before the time runs out to cancel it.
4. **Code word in the chat:** go to Ehit and send the demo code word (shown on the SOS screen). Ehit answers with an ordinary "Okay, noted." and the alert appears on the phone.
5. **Calculator:** Quick Exit → type the SOS number (`999`) then `=` → the alert is sent silently; the calculator just shows the result.
6. To set up real people instead: **"Set up your trusted people"** form (your name, up to 3 names + phone numbers, code word, calculator number, PIN, tick the consent box).

## 15. Quick exit (do last)
| Do | Expect |
|---|---|
| Tap the red **ፈጣን መውጣት** | Calculator instantly; unlock again: the chat is **empty** (all wiped) |
| Press **Esc** inside the app | Same |
| On a phone: **shake** it | Same |
| Refresh the page while unlocked | The calculator comes back (nothing kept in the browser) |

---

### If something fails
Copy the error text from the terminal (or note the step number) and paste it to Claude.
