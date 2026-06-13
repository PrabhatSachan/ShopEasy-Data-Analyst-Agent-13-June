import React, { useState, useEffect } from 'react';
import { RefreshCw, ExternalLink, Key, Check } from 'lucide-react';

export default function Header({ dateRange, sourceUrl, onRefresh, onApiKeyChange, isPipelineRunning }) {
  const [apiKey, setApiKey] = useState('');
  const [isSaved, setIsSaved] = useState(false);

  useEffect(() => {
    const savedKey = localStorage.getItem('gemini_api_key') || '';
    setApiKey(savedKey);
    if (savedKey) {
      onApiKeyChange(savedKey);
    }
  }, [onApiKeyChange]);

  const handleApiKeyChange = (e) => {
    const val = e.target.value;
    setApiKey(val);
    localStorage.setItem('gemini_api_key', val);
    onApiKeyChange(val);
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2000);
  };

  return (
    <header className="glass-panel dashboard-header">
      <div className="header-left">
        <div className="header-title-row">
          <h1 className="header-title">ShopEasy Data Analyst Agent</h1>
          <div className="live-indicator">
            <span className="live-indicator-dot"></span>
            <span>Live Analyst Active</span>
          </div>
        </div>
        
        {dateRange && dateRange !== 'N/A' && (
          <div className="header-meta">
            <span>Data Coverage:</span>
            <span className="header-date-range">{dateRange}</span>
          </div>
        )}
      </div>

      <div className="header-actions">
        {sourceUrl && (
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="source-link-btn"
          >
            <span>Source Sheet</span>
            <ExternalLink size={14} />
          </a>
        )}

        <div className="api-key-config">
          {isSaved ? (
            <Check size={14} className="text-success" />
          ) : (
            <Key size={14} className="text-muted" />
          )}
          <input
            type="password"
            placeholder="Gemini API Key"
            value={apiKey}
            onChange={handleApiKeyChange}
            className="api-key-input"
            title="Stored locally in your browser"
          />
        </div>

        {onRefresh && (
          <button
            onClick={onRefresh}
            disabled={isPipelineRunning || !sourceUrl}
            className="btn btn-secondary"
            title="Re-run entire analytics pipeline"
          >
            <RefreshCw size={14} className={isPipelineRunning ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
        )}
      </div>
    </header>
  );
}
