"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const COLORS = ["#0d9488", "#3b82f6", "#f59e0b", "#8b5cf6", "#ef4444", "#14b8a6", "#6366f1", "#eab308"];

const axisStyles = { fontSize: 11, fill: "var(--muted-foreground)" };

function ChartTooltip() {
  return (
    <Tooltip
      contentStyle={{
        background: "var(--card)",
        border: "1px solid var(--border)",
        borderRadius: 8,
        fontSize: 12,
        color: "var(--card-foreground)",
      }}
      labelStyle={{ color: "var(--muted-foreground)", fontSize: 11 }}
    />
  );
}

export function ActivityChart({ data }: { data: { month: string; inbound: number; outbound: number; wastage: number }[] }) {
  if (!data.length) return <ChartEmpty label="No stock activity recorded yet" />;
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="month" tick={axisStyles} stroke="var(--border)" />
        <YAxis tick={axisStyles} stroke="var(--border)" />
        <ChartTooltip />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        <Bar dataKey="inbound" name="Inbound" fill="#0d9488" radius={[4, 4, 0, 0]} />
        <Bar dataKey="outbound" name="Outbound" fill="#3b82f6" radius={[4, 4, 0, 0]} />
        <Bar dataKey="wastage" name="Wastage" fill="#ef4444" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function CategoryPie({ data }: { data: { name: string; value: number; products: number }[] }) {
  const filtered = data.filter((d) => d.value > 0);
  if (!filtered.length) return <ChartEmpty label="Add products with purchase prices to see valuation" />;
  return (
    <ResponsiveContainer width="100%" height={240}>
      <PieChart>
        <Pie data={filtered} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={2}>
          {filtered.map((entry, index) => (
            <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
          ))}
        </Pie>
        <ChartTooltip />
        <Legend wrapperStyle={{ fontSize: 11 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function WastageTrend({ data }: { data: { month: string; wastage: number }[] }) {
  if (!data.length) return <ChartEmpty label="No wastage recorded yet" />;
  return (
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id="wasteFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ef4444" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#ef4444" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="month" tick={axisStyles} stroke="var(--border)" />
        <YAxis tick={axisStyles} stroke="var(--border)" />
        <ChartTooltip />
        <Area type="monotone" dataKey="wastage" name="Wastage" stroke="#ef4444" fill="url(#wasteFill)" strokeWidth={2} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function StockValueLine({ data }: { data: { month: string; inbound: number; outbound: number }[] }) {
  if (!data.length) return <ChartEmpty label="No movement history yet" />;
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="month" tick={axisStyles} stroke="var(--border)" />
        <YAxis tick={axisStyles} stroke="var(--border)" />
        <ChartTooltip />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        <Line type="monotone" dataKey="inbound" name="Inbound" stroke="#0d9488" strokeWidth={2} dot={false} />
        <Line type="monotone" dataKey="outbound" name="Outbound" stroke="#6366f1" strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

function ChartEmpty({ label }: { label: string }) {
  return (
    <div className="flex h-[200px] items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground">
      {label}
    </div>
  );
}
