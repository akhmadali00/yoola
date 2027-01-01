export type TxType = "income" | "expense" | "loan_in" | "loan_out" | "repay_out" | "repay_in";

export const EXPENSE_CATEGORIES = ["Oziq-ovqat", "Transport", "Aloqa va internet", "Ish xarajatlari", "Boshqa"] as const;
export const INCOME_CATEGORIES = ["Loyiha tushumi", "Boshqa kirim"] as const;

export interface ParsedEntry {
  kind: TxType;
  amount: number;
  category: string | null;
  project: string | null;
  party: string | null;
  note: string | null;
  due: string | null; // YYYY-MM-DD
  occurredOn: string | null; // YYYY-MM-DD (bo'sh bo'lsa: hozir)
}

export const KIND_LABEL: Record<TxType, string> = {
  income: "Kirim",
  expense: "Chiqim",
  loan_in: "Qarz oldim",
  loan_out: "Qarz berdim",
  repay_out: "Qarz to'ladim",
  repay_in: "Qarz qaytarildi",
};

export interface DebtRow {
  id: string;
  direction: "borrowed" | "lent";
  party: string;
  principal: number;
  due_date: string | null;
  created_at: string;
  repaid: number;
}
