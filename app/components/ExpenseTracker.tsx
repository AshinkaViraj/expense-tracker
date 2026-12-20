"use client";

import { useState, useEffect } from "react";

type TransactionType = "income" | "expense";

interface Transaction {
  id: string;
  title: string;
  amount: number;
  type: TransactionType;
  category: string;
  date: string;
}

interface ExpenseTrackerProps {
  readonlyMode?: boolean;
}

const CATEGORIES = ["Food", "Bills", "Transport", "Salary", "Shopping", "Other"];

export default function ExpenseTracker({
  readonlyMode = false,
}: ExpenseTrackerProps) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<TransactionType>("expense");
  const [category, setCategory] = useState("Food");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("All");
  const [loaded, setLoaded] = useState(false);

  // Page load වෙද්දී localStorage එකෙන් data ගන්න
  useEffect(() => {
    const saved = localStorage.getItem("expense-tracker-data");
    if (saved) {
      setTransactions(JSON.parse(saved));
    }
    setLoaded(true);
  }, []);

  // Transactions වෙනස් වෙන හැම වෙලාවකම localStorage එකේ save කරන්න
  useEffect(() => {
    if (loaded && !readonlyMode) {
      localStorage.setItem("expense-tracker-data", JSON.stringify(transactions));
    }
  }, [transactions, loaded, readonlyMode]);

  const resetForm = () => {
    setTitle("");
    setAmount("");
    setType("expense");
    setCategory("Food");
    setEditingId(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (readonlyMode) return;
    const numericAmount = parseFloat(amount);
    if (!title.trim() || isNaN(numericAmount) || numericAmount <= 0) return;

    if (editingId) {
      setTransactions((prev) =>
        prev.map((tx) =>
          tx.id === editingId
            ? {
                ...tx,
                title: title.trim(),
                amount: numericAmount,
                type,
                category,
              }
            : tx
        )
      );
      resetForm();
      return;
    }

    const newTx: Transaction = {
      id: crypto.randomUUID(),
      title: title.trim(),
      amount: numericAmount,
      type,
      category,
      date: new Date().toLocaleDateString("en-LK"),
    };

    setTransactions((prev) => [newTx, ...prev]);
    resetForm();
  };

  const handleStartEdit = (tx: Transaction) => {
    if (readonlyMode) return;
    setEditingId(tx.id);
    setTitle(tx.title);
    setAmount(String(tx.amount));
    setType(tx.type);
    setCategory(tx.category);
  };

  const handleDelete = (id: string) => {
    if (readonlyMode) return;
    setTransactions((prev) => prev.filter((tx) => tx.id !== id));
    if (editingId === id) {
      resetForm();
    }
  };

  // Transactions ටික CSV file එකක් විදිහට download කරනවා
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

  // Search සහ Category අනුව filter කරනවා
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

  // Category අනුව expense totals සහ percentage ගණනය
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

      {/* Add / Edit Transaction Form (hidden in readonlyMode) */}
      {!readonlyMode && (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            type="text"
            placeholder="Title (e.g., Lunch, Salary)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-xl bg-zinc-800 px-4 py-2.5 text-sm outline-none ring-zinc-700 focus:ring-2"
          />
          <input
            type="number"
            step="0.01"
            placeholder="Amount (Rs.)"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="rounded-xl bg-zinc-800 px-4 py-2.5 text-sm outline-none ring-zinc-700 focus:ring-2"
          />
          <select
            value={type}
            onChange={(e) => setType(e.target.value as TransactionType)}
            className="rounded-xl bg-zinc-800 px-4 py-2.5 text-sm outline-none ring-zinc-700 focus:ring-2"
          >
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl bg-zinc-800 px-4 py-2.5 text-sm outline-none ring-zinc-700 focus:ring-2"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="sm:col-span-2 flex gap-2">
            <button
              type="submit"
              className="flex-1 rounded-xl bg-amber-500 py-2.5 text-sm font-semibold text-black transition hover:bg-amber-400 active:scale-[0.99]"
            >
              {editingId ? "Update Transaction" : "Add Transaction"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl bg-zinc-700 px-4 py-2.5 text-sm font-medium text-zinc-200 transition hover:bg-zinc-600"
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
          <div className="flex items-center gap-3">
            <span className="text-xs text-zinc-500">
              Showing {filteredTransactions.length} of {transactions.length}
            </span>
            <button
              onClick={handleExportCSV}
              disabled={transactions.length === 0}
              className="rounded-lg bg-zinc-700 px-3 py-1 text-xs font-medium text-emerald-300 transition hover:bg-emerald-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              Export CSV
            </button>
          </div>
        </div>

        {transactions.length === 0 ? (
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
                      tx.type === "income" ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {tx.type === "income" ? "+" : "-"}
                    {formatLKR(tx.amount)}
                  </span>
                  {!readonlyMode && (
                    <>
                      <button
                        onClick={() => handleStartEdit(tx)}
                        className="rounded-lg bg-zinc-700 px-2.5 py-1 text-xs text-amber-300 transition hover:bg-amber-500 hover:text-black"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(tx.id)}
                        className="rounded-lg bg-zinc-700 px-2.5 py-1 text-xs text-zinc-300 transition hover:bg-rose-600 hover:text-white"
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