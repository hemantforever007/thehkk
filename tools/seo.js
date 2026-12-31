// Search texts for the live apps' pages: title, meta description, category, opening paragraph, related apps.
// Every claim and price here was checked against the app's App Store listing on 27 Dec 2026.
// If a price or a free/paid rule changes on the App Store, change it here too, then run `node tools/build-site.mjs`.
// `offers` feeds the structured data and must stay true: [price, what it buys], in US dollars. Leave it out when unsure.
const FREE = [["0", "Free download"]];
export const SEO = {
  panchang: {
    title: "Panchang — Hindu Calendar, Tithi & Muhurat App | theHKK",
    cat: "Hindu calendar with tithi, nakshatra and muhurat", type: "LifestyleApplication", os: "iOS 16.0 or later",
    desc: "Panchang is a Hindu calendar app for iPhone and iPad that shows today’s tithi, nakshatra and muhurat for your location, for anyone who keeps vrats and festivals.",
    sum: "Panchang is a Hindu calendar app for iPhone and iPad, for anyone who follows tithis, vrats and festivals. It shows the day’s tithi, nakshatra, Rahu Kaal and Abhijit Muhurat for your exact location, computed on the phone, with no ads and no account. The daily panchang is free; one lifetime purchase opens the full calendar and every muhurta, with no subscription.",
    offers: FREE, related: ["lagna", "fastring"] },
  fastring: {
    title: "FastRing — Intermittent Fasting Timer for iPhone | theHKK",
    cat: "Intermittent fasting timer", type: "HealthApplication", os: "iOS 17.0 or later",
    desc: "FastRing is a private intermittent fasting timer for iPhone, for people on 16:8, 18:6 or OMAD who want the time left on their Lock Screen.",
    sum: "FastRing is an intermittent fasting timer for iPhone, for people who follow 16:8, 18:6, OMAD or their own schedule. The running fast stays on the Lock Screen and in the Dynamic Island, it works offline, and there is no account and no analytics. The full timer is free; a one-time Lifetime Unlock adds unlimited history, recurring schedules and widgets, with no subscription.",
    offers: FREE, related: ["gymloop", "lagna", "panchang"] },
  worth: {
    title: "Worth — Private Net Worth, FD & Mutual Fund Tracker | theHKK",
    cat: "Private net worth, FD and mutual fund tracker", type: "FinanceApplication", os: "iOS 17.0 or later",
    desc: "Worth is a private net worth tracker for iPhone, for people who want FDs, mutual funds, gold and property in one total without linking a bank account.",
    sum: "Worth is a private net worth tracker for iPhone, for people who want fixed deposits, mutual funds, gold, property and other savings in one total. It never links to your bank: you enter or scan the numbers, and they stay on your phone and in your own iCloud. It is free for up to 3 accounts; one purchase unlocks everything, with no subscription.",
    offers: FREE, related: ["staffbook"] },
  gymloop: {
    title: "GymLoop — Workout Tracker & Push Pull Legs Log | theHKK",
    cat: "Gym workout tracker and push pull legs log", type: "HealthApplication", os: "iOS 17.0 or later",
    desc: "GymLoop is a gym workout tracker for iPhone, for lifters on push pull legs or another rotating split who don’t train on fixed weekdays.",
    sum: "GymLoop is a gym workout tracker and push pull legs log for iPhone, for lifters who follow a rotating split instead of fixed weekdays. It remembers where you are in the rotation, so a missed day never breaks the plan, and it needs no account. The core tracker is free, with your full workout history; GymLoop Pro is optional, as a monthly or yearly subscription or a one-time lifetime purchase.",
    offers: FREE, related: ["fastring"] },
  lagna: {
    title: "Lagna — Shubh Muhurat & Hindu Wedding Dates Planner | theHKK",
    cat: "Shubh muhurat and Hindu wedding dates planner", type: "LifestyleApplication", os: "iOS 17.0 or later",
    desc: "Lagna is a shubh muhurat planner for iPhone and iPad, for families choosing Hindu wedding dates or a day for griha pravesh, mundan or namkaran.",
    sum: "Lagna is a shubh muhurat and Hindu wedding dates planner for iPhone and iPad, for families fixing a wedding, engagement, griha pravesh, mundan or namkaran. It works out auspicious dates on the phone and shows why each one qualifies, in English and Hindi, with no account. The muhurat finder is free to try; one lifetime purchase unlocks the rest, with no subscription.",
    offers: FREE, related: ["panchang", "fastring"] },
  staffbook: {
    title: "Staff Book — Household Staff Salary & Attendance | theHKK",
    cat: "Household staff salary and attendance tracker", type: "FinanceApplication", os: "iOS 17.0 or later",
    desc: "Staff Book is a household staff salary and attendance tracker for iPhone and iPad, for families who pay a maid, cook, driver or guard every month.",
    sum: "Staff Book is a household staff salary and attendance tracker for iPhone and iPad, for families who pay a maid, cook, driver or guard every month. You mark only the absences, and it works out each salary with leaves, advances and bonuses, in English or Hindi, with no sign-up. It is free for 35 days, then a monthly, yearly or one-time lifetime purchase.",
    related: ["worth"] },
  foldterminal: {
    title: "Fold Terminal — SSH Client for iPhone Duo | theHKK",
    cat: "SSH client and terminal emulator for iPhone Duo", type: "DeveloperApplication", os: "iOS 27.0 or later",
    desc: "Fold Terminal is an SSH client and terminal emulator for iPhone Duo and other iPhones, for developers and admins who manage servers from their phone.",
    sum: "Fold Terminal is an SSH client and terminal emulator for iPhone, built first for iPhone Duo, for developers and admins who manage servers from their phone. Half-fold an iPhone Duo and it becomes a pocket laptop, with the terminal on top and a full terminal keyboard below. Keys stay in the device Keychain and there is no account. The first 5 sessions are free with every feature, then it is a monthly or yearly subscription or a one-time lifetime purchase.",
    offers: [["1.99", "Fold Terminal Pro, monthly subscription"], ["9.99", "Fold Terminal Pro, yearly subscription"], ["29.99", "Fold Terminal Lifetime, one-time purchase"]],
    price: "In the US it costs $1.99 a month, $9.99 a year or $29.99 once. The App Store shows the price in your own currency.",
    related: [] },
};
// Short addresses people are likely to guess. GitHub Pages has no server redirects, so each becomes a small forwarding page.
export const REDIRECTS = {
  "fold-terminal": "foldterminal", "foldterminal": "foldterminal", "apps/fold-terminal": "foldterminal",
  "staff-book": "staffbook", "staffbook": "staffbook", "apps/staff-book": "staffbook",
  "panchang": "panchang", "fastring": "fastring", "worth": "worth", "gymloop": "gymloop", "lagna": "lagna",
  "dhruvtara": "dhruvtara", "apps/nakshatra": "dhruvtara",   // the old name; its privacy and support pages forward too, the first release links to them
};
