import type { ReactNode } from "react";
import TurningPointChart from "./TurningPointChart";

/** Shared by the signed-out pages: what Investly does, the form, and the price line along the bottom. */
export default function AuthLayout({ title, subtitle, children }: { title: string; subtitle?: ReactNode; children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col bg-white">
      <div className="mx-auto w-full max-w-md px-5 pt-5 pb-8 lg:max-w-7xl lg:px-16 lg:pt-9">
        <p className="text-xl font-bold tracking-tight">Investly</p>
        <div className="mt-4 lg:mt-12 lg:grid lg:grid-cols-[1fr_24rem] lg:gap-20">
          <div>
            <p className="max-w-xl text-3xl leading-tight font-semibold tracking-tight text-balance lg:text-[3.25rem] lg:leading-[1.1]">
              Stop checking your stocks all day.
            </p>
            <p className="mt-2 max-w-md text-muted lg:mt-5 lg:text-xl">
              Tell Investly what you’re waiting for. We’ll watch the price and email you when it happens.
            </p>
          </div>
          <div className="mt-6 lg:mt-0">
            <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
            {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
            <div className="mt-4 lg:mt-5">{children}</div>
          </div>
        </div>
      </div>
      <div className="mt-auto">
        <TurningPointChart />
      </div>
    </main>
  );
}
