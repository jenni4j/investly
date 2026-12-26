import { timeAgo, type NewsItem } from "../lib/utils";

interface CompanyInfoProps { description?: string | null; news: NewsItem[]; newsLoading: boolean }

/** What the company does and its latest news, for the watchlist and the Charts tab. */
export default function CompanyInfo({ description, news, newsLoading }: CompanyInfoProps) {
  return (
    <>
      {description && (
        <section className="mt-8 border-t border-line pt-6">
          <h2 className="mb-2 text-xl font-semibold tracking-tight">About this company</h2>
          <p className="max-w-3xl">{description}</p>
        </section>
      )}
      {(newsLoading || news.length > 0) && (
        <section className="mt-8 border-t border-line pt-6">
          <h2 className="mb-2 text-xl font-semibold tracking-tight">Recent news</h2>
          {newsLoading && <p className="text-muted">Loading news…</p>}
          <ul className="max-w-3xl">
            {news.map((item) => (
              <li key={item.uuid} className="py-2.5">
                <a href={item.link} target="_blank" rel="noopener noreferrer" className="font-medium hover:text-accent hover:underline hover:underline-offset-4">
                  {item.title}
                </a>
                <p className="mt-0.5 text-muted">{item.publisher} · {timeAgo(item.publishedAt)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
