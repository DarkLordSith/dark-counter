// =====================================================================
//  lang/en.ts — the English dictionary. Same keys and {params} as ru.ts
//  (typecheck: a missing or extra key is an error; tests: params and
//  list lengths). EN v1: read through by the scriptwriter (19.11.2026,
//  task 37). Glossary: deck / Lower Deck, heat, S/N, moneylender,
//  more time / grace period, Hunch, cr., Ring B. New lines are marked
//  `// draft` until the next read-through.
// =====================================================================
import type { Dict } from '../i18n';
import { HUMAN_NAMES_EN, ROBOT_NAMES_EN } from './names';

export const EN: Dict = {
  names: {
    human: HUMAN_NAMES_EN,
    robot: ROBOT_NAMES_EN,
  },
  app: {
    title: 'Dark Counter',
    sign: 'SHOP 7B',
    scene: 'Game scene'
  },
  unit: {
    cr: 'cr.',
    money: '{n} cr.',
  },
  plural: {
    days: ['{n} day', '{n} days', '{n} days'],
  },
  join: {
    pair: '{a} {b}',
    glue: '{a}{b}',
  },
  items: {
    comm: 'Communicator',
    battery: 'Power cell',
    servo: 'Servo',
    cutter: 'Plasma cutter',
    visor: 'AR visor',
    drone: 'Courier drone',
    chip: 'Neurochip',
    arm: 'Cyberarm',
    ration: 'Ration pack', // draft
    water: 'Water can', // draft
    lamp: 'Hand lamp', // draft
    antirad: 'Anti-rad', // draft
    medkit: 'Medkit', // draft
    stims: 'Stims', // draft
    shocker: 'Stun baton', // draft
    needler: 'Needler', // draft
    railgun: 'Rail rifle', // draft
    eye: 'Cybereye', // draft
    badge: 'Crew patch', // draft
    model: 'Shuttle model', // draft
    coin: 'Earth coin', // draft
  },
  itemDesc: {
    comm: 'Talks across decks, while the relays still hold.', // draft
    battery: 'Light and heat for the night the grid goes down.', // draft
    servo: 'Drives airlocks, drones and prosthetics.', // draft
    cutter: 'Cuts bulkheads. Not only bulkheads.', // draft
    visor: 'The station map over your eyes, exits marked.', // draft
    drone: 'Hauls parcels down shafts no one climbs.', // draft
    chip: 'Faster reflexes. It picks whose.', // draft
    arm: 'Lifts a crate of rations one-handed.', // draft
    ration: 'Evacuation food: tastes like cardboard, lasts a day.', // draft
    water: 'Twenty litres from the Lower Deck filters.', // draft
    lamp: 'Hand light for the decks without power.', // draft
    antirad: 'Pills for when the hull gives out.', // draft
    medkit: 'Bandages, a splint, painkillers. All by the list.', // draft
    stims: 'Two shifts without sleep. Skip the third.', // draft
    shocker: 'Drops a drunk docker with one touch.', // draft
    needler: 'Quiet, flat, no beep at the scanner.', // draft
    railgun: 'Army issue, from the guards\' store. How is it here?', // draft
    eye: 'Sees in the dark and through the fire smoke.', // draft
    badge: 'From the first flight crew. Nobody sews these now.', // draft
    model: 'An exact copy of that very last shuttle.', // draft
    coin: 'Metal from Earth. Collectors don\'t pay for the metal.', // draft
  },
  cat: {
    electronics: 'Electronics', // draft
    weapon: 'Weapons', // draft
    implant: 'Implants', // draft
    collectible: 'Collectibles', // draft
    chem: 'Chem & meds', // draft
    household: 'Household', // draft
  },
  hud: {
    credits: 'cr',
    day: 'day',
    payment: 'payment',
    daysShort: 'd',
    parts: 'parts',
    heat: 'heat',
    of: 'of',
    music: 'Music',
    sounds: 'Sounds',
    lang: 'Language',
    on: 'on',
    off: 'off',
    menu: 'Menu',
    save: 'Save',
    close: 'Close',
  },
  verdict: { unlikely: 'unlikely', maybe: 'maybe', likely: 'likely', deal: 'deal' },
  action: {
    call: 'Next customer',
    closeShop: 'Close the shop',
    offer: 'Make an offer',
    ask: 'Name a price',
    noItem: 'Don\'t have one. Bye.',
    pay: 'Pay {amount} cr.',
    defer: 'Ask for more time',
    collateral: 'Pay in cash and goods',
    evict: 'Can\'t pay',
    sleep: 'Sleep',
    home: 'Go home',
    approaching: 'Coming to the counter…',
    leaving: 'Leaving…',
    showItem: 'Put an item on the counter',
    toCounter: 'A customer is waiting — "Counter" tab',
    toCounterDesk: 'A customer is waiting — click on them',
    openShop: 'Open the shop',
    toEvening: 'Evening — "Evening" tab',
    toJunkyard: 'Junkyard — "Junkyard" tab',
    shiftOver: 'The shift is over — "Counter" tab',
    wait: 'Waiting…',
  },
  tabs: {
    counter: 'COUNTER',
    junk: 'JUNKYARD',
    evening: 'EVENING',
    stock: 'STOCK · {n}',
    craft: 'CRAFT',
  },
  deal: {
    price: 'Price',
    hunch: 'Hunch',
    agrees: 'agrees',
    offended: 'offended',
    sells: 'selling',
    buys: 'buying',
    serial: 'S/N',
    serialTitle: 'Serial: stolen or clean',
    scan: 'Scan', // draft
    scanTitle: 'AI scanner: AI virus, defect', // draft
    diag: 'Diag.', // draft
    diagTitle: 'Diagnostics: condition, rejection, AI', // draft
    noChecks: 'Nothing to check on this one.', // draft
    filed: 'filed', // short: "S/N filed off" did not fit the fact button on an iPhone SE (task 37)
    clean: 'clean',
    ai: 'AI',
    defect: 'defect',
    reject: 'faulty', // draft
    scanClean: 'clean', // draft
    ok: 'ok',
    asks: 'Asks {ask} cr. · est. {estimate}',
    for: 'For {n}',
    refuse: 'Pass',
    needs: 'Wants: {item}',
    noStock: 'None in stock.',
    showItem: 'Put an item on the counter.',
    offers: 'Offers: {n} cr.',
    sealed: 'The shop is sealed.',
    queueOver: 'Queue\'s empty. Time to close up.',
    free: 'The counter is free. Call the next customer when ready. Meanwhile, sort the stock.',
  },
  tags: {
    condUnknown: 'cond. ?',
    stolen: 'stolen',
    clean: 'clean S/N',
    serialUnknown: 'S/N ?',
    defect: 'defect',
    ai: 'AI',
    insidesOk: 'insides ok',
    insidesUnknown: 'insides ?',
  },
  evening: {
    closed: 'The shop is closed. Hours left: {hours}. Workbench and crafting are free to use.',
    market: 'Flea market by the airlock',
    marketAbout: '{hours} h. {parts} spare parts for {price} cr. Once per evening.',
    sleepNote: '"Sleep" is the button below: ends the day. Night brings the payment, raids and AI infection in the stock.',
  },
  rent: {
    forPayment: 'for the payment',
    due: 'Due',
    fine: 'with a fine',
    pay: 'Pay',
    noSecondDefer: 'Grobov won\'t give you more time again.',
    short: 'Not enough even with all the stock.',
    takes: 'Takes {cash} cr.{goods}. Stolen goods first (at 50%), the rest at 60%, no change.{heat}',
    andGoods: ' and {items}',
    heatRelief: 'Heat −{n}.',
    barNote: '"{action}" is the button below. {text}',
  },
  craft: {
    build: 'Build',
    note: 'A build gets a new serial: stolen parts come out clean. AI infection carries over.',
    order: 'Order {n} spare parts · {price} cr.',
  },
  mode: {
    names: { story: 'Beginning of the End', calm: 'No Timer', sandbox: 'Your Own Shop' },
    about: {
      story: 'Father\'s debt, payments to Grobov and the last shuttle on day 60.',
      calm: 'The debt and payments stay, no shuttle. The goal is to pay off the debt.',
      sandbox: 'No debt and no timer, to relax.',
    },
    screenTitle: 'Game mode',
    menuModes: 'Modes',
    current: 'now',
    progress: 'Day {day} · debt {debt}',
    finished: 'Ending, day {day}: {ending}',
    paidOff: 'Debt paid · day {day}',
    continue: 'Continue',
    start: 'Start',
    restart: 'Start over',
    locked: 'opens later',
    resetTitle: 'Start over?',
    resetText: 'The current "{mode}" game will be lost. Save its code first.',
    resetYes: 'Start',
    resetNo: 'Cancel',
    close: 'Close',
    startCalm: 'Day 1. Shop 7-B, Lower Deck. Father\'s debt to Grobov: {debt} cr. A payment every {period}.',
    paidTitle: 'Debt paid',
    paidLine: 'Father\'s debt is paid off. Grobov will not come again.',
    paidContinue: 'Continue',
    paidNewGame: 'New game',
    saveCode: 'Game code · {mode}, day {day}, {credits} cr.',
  },
  debt: {
    start: 'Day 1. Shop 7-B, Lower Deck. Father\'s debt to Grobov: {debt} cr. A payment every {period}, the last shuttle on day {shuttle}.',
    windowTitle: 'Debt to Grobov',
    debtLeft: 'Debt',
    nextPayment: 'Payment',
    when: 'When',
    paymentDay: 'day {day}, in {days}',
    noPayments: 'no payments',
    youHave: 'You have',
    early: 'Pay early',
    earlyHint: 'On top of the weekly payment, any day. The debt updates right away.',
    everything: 'All',
    paidEarly: 'Paid early {amount} cr. Debt: {debt} cr.',
    seatTitle: 'Shuttle seat',
    seatPrice: 'Costs {price} cr. today, {perDay} cr. more every day. Shuttle on day {shuttle}.',
    seatNeedsZero: 'Grobov sells a seat only once the debt is paid.',
    seatBuy: 'Buy a seat',
    seatOwned: 'Seat bought. Shuttle on day {shuttle}.',
    seatConfirmTitle: 'Buy a seat?',
    seatConfirmText: 'A shuttle seat for {price} cr. No refunds.',
    seatConfirmYes: 'Buy',
    seatConfirmNo: 'Cancel',
    seatBought: 'Bought a shuttle seat for {price} cr.',
    debtPaid: 'Father\'s debt is paid off.',
    paymentPaid: 'Payment made: {amount} cr. Debt: {debt} cr.',
    paymentNext: 'Next: {amount} cr. on day {day}.',
    paymentOption: 'The debt becomes {debt} cr. Next payment {next} cr. in {period}.',
    deferOption: 'Comes back in {days}, payment +20%: {amount} cr. The fine goes onto the debt.',
    deferred: 'Deferred to day {day}. Payment {amount} cr., debt {debt} cr.',
    landlordToday: 'Grobov comes for the payment today: {amount} cr.',
    noMoreDefer: ' No more grace periods.',
    shuttleSoon: 'The last shuttle leaves in {days}.',
    menuDebt: 'Debt: {debt} cr.',
    totals: 'Day {day} · {credits} cr. · debt {debt} cr.',
    newGame: 'New game',
  },
  /** Yakov in the ending window (task 54). */
  yakov: {
    player: "Yakov presses something into your hand. Your father's player. \"Bought it back the same day. Spare, remember?\"", // draft
    playerPlain: "Yakov puts your father's player in your palm. \"Bought it back that same day. Your father's things shouldn't go to strangers.\"", // draft
  },
  ending: {
    left: { title: 'Got Out', line: 'The last shuttle is leaving — and you\'re on it.', lineEarly: 'The cargo run left in the night. You\'re on board. Day {day}.', lineEarlyWave: 'The wave {n} freighter left overnight. You\'re aboard. Day {day}.' }, // draft: lineEarly, lineEarlyWave
    stayed: { title: 'Stayed Behind', line: 'The last shuttle left without you.', lineTicket: 'The patrol took the ticket. The shuttle left without you.' }, // draft
    evicted: { title: 'Evicted', line: 'Nothing to pay with. Grobov sealed the shop.' },
    betray: { title: 'Turned Grobov In', line: 'The patrol led Grobov away. The deck is quiet, and the debt is nobody\'s now.' }, // draft
    takeover: { title: 'Took His Place', line: 'Grobov leaves you the ledger and boards the shuttle. Now you collect the debts.' }, // draft
    ticket: { title: 'Flying on Someone Else\'s Ticket', line: 'Your father\'s name opened the ramp. For now.', lineDebt: 'The ticket held. The debt stayed on the station, and so did Grobov.' }, // draft
  },
  ticket: {
    fly: 'Fly on the ticket', // draft
    askTitle: 'Fly on the ticket?', // draft
    source: 'A cargo flight leaves tonight. The ticket is in your father\'s name, no seat needed.', // draft
    risk: 'Chance of failure: {n}%', // draft
    locked: 'While Grobov\'s lists hold, they\'ll spot your father\'s name at once.', // draft
    chaos55: 'Queues at the ramp. Grobov\'s lists are coming apart, but the patrol still reads names.', // draft
    chaos59: 'A crush at the ramp. Nobody\'s reading names. Lose yourself in the crowd and you might make it.', // draft
    debtBonus: 'Debtors have it easier in the crush: Grobov has no time for you now.', // draft
    fail: 'The patrol checked the name against a list. They took the ticket.', // draft
    failTitle: 'They took the ticket', // draft
  },
  final: {
    leave: 'Leave tonight', // draft
    askTitle: 'Leave tonight?', // draft
    source: 'A cargo run leaves tonight. Your seat is paid — you can board.', // draft
    sourceWave: 'Wave {n}: a freighter leaves tonight. Seat paid — you can board.', // draft
    board: 'Money on board: {n} cr.', // draft
    rampWarn: 'Heat {heat}: a patrol at the ramp will take a cut.', // draft
    yes: 'Leave', // draft
    no: 'Stay', // draft
    rampLog: 'Ramp patrol: −{n} cr.', // draft
    tier: {
      poor: { title: 'Empty Pockets', line: 'Starting from zero out there.' }, // draft
      ok: { title: 'Some to Spare', line: 'Enough for the first weeks and a corner somewhere.' }, // draft
      rich: { title: 'A New Life', line: 'Enough for a shop of your own — debt-free.' }, // draft
    },
    stats: {
      debtDay: 'Debt paid', // draft
      leftDay: 'Left', // draft
      earned: 'Earned', // draft
      deals: 'Deals', // draft
      raids: 'Junkyard runs', // draft
      star: 'Best find', // draft
      board: 'On board', // draft
      ramp: 'Ramp patrol', // draft
    },
    day: 'day {day}', // draft
    starItem: '{item} · {n}%', // draft
    none: '—',
  },
  landlord: {
    name: 'Grobov the Moneylender',
    deferred: 'Grace period\'s over. {n} cr. Today.',
    due: 'Payment. {n} cr., as agreed.',
    short: 'Payment: {n} cr. Coming up short? I can wait a couple of days. With interest.',
    thanks: 'A pleasure doing business.',
  },
  lines: {
    seller: ['Look, almost new. Almost.', 'Found it on the Lower Deck. Honest.', 'Need credits fast. Don\'t drag it out.', 'I\'m getting off this station. Everything must go.', 'Don\'t ask where it\'s from. Ask how much.'],
    sellerStolen: 'Quick. Credits first, questions later.',
    sellerInsulted: ['That\'s an insult.', 'Are you kidding me?', 'For that, build it yourself.'],
    sellerCounter: ['No. How about:', 'Not happening. My price:', 'Hmm… no. I can do'],
    buyer: ['Need one: {t}. Today.', 'Word is you get these: {t}. Got one?', 'Looking for this: {t}. No questions asked.', 'Boss wants one: {t}. Money\'s here.'],
    buyerInsulted: ['For that price I\'d buy a new one.', 'You\'re dreaming.'],
    buyerCounter: ['Too much. I can do', 'Fine, I\'ll go to', 'Final offer:'],
    counter: '{line} {n} cr.',
    noMoney: 'You don\'t have that kind of money. Don\'t make me laugh.',
    cond: 'Condition {n}%. {note}',
    condLow: 'Hey, it works.',
    condGood: 'See? Good stuff.',
    serialStolen: '…A serial? Never had one. Fine, I\'ll knock it down.',
    serialClean: 'The serial is clean, see for yourself.',
    aiFound: 'What AI? I had no idea! Take it cheaper, then.',
    defectFound: 'Yeah, the contact\'s loose. I\'ll knock some off.',
    rejectFound: 'Rejection? Happens, it\'ll settle in. I\'ll knock some off.', // draft
    insidesOk: 'Insides are fine. Told you.',
    worn: 'It\'s seen better days. ',
    offer: '{worn}I\'ll give you {n} cr.',
  },
  log: {
    title: 'Log',
    day: 'D{d}: ',
    left: '{name} left. {reason}',
    noDeal: 'No deal.',
    shopClosed: 'The shop is closed. The evening is free.',
    collateral: 'Grobov took {cash} cr. and goods: {items}.{over}{hot}',
    noChange: ' No change (overpaid ~{n} cr.).',
    hotGone: ' The stolen goods ({n}) moved through his people, heat −{relief}.',
    bought: 'Bought: {item} for {n} cr. from {name}.',
    sold: 'Sold: {item} for {n} cr. ({name}).{stolen}{ai}',
    soldStolen: ' The stolen goods moved on.',
    soldAi: ' It was AI-infected — security is on alert.',
    dig: 'Junkyard: {m}',
    market: 'Flea market: {n} spare parts for {price} cr.',
    supplier: 'Ordered {n} spare parts from the supplier.',
    diag: 'Diagnostics: {item}.',
    repair: 'Repair: {item} → {n}%.',
    fix: 'Defect fixed: {item}.',
    purge: 'AI purged from: {item}.',
    wipe: 'Serial re-stamped: {item}.',
    scrap: 'Scrapped: {item}, +{n} parts.',
    crafted: 'Built: {item} ({n}%).{ai}',
    craftedAi: ' Looks like the AI moved into the new build.',
    loaded: 'Save loaded: day {day}, {credits} cr.',
  },
  /** Story events (task 46): the scene, three choices and one result line for each. */
  ev: {
    courier: {
      title: 'Night courier', // draft
      text: 'A knock on the shutter at night. A courier, hand bloody. "Hide this box till morning. Your father used to."', // draft
      a: 'Hide it', // draft
      b: 'Turn them away', // draft
      c: 'Call security', // draft
      la: 'The box is under the counter. The courier will collect it in the morning and pay.', // draft
      lb: 'The shutter slams. Footsteps fade into the dark.', // draft
      lc: 'Security takes the courier away. That look stays with you for a long time.', // draft
      pay: 'The courier left payment: {item}.', // draft
    },
    mechanic1: {
      title: 'A neighbor for tea', // draft
      text: 'Yakov sets a flask on the counter. "Your dad was a good man. He also kept the wrong company. Don\'t ask what he carried."', // draft
      a: 'Ask anyway', // draft
      b: 'Help with a repair', // draft
      c: 'Laugh it off', // draft
      la: 'Yakov clams up. Only: "Ask the chips what they remember." A heavy day.', // draft
      lb: 'You fiddle with a relay till night. Yakov slips you {n} cr. "for tea".', // draft
      lc: 'A warm pause. The flask stays on the counter.', // draft
    },
    mechanic1b: {
      title: 'Wrench from the garage', // draft
      text: 'Yakov sets an old ratchet wrench on the counter. "From your father\'s garage. There was a crate he never opened, not even in front of me. The crate\'s gone. The wrench stayed."', // draft
      a: 'Take the wrench', // draft
      b: 'Ask about the crate', // draft
      c: 'Hand it back', // draft
      la: 'The wrench lies on the workbench. There is something of your father\'s on it now.', // draft
      lb: 'Yakov lowers his voice: "I\'ll say this once: don\'t mention it around Grobov."', // draft
      lc: 'Yakov pockets the wrench. "Suit yourself."', // draft
    },
    mechanic1c: {
      title: 'Talk about the waves', // draft
      text: 'Yakov stares into a flask for a while. "Everyone\'s counting how to get out. Something turned up in your father\'s things. Not now. He called me... never mind. If it gets really bad, I\'ll come by."', // draft
      a: 'Ask now', // draft
      b: 'Wait', // draft
      c: 'I\'ll manage', // draft
      la: 'Yakov waves it off: "I said, not now."', // draft
      lb: 'Yakov nods and finishes the flask. "Good."', // draft
      lc: 'Yakov shrugs and leaves without a word.', // draft
    },
    ticket: {
      title: 'Father\'s ticket', // draft
      text: 'Yakov slips in after hours, no knock. A crumpled ticket with your father\'s name in an open palm. "From his jacket. You need it more. Grobov would pay for it too, don\'t doubt that. Just don\'t flash it while Grobov\'s lists are intact. Your call." He smirks. "He called me Spare. Said a proper mechanic has a spare part for everything, and I\'ve got you for everything. If something happens to me, you\'re the spare. You\'ll keep an eye out. — Well. Keeping an eye out."', // draft
      a: 'Keep it', // draft
      b: 'Refuse', // draft
      c: 'Sell it to Grobov', // draft
      la: 'The ticket with your father\'s name sits in a drawer. You could fly without a seat, but Grobov\'s lists are intact.', // draft
      lb: 'Yakov tucks the ticket into his jacket. By the next day his shop is empty: he flew out himself.', // draft
      lc: 'Grobov does not haggle: the debt drops by {n} cr. He remembers who brought it. Yakov found out and stays away. "Guess I\'m a bad spare."', // draft
    },
    wave1: {
      title: 'The list', // draft
      text: 'The queue at the board window wraps around the corner. Someone is already haggling for a spot on the list.', // draft
      a: 'Sign up', // draft
      b: 'Skip it', // draft
      c: 'Cash in on the panic', // draft
      la: 'A fee of {n} cr. You\'re on the list.', // draft
      lb: 'The queue crawls on without you.', // draft
      lc: 'Panicked buyers pay any price: +{n} cr. Patrols notice that.', // draft
    },
    agent: {
      title: 'Corporate agent', // draft
      text: 'A man in a clean jumpsuit, far too clean for the lower deck. "We know who visits you. Tell us about your neighbor, get a seat."', // draft
      a: 'Agree', // draft
      b: 'Refuse', // draft
      c: 'Tell Grobov', // draft
      la: 'The agent leaves {n} cr. and goes. He can\'t give a seat: Grobov sells them. The neighbor won\'t come by again.', // draft
      lb: 'The agent leaves without a word. His kind remember.', // draft
      lc: 'Grobov smirks: "Nice when people remember whose debts these are." The corporation will remember too.', // draft
    },
    grobovJob: {
      title: 'A job from Grobov', // draft
      text: 'Grobov at the counter. "One crate, to Port 3. Don\'t open it. I\'ll pay like it\'s honest work."', // draft
      a: 'Take it', // draft
      b: 'Decline', // draft
      c: 'Ask what\'s inside', // draft
      la: 'The crate is delivered. Grobov counts out {n} cr. and softens.', // draft
      lb: 'Grobov nods, coldly. Payments by the letter now.', // draft
      lc: 'Grobov pays {n} cr. and adds quietly: "You don\'t want to know about the chips."', // draft
    },
    chip: {
      title: 'The chip woke up', // draft
      text: 'A chip in the stock is blinking. A quiet voice, a scrap of a phrase: "...don\'t show them, kid...". Your father used to call you that.', // draft
      a: 'Shut it off', // draft
      b: 'Listen', // draft
      c: 'Sell it as is', // draft
      la: 'The chip in the {item} goes dark. Silence.', // draft
      lb: 'Another scrap: "...the key is where we used to repair...". The chip falls silent, glowing brighter.', // draft
      lc: 'The {item} goes for {n} cr. The buyer says nothing.', // draft
    },
    mechanic2: {
      title: 'Yakov\'s advice', // draft
      text: 'Yakov lowers his voice: "Grobov won\'t let people who know too much leave. If you want the shuttle, ask fewer questions."', // draft
      a: 'Trust him', // draft
      b: 'Don\'t buy it', // draft
      c: 'Tell Grobov', // draft
      la: 'Yakov nods: "Look for the papers among those who fix tickets." Remember that.', // draft
      lb: 'Yakov is offended. He\'ll come by less.', // draft
      lc: 'Grobov is pleased. Yakov vanishes from the station that night.', // draft
    },
    list: {
      title: 'A spare seat', // draft
      text: 'The old woman from the next stall stands at your counter with empty hands. "They say you have a seat. I need the last flight."', // draft
      a: 'Give her your seat', // draft
      b: 'Refuse', // draft
      c: 'Sell it', // draft
      la: 'The old woman leaves with your seat. You can buy a new one at the day\'s price.', // draft
      lb: 'The shutter stays closed. The footsteps fade slowly.', // draft
      lc: 'The seat goes for {n} cr. The old woman counts them for a long time.', // draft
    },
    last: {
      title: 'The last evening', // draft
      text: 'The last evening. The deck board has gone dark. Grobov stands in the shop doorway, hands in his pockets. "Well. The shuttle\'s almost here. Decide."', // draft
      patrol: 'Patrol boots on the deck. They\'re asking about chips.', // draft
      offer: '"I\'m getting old. Want it? Take the ledger."', // draft
      fly: 'Fly', // draft
      ticket: 'Fly on your father\'s ticket', // draft
      betray: 'Turn Grobov in', // draft
      takeover: 'Take his place', // draft
      stay: 'Stay', // draft
      chosen: 'Decided. It happens in the morning. You can change your mind before you sleep.', // draft
    },
  },
  evac: {
    wave1: 'Deck board: "Evacuation wave 1. List on request. Few seats."', // draft
    wave2: 'Wave 2 has left. The deck is quieter than yesterday.', // draft
    wave3: 'The last wave before the shuttle. A night freighter takes whoever makes it by evening.', // draft
  },
  night: {
    infection: 'Something blinked in the stock at night. The {item} is acting strange.',
    raid: 'Morning patrol raid. Stolen goods seized: {n}. Fine {fine} cr.',
    quiet: 'A quiet night on the Lower Deck.',
  },
  float: {
    crafted: 'BUILT',
  },
  save: {
    about: 'Copy the code and keep it in your notes. On another device or another version of the game paste it into the load box.',
    copy: 'Copy',
    loadLabel: 'Load a save',
    loadPlaceholder: 'Paste the code',
    load: 'Load',
    copied: 'Copied.',
    selectManually: 'The code is selected, copy it manually.',
    badCode: 'Code not recognized. Check that the whole code was copied.',
    download: 'Download as file',
    upload: 'Load from file',
    fileUnread: 'Could not read the file. Choose a save file (.txt).',
    preparing: 'Preparing the code…',
  },
  expense: {
    paid: 'Expenses: {items}',
    energy: 'energy −{n} cr.',
    tier: 'deck fee −{n} cr.',
    shortfall: '{n} cr. short: added to the debt, debt {debt} cr.',
    unpaid: '{n} cr. short. Not added to the debt: the shuttle seat is paid for.',
  },
  junk: {
    title: 'Ring B junkyard',
    about: 'Road — {hours} h, a dig — {dig} h. Each dig gives up to three items and spare parts, deeper means rarer finds. The backpack holds {size}. After midnight the shop opens later tomorrow.', // draft
    arrive: 'Ring B junkyard. One big heap. No guards — dig.', // draft
    dig: 'Dig',
    depth: 'depth',
    empty: 'Nothing. Just rusty bolts.',
    parts: 'Spare parts: +{n}.',
    found: 'Dug up: {list}. Broken — for the workbench.', // draft
    rare: 'Rare find: {name}!',
    rareWith: '{r} Also: {list}.', // draft
    andParts: '{m} Spare parts: +{n}.', // draft
    full: '{m} Backpack full: no room for {list}.', // draft
    broken: 'Dug up: {name}, broken. For the workbench.',
    droneTook: 'Guard drone! Had to run — left the {name} behind.',
    droneHeat: 'Guard drone! Got away, but it saw my face (heat +{n}).',
    noDigs: 'Nothing left to dig. Time to head home.',
    home: 'Junkyard: back home. Finds this trip: {n}.',
    backpack: 'Backpack',
    packFull: 'Backpack full', // draft
    waits: 'No room: {list}.', // draft
    openPack: 'Throw something out', // draft
    leave: 'Leave the find', // draft
    throwAway: 'Throw out', // draft
    keep: 'Keep', // draft
    slotEmpty: 'empty slot', // draft
    lastFree: 'One more dig and it is past midnight.',
    pastMidnight: 'Past midnight: −1 customer tomorrow for every dig.',
    lateSoFar: 'Fewer customers tomorrow: −{n}.',
  },
  day: {
    morningTitle: 'Morning. Day {day}',
    expected: 'Customers expected: {n}',
    reasons: {
      quiet: 'Start of the week, the deck is quiet',
      payday: 'Payday on the deck',
      saving: 'Everyone\'s saving up for debt payments',
      chance: 'Just that kind of day', // draft
      fame: 'The shop\'s fame', // draft
      heat: 'Heat is high — honest buyers stay away',
      late: 'You opened at {time} after the junkyard',
    },
    overslept: 'Overslept after the junkyard: the shop opened late, {n} customers fewer.',
    opened: 'The shop opened at {time}.',
    queue: 'QUEUE: {n}',
    shiftOver: 'SHIFT OVER',
    payment: '+PAYMENT',
    evening: 'EVENING',
    junk: 'JUNKYARD',
    night: 'NIGHT',
    closed: 'CLOSED',
  },
  tips: {
    from: 'Yakov', // draft
    close: 'Close the hint', // draft
    hide: 'Hide hints', // draft
    show: 'Show hints', // draft
    text: {
      payment: "Short on the payment? Don't panic. Grobov gives more time at interest, or takes goods instead.", // draft
      stolen: "Filed S/N means stolen. Sell it and your heat goes up. You can restamp the number at the workbench.", // draft
      broken: 'A fault kills the price. Open the stock, tap the item: the workbench fixes that.', // draft
      evening: 'The evening is yours. Try the junkyard: your father dug half this shop out of it.', // draft
      device: "You can afford a device now. Craft tab, under devices. Just don't forget the payment.", // draft
    },
  },
  intro: {
    label: 'Intro', // draft
    next: 'Next', // draft
    start: 'To Day 0', // draft
    skip: 'Skip', // draft
    station: 'The station is falling. Everyone with a seat is leaving.',
    debt: 'Your father left you the shop. And a debt. You have {n} days.',
    deck: 'Ring B still glows. Here they buy what nobody wants to explain.', // draft
    junk: 'The junkyard is close. Your father dug half this shop out of it.', // draft
    shuttle: 'The last shuttle leaves on day {n}. One man sells the seats.', // draft
  },
  day0: {
    title: 'Day 0', // draft
    chip: 'DAY 0', // draft
    ticker: "Ring B. Your father's shop.", // draft
    skip: 'Skip', // draft
    next: 'Next', // draft
    check: 'Check the player', // draft
    question: '“Why do you care?”', // draft
    open: "Open your father's shop", // draft
    player: "Father's player", // draft
    speaker: {
      yakov: 'Yakov', // draft
      buyer: 'Buyer', // draft
      grobov: 'Grobov the Moneylender', // draft
    },
    line: {
      yakov: 'So you are his. Two months on the station, and Grobov has already asked when you would land.', // draft
      check: "Your father's. See what's up with it before you sell it to anyone.", // draft
      found: 'The head drifts. Better to learn it now than from a buyer.', // draft
      tip: 'Never take the first price. Your father never did.', // draft
      haggle: 'A tape player, still alive? I’ll give {n} cr.', // draft
      dear: 'Bit steep, it has a fault. Name another.', // draft
      refused: 'Fine, no rush. Think it over.', // draft
      sold: 'Deal. {n} cr.', // draft
      grobov: 'My condolences. Your father owed me. Now you do.', // draft
      ask: 'If you get stuck, I’m two bays down. Any hour.', // draft
      promise: 'I promised.', // draft
    },
    hint: {
      yakov: "Your father's friend. He'll show you how things work here.", // draft
      check: 'A check shows what you can’t see on the counter.', // draft
      found: 'A fault knocks the price down. Know your goods before you haggle.', // draft
      tip: 'A buyer is coming. You can name your own price.', // draft
      haggle: 'Hunch says if they’ll agree. A no is free.', // draft
      firstPrice: 'Sold at the first price. Next time try asking for more.', // draft
      sold: 'Sold above the first price. That is haggling.', // draft
      grobov: 'Short on a payment? You can ask for more time or pay in goods.', // draft
      ask: 'From here the shop is yours.', // draft
      promise: 'Cash, stock and customers start on day 1.', // draft
    },
    scan: 'Scan', // draft
    defect: 'fault', // draft
    offers: 'Offers {n}', // draft
    rows: {
      debt: "Father's debt", // draft
      payment: 'First payment', // draft
      when: 'Due', // draft
      in: 'in {days}, then weekly', // draft
    },
  },
  hotspot: {
    shelves: 'Stock',
    terminal: 'Crafting',
    client: 'Haggle',
    bell: 'Next customer',
    wanted: 'Heat {n}/{max} — rises with stolen goods',
  },
  window: { close: 'Close window' },
  devices: {
    title: 'Devices', // draft
    names: { scan: 'Scanner', serial: 'S/N reader', diag: 'Diagnostics' }, // draft
    checks: { scan: 'electronics', serial: 'electronics, weapons, collectibles', diag: 'implants' }, // draft
    next1: 'Lv 1: a check costs no patience', // draft
    next2: 'Lv 2: a sharper hunch after the check', // draft
    max: 'Top level', // draft
    buy: 'Buy · {n}', // draft
    onlyShop: 'Buy by day, in the shop.', // draft
    confirmTitle: '{device}, lv {level}', // draft
    confirmText: 'Price {n} cr. Grobov\'s payment (day {day}) needs {owed} cr. After the purchase you\'ll have {left} cr.', // draft
    confirmNoDebt: 'Price {n} cr. After the purchase you\'ll have {left} cr.', // draft
    short: 'Not enough for the payment.', // draft
    confirmYes: 'Buy', // draft
    log: 'Bought: {device}, lv {level}, for {n} cr.', // draft
  },
  fame: {
    title: 'Shop', // draft
    menu: 'Shop: fame', // draft
    line: 'Fame {stars} {arrow}', // draft
    points: '{n} of 100', // draft
    good: 'Good deals yesterday: {n}', // draft
    walked: 'Walked out yesterday: {n}', // draft
    calm: 'Nothing changed yesterday', // draft
    gives: 'The higher it is, the more customers (while the heat is low), and the more often they ask for weapons, implants and collectibles.', // draft
    raises: 'What raises it', // draft
    up: [
      'A sale without an insult in the haggle: +2', // draft
      'A sale of a rare item: +3', // draft
      'The buyer got what they asked for: +1', // draft
    ],
    lowers: 'What lowers it', // draft
    down: [
      'A customer walked out, patience gone: −1', // draft
      'Without new deals it slowly slides back to 20', // draft
    ],
    capNote: 'No more than 5 is lost in a day.', // draft
  },
  /** The wholesaler (task 36). */
  bulk: {
    groups: { electronics: 'electronics', chem: 'chem', household: 'household' }, // draft
    kind: 'bulk', // draft
    head: 'Wholesaler · {group} · budget {n}', // draft
    asIs: 'As is, no checks: {share}% of estimate, max {max} items.', // draft
    total: 'Total {x} / {n}', // draft
    heat: 'heat +{n}', // draft
    sell: 'Sell for {n} cr.', // draft
    pick: 'Pick items for the wholesaler', // draft
    refuse: 'Turn down', // draft
    noStock: 'None of his goods left in stock.', // draft
    wants: 'Bulk: {group}, budget {n} cr.', // draft
    tooMuch: "Nope, that's over my budget.", // draft
    enough: "That's it. Can't carry more than {n}.", // draft
    sold: 'Bulk sale: {items} for {n} cr. ({name}).{stolen}{ai}', // draft
    greet: {
      electronics: ['Buying electronics in bulk. As is, no checks.', 'Load me up with electronics. Budget: {n} cr.', 'For parts: any electronics, by the lot.'], // draft
      chem: ['The evac aid post buys chem in bulk.', 'Medkits, pills — whatever you have. Budget: {n} cr.', "I'll take chem by the lot, no date checks."], // draft
      household: ['Buying household in bulk: rations, water, cells.', 'For the shuttle queue, anything household. Budget: {n} cr.', "Anything to live on — I'll take the lot."], // draft
    },
  },
  stock: {
    filters: {
      all: 'All', electronics: 'Electronics', weapon: 'Weapons', implant: 'Implants', collectible: 'Collectibles', chem: 'Chem', household: 'Household', // draft
      stolen: 'Stolen',
    },
    filtersLabel: 'Stock filter',
    empty: 'The stock is empty. Buy from customers or dig at the junkyard.',
    emptyFilter: 'Nothing fits this filter.',
    legend: { rare: 'rare', unknown: 'not checked', ai: 'AI', stolen: 'stolen', fake: 'fake', broken: 'defect' }, // draft: ai, stolen, fake
    estimate: 'Estimate',
    actions: { diag: 'Diagnostics', repair: 'Repair +25%', fix: 'Fix defect', purge: 'Purge AI', wipe: 'Re-stamp S/N', scrap: 'Scrap' }, // short: one line on an iPhone SE
    wipeNote: 'A re-stamped serial: +1 heat.',
    offer: 'Offer to the customer',
    shown: 'On the counter',
    prev: 'Previous item',
    back: '‹ Stock',
    next: 'Next item',
    position: '{n} of {total}',
    wants: 'Wants: {item}',
    sells: 'Sells: {item}, asks {ask} cr.',
    collects: 'Came for the payment: {amount} cr.',
  },
  diag: {
    title: 'Diagnostics',
    copy: 'Copy',
    fonts: 'Fonts',
    close: 'Close',
    copied: 'Copied.',
    selectManually: 'Text selected, copy it manually.',
    hint: 'Long press the version to open or close.',
  },
  fontlab: {
    title: 'Fonts',
    sizes: 'Sizes',
    groups: 'Groups',
    pixel: 'pixel',
    mono: 'mono',
    upper: 'UPPER',
    upperShort: 'AA',
    reset: 'Reset',
    copy: 'Copy',
    close: 'Close',
    copied: 'Copied.',
    selectManually: 'Text selected, copy it manually.',
    measured: 'Measured',
    ticker: 'log',
    pane: 'pane',
    profile: 'Profile',
    profileNames: { phone: 'phone', desktop: 'desktop' },
    profileHint: 'each profile keeps its own settings; desktop is a window from 900px',
    crisp: 'sharp',
    soft: 'soft',
    sizeNames: {
      '--fs-xs': 'mono XS (HUD labels)', '--fs-s': 'mono S (log, captions)', '--fs-m': 'mono M (pane text)', '--fs-l': 'mono L (groups in mono)',
      '--fs-px-s': 'pixel S', '--fs-px-m': 'pixel M', '--fs-px-l': 'pixel L',
    },
    groupNames: { names: 'item names', prices: 'prices', verdict: 'verdict', hud: 'HUD numbers', headings: 'headings' },
  },
};
