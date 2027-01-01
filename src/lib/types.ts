export type TxType = "income" | "expense" | "loan_in" | "loan_out" | "repay_out" | "repay_in";

export const EXPENSE_CATEGORIES = ["Oziq-ovqat", "Transport", "Aloqa va internet", "Ish xarajatlari", "Boshqa"] as const;
export const INCOME_CATEGORIES = ["Loyiha tushumi", "Boshqa kirim"] as const;

export type Account = "cash" | "card";
export const ACCOUNT_LABEL: Record<Account, string> = { cash: "Naqd", card: "Karta" };

export interface ParsedEntry {
  kind: TxType;
  amount: number;
  category: string | null;
  project: string | null;
  party: string | null;
  note: string | null;
  due: string | null; // YYYY-MM-DD
  occurredOn: string | null; // YYYY-MM-DD (bo'sh bo'lsa: hozir)
  account?: Account | null; // bo'sh bo'lsa: karta
  existingDebt?: boolean; // avvaldan bor qarz: qarz qatori yaratiladi, balansga ta'sir qilmaydi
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
