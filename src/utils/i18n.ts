// English and Filipino text for the main screens. The Filipino lines are
// DRAFTS: have branch staff review them before release. Screens not yet
// translated (Applications, Profile, OTP, change password) stay in English.

export type Language = "en" | "fil";

type Entry = { en: string; fil: string };

export const STRINGS = {
  // Tabs and titles
  "tab.home": { en: "Home", fil: "Home" },
  "tab.loans": { en: "Loans", fil: "Loan" },
  "tab.savings": { en: "Savings", fil: "Ipon" },
  "tab.more": { en: "More", fil: "Iba pa" },
  "title.myLoans": { en: "My Loans", fil: "Mga Loan Ko" },
  "title.mySavings": { en: "My Savings", fil: "Ipon Ko" },
  "title.more": { en: "More", fil: "Iba Pa" },
  "title.help": { en: "Help", fil: "Tulong" },
  "title.payments": { en: "Payment History", fil: "Kasaysayan ng Bayad" },

  // Greetings
  "greet.morning": { en: "Good morning", fil: "Magandang umaga" },
  "greet.afternoon": { en: "Good afternoon", fil: "Magandang hapon" },
  "greet.evening": { en: "Good evening", fil: "Magandang gabi" },

  // Units
  "unit.days": { en: "days", fil: "araw" },
  "unit.weeks": { en: "weeks", fil: "linggo" },

  // Home
  "home.todayPayment": { en: "Today's payment", fil: "Bayad ngayon" },
  "home.weeklyPayment": { en: "Your weekly payment", fil: "Lingguhang bayad mo" },
  "home.paidToday": { en: "Paid today ✓", fil: "Nabayaran na ngayon ✓" },
  "home.noPaymentYet": { en: "No payment recorded yet today", fil: "Wala pang naitalang bayad ngayon" },
  "home.lastPayment": { en: "Last payment: {d}", fil: "Huling bayad: {d}" },
  "home.pastDue": { en: "Past due: {a}", fil: "Lampas na sa takdang bayad: {a}" },
  "home.talkLO": { en: "Please talk to your Loan Officer.", fil: "Makipag-usap po sa inyong Loan Officer." },
  "home.noLoan": { en: "No active loan", fil: "Walang aktibong loan" },
  "home.noLoanBody": {
    en: "You don't have a loan right now. Your savings are still safe and shown below.",
    fil: "Wala kayong loan ngayon. Ligtas pa rin ang ipon ninyo at makikita sa ibaba.",
  },
  "home.myLoan": { en: "My Loan", fil: "Loan Ko" },
  "home.balanceLeft": { en: "Balance left", fil: "Natitirang balanse" },
  "home.paidOf": { en: "{n} of {t} {u} paid", fil: "{n} sa {t} {u} ang nabayaran" },
  "home.missed": { en: " · {m} missed", fil: " · {m} ang hindi nabayaran" },
  "home.expectedFinish": { en: "Expected to finish: {d}", fil: "Inaasahang matatapos: {d}" },
  "home.seeHistory": { en: "See payment history", fil: "Tingnan ang kasaysayan ng bayad" },
  "home.showQr": { en: "Show my QR", fil: "Ipakita ang QR ko" },
  "home.payments": { en: "Payments", fil: "Mga Bayad" },
  "home.mySavings": { en: "My Savings", fil: "Ipon Ko" },
  "home.needsAttention": { en: "Your account needs attention", fil: "Kailangan ng atensyon ang account ninyo" },
  "home.talkLOorBM": {
    en: "Please talk to your Loan Officer or Branch Manager.",
    fil: "Makipag-usap po sa inyong Loan Officer o Branch Manager.",
  },
  "home.groupLeader": { en: "Group Leader", fil: "Group Leader" },

  // Loans
  "loans.empty": { en: "You don't have any loans on record yet.", fil: "Wala pa kayong naitalang loan." },
  "loans.cycle": { en: "Loan cycle {n}", fil: "Loan cycle {n}" },
  "loans.started": { en: "Started {d}", fil: "Nagsimula noong {d}" },
  "loans.transferred": { en: "Transferred", fil: "Inilipat" },
  "loans.transferredOn": { en: "Transferred on {d}", fil: "Inilipat noong {d}" },
  "loans.amountReleased": { en: "Amount released", fil: "Inilabas na halaga" },
  "loans.reason": { en: "Reason: {r}", fil: "Dahilan: {r}" },
  "loans.dailyPayment": { en: "Daily payment", fil: "Arawang bayad" },
  "loans.weeklyPayment": { en: "Weekly payment", fil: "Lingguhang bayad" },
  "loans.seePayments": { en: "See payments", fil: "Tingnan ang mga bayad" },
  "status.active": { en: "Active", fil: "Aktibo" },
  "status.pending": { en: "Waiting for release", fil: "Naghihintay ng release" },
  "status.completed": { en: "Fully paid", fil: "Bayad na lahat" },
  "status.closed": { en: "Closed early", fil: "Maagang isinara" },

  // Payments
  "pay.missedCount": { en: "Missed payments: {n}", fil: "Hindi nabayaran: {n}" },
  "pay.lateCount": { en: "Times late: {n}", fil: "Beses na huli: {n}" },
  "pay.made": { en: "Payments made", fil: "Nabayarang beses" },
  "pay.paidMonth": { en: "Paid: {a}", fil: "Nabayaran: {a}" },
  "pay.missed": { en: "Missed payment", fil: "Hindi nabayaran" },
  "pay.late": { en: "Late payment", fil: "Huling bayad" },
  "pay.fullyPaid": { en: "Loan fully paid", fil: "Bayad na ang loan" },
  "pay.saved": { en: "Saved: {a}", fil: "Naipon: {a}" },
  "pay.balanceAfter": { en: "Balance after: {a}", fil: "Balanse pagkatapos: {a}" },
  "pay.empty": { en: "No payments have been recorded for this loan yet.", fil: "Wala pang naitalang bayad sa loan na ito." },
  "pay.share": { en: "Share receipt", fil: "I-share ang resibo" },
  "pay.shareStatement": { en: "Share statement", fil: "I-share ang statement" },

  // Savings
  "sav.title": { en: "My Savings (MCBU)", fil: "Ipon Ko (MCBU)" },
  "sav.canWithdraw": { en: "Can I withdraw?", fil: "Puwede ba akong mag-withdraw?" },
  "sav.yes": {
    en: "Yes. You must keep at least {min} in savings, so you can withdraw up to {max}.",
    fil: "Opo. Kailangang may natitirang hindi bababa sa {min} sa ipon ninyo, kaya puwede kayong mag-withdraw ng hanggang {max}.",
  },
  "sav.notYet": {
    en: "Not yet. Your savings must be more than {min} before you can withdraw.",
    fil: "Hindi pa po. Dapat lampas sa {min} ang ipon ninyo bago kayo makapag-withdraw.",
  },
  "sav.noMin": { en: "There is no minimum balance you need to keep.", fil: "Walang minimum na balanse na kailangang itira." },
  "sav.generic": {
    en: "You can withdraw your savings once they are above the minimum balance.",
    fil: "Puwede kayong mag-withdraw kapag lampas na sa minimum na balanse ang ipon ninyo.",
  },
  "sav.close": {
    en: "When you close your account, you can withdraw all of your savings.",
    fil: "Kapag isinara ninyo ang account, puwede ninyong i-withdraw ang lahat ng ipon.",
  },
  "sav.tellLO": { en: "To withdraw, please tell your Loan Officer.", fil: "Para mag-withdraw, sabihin po sa inyong Loan Officer." },
  "sav.csf": { en: "Group Leader Savings (CSF)", fil: "Ipon ng Group Leader (CSF)" },
  "sav.history": { en: "Withdrawal history", fil: "Kasaysayan ng withdrawal" },
  "sav.none": { en: "You have no withdrawals yet.", fil: "Wala pa kayong withdrawal." },
  "sav.requested": { en: "Requested {d}", fil: "Hiniling noong {d}" },
  "sav.approved": { en: "Approved", fil: "Aprubado" },
  "sav.notApproved": { en: "Not approved", fil: "Hindi naaprubahan" },
  "sav.waiting": { en: "Waiting for approval", fil: "Naghihintay ng approval" },
  "sav.approvedOn": { en: "Approved {d}", fil: "Naaprubahan noong {d}" },
  "sav.decidedOn": { en: "Decided {d}", fil: "Napagpasyahan noong {d}" },

  // More
  "more.qr": { en: "My QR Code", fil: "QR Code Ko" },
  "more.qrHint": { en: "Show this when you pay", fil: "Ipakita ito kapag magbabayad" },
  "more.groupCollect": { en: "Group Collection", fil: "Koleksyon ng Grupo" },
  "more.groupCollectHint": { en: "Send your group's payments to your loan officer", fil: "Ipadala sa loan officer ang bayad ng grupo" },
  "more.app": { en: "My Loan Application", fil: "Aplikasyon Ko sa Loan" },
  "more.appHint": { en: "See where your application is", fil: "Tingnan kung nasaan na ang aplikasyon" },
  "more.profile": { en: "My Profile", fil: "Profile Ko" },
  "more.profileHint": { en: "Your details and security", fil: "Mga detalye at seguridad" },
  "more.password": { en: "Change Password", fil: "Palitan ang Password" },
  "more.help": { en: "Help and questions", fil: "Tulong at mga tanong" },
  "more.helpHint": { en: "Answers to common questions", fil: "Sagot sa mga karaniwang tanong" },
  "more.tour": { en: "Show the app tour", fil: "Ipakita ang tour ng app" },
  "more.textSize": { en: "Text size", fil: "Laki ng letra" },
  "more.language": { en: "Language", fil: "Wika" },
  "more.needHelp": { en: "Need help?", fil: "Kailangan ng tulong?" },
  "more.needHelpBody": {
    en: "For questions about a payment, your savings or your account, please talk to your Loan Officer or your Branch Manager.",
    fil: "Para sa tanong tungkol sa bayad, ipon o account ninyo, makipag-usap po sa inyong Loan Officer o Branch Manager.",
  },
  "more.signOut": { en: "Sign out", fil: "Mag-sign out" },
  "size.normal": { en: "Normal", fil: "Karaniwan" },
  "size.large": { en: "Large", fil: "Malaki" },
  "size.xlarge": { en: "Extra large", fil: "Pinakamalaki" },
  "lang.en": { en: "English", fil: "English" },
  "lang.fil": { en: "Filipino", fil: "Filipino" },

  // Common
  "common.back": { en: "Back", fil: "Bumalik" },
  "common.next": { en: "Next", fil: "Susunod" },
  "common.skip": { en: "Skip", fil: "Laktawan" },
  "common.getStarted": { en: "Get started", fil: "Simulan" },
  "common.tryAgain": { en: "Try again", fil: "Subukan muli" },
} satisfies Record<string, Entry>;

export type StringKey = keyof typeof STRINGS;

export function translate(lang: Language, key: StringKey, vars?: Record<string, string | number>): string {
  const entry: Entry = STRINGS[key];
  let text = lang === "fil" ? entry.fil : entry.en;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) text = text.split(`{${k}}`).join(String(v));
  }
  return text;
}
