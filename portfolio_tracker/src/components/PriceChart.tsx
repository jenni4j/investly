import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DataPoint } from "../hooks/useStockInfo";
import { formatChartDate, formatPrice } from "../lib/utils";

interface PriceChartProps {
  data: DataPoint[];
  loading: boolean;
  currency?: string;
  height: number;
  /** Just the line and its first and last dates, without price labels or gridlines. */
  simple?: boolean;
}

export default function PriceChart({ data, loading, currency, height, simple = false }: PriceChartProps) {
  if (loading || data.length === 0) {
    return (
      <p className="flex items-center justify-center text-center text-muted" style={{ height }}>
        {loading ? "Loading the chart…" : "There's no chart to show for this period."}
      </p>
    );
  }

  const closes = data.map((point) => point.close);
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const padding = (max - min) * 0.1 || 1;
  const long = data.length > 1 && Date.parse(data[data.length - 1].date) - Date.parse(data[0].date) > 200 * 86_400_000;
  const formatTick = (value: string) => formatChartDate(value, long);

  return (
    <>
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={data} margin={simple ? { top: 5, right: 2, left: 2, bottom: 0 } : { top: 5, right: 20, left: 0, bottom: 5 }}>
          {!simple && <CartesianGrid stroke="var(--color-line)" vertical={false} />}
          <XAxis
            dataKey="date"
            hide={simple}
            tick={{ fontSize: 14, fill: "var(--color-muted)" }}
            tickLine={false}
            axisLine={false}
            minTickGap={48}
            tickMargin={12}
            height={40}
            tickFormatter={formatTick}
          />
          <YAxis
            hide={simple}
            domain={[min - padding, max + padding]}
            tick={{ fontSize: 14, fill: "var(--color-muted)" }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(value: number) => formatPrice(value, currency)}
            width={84}
          />
          <Tooltip
            formatter={(value: number | undefined) => [formatPrice(value, currency), "Price"]}
            labelFormatter={(label) => formatChartDate(String(label))}
            contentStyle={{ fontSize: 16, borderRadius: 8, borderColor: "var(--color-line)" }}
          />
          <Area type="linear" dataKey="close" stroke="var(--color-accent)" fill="var(--color-accent-soft)" fillOpacity={1} strokeWidth={2.5} dot={false} activeDot={{ r: 5 }} />
        </AreaChart>
      </ResponsiveContainer>
      {simple && (
        <div className="mt-2 flex justify-between text-muted">
          <span>{formatTick(data[0].date)}</span>
          <span>{formatTick(data[data.length - 1].date)}</span>
        </div>
      )}
    </>
  );
}
