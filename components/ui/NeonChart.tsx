"use client";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

export default function NeonChart({
  data,
  xKey,
  yKey,
  height = 220,
}: {
  data: Record<string, unknown>[];
  xKey: string;
  yKey: string;
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
        <CartesianGrid stroke="rgba(0,255,65,0.08)" strokeDasharray="3 3" />
        <XAxis
          dataKey={xKey}
          stroke="#4a9e5c"
          tick={{ fontSize: 10, fill: "#4a9e5c" }}
        />
        <YAxis stroke="#4a9e5c" tick={{ fontSize: 10, fill: "#4a9e5c" }} />
        <Tooltip
          contentStyle={{
            background: "#000",
            border: "1px solid rgba(0,255,65,0.4)",
            fontFamily: "inherit",
            fontSize: 11,
            color: "#00ff41",
          }}
        />
        <Line
          type="monotone"
          dataKey={yKey}
          stroke="#00ff41"
          strokeWidth={2}
          dot={{ fill: "#00ff41", r: 3 }}
          style={{ filter: "drop-shadow(0 0 4px rgba(0,255,65,0.7))" }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
