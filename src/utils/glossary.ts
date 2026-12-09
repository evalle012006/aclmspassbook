// Plain-language explanations shown behind "What is this?" links.
// Only the English text is displayed for now. The Filipino strings are
// DRAFTS and must be reviewed by branch staff before being shown to clients.

export const GLOSSARY = {
  mcbu: {
    title: "My Savings (MCBU)",
    en: "A small amount is saved from every payment you make. You can withdraw your savings once they are above the minimum balance, or when you close your account.",
    fil: "Bahagi ng bawat bayad mo na napupunta sa ipon mo. Puwede mo itong i-withdraw kapag lampas na sa minimum na balanse, o kapag isinara mo ang account mo.",
  },
  csf: {
    title: "Group Leader Savings (CSF)",
    en: "Extra savings for group leaders, on top of your MCBU. The amount depends on how many members are in your group.",
    fil: "Karagdagang ipon para sa mga group leader, bukod sa MCBU. Depende ito sa dami ng miyembro sa grupo mo.",
  },
  laf: {
    title: "Loan Application (LAF)",
    en: "The form you filled out to ask for a loan.",
    fil: "Ang porma na pinunan mo para mag-apply ng loan.",
  },
  ci: {
    title: "Application Review (Credit Investigation)",
    en: "Before approving or declining your application, our officer visits or interviews you to check your details.",
    fil: "Bago aprubahan o tanggihan ang aplikasyon mo, bibisitahin o kakausapin ka ng aming opisyal para i-check ang impormasyon mo.",
  },
} as const;

export type GlossaryKey = keyof typeof GLOSSARY;
