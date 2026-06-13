import React from 'react';
import { Lightbulb, Sparkles } from 'lucide-react';

export default function StrategicInsights({ insights, isStreaming }) {
  // Format numbers/percentages inside the insight to highlight them in bold
  const formatInsightText = (text) => {
    if (!text) return '';
    // Bold numbers (e.g., $10,000, 38%, 5.2 days, 1,200)
    // Matches patterns like $X, X%, X.X days, X.X%, or commas/numbers
    const regex = /(\$\d[\d,.]*|\b\d[\d,.]*%|\b\d[\d,.]*\s+days\b|\b\d[\d,.]*\b)/g;
    
    // Split text by numbers and wrap matched portions in strong
    const parts = text.split(regex);
    return parts.map((part, index) => {
      if (regex.test(part)) {
        return <strong key={index}>{part}</strong>;
      }
      return part;
    });
  };

  return (
    <div className="glass-panel insights-panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className="panel-title" style={{ color: 'var(--warning)' }}>
          <Lightbulb size={16} />
          <span>AI Strategic Insights</span>
        </div>
        <div className="insights-ai-badge">
          <Sparkles size={10} />
          <span>AI Generated</span>
        </div>
      </div>

      <div className="insights-list">
        {insights.map((insight, index) => (
          <div key={index} className="insight-item">
            <span className="insight-icon-bullet">✦</span>
            <span>{formatInsightText(insight)}</span>
          </div>
        ))}

        {isStreaming && insights.length === 0 && (
          <div className="insights-streaming-placeholder">
            <span>Insight Generator Agent invoking Gemini 2.5 Flash stream...</span>
          </div>
        )}

        {!isStreaming && insights.length === 0 && (
          <div className="insights-streaming-placeholder">
            <span>No insights generated yet. Confirm configurations to run the pipeline.</span>
          </div>
        )}
      </div>
    </div>
  );
}
