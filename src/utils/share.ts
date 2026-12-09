import { Share } from "react-native";
import type { Loan, Payment } from "@/types/api";
import { formatDate, peso } from "./format";

const FOOT = "Record from the AmberCash PH app. For official copies, please ask your branch.";

export function receiptText(p: Payment, loan?: Loan): string {
  const lines = [
    "AmberCash PH - Payment record",
    `Date: ${formatDate(p.dateAdded, "weekday")}`,
    `Amount paid: ${peso(p.paymentCollection)}`,
  ];
  if ((p.mcbuCol ?? 0) > 0) lines.push(`Added to savings: ${peso(p.mcbuCol)}`);
  if (p.loanBalance != null) lines.push(`Loan balance after: ${peso(p.loanBalance)}`);
  if (p.mispayment) lines.push("Note: marked as a missed payment");
  if (loan?.loanCycle != null) lines.push(`Loan cycle: ${loan.loanCycle}`);
  lines.push("", FOOT);
  return lines.join("\n");
}

export function statementText(payments: Payment[], loan?: Loan): string {
  const lines = ["AmberCash PH - Payment statement"];
  if (loan?.loanCycle != null) lines.push(`Loan cycle: ${loan.loanCycle}`);
  if (loan) lines.push(`Balance left: ${peso(loan.loanBalance)}`);
  lines.push("");
  // Latest 30 so the message stays a readable length.
  for (const p of payments.slice(0, 30)) {
    lines.push(`${formatDate(p.dateAdded, "short")}  ${p.mispayment ? "MISSED" : peso(p.paymentCollection)}`);
  }
  if (payments.length > 30) lines.push(`...and ${payments.length - 30} earlier payments`);
  lines.push("", FOOT);
  return lines.join("\n");
}

export function shareText(message: string) {
  return Share.share({ message });
}
