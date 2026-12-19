import ExpenseTracker from "./components/ExpenseTracker";

export default function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-950 p-4">
      <ExpenseTracker />
    </main>
  );
}