"use client";

import { useState, useEffect, useCallback } from "react";

type TransactionType = "income" | "expense";

interface Transaction {
  id: string;
  title: string;
  amount: number;
  type: TransactionType;
  category: string;
  date: string;
  created_at?: string;
}

interface ExpenseTrackerProps {
  readonlyMode?: boolean;
}

const CATEGORIES = [
  "Fertilizer",
  "Items",
  "Transport",
  "Salary",
  "Insecticides",
  "Other",
];

export default function ExpenseTracker({
  readonlyMode = false,
}: ExpenseTrackerProps) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<TransactionType>("expense");
  const [category, setCategory] = useState("Fertilizer");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("All");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to load transactions");
      }
      const rows: Transaction[] = Array.isArray(data.expenses)
        ? data.expenses.map((row: Transaction) => ({
            ...row,
            amount: Number(row.amount),
            type: row.type === "income" ? "income" : "expense",
          }))
        : [];
      setTransactions(rows);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not load transactions"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const resetForm = () => {
    setTitle("");
    setAmount("");
    setType("expense");
    setCategory("Fertilizer");
    setEditingId(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readonlyMode || submitting) return;

    const numericAmount = parseFloat(amount);
    if (!title.trim() || isNaN(numericAmount) || numericAmount <= 0) return;

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const isoDate = new Date().toISOString().split("T")[0];

      if (editingId) {
        // දැනට /api route එකේ PATCH නැති නිසා edit සඳහා පරණ record එක delete කර අලුත් එක insert කරයි
        const delRes = await fetch(
          `/api?id=${encodeURIComponent(editingId)}`,
          { method: "DELETE" }
        );
        const delData = await delRes.json();
        if (!delRes.ok) {
          throw new Error(delData.error || "Failed to update transaction");
        }

        const postRes = await fetch("/api", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: title.trim(),
            amount: numericAmount,
            type,
            category,
            date: isoDate,
          }),
        });
        const postData = await postRes.json();
        if (!postRes.ok) {
          throw new Error(postData.error || "Failed to save updated transaction");
        }

        const updatedTx: Transaction = {
          ...postData.expense,
          amount: Number(postData.expense.amount),
          type: postData.expense.type === "income" ? "income" : "expense",
        };

        setTransactions((prev) => [
          updatedTx,
          ...prev.filter((tx) => tx.id !== editingId),
        ]);
        resetForm();
        return;
      }

      const res = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          amount: numericAmount,
          type,
          category,
          date: isoDate,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to add transaction");
      }

      const newTx: Transaction = {
        ...data.expense,
        amount: Number(data.expense.amount),
        type: data.expense.type === "income" ? "income" : "expense",
      };

      setTransactions((prev) => [newTx, ...prev]);
      resetForm();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Operation failed"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartEdit = (tx: Transaction) => {
    if (readonlyMode) return;
    setEditingId(tx.id);
    setTitle(tx.title);
    setAmount(String(tx.amount));
    setType(tx.type);
    setCategory(tx.category);
  };

  const handleDelete = async (id: string) => {
    if (readonlyMode || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch(`/api?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete transaction");
      }

      setTransactions((prev) => prev.filter((tx) => tx.id !== id));
      if (editingId === id) {
        resetForm();
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Delete failed"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCSV = () => {
    if (transactions.length === 0) return;

    const headers = ["Date", "Title", "Category", "Type", "Amount (LKR)"];
    const escapeCSV = (val: string | number) =>
      `"${String(val).replace(/"/g, '""')}"`;

    const rows = transactions.map((tx) =>
      [tx.date, tx.title, tx.category, tx.type, tx.amount.toFixed(2)]
        .map(escapeCSV)
        .join(",")
    );

    const csvContent = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    const today = new Date().toISOString().split("T")[0];
    link.href = url;
    link.download = `expenses-${today}.csv`;
    link.click();

    URL.revokeObjectURL(url);
  };

  const filteredTransactions = transactions.filter((tx) => {
    const matchesSearch = tx.title
      .toLowerCase()
      .includes(searchQuery.toLowerCase().trim());
    const matchesCategory =
      filterCategory === "All" || tx.category === filterCategory;
    return matchesSearch && matchesCategory;
  });

  const totalIncome = transactions
    .filter((tx) => tx.type === "income")
    .reduce((sum, tx) => sum + tx.amount, 0);

  const totalExpense = transactions
    .filter((tx) => tx.type === "expense")
    .reduce((sum, tx) => sum + tx.amount, 0);

  const balance = totalIncome - totalExpense;

  const categoryBreakdown = CATEGORIES.map((cat) => {
    const catTotal = transactions
      .filter((tx) => tx.type === "expense" && tx.category === cat)
      .reduce((sum, tx) => sum + tx.amount, 0);
    const percentage = totalExpense > 0 ? (catTotal / totalExpense) * 100 : 0;
    return { category: cat, amount: catTotal, percentage };
  })
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const formatLKR = (num: number) =>
    `Rs. ${num.toLocaleString("en-LK", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  return (
    <div className="w-full max-w-2xl space-y-6 rounded-2xl bg-zinc-900 p-6 text-white shadow-2xl">
      <div className="flex items-center justify-center gap-3">
        <h1 className="text-center text-2xl font-bold tracking-tight">
          Expense Tracker
        </h1>
        {readonlyMode && (
          <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-medium text-amber-400">
            View Only
          </span>
        )}
      </div>

      {errorMsg && (
        <div className="flex items-center justify-between rounded-xl bg-rose-950/70 px-4 py-2.5 text-xs text-rose-200 ring-1 ring-rose-500/40">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={loadTransactions}
            className="ml-3 rounded-lg bg-rose-800 px-2.5 py-1 font-medium text-white hover:bg-rose-700"
          >
            Retry
          </button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-zinc-800 p-4">
          <p className="text-xs text-zinc-400">Balance</p>
          <p
            className={`mt-1 text-lg font-bold ${
              balance >= 0 ? "text-amber-400" : "text-red-400"
            }`}
          >
            {formatLKR(balance)}
          </p>
        </div>
        <div className="rounded-xl bg-zinc-800 p-4">
          <p className="text-xs text-zinc-400">Total Income</p>
          <p className="mt-1 text-lg font-bold text-emerald-400">
            {formatLKR(totalIncome)}
          </p>
        </div>
        <div className="rounded-xl bg-zinc-800 p-4">
          <p className="text-xs text-zinc-400">Total Expense</p>
          <p className="mt-1 text-lg font-bold text-rose-400">
            {formatLKR(totalExpense)}
          </p>
        </div>
      </div>

      {/* Category Expense Progress Bars */}
      {totalExpense > 0 && (
        <div className="space-y-3 rounded-xl bg-zinc-800/70 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-300">
              Expense Breakdown by Category
            </h2>
            <span className="text-xs text-zinc-400">
              Total: {formatLKR(totalExpense)}
            </span>
          </div>

          <div className="space-y-2.5">
            {categoryBreakdown.map((item) => (
              <div key={item.category} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-200">
                    {item.category}
                  </span>
                  <span className="font-mono text-zinc-400">
                    {formatLKR(item.amount)} ({item.percentage.toFixed(1)}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-700">
                  <div
                    className="h-full rounded-full bg-amber-500 transition-all duration-300"
                    style={{ width: `${Math.min(item.percentage, 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add / Edit Transaction Form */}
      {!readonlyMode && (
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          <input
            type="text"
            placeholder="Title (e.g., Lunch, Salary)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={submitting}
            className="rounded-xl bg-zinc-800 px-4 py-2.5 text-sm outline-none ring-zinc-700 focus:ring-2 disabled:opacity-50"
          />
          <input
            type="number"
            step="0.01"
            placeholder="Amount (Rs.)"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            disabled={submitting}
            className="rounded-xl bg-zinc-800 px-4 py-2.5 text-sm outline-none ring-zinc-700 focus:ring-2 disabled:opacity-50"
          />
          <select
            value={type}
            onChange={(e) => setType(e.target.value as TransactionType)}
            disabled={submitting}
            className="rounded-xl bg-zinc-800 px-4 py-2.5 text-sm outline-none ring-zinc-700 focus:ring-2 disabled:opacity-50"
          >
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            disabled={submitting}
            className="rounded-xl bg-zinc-800 px-4 py-2.5 text-sm outline-none ring-zinc-700 focus:ring-2 disabled:opacity-50"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="flex gap-2 sm:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded-xl bg-amber-500 py-2.5 text-sm font-semibold text-black transition hover:bg-amber-400 active:scale-[0.99] disabled:opacity-60"
            >
              {submitting
                ? "Saving..."
                : editingId
                  ? "Update Transaction"
                  : "Add Transaction"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                disabled={submitting}
                className="rounded-xl bg-zinc-700 px-4 py-2.5 text-sm font-medium text-zinc-200 transition hover:bg-zinc-600 disabled:opacity-50"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      )}

      {/* Search & Category Filter */}
      <div className="space-y-3 border-t border-zinc-800 pt-4">
        <input
          type="text"
          placeholder="Search by title..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full rounded-xl bg-zinc-800 px-4 py-2 text-sm outline-none ring-zinc-700 focus:ring-2"
        />

        <div className="flex flex-wrap gap-2">
          {["All", ...CATEGORIES].map((cat) => (
            <button
              key={cat}
              onClick={() => setFilterCategory(cat)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                filterCategory === cat
                  ? "bg-amber-500 text-black"
                  : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Transactions List */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-zinc-400">
            Recent Transactions
          </h2>
          <div className="flex items-center gap-2">
            <span className="text-xs text-zinc-500">
              Showing {filteredTransactions.length} of {transactions.length}
            </span>
            <button
              type="button"
              onClick={loadTransactions}
              disabled={loading}
              className="rounded-lg bg-zinc-800 px-2.5 py-1 text-xs font-medium text-zinc-300 transition hover:bg-zinc-700 disabled:opacity-40"
            >
              Refresh
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={transactions.length === 0}
              className="rounded-lg bg-zinc-700 px-3 py-1 text-xs font-medium text-emerald-300 transition hover:bg-emerald-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              Export CSV
            </button>
          </div>
        </div>

        {loading ? (
          <p className="rounded-xl bg-zinc-800/50 py-6 text-center text-sm text-zinc-400">
            Loading from Supabase...
          </p>
        ) : transactions.length === 0 ? (
          <p className="rounded-xl bg-zinc-800/50 py-6 text-center text-sm text-zinc-500">
            No transactions yet. Add one above!
          </p>
        ) : filteredTransactions.length === 0 ? (
          <p className="rounded-xl bg-zinc-800/50 py-6 text-center text-sm text-zinc-500">
            No matching transactions found.
          </p>
        ) : (
          <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {filteredTransactions.map((tx) => (
              <li
                key={tx.id}
                className={`flex items-center justify-between rounded-xl px-4 py-3 ${
                  editingId === tx.id
                    ? "bg-zinc-800 ring-2 ring-amber-500/70"
                    : "bg-zinc-800"
                }`}
              >
                <div>
                  <p className="font-medium">{tx.title}</p>
                  <p className="text-xs text-zinc-400">
                    {tx.category} • {tx.date}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`mr-1 font-mono text-sm font-semibold ${
                      tx.type === "income"
                        ? "text-emerald-400"
                        : "text-rose-400"
                    }`}
                  >
                    {tx.type === "income" ? "+" : "-"}
                    {formatLKR(tx.amount)}
                  </span>
                  {!readonlyMode && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleStartEdit(tx)}
                        disabled={submitting}
                        className="rounded-lg bg-zinc-700 px-2.5 py-1 text-xs text-amber-300 transition hover:bg-amber-500 hover:text-black disabled:opacity-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(tx.id)}
                        disabled={submitting}
                        className="rounded-lg bg-zinc-700 px-2.5 py-1 text-xs text-zinc-300 transition hover:bg-rose-600 hover:text-white disabled:opacity-50"
                      >
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}