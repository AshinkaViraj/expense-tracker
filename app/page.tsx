import { Suspense } from "react";
import ExpenseTracker from "./components/ExpenseTracker";

interface HomeProps {
  searchParams: Promise<{ readonly?: string }>;
}

async function ReadonlyExpenseTracker({ searchParams }: HomeProps) {
  const params = await searchParams;
  const isReadonly = params.readonly === "1";

  return <ExpenseTracker readonlyMode={isReadonly} />;
}

export default function Home({ searchParams }: HomeProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-950 p-4">
      <Suspense
        fallback={
          <div className="w-full max-w-2xl rounded-2xl bg-zinc-900 p-6 text-center text-sm text-zinc-400">
            Loading...
          </div>
        }
      >
        <ReadonlyExpenseTracker searchParams={searchParams} />
      </Suspense>
    </main>
  );
}