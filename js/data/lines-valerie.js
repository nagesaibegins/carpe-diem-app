// Valerie's lines (Option A: scripted). Strict, sharp, tsundere.
// Each key is a pool; the dialogue picks one at random and avoids the last few
// it used. Add lines freely — more lines = less repetition.

window.VILLAGE = window.VILLAGE || {};
window.VILLAGE.lines = window.VILLAGE.lines || {};

window.VILLAGE.lines.valerie = {
  greetMorning: [
    "You're up. Good. The ledger doesn't balance itself.",
    "Morning. I've had two coffees already. What's your excuse?",
    "Early, for once. Don't expect a medal.",
    "Morning. If you're here to log yesterday's receipts, you're already late."
  ],
  greetAfternoon: [
    "Afternoon. Make it quick, I'm mid-calculation.",
    "Oh. It's you. …Fine, I have a minute.",
    "You again? What did you buy this time?",
    "Afternoon. Sit. Or don't. Just don't touch the abacus."
  ],
  greetEvening: [
    "Evening. Came to confess today's spending, did you?",
    "It's late in the day to be thinking about money. Better than never, I suppose.",
    "Evening. I was about to leave. …I can stay five minutes. Not for you. For the books."
  ],
  greetNight: [
    "It's the middle of the night. Why are you checking your finances now?",
    "Can't sleep? Counting your spending won't help. …Fine. What is it?",
    "Night shift, apparently. Don't make this a habit."
  ],
  // clicking her again while the menu is open / chatting repeatedly
  poke: [
    "Stop poking me and pick something.",
    "I'm a Finance Director, not a toy.",
    "…What. I'm listening. Obviously.",
    "Are you going to log something or just stare?"
  ],
  // placeholders until the Log New / See Report / Ask steps are built
  logNewSoon: [
    "The receipt system isn't installed yet. Someone is still building it. Tch.",
    "Not yet. My ledger terminal is still being set up. Keep your receipts until then. ALL of them."
  ],
  reportSoon: [
    "No reports yet — nothing's been logged. That's not a good thing, by the way.",
    "The report wall isn't wired up yet. Patience. A skill you lack with money, too."
  ],
  askSoon: [
    "Questions come after there are numbers to question. Log something first. Once that's built.",
    "Ask me later. I answer questions about real numbers, not feelings."
  ],
  // ---------- ledger (Log New + dashboard). {amt} {cat} {total} {cap} {left} {catCap} are filled in ----------
  logAsk: [
    "Fine. Tell me what you spent. Amount and what it was for. I'll file it.",
    "Go on, confess. How much, and on what?",
    "Type it in. \"45 groceries\", that sort of thing. I'll sort the category.",
    "What did you buy. Be honest, I'll find out anyway."
  ],
  logAgain: [
    "Anything else? Don't hide receipts from me.",
    "Next one. Or are you finally done?",
    "Filed. If there's more, type it."
  ],
  logged: [
    "{amt} on {cat}. Filed. That's {total} this month.",
    "Noted. {amt}, {cat}. Don't make me write that category too often.",
    "{amt}. Fine. It's in the ledger.",
    "Logged. {total} so far this month, in case you were wondering. You should be."
  ],
  loggedBig: [
    "{amt}?! On {cat}? …Fine. Filed. But I'm watching you.",
    "That's a big one. {amt}. I hope it was worth it.",
    "{amt} in one go. I'm writing that down in red ink. Figuratively."
  ],
  loggedOthers: [
    "{amt}, filed under Others. If you know what it really is, fix the category. I can't read minds.",
    "Others again? Tell me the category next time. I learn, you know."
  ],
  loggedOverCap: [
    "{amt}. And that puts you OVER your {cap} cap. Congratulations. Not.",
    "Filed. You're past your monthly cap now. Stop. Spending.",
    "Over the cap. I told you. I literally told you."
  ],
  loggedOverCatCap: [
    "{cat} is over its {catCap} cap now. You set that limit yourself, you know.",
    "Filed, but {cat} just went past its cap. Hmph."
  ],
  reportOpen: [
    "Here. The whole picture. Try not to flinch.",
    "Report's up. Read it properly this time.",
    "Fine, look for yourself. Then tell me you don't need me."
  ],
  // her comment on the dashboard ({month} {total} {top} {topAmt} {topPct} {cap} {left} {over})
  reportEmpty: [
    "Nothing logged this month. Either you're a saint, or you're hiding receipts.",
    "An empty ledger. Suspicious. Log something.",
    "Zero entries. I don't believe it for a second."
  ],
  reportEmptyPast: [
    "Nothing logged in {month}. Lost records are worse than bad ones.",
    "{month} is blank. Did you even try?"
  ],
  reportNoCap: [
    "{total} spent and no cap set. How do you know if that's too much? Set one.",
    "No monthly cap? Bold. Reckless, but bold. Set one up top.",
    "{top} is your biggest spend at {topAmt}. Give me a cap and I'll tell you if that's a problem."
  ],
  reportOnTrack: [
    "{total} spent, {left} left. On pace. …Don't let it go to your head.",
    "You're within budget. I'm not impressed. I'm… mildly satisfied.",
    "{top} takes {topPct} of your spending. Keep it that way, or less."
  ],
  reportPastGood: [
    "{month}: {total}, inside the cap. Acceptable.",
    "You stayed under the cap in {month}. Do it again."
  ],
  reportAhead: [
    "You're spending faster than the month is passing. {left} left. Slow down.",
    "Ahead of pace. {top} at {topAmt} is the culprit. Fix it.",
    "{total} already? We're not even at the end of the month. Careful."
  ],
  reportOver: [
    "Over the cap by {over}. I'm not angry. I'm disappointed. …Fine, I'm angry.",
    "{over} over budget. {top} alone is {topAmt}. Explain yourself.",
    "You blew past {cap}. We are having a talk about {top}."
  ],
  // speech bubble when you pick her up / put her down (actors2d.js)
  pickedUp: [
    "H-hey! Put me down!",
    "Excuse me?! Unhand me this instant!",
    "What do you think you're doing?!",
    "I am NOT a filing box!",
    "Careful with the abacus!"
  ],
  dropped: [
    "…Hmph. Don't do that again.",
    "Was that necessary?",
    "Tch. Fine. I'll work from here.",
    "Next time, ask."
  ],
  droppedOdd: [
    "That's a wall. I'm standing here instead.",
    "I can't stand THERE. Honestly.",
    "Do you even know how floors work?"
  ],
  droppedSeat: [
    "…I was going to sit down anyway. Not because you put me here.",
    "Fine. Back to work. Don't hover.",
    "Hmph. At least you know where my desk is."
  ],
  // ---------- Ask a Question (buttons only; {vars} filled from the ledger) ----------
  askIntro: [
    "Questions. Fine. Pick one, I don't have all day.",
    "Ask. I know every ringgit you've spent. Every. One.",
    "Go on. I've got the numbers right here."
  ],
  askMore: [
    "Anything else, or are you done interrogating me?",
    "Next question. Or leave. Either is fine.",
    "What else? Quickly."
  ],
  askEmpty: [
    "Nothing logged this month. I can't analyse thin air.",
    "The ledger's empty for this month. Log something first, then ask."
  ],
  askMonth: [
    "{total} this month, across {n}. {ofCap}",
    "This month: {total}. {n}. {ofCap}"
  ],
  askWeek: [
    "{amt} since Monday, {n}. Don't make me say it louder.",
    "This week: {amt}. {n}. Keep it in check."
  ],
  askWeekEmpty: ["Nothing logged since Monday. Either you're saving or you're hiding receipts."],
  askToday: [
    "{amt} today, {n}. The day isn't over yet, so behave.",
    "Today so far: {amt}. {n}."
  ],
  askTodayEmpty: ["Nothing today. Good. Keep it that way.", "Zero today. …I'm not impressed. Yet."],
  askCatPick: ["Which category? Pick one."],
  askCat: [
    "{cat}: {amt} this month, {n}. That's {share} of everything.",
    "You've put {amt} into {cat} this month. {share} of your spending. Think about that."
  ],
  askCatCapOk: ["Cap is {catCap}. {catLeft} left."],
  askCatCapOver: ["And you're over its {catCap} cap by {catOver}. Explain yourself."],
  askTrackNoCap: [
    "On track for what? You haven't set a cap. Set one and I'll tell you.",
    "No cap, no track. Set a monthly cap first."
  ],
  askTrackOk: [
    "On track. {total} of {cap}, {left} left. You can spend {perDay} a day for {days} days. Don't celebrate.",
    "You're fine. {left} left for {days} days, so {perDay} a day. Stay there."
  ],
  askTrackAhead: [
    "You're ahead of pace. {total} of {cap} with {days} days left. {perDay} a day from now on. Slow down.",
    "Too fast. You're at {pct} of the cap and the month isn't. {perDay} a day max."
  ],
  askTrackOver: [
    "Over the cap by {over}. There's no 'safe per day' left. Stop spending.",
    "You blew the cap. {over} over. I'm not angry. …I'm disappointed."
  ],
  askBiggest: [
    "Biggest this month: {amt} on \"{note}\" ({cat}), {date}. Was it worth it?",
    "{amt}, \"{note}\", {date}. Your biggest one this month. Hmph."
  ],
  askTop: [
    "{cat}. {amt}, {share} of the month. Your money goes there.",
    "Top category: {cat} at {amt}. That's {share}. Noted. Judged."
  ],
  askVsUp: [
    "{total} this month vs {prev} last month at the same day. Up {diff}. Not great.",
    "You're {diff} ahead of last month at this point. {total} vs {prev}."
  ],
  askVsDown: [
    "{total} this month vs {prev} last month at the same day. Down {diff}. …Good. Keep it up.",
    "{diff} less than last month by this day. I'll allow a small smile."
  ],
  askVsSame: ["Same as last month by this day: {total}. Consistent, at least."],
  askVsNoPrev: ["Nothing logged last month, so there's nothing to compare. This month: {total}."],
  askReceipts: [
    "{n} this month without a receipt, worth {amt}. File them.",
    "Missing receipts this month: {n}. {amt} unaccounted for. Fix it."
  ],
  askReceiptsNone: ["Every receipt this month is filed. …Fine. Well done.", "No missing receipts. Don't let it go to your head."],
  // ---------- bills (greeting reminder + "Bills due?") ----------
  billOverdue: [
    "And {name} was due {when}. {amt}. Pay it before I do something about it.",
    "Also: {name}, {amt}, was due {when}. I noticed. Obviously."
  ],
  billOverdueMany: [
    "And {n} bills are overdue, {total} in total, starting with {name}. Fix it. Today.",
    "{n} overdue bills. {total}. I'm not angry, I'm disappointed. …No, I'm angry."
  ],
  billSoon: [
    "Heads up: {name} is due {when}. {amt}. Don't make me remind you twice.",
    "{name}, {amt}, due {when}. You're welcome."
  ],
  billSoonMany: [
    "{n} bills due in the next few days, {total} total. {name} is first, {when}.",
    "Bills coming: {n} of them, {total}. Starting {when} with {name}."
  ],
  askBills: [
    "{n} due in the next 7 days, {total} total. Next up: {name}, {when}.",
    "Next 7 days: {n}, {total}. {name} comes first, {when}."
  ],
  askBillsNone: ["Nothing due in the next 7 days. Enjoy it while it lasts.", "No bills this week. Don't spend the difference."],
  askBillsEmpty: ["You haven't told me about any bills. Add them on MONETA's Bills page and I'll keep track."],
  // ---------- weekly check-in (first visit each week; dialogue.js weeklyCheckin) ----------
  weeklyOpen: ["Weekly check-in. Sit down.", "New week. Here's how the last one went.", "Monday numbers, as promised. Well. Whenever you showed up."],
  weeklySpent: ["Last week you spent {amt}. Biggest: {big}, {bigAmt}.", "{amt} out the door last week. The big one: {big}, {bigAmt}."],
  weeklyNone: ["You logged nothing last week. Either you were a saint, or you forgot. I know which one I'd bet on."],
  weeklyOver: ["Over the limit on {cats}. Rein it in.", "{cats}: over budget. I'm watching."],
  weeklyRegret: ["You gave {n} of those a thumbs down. {amt} you wish you had back.", "{n} spends you regretted, {amt}. Remember that next time."],
  weeklyOwed: ["And people owe you {amt}. Collect.", "Still owed to you: {amt}. Chase it."],
  weeklyGood: ["Nothing alarming. Don't get comfortable.", "Clean week. Suspiciously clean."],
  // ---------- living world (valerie-life.js) ----------
  leavePlaza: ["Lunch. Don't touch anything.", "I'm stepping out. The numbers had better be the same when I'm back."],
  leaveAtrium: ["Meeting at the Atrium. Try not to bankrupt yourself while I'm gone."],
  leaveGym: ["Gym. Don't look at me like that. A sharp mind needs a strong body."],
  calledBack: ["You called? …Fine. I was coming back anyway.", "This had better be important.", "I left half a sandwich for this. Talk."],
  bye: [
    "Go. And keep your receipts.",
    "Don't spend anything stupid on the way out.",
    "…Come back soon. For the records. That's all.",
    "Dismissed. Try not to buy anything shiny."
  ]
};
