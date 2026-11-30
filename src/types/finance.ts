import type { Payment, PaymentMethod } from "./payment";


export type { Payment, PaymentMethod };


export type ExpenseType =
  | "servicio"
  | "renta"
  | "material"
  | "transporte"
  | "publicidad"
  | "nomina"
  | "mantenimiento";

export interface Expense {
  id: number;
  amount: number;
  type: ExpenseType;
  payment_method: PaymentMethod;
  comment?: string | null;
  registration_date: string;
  register_user: string;
  status: number;
  description?: string;
}

export interface MonthlyExpenses {
  rent: number;
  material: number;
  transport: number;
  publicity: number;
  maintenance: number;
  service: number;
  payroll: number;
}


export interface CurrentMovement {
  id: number;
  type: "quote" | "sale" | "expense";  
  amount: number;
  payment_method: PaymentMethod;
  registration_date: string;
  register_user: string;
  description: string;
}

export interface CurrentDay {
  date: string; 
  currentMovements: CurrentMovement[]; 
  paymentsTotal: number;
  expensesTotal: number;
  utility: number;
}

export interface PendingPayments {
  documents: number;
  total_pending: number;
  quotes_pending: number;
  sales_pending: number;
}

export interface FinanceDashboard {
  paymentAmount: number;
  expenseAmount: number;
  utility: number;
  pendingPayments: PendingPayments;
  payments: Payment[];
  expenses: Expense[];
  monthlyExpenses: MonthlyExpenses;
  currentDay: CurrentDay;
}

export interface CreateExpenseDto {
  amount: number;
  type: ExpenseType;
  paymentMethod: PaymentMethod;
  comment?: string | null;
}

export interface ApiMessageResponse {
  message: string;
}