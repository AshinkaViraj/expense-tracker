import ExpenseTracker from "./components/ExpenseTracker";

interface HomeProps {
  searchParams: Promise<{ readonly?: string }>;
}

export default async function Home({ searchParams }: HomeProps) {
  const params = await searchParams;
  const isReadonly = params.readonly === "1";

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-950 p-4">
      <ExpenseTracker readonlyMode={isReadonly} />
    </main>
  );
}