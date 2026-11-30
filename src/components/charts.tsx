import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Legend, Tooltip } from "recharts";
import { DIM_LABEL, METHOD_LABEL, STATUS_LABEL } from "../lib/labels";
import { Badge } from "./ui";

export interface Score { dimension: string; score: number | null; status: string; method?: string | null; weight?: number }

const ORDER = ["reading", "listening", "speaking", "writing", "accuracy", "interaction"];

/**
 * مخطط راداري للأبعاد المقيسة فقط. الأبعاد غير المقيسة لا تُرسم صفرًا؛ تظهر في القائمة بحالتها.
 */
export function DimensionRadar({ series }: { series: { name: string; color: string; scores: Score[] }[] }) {
  const measuredDims = ORDER.filter((d) => series.some((s) => s.scores.find((x) => x.dimension === d && x.status === "measured")));
  if (measuredDims.length < 3) {
    return <p className="rounded-2xl bg-ivory p-6 text-center text-sm text-muted">يظهر المخطط الراداري عند قياس ثلاثة أبعاد على الأقل.</p>;
  }
  const data = measuredDims.map((d) => {
    const row: Record<string, string | number | null> = { dim: DIM_LABEL[d] };
    for (const s of series) {
      const x = s.scores.find((y) => y.dimension === d);
      row[s.name] = x?.status === "measured" ? x.score : null;
    }
    return row;
  });
  return (
    <div className="h-80 w-full" dir="ltr">
      <ResponsiveContainer>
        <RadarChart data={data} outerRadius="72%">
          <PolarGrid stroke="#e3e1d9" />
          <PolarAngleAxis dataKey="dim" tick={{ fill: "#1d2826", fontSize: 12, fontFamily: "Noto Sans Arabic" }} />
          <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "#55635f" }} tickCount={5} axisLine={false} />
          {series.map((s) => (
            <Radar key={s.name} name={s.name} dataKey={s.name} stroke={s.color} fill={s.color} fillOpacity={0.18} strokeWidth={2} connectNulls />
          ))}
          <Tooltip contentStyle={{ fontFamily: "Noto Sans Arabic", borderRadius: 12, direction: "rtl" }} />
          {series.length > 1 && <Legend wrapperStyle={{ fontFamily: "Noto Sans Arabic", direction: "rtl" }} />}
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ScoreList({ scores }: { scores: Score[] }) {
  return (
    <ul className="divide-y divide-line">
      {ORDER.map((d) => {
        const s = scores.find((x) => x.dimension === d);
        const status = s?.status ?? "unmeasured";
        return (
          <li key={d} className="flex flex-wrap items-center gap-3 py-3">
            <span className="min-w-36 font-semibold">{DIM_LABEL[d]}</span>
            {s?.weight !== undefined && <span className="text-xs text-muted">الوزن {s.weight}%</span>}
            <span className="ms-auto flex items-center gap-2">
              {status === "measured" ? (
                <>
                  <span className="font-display text-lg font-bold text-brand">{Math.round(s!.score as number)}</span>
                  <span className="text-xs text-muted">/ 100</span>
                  {s?.method && <Badge tone="muted">{METHOD_LABEL[s.method]}</Badge>}
                </>
              ) : (
                <Badge tone={status === "pending_review" ? "gold" : "muted"}>{STATUS_LABEL[status]}</Badge>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function IndexGauge({ index }: { index: { complete: boolean; index: number | null; partialIndex: number | null; coverage: number } }) {
  return (
    <div className="text-center">
      {index.complete ? (
        <>
          <p className="font-display text-5xl font-bold text-brand">{index.index}</p>
          <p className="mt-1 text-sm text-muted">مؤشر مُبين للكفاية (من 100)</p>
        </>
      ) : (
        <>
          <p className="font-display text-4xl font-bold text-brand/80">{index.partialIndex ?? "—"}</p>
          <p className="mt-1 text-sm text-muted">مؤشر جزئي على الأبعاد المقيسة فقط</p>
          <Badge tone="gold" className="mt-2">اكتمال التقييم {index.coverage}% من الأوزان</Badge>
        </>
      )}
    </div>
  );
}
