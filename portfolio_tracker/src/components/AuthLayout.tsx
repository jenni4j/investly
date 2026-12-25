import type { ReactNode } from "react";

export default function AuthLayout({ title, subtitle, children }: { title: string; subtitle?: ReactNode; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-12">
      <p className="mb-6 text-center text-2xl font-bold">Investly</p>
      <div className="card p-6 sm:p-8">
        <h1 className="text-2xl font-bold">{title}</h1>
        {subtitle && <p className="mt-1 text-gray-700">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </main>
  );
}
