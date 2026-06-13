import React from 'react';
import { AreaChart, BarChart2, PieChart, TrendingUp, ScatterChart } from 'lucide-react';

const CHART_TYPES = [
  { value: 'bar', label: 'Bar Chart' },
  { value: 'line', label: 'Line Chart' },
  { value: 'donut', label: 'Donut Chart' },
  { value: 'scatter', label: 'Scatter Plot' },
  { value: 'area', label: 'Area Chart' }
];

export default function RecommendationCards({ recommendations, schema, onUpdateCard, onConfirmConfigs }) {
  const columns = Object.keys(schema);

  const renderThumbnail = (chartType) => {
    switch (chartType) {
      case 'bar':
        return (
          <div className="live-thumbnail-chart">
            <div className="thumbnail-bar" style={{ height: '30%' }}></div>
            <div className="thumbnail-bar" style={{ height: '65%' }}></div>
            <div className="thumbnail-bar" style={{ height: '45%' }}></div>
            <div className="thumbnail-bar" style={{ height: '85%' }}></div>
            <div className="thumbnail-bar" style={{ height: '60%' }}></div>
          </div>
        );
      case 'line':
        return (
          <div className="live-thumbnail-chart">
            <svg className="thumbnail-line-svg" viewBox="0 0 100 40">
              <path
                d="M 5,30 Q 25,10 45,25 T 85,10"
                fill="none"
                stroke="url(#indigo-grad)"
                strokeWidth="2"
              />
              <defs>
                <linearGradient id="indigo-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#6366f1" />
                  <stop offset="100%" stopColor="#a855f7" />
                </linearGradient>
              </defs>
            </svg>
          </div>
        );
      case 'area':
        return (
          <div className="live-thumbnail-chart">
            <svg className="thumbnail-line-svg" viewBox="0 0 100 40" preserveAspectRatio="none">
              <path
                d="M 0,40 L 0,25 Q 25,10 50,30 T 100,15 L 100,40 Z"
                fill="rgba(99, 102, 241, 0.15)"
                stroke="#6366f1"
                strokeWidth="2"
              />
            </svg>
          </div>
        );
      case 'donut':
        return (
          <div className="live-thumbnail-chart">
            <div
              style={{
                width: '60px',
                height: '60px',
                borderRadius: '50%',
                border: '12px solid var(--primary)',
                borderTopColor: 'var(--secondary)',
                borderRightColor: 'var(--accent)',
                animation: 'spin 10s linear infinite'
              }}
            ></div>
          </div>
        );
      case 'scatter':
        return (
          <div className="live-thumbnail-chart">
            <div style={{ position: 'absolute', bottom: '20%', left: '15%', width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--primary)' }}></div>
            <div style={{ position: 'absolute', bottom: '45%', left: '30%', width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--secondary)' }}></div>
            <div style={{ position: 'absolute', bottom: '30%', left: '50%', width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--accent)' }}></div>
            <div style={{ position: 'absolute', bottom: '70%', left: '65%', width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--primary)' }}></div>
            <div style={{ position: 'absolute', bottom: '55%', left: '80%', width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--success)' }}></div>
          </div>
        );
      default:
        return <span>No Preview</span>;
    }
  };

  return (
    <div className="rec-step-layout">
      <div className="step-header">
        <h2>AI Chart Recommendations</h2>
        <p className="step-subtitle">Review and customize the visualization settings before rendering the dashboard.</p>
      </div>

      <div className="rec-cards-grid">
        {recommendations.map((rec, index) => (
          <div key={index} className="glass-panel rec-card">
            <div className="rec-card-header">
              <span className="rec-card-index">Question #{index + 1}</span>
              <h3 className="rec-card-title">{rec.question}</h3>
            </div>

            {/* Live Thumbnail Preview */}
            <div className="live-thumbnail-preview">
              {renderThumbnail(rec.chartType)}
              <span style={{ position: 'absolute', top: '5px', right: '10px', fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                Live Preview
              </span>
            </div>

            <div className="rec-dropdown-group">
              <div className="dropdown-select-container">
                <span className="dropdown-select-label">Chart Type</span>
                <select
                  value={rec.chartType}
                  onChange={(e) => onUpdateCard(index, 'chartType', e.target.value)}
                  className="dropdown-select"
                >
                  {CHART_TYPES.map(t => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>

              <div className="dropdown-select-container">
                <span className="dropdown-select-label">X-Axis Column</span>
                <select
                  value={rec.xAxisColumn}
                  onChange={(e) => onUpdateCard(index, 'xAxisColumn', e.target.value)}
                  className="dropdown-select"
                >
                  <option value="">-- None --</option>
                  {columns.map(col => (
                    <option key={col} value={col}>
                      {col} ({schema[col]})
                    </option>
                  ))}
                </select>
              </div>

              <div className="dropdown-select-container">
                <span className="dropdown-select-label">Y-Axis Column</span>
                <select
                  value={rec.yAxisColumn}
                  onChange={(e) => onUpdateCard(index, 'yAxisColumn', e.target.value)}
                  className="dropdown-select"
                >
                  <option value="">-- None --</option>
                  {columns.map(col => (
                    <option key={col} value={col}>
                      {col} ({schema[col]})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {rec.reasoning && (
              <div className="rec-reasoning">
                {rec.reasoning}
              </div>
            )}
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
        <button className="btn btn-primary" onClick={onConfirmConfigs}>
          Confirm Configurations & Run Agents
        </button>
      </div>
    </div>
  );
}
