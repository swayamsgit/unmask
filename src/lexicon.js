// Rule lexicon for Unmask.
// Every tactic belongs to one stage of the con: hook, trust, pressure, isolation, ask.
// `weight` is how much the tactic adds to the risk score. `critical` tactics set a floor.
// `families` says which scam families the tactic points to.

export const STAGES = {
  hook: { order: 1, label: 'Hook', blurb: 'The reason to engage: a problem, a prize or an offer.' },
  trust: { order: 2, label: 'Trust', blurb: 'Borrowed authority or fake proof so you stop doubting.' },
  pressure: { order: 3, label: 'Pressure', blurb: 'Fear and hurry so you act before you think.' },
  isolation: { order: 4, label: 'Isolation', blurb: 'Cutting you off from people who could stop it.' },
  ask: { order: 5, label: 'The ask', blurb: 'The step that moves money or hands over control.' },
};

export const TACTICS = [
  // ---- HOOK ----
  {
    id: 'kyc_expiry', stage: 'hook', weight: 22, label: 'KYC or account-update threat',
    re: /(\b(kyc|know your customer|pan (card )?(update|link)|aadhaa?r (update|link))\b[^.\n]{0,60}\b(expire|expir\w*|update|pending|incomplete|suspend\w*|block\w*|verify|verification|lapse\w*)|\b(update|complete|verify|re-?do|renew|finish)\b( your)? (re-?)?kyc\b|\bre-?kyc\b)/i,
    explain: 'Banks do not ask you to finish KYC through a text message link or a phone call.',
    families: { bank_kyc: 4 },
  },
  {
    id: 'account_block', stage: 'hook', weight: 18, label: 'Account, card or SIM will be blocked',
    re: /\b(account|a\/c|card|sim|mobile number|upi|wallet|connection|service)\b[^.\n]{0,40}\b(block\w*|suspend\w*|deactivat\w*|frozen|freeze|disconnect\w*|closed|terminat\w*)/i,
    explain: 'A made-up deadline for losing access is the most common opening line.',
    families: { bank_kyc: 2, electricity_bill: 1 },
  },
  {
    id: 'prize', stage: 'hook', weight: 26, label: 'Prize, lottery or free gift',
    re: /(lottery|lucky draw|\bkbc\b|you (have |\')?(just )?won|congratulations[^.\n]{0,40}\b(won|winner|selected|prize|lucky|draw)\b|\bwinner\b|jackpot|gift (card|voucher|hamper)|free (iphone|gift|recharge)|cash ?prize)/i,
    explain: 'You cannot win a contest you never entered. Real prizes never cost a fee.',
    families: { lottery_prize: 4 },
  },
  {
    id: 'parcel', stage: 'hook', weight: 24, label: 'Parcel or courier problem',
    re: /\b(parcel|courier|consignment|shipment|package)\b[^.\n]{0,80}\b(customs|held|seiz\w*|illegal|drugs?|contraband|fedex|dhl|blue ?dart|stuck|undelivered|intercepted|passport|mdma)/i,
    explain: 'Scammers name a courier you may really use, then claim illegal goods were found.',
    families: { courier_customs: 5, digital_arrest: 1 },
  },
  {
    id: 'job_task', stage: 'hook', weight: 24, label: 'Easy online job or task income',
    re: /(part[- ]?time|work from home|\bwfh\b|task[- ]?based|like (and )?(subscribe|youtube|videos?)|data entry|earn (up to |upto )?(₹|rs\.?|inr)?\s?\d|(daily|per day|per hour|weekly) (income|earning|payout|salary)|hiring (urgent|now)|telegram (group|channel))/i,
    explain: 'Real employers do not pay per like, and they do not ask you to deposit money first.',
    families: { job_task: 4 },
  },
  {
    id: 'invest', stage: 'hook', weight: 26, label: 'Guaranteed or very high returns',
    re: /(guaranteed (returns?|profit|income)|assured (returns?|profit)|double your (money|investment)|\b\d{2,3}\s?% (returns?|profit|monthly|weekly)|trading (tips|signals?|group)|crypto (mining|investment|arbitrage)|ipo allotment|stock tips?|\bvip (group|channel)\b|insider (tip|info)|forex)/i,
    explain: 'No legal investment guarantees returns. "Fixed daily profit" is the giveaway.',
    families: { investment: 4 },
  },
  {
    id: 'bill_cut', stage: 'hook', weight: 24, label: 'Electricity or utility cut-off threat',
    re: /(electricity|power|bijli|gas|water)\b[^.\n]{0,60}\b(bill|connection|meter|supply)[^.\n]{0,80}\b(disconnect\w*|cut|tonight|unpaid|overdue|pending|update)/i,
    explain: 'Utilities send notices on paper or the official app. They do not text a personal number to call.',
    families: { electricity_bill: 4 },
  },
  {
    id: 'refund_hook', stage: 'hook', weight: 14, label: 'Refund, cashback or wrong transfer',
    re: /\b(refund|cashback|reversal|excess (payment|amount)|wrongly (sent|transferred|credited)|sent .{0,20}by mistake)\b/i,
    explain: 'A refund only ever goes INTO your account. You never need to enter a PIN to receive it.',
    families: { refund_support: 3, marketplace_qr: 2 },
  },
  {
    id: 'loan_hook', stage: 'hook', weight: 16, label: 'Instant loan, no documents',
    re: /(instant loan|pre-?approved loan|loan (is )?approved|no (cibil|documents? needed|collateral)|low interest loan|loan in \d+ ?(min|minutes))/i,
    explain: 'Loan apps like this grab your contacts and photos, then harass you for repayment.',
    families: { loan_app: 4 },
  },
  {
    id: 'sextortion', stage: 'hook', weight: 24, label: 'Private video or photo threat',
    re: /(nude|obscene|viral|leak\w*|morph\w*)[^.\n]{0,50}\b(video|photos?|pictures?|clip)/i,
    explain: 'These threats are bluffs aimed at shame. Paying never ends them.',
    families: { sextortion: 4 },
  },
  {
    id: 'marketplace', stage: 'hook', weight: 18, label: 'Buyer or seller posing as army, or QR to "receive"',
    re: /(\b(olx|quikr|marketplace)\b|(army|crpf|cisf|bsf|jawan|soldier|transferred)[^.\n]{0,60}(sell|buy|pay|advance|qr|deliver))/i,
    explain: 'Fake buyers send a "payment request" and say to approve it to receive money. That sends money out.',
    families: { marketplace_qr: 4 },
  },
  {
    id: 'police_claim', stage: 'hook', weight: 24, label: 'Police, CBI, customs or court case against you',
    re: /(\bcbi\b|enforcement directorate|narcotics|cyber ?(crime|cell|police)\b[^.\n]{0,30}\b(case|complaint|officer|department)|\bpolice\b|\bcustoms (officer|department|dept)\b|\btrai\b|supreme court|arrest warrant|digital arrest|money laundering|(case|fir|complaint) (has been |is |was )?(registered|filed|lodged)|aadhaa?r (is )?(misused|linked to))/i,
    explain: 'No agency arrests anyone over a call or video chat. "Digital arrest" does not exist in law.',
    families: { digital_arrest: 4, courier_customs: 1 },
  },

  // ---- TRUST ----
  {
    id: 'authority', stage: 'trust', weight: 16, label: 'Claims to be an official',
    re: /(\b(i am|i\'m|this is|calling from|speaking from|messaging from|we are from)\b[^.\n]{0,60}\b(bank|rbi|sbi|hdfc|icici|axis|police|cbi|customs|fedex|dhl|amazon|paytm|income tax|trai|department|cyber|court|officer|inspector|manager|support|executive)|(officer|inspector|sub[- ]?inspector|manager|executive) [a-z]+ (here|speaking))/i,
    explain: 'Anyone can say they are an officer. Ask for a number you look up yourself, then hang up.',
    families: { digital_arrest: 2, bank_kyc: 2, refund_support: 1 },
  },
  {
    id: 'fake_ids', stage: 'trust', weight: 10, label: 'Official-sounding ID or case number',
    re: /\b(badge|id (card|number|no)|employee id|case (number|no|id)|fir (number|no)|reference (number|no|id)|warrant (number|no)|complaint (number|no|id))\b[^.\n]{0,10}[:#]?\s?[A-Z0-9-]{4,}/i,
    explain: 'Made-up reference numbers are there to sound real. They prove nothing.',
    families: { digital_arrest: 2 },
  },
  {
    id: 'fake_proof', stage: 'trust', weight: 8, label: '"100% safe", "government approved" style claims',
    re: /(100\s?% (safe|genuine|secure|legit)|government approved|sebi registered|rbi approved|trusted by|verified (company|platform|account)|official (channel|partner|website))/i,
    explain: 'Trust badges typed into a message are free. Check the regulator\'s own site instead.',
    families: { investment: 1, job_task: 1 },
  },
  {
    id: 'testimonials', stage: 'trust', weight: 10, label: 'Screenshots of other people\'s profits',
    re: /(screenshots? of (profit|earnings?|payments?)|already (earned|withdrawn|received)|\b\d+\s?(\+\s?)?(people|members|users|students) (have )?(earned|joined|withdrawn))/i,
    explain: 'Fake proof of payouts is the standard way to make strangers feel safe.',
    families: { investment: 2, job_task: 2 },
  },

  // ---- PRESSURE ----
  {
    id: 'urgency', stage: 'pressure', weight: 14, label: 'Hurry: act now or within minutes',
    re: /\b(immediately|right now|urgent(ly)?|asap|within (the )?(next )?\d+ ?(min|minutes|mins|hours?|hrs)|today (itself|only)|last (chance|warning|date)|expires? (today|tonight)|before (midnight|\d{1,2}\s?(pm|am))|abhi|turant|jaldi|aaj hi|do it now)\b/i,
    explain: 'Real problems with real institutions are not solved in ten minutes on a call.',
    families: {},
  },
  {
    id: 'threat', stage: 'pressure', weight: 16, label: 'Threat of arrest, fine or permanent loss',
    re: /(arrest\w*|\bjail\b|legal action|\bfir\b|will be (filed|registered)|fine of|penalt\w+|prosecut\w+|blacklist\w*|permanently (blocked|closed|deactivated)|police will|assets? (will be )?(frozen|seized)|seiz\w+)/i,
    explain: 'Fear shuts down careful thinking. That is why every con includes it.',
    families: { digital_arrest: 2 },
  },
  {
    id: 'scarcity', stage: 'pressure', weight: 8, label: 'Limited slots or limited-time offer',
    re: /(limited (slots?|seats?|time|offer|period)|only \d+ (left|slots?|seats?)|offer (ends|expires)|hurry up|few (slots?|seats?) left)/i,
    explain: 'Artificial scarcity pushes you to pay before you check.',
    families: { investment: 1, job_task: 1, lottery_prize: 1 },
  },

  // ---- ISOLATION ----
  {
    id: 'secrecy', stage: 'isolation', weight: 26, label: 'Told to keep it secret or stay on the call',
    re: /(do not (tell|inform|disclose|share (this )?with) (anyone|family|your|any ?one)|don\'?t (tell|inform|disconnect|hang up|cut)|keep (this|it|the case) (confidential|secret|private)|stay on (the )?(line|call|video)|confidential case|do not (contact|talk to|speak to|consult)|(do not|don\'?t) (leave|move out of) (the )?(room|house|camera))/i,
    explain: 'Real officials do not forbid you from speaking to family or your own bank.',
    families: { digital_arrest: 3 },
  },

  // ---- THE ASK ----
  {
    id: 'ask_otp', stage: 'ask', weight: 30, critical: true, label: 'Asks for an OTP, PIN, CVV or password',
    re: /((share|send|tell|give|provide|enter|read( out)?|forward|type)\b[^.\n]{0,30}\b(otp|one[- ]time password|verification code|cvv|\bpin\b|password|passcode|mpin)|\b(otp|cvv|\bpin\b|mpin)\b[^.\n]{0,20}\b(share|send|tell|give|read out|forward))/i,
    explain: 'No genuine bank, courier or officer ever needs your OTP, PIN or CVV.',
    families: { bank_kyc: 2, refund_support: 2 },
    negatable: true,
  },
  {
    id: 'ask_card', stage: 'ask', weight: 24, label: 'Asks for card details',
    re: /(card (number|details|no)|debit card|credit card|expiry date)\b[^.\n]{0,40}\b(share|send|enter|provide|verify|update|confirm)/i,
    explain: 'Card details typed into a link or read over a call are used within minutes.',
    families: { bank_kyc: 2 },
    negatable: true,
  },
  {
    id: 'ask_link', stage: 'ask', weight: 12, label: 'Asks you to tap a link or install an app',
    re: /\b(click|tap|open|visit|download|install|login|log in|update)\b[^.\n]{0,30}\b(link|below|here|apk|app|website|portal|http)/i,
    explain: 'Open the bank or company app yourself instead of using a link sent to you.',
    families: { bank_kyc: 1, loan_app: 1 },
  },
  {
    id: 'ask_remote', stage: 'ask', weight: 32, critical: true, label: 'Asks you to install a remote-access app',
    re: /\b(anydesk|any desk|teamviewer|quick ?support|rustdesk|airdroid|screen ?shar\w+|remote (access|support|desktop)|alpemix)\b/i,
    explain: 'A remote-access app lets the caller see your screen and drive your bank app.',
    families: { refund_support: 4 },
  },
  {
    id: 'ask_payment', stage: 'ask', weight: 28, critical: false, label: 'Asks for a payment or fee',
    re: /((\b(pay|transfer|deposit|send|remit)\b[^.\n]{0,40}(₹|rs\.?|inr|rupees|\b\d{3,}\b))|((registration|processing|clearance|customs|security|refundable|advance|token|activation|verification|handling|delivery|release|insurance|gst|tax|unlock) (fee|fees|charge|charges|deposit|amount|payment))|(collect request|payment request|approve (the |this )?request|accept (the |this )?request|scan (the |this )?qr|enter (your )?upi pin))/i,
    unless: /(\b(pay|send|transfer)\b[^.\n]{0,15}\b(me|you)\b[^.\n]{0,10}\bback\b|\bi(\'ll| will) (send|pay|transfer|gpay|upi)|\bsend (it )?(on|via|through) (gpay|upi|phonepe|paytm)\b)/i,
    explain: 'Upfront fees to get something, release something or stay out of trouble are the whole point of the con.',
    families: { courier_customs: 2, lottery_prize: 2, job_task: 2, marketplace_qr: 2, investment: 1, loan_app: 2 },
  },
  {
    id: 'ask_safe_account', stage: 'ask', weight: 34, critical: true, label: 'Asks you to move money to a "safe" or "verification" account',
    re: /(safe account|rbi (escrow )?account|verification account|secur(e|ed) account|transfer\b[^.\n]{0,40}\b(for|to) (verification|safety|safe ?keeping|investigation)|(verify|check) your (funds|money|savings))/i,
    explain: 'There is no safe account. Moving money for "verification" is the theft itself.',
    families: { digital_arrest: 4 },
  },
  {
    id: 'ask_receive_pin', stage: 'ask', weight: 34, critical: true, label: 'Says to enter your UPI PIN to receive money',
    re: /((to (receive|get|collect|claim)|for (receiving|getting|collecting))\b[^.\n]{0,50}\b(enter|put|type|use)\b[^.\n]{0,20}\b(upi )?(pin|mpin)|\b(enter|put|type|use)\b[^.\n]{0,20}\b(upi )?(pin|mpin)\b[^.\n]{0,25}\bto (receive|get|collect|claim))/i,
    explain: 'You never enter a PIN to receive money. A PIN is only for paying out.',
    families: { marketplace_qr: 3, refund_support: 2, lottery_prize: 1 },
  },
  {
    id: 'ask_documents', stage: 'ask', weight: 14, label: 'Asks for Aadhaar, PAN or selfie documents',
    re: /(aadhaa?r|pan (card|number)|selfie|passport|driving licen[cs]e)\b[^.\n]{0,40}\b(share|send|upload|submit|verify|provide|photo|copy)/i,
    explain: 'Identity documents sent to a stranger are used for loan fraud and SIM swaps.',
    families: { loan_app: 2, job_task: 1, bank_kyc: 1 },
    negatable: true,
  },
];

export const FAMILIES = {
  bank_kyc: {
    name: 'Bank KYC / account-block fraud',
    how: 'A text or call says your account will be blocked unless you "update KYC", then steers you to a fake link or asks for your OTP.',
    real: 'Real banks never ask for KYC, OTP or PIN through links, calls or messages.',
  },
  digital_arrest: {
    name: '"Digital arrest" / fake police or CBI',
    how: 'A fake officer claims a parcel or your Aadhaar is tied to a crime, keeps you on video, and tells you to move money to a "safe account".',
    real: 'No agency arrests or interrogates anyone over a video call, and none asks for money to clear a case.',
  },
  courier_customs: {
    name: 'Fake courier or customs hold',
    how: 'A "courier company" says your parcel has illegal items or needs a fee, then hands you to a fake officer.',
    real: 'Real couriers contact you through the tracking page and never collect fees through personal UPI.',
  },
  job_task: {
    name: 'Part-time job / task scam',
    how: 'You earn small first payouts for easy tasks, then are told to deposit larger amounts to "unlock" the earnings.',
    real: 'Real employers do not make you pay to work or to withdraw your pay.',
  },
  lottery_prize: {
    name: 'Lottery, KBC or prize scam',
    how: 'You are told you won something and must pay a fee, tax or "processing charge" to receive it.',
    real: 'Real prizes do not require an upfront fee, and you cannot win a draw you did not enter.',
  },
  investment: {
    name: 'Investment or trading-group scam',
    how: 'A group shows fake profits, you invest small and see fake gains, then are blocked from withdrawing larger sums.',
    real: 'Regulated investments never guarantee returns. Check the adviser on the SEBI site.',
  },
  electricity_bill: {
    name: 'Electricity bill disconnection scam',
    how: 'A message says power will be cut tonight unless you call a number or pay a small amount through a link.',
    real: 'Utilities do not disconnect on the same day by text, and they do not ask you to call a mobile number.',
  },
  loan_app: {
    name: 'Instant-loan app or harassment loan',
    how: 'An app gives a small loan, takes contacts and photos, then threatens to shame you for repayment.',
    real: 'Check that a lender is on the RBI list of digital lending apps before installing it.',
  },
  refund_support: {
    name: 'Fake refund / customer-care remote-access scam',
    how: 'A fake support agent offers a refund, gets you to install a remote-access app, and empties the account.',
    real: 'Refunds come back to the original payment method. Support never needs control of your phone.',
  },
  marketplace_qr: {
    name: 'Marketplace buyer or QR "receive money" scam',
    how: 'A "buyer" sends a QR or payment request and says to scan it or approve it to receive payment. That sends money out.',
    real: 'Receiving money never needs a PIN, a scan or an approval.',
  },
  sextortion: {
    name: 'Sextortion / private video blackmail',
    how: 'A video call or chat is recorded, then used to demand money with the threat of sharing it.',
    real: 'Paying does not stop it. Cut contact, save evidence, and report it.',
  },
  generic: {
    name: 'Unclassified suspicious message',
    how: 'The message uses several known pressure tactics, but does not match one scam type clearly.',
    real: 'When in doubt, contact the organisation using a number you look up yourself.',
  },
};

export const OFFICIAL_DOMAINS = [
  'sbi.co.in', 'onlinesbi.sbi', 'hdfcbank.com', 'icicibank.com', 'axisbank.com', 'kotak.com', 'pnbindia.in',
  'bankofbaroda.in', 'canarabank.com', 'unionbankofindia.co.in', 'indusind.com', 'yesbank.in', 'idfcfirstbank.com',
  'paytm.com', 'phonepe.com', 'amazon.in', 'amazon.com', 'flipkart.com', 'irctc.co.in', 'uidai.gov.in', 'incometax.gov.in',
  'cybercrime.gov.in', 'rbi.org.in', 'npci.org.in', 'sebi.gov.in', 'epfindia.gov.in', 'google.com', 'whatsapp.com',
  'bluedart.com', 'dhl.com', 'fedex.com', 'indiapost.gov.in', 'jio.com', 'airtel.in', 'tatapower.com',
];

export const SUSPICIOUS_TLDS = [
  'top', 'xyz', 'click', 'icu', 'online', 'site', 'live', 'shop', 'vip', 'cc', 'buzz', 'cfd', 'sbs', 'info', 'link',
  'work', 'rest', 'monster', 'bond', 'cyou', 'support', 'help', 'loan', 'win', 'gq', 'tk', 'ml', 'cf', 'ga',
];

export const URL_SHORTENERS = ['bit.ly', 'tinyurl.com', 't.co', 'cutt.ly', 'rb.gy', 'is.gd', 'shorturl.at', 'tiny.cc', 'goo.gl', 'rebrand.ly', 'wa.link'];

export const BRAND_WORDS = [
  'sbi', 'hdfc', 'icici', 'axis', 'kotak', 'pnb', 'paytm', 'phonepe', 'gpay', 'amazon', 'flipkart', 'jio', 'airtel',
  'epfo', 'incometax', 'income-tax', 'uidai', 'aadhaar', 'customs', 'fedex', 'dhl', 'bluedart', 'irctc', 'rbi', 'kyc',
  'refund', 'verify', 'update', 'support', 'bank', 'secure', 'login', 'claim', 'reward', 'electricity', 'bijli',
];

export const BENIGN_PATTERNS = {
  // Sentence tells you NOT to share: a warning, not an ask.
  warning: /\b(do not|don\'?t|never|dont|should not|shouldn\'?t)\b[^.\n]{0,30}\b(share|disclose|reveal|give|tell|forward|send)\b/i,
  // Bank debit/credit alert.
  txnAlert: /\b(debited|credited|spent|withdrawn|received)\b[^.\n]{0,60}\b(a\/c|account|card|xx\d{2,}|\*{2,}\d{2,})/i,
  // Standard OTP delivery message.
  // OTP handed to a real person at the door or at the start of a ride.
  handover: /(delivery (partner|agent|executive|boy|person)|\bdriver\b|\brider\b|at (the )?(door|delivery)|on arrival|to start (the )?(trip|ride)|only at)/i,
  otpDelivery: /(\b\d{4,8}\b\s+is (your|the) (otp|one[- ]time|verification|login)|(your|the) (otp|one[- ]time password|verification code) (for|is|to)\b)/i,
};
