import { useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

export default function MetricVsTimeChart({ data = [], metricField = 'view_count', onEnlarge }) {
  const [enlarged, setEnlarged] = useState(false);

  if (!data?.length) return null;

  const chart = (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 24 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" vertical={false} />
        <XAxis
          dataKey="date"
          tick={{ fill: 'rgba(255,255,255,0.6)', fontSize: 11 }}
          axisLine={{ stroke: 'rgba(255,255,255,0.12)' }}
          tickLine={false}
        />
        <YAxis
          tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 11 }}
          axisLine={false}
          tickLine={false}
          width={60}
          tickFormatter={(v) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}k` : v)}
        />
        <Tooltip
          contentStyle={{
            background: 'rgba(15,15,35,0.95)',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: 8,
            color: '#e2e8f0',
          }}
          formatter={(value) => [value?.toLocaleString?.() ?? value, metricField]}
          labelFormatter={(label) => `Date: ${label}`}
        />
        <Line type="monotone" dataKey="value" stroke="#818cf8" strokeWidth={2} dot={{ fill: '#818cf8', r: 3 }} />
      </LineChart>
    </ResponsiveContainer>
  );

  return (
    <div className="metric-vs-time-chart">
      <p className="metric-vs-time-label">{metricField} vs time</p>
      <div
        className="metric-vs-time-inner"
        role="button"
        tabIndex={0}
        onClick={() => (onEnlarge ? onEnlarge() : setEnlarged(true))}
        onKeyDown={(e) => e.key === 'Enter' && (onEnlarge ? onEnlarge() : setEnlarged(true))}
      >
        {chart}
      </div>
      {enlarged && (
        <div className="metric-vs-time-lightbox" onClick={() => setEnlarged(false)} role="dialog" aria-modal="true">
          <div className="metric-vs-time-lightbox-inner" onClick={(e) => e.stopPropagation()}>
            <div className="metric-vs-time-lightbox-header">
              <span>{metricField} vs time</span>
              <button type="button" onClick={() => setEnlarged(false)} className="lightbox-close">
                ×
              </button>
            </div>
            <div className="metric-vs-time-lightbox-chart" style={{ width: '90vw', maxWidth: 800, height: 400 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 24 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: 'rgba(255,255,255,0.6)', fontSize: 11 }}
                    axisLine={{ stroke: 'rgba(255,255,255,0.12)' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={60}
                    tickFormatter={(v) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}k` : v)}
                  />
                  <Tooltip
                    contentStyle={{
                      background: 'rgba(15,15,35,0.95)',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: 8,
                      color: '#e2e8f0',
                    }}
                    formatter={(value) => [value?.toLocaleString?.() ?? value, metricField]}
                    labelFormatter={(label) => `Date: ${label}`}
                  />
                  <Line type="monotone" dataKey="value" stroke="#818cf8" strokeWidth={2} dot={{ fill: '#818cf8', r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="metric-vs-time-lightbox-actions">
              <a
                href="#"
                className="lightbox-download"
                onClick={(e) => {
                  e.preventDefault();
                  const csv = ['date,' + metricField, ...data.map((r) => `${r.date},${r.value}`)].join('\n');
                  const blob = new Blob([csv], { type: 'text/csv' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${metricField}_vs_time.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                Download CSV
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
