import React, { useEffect, useRef } from 'react';
import { Terminal, Cpu, Database, Compass, BarChart3, Lightbulb } from 'lucide-react';

const AGENTS = [
  { id: 'ingestion', name: 'Ingestion Agent', avatar: 'I', icon: Database, colorClass: 'avatar-ingestion' },
  { id: 'recommendation', name: 'Recommendation Agent', avatar: 'R', icon: Compass, colorClass: 'avatar-recommendation' },
  { id: 'kpi', name: 'KPI Agent', avatar: 'K', icon: Cpu, colorClass: 'avatar-kpi' },
  { id: 'aggregation', name: 'Aggregation Agent', avatar: 'A', icon: BarChart3, colorClass: 'avatar-aggregation' },
  { id: 'insight', name: 'Insight Agent', avatar: 'S', icon: Lightbulb, colorClass: 'avatar-insight' }
];

export default function AgentConsole({ agentStates, logs }) {
  const terminalEndRef = useRef(null);

  // Auto-scroll the terminal to the bottom as new logs arrive
  useEffect(() => {
    if (terminalEndRef.current) {
      terminalEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  return (
    <div className="left-panel-column">
      {/* Agent Status Panel */}
      <div className="glass-panel agent-status-panel">
        <div className="panel-title">
          <Cpu size={16} />
          <span>Agent Status Panel</span>
        </div>
        <div className="agent-strips-container">
          {AGENTS.map(agent => {
            const status = agentStates[agent.id] || 'waiting';
            const Icon = agent.icon;
            return (
              <div key={agent.id} className="agent-strip">
                <div className="agent-strip-left">
                  <div className={`agent-avatar ${agent.colorClass}`}>
                    <Icon size={14} />
                  </div>
                  <span className="agent-name">{agent.name}</span>
                </div>
                <span className={`agent-badge badge-${status}`}>
                  {status}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Agent Operations Console */}
      <div className="glass-panel agent-console-panel">
        <div className="panel-title">
          <Terminal size={16} />
          <span>Agent Operations Console</span>
        </div>
        <div className="console-terminal">
          {logs.map((log, idx) => (
            <div key={idx} className="console-log-row">
              <span className="log-timestamp">[{log.timestamp}]</span>
              <span className="log-agent">[{log.agent}]</span>
              <span className={`log-message log-${log.status.toLowerCase()}`}>
                {log.message}
              </span>
            </div>
          ))}
          {logs.length > 0 && logs[logs.length - 1].status === 'RUNNING' && (
            <div className="console-log-row">
              <span className="terminal-cursor"></span>
            </div>
          )}
          {logs.length === 0 && (
            <div className="console-log-row">
              <span className="log-message text-muted">Awaiting pipeline trigger...</span>
              <span className="terminal-cursor"></span>
            </div>
          )}
          <div ref={terminalEndRef} />
        </div>
      </div>
    </div>
  );
}
