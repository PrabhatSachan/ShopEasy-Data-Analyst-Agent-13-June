import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  ScatterChart,
  Scatter,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import { BarChart3, HelpCircle } from 'lucide-react';

const COLORS = [
  '#6366f1', // Indigo
  '#a855f7', // Purple
  '#06b6d4', // Cyan
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#3b82f6', // Blue
  '#f43f5e'  // Rose
];

// Custom tooltip styling matching the glassmorphic dark theme
const CustomTooltip = ({ active, payload, label, yAxisUnit }) => {
  if (active && payload && payload.length) {
    const dataVal = payload[0].value;
    const formattedVal = typeof dataVal === 'number' 
      ? (yAxisUnit === '$' ? `$${dataVal.toLocaleString()}` : dataVal.toLocaleString())
      : dataVal;

    return (
      <div className="custom-chart-tooltip">
        <p className="tooltip-title">{label}</p>
        <div className="tooltip-row">
          <span className="tooltip-label">{payload[0].name || 'Value'}:</span>
          <span className="tooltip-value">{formattedVal}</span>
        </div>
      </div>
    );
  }
  return null;
};

export default function DashboardCharts({ aggregatedCharts, renderedChartsCount }) {
  const renderChart = (cfg) => {
    const { chartType, chartData, yAxisColumn } = cfg;

    if (!chartData || chartData.length === 0) {
      return (
        <div className="chart-fallback-empty">
          <HelpCircle size={32} />
          <span>No aggregation data available to plot.</span>
        </div>
      );
    }

    const yColLower = yAxisColumn?.toLowerCase() || '';
    const isCurrency = yColLower.includes('revenue') || yColLower.includes('sales') || yColLower.includes('amount') || yColLower.includes('price');
    const unit = isCurrency ? '$' : '';

    switch (chartType) {
      case 'bar':
        return (
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 10 }}>
              <defs>
                <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366f1" stopOpacity={0.9} />
                  <stop offset="100%" stopColor="#a855f7" stopOpacity={0.4} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} />
              <YAxis stroke="#64748b" fontSize={11} tickLine={false} tickFormatter={(v) => isCurrency ? `$${v}` : v} />
              <Tooltip content={<CustomTooltip yAxisUnit={unit} />} cursor={{ fill: 'rgba(255,255,255,0.02)' }} />
              <Bar dataKey="value" name={yAxisColumn} fill="url(#barGrad)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        );

      case 'line':
        return (
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} />
              <YAxis stroke="#64748b" fontSize={11} tickLine={false} tickFormatter={(v) => isCurrency ? `$${v}` : v} />
              <Tooltip content={<CustomTooltip yAxisUnit={unit} />} />
              <Line
                type="monotone"
                dataKey="value"
                name={yAxisColumn}
                stroke="#6366f1"
                strokeWidth={3}
                dot={{ r: 4, strokeWidth: 1 }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        );

      case 'area':
        return (
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 10 }}>
              <defs>
                <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} />
              <YAxis stroke="#64748b" fontSize={11} tickLine={false} tickFormatter={(v) => isCurrency ? `$${v}` : v} />
              <Tooltip content={<CustomTooltip yAxisUnit={unit} />} />
              <Area type="monotone" dataKey="value" name={yAxisColumn} stroke="#6366f1" strokeWidth={2} fillOpacity={1} fill="url(#areaGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        );

      case 'donut':
        return (
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie
                data={chartData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={80}
                paddingAngle={3}
              >
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip yAxisUnit={unit} />} />
              <Legend verticalAlign="bottom" height={36} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '10px', color: '#94a3b8' }} />
            </PieChart>
          </ResponsiveContainer>
        );

      case 'scatter':
        return (
          <ResponsiveContainer width="100%" height={260}>
            <ScatterChart margin={{ top: 10, right: 10, left: 0, bottom: 10 }}>
              <CartesianGrid stroke="rgba(255,255,255,0.05)" />
              <XAxis type="category" dataKey="name" name={cfg.xAxisColumn} stroke="#64748b" fontSize={11} />
              <YAxis type="number" dataKey="value" name={yAxisColumn} stroke="#64748b" fontSize={11} tickFormatter={(v) => isCurrency ? `$${v}` : v} />
              <Tooltip content={<CustomTooltip yAxisUnit={unit} />} cursor={{ strokeDasharray: '3 3' }} />
              <Scatter name={yAxisColumn} data={chartData} fill="#6366f1" />
            </ScatterChart>
          </ResponsiveContainer>
        );

      default:
        return <div>Unsupported chart type.</div>;
    }
  };

  return (
    <div className="charts-section-grid">
      {aggregatedCharts.slice(0, renderedChartsCount).map((cfg, index) => (
        <div key={index} className="glass-panel chart-card">
          <div className="chart-card-title">
            <BarChart3 size={16} className="text-muted" />
            <span>{cfg.question}</span>
          </div>
          <div className="chart-container-inner">
            {renderChart(cfg)}
          </div>
        </div>
      ))}
    </div>
  );
}
