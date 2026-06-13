import React, { useState, useEffect, useCallback } from 'react';
import Header from './components/Header';
import AgentConsole from './components/AgentConsole';
import RecommendationCards from './components/RecommendationCards';
import KPICards from './components/KPICards';
import DashboardCharts from './components/DashboardCharts';
import StrategicInsights from './components/StrategicInsights';
import { 
  runIngestionAgent, 
  runRecommendationAgent, 
  runKPIAgent, 
  runAggregationAgent, 
  runInsightAgent, 
  agentLogger 
} from './services/agentOrchestrator';
import { ArrowRight, Plus, Trash2, ShieldAlert } from 'lucide-react';
import './App.css';

const PLACEHOLDERS = [
  'e.g., What is the monthly sales trend?',
  'e.g., Which product category drives the most revenue?',
  'e.g., What is the average shipping time per category?',
  'e.g., How do sales figures compare across regions?',
  'e.g., Show the breakdown of sales order volume.'
];

export default function App() {
  // Navigation & Pipeline steps
  const [step, setStep] = useState(1); // 1: Ingestion, 2: Questions, 3: Recommendations, 4: Dashboard
  const [apiKey, setApiKey] = useState('');
  
  // Data ingestion states
  const [csvUrl, setCsvUrl] = useState('');
  const [tempCsvUrl, setTempCsvUrl] = useState('');
  const [rawData, setRawData] = useState([]);
  const [schema, setSchema] = useState({});
  const [headers, setHeaders] = useState([]);
  const [metadata, setMetadata] = useState(null);
  
  // Question states
  const [questions, setQuestions] = useState(['']);

  // Orchestrator outputs
  const [recommendations, setRecommendations] = useState([]);
  const [kpis, setKpis] = useState([]);
  const [aggregatedCharts, setAggregatedCharts] = useState([]);
  const [renderedChartsCount, setRenderedChartsCount] = useState(0);
  const [insights, setInsights] = useState([]);
  const [isInsightsStreaming, setIsInsightsStreaming] = useState(false);
  
  // Status tracking & log buffers
  const [logs, setLogs] = useState([]);
  const [isPipelineRunning, setIsPipelineRunning] = useState(false);
  const [agentStates, setAgentStates] = useState({
    ingestion: 'waiting',
    recommendation: 'waiting',
    kpi: 'waiting',
    aggregation: 'waiting',
    insight: 'waiting'
  });

  // Log pipe subscription
  useEffect(() => {
    const unsubscribe = agentLogger.subscribe((logEntry) => {
      setLogs((prev) => [...prev, logEntry]);
    });
    return () => unsubscribe();
  }, []);

  const updateAgentState = (agentId, state) => {
    setAgentStates((prev) => ({ ...prev, [agentId]: state }));
  };

  const handleApiKeyChange = useCallback((newKey) => {
    setApiKey(newKey);
  }, []);

  // Step 1: Trigger Data Ingestion
  const handleIngestionSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!tempCsvUrl) return;

    setLogs([]); // Clear logs for new session
    setCsvUrl(tempCsvUrl);
    updateAgentState('ingestion', 'running');
    
    try {
      const data = await runIngestionAgent(tempCsvUrl);
      setRawData(data.rawData);
      setSchema(data.schema);
      setHeaders(data.headers);
      setMetadata(data.metadata);
      updateAgentState('ingestion', 'complete');
    } catch (err) {
      updateAgentState('ingestion', 'failed');
    }
  };

  const handleConfirmData = () => {
    setStep(2);
  };

  // Step 2: Questions management
  const handleAddQuestion = () => {
    if (questions.length < 5) {
      setQuestions([...questions, '']);
    }
  };

  const handleRemoveQuestion = (index) => {
    const updated = questions.filter((_, idx) => idx !== index);
    setQuestions(updated.length > 0 ? updated : ['']);
  };

  const handleQuestionChange = (index, value) => {
    const updated = [...questions];
    updated[index] = value;
    setQuestions(updated);
  };

  const handleQuestionsSubmit = async (e) => {
    e.preventDefault();
    const activeQuestions = questions.map(q => q.trim()).filter(Boolean);
    
    if (activeQuestions.length === 0) return;
    
    setStep(3);
    updateAgentState('recommendation', 'running');

    try {
      const recs = await runRecommendationAgent(schema, rawData, activeQuestions, apiKey);
      setRecommendations(recs);
      updateAgentState('recommendation', 'complete');
    } catch (err) {
      updateAgentState('recommendation', 'failed');
    }
  };

  // Step 3: Card edits
  const handleUpdateRecommendationCard = (index, field, value) => {
    const updated = [...recommendations];
    updated[index] = {
      ...updated[index],
      [field]: value
    };
    setRecommendations(updated);
  };

  // Step 4 & 5: Run Dashboard sequence
  const handleConfirmConfigurations = async () => {
    setStep(4);
    setIsPipelineRunning(true);
    setRenderedChartsCount(0);
    setInsights([]);

    try {
      // 1. KPI execution
      updateAgentState('kpi', 'running');
      const calculatedKpis = await runKPIAgent(rawData, schema);
      setKpis(calculatedKpis);
      updateAgentState('kpi', 'complete');

      // 2. Data aggregation
      updateAgentState('aggregation', 'running');
      const aggregates = runAggregationAgent(rawData, schema, recommendations);
      setAggregatedCharts(aggregates);
      updateAgentState('aggregation', 'complete');

      // 3. Render charts sequentially with mock latency to display logs
      for (let i = 1; i <= aggregates.length; i++) {
        await new Promise((resolve) => setTimeout(resolve, 800));
        setRenderedChartsCount(i);
        agentLogger.log(
          'Aggregation Agent',
          'INFO',
          `Chart #${i} render complete: "${aggregates[i-1].question}"`
        );
      }

      // 4. Insight generation
      updateAgentState('insight', 'running');
      setIsInsightsStreaming(true);

      await runInsightAgent(
        calculatedKpis,
        aggregates,
        questions.filter(Boolean),
        apiKey,
        (bulletPoints) => {
          setInsights(bulletPoints);
        }
      );

      updateAgentState('insight', 'complete');
      setIsInsightsStreaming(false);
    } catch (err) {
      updateAgentState('kpi', agentStates.kpi === 'running' ? 'failed' : agentStates.kpi);
      updateAgentState('aggregation', agentStates.aggregation === 'running' ? 'failed' : agentStates.aggregation);
      updateAgentState('insight', agentStates.insight === 'running' ? 'failed' : agentStates.insight);
      setIsInsightsStreaming(false);
    } finally {
      setIsPipelineRunning(false);
    }
  };

  // Refresh pipeline button
  const handleRefreshPipeline = async () => {
    if (isPipelineRunning) return;
    
    setLogs([]);
    setRenderedChartsCount(0);
    setInsights([]);
    setAgentStates({
      ingestion: 'waiting',
      recommendation: 'waiting',
      kpi: 'waiting',
      aggregation: 'waiting',
      insight: 'waiting'
    });

    try {
      setIsPipelineRunning(true);
      
      // Re-run Ingestion
      updateAgentState('ingestion', 'running');
      const data = await runIngestionAgent(csvUrl);
      setRawData(data.rawData);
      setSchema(data.schema);
      setHeaders(data.headers);
      setMetadata(data.metadata);
      updateAgentState('ingestion', 'complete');

      // Re-run Recommendations
      updateAgentState('recommendation', 'running');
      const activeQuestions = questions.map(q => q.trim()).filter(Boolean);
      const recs = await runRecommendationAgent(data.schema, data.rawData, activeQuestions, apiKey);
      setRecommendations(recs);
      updateAgentState('recommendation', 'complete');

      // Re-run KPI
      updateAgentState('kpi', 'running');
      const calculatedKpis = await runKPIAgent(data.rawData, data.schema);
      setKpis(calculatedKpis);
      updateAgentState('kpi', 'complete');

      // Re-run Aggregation
      updateAgentState('aggregation', 'running');
      const aggregates = runAggregationAgent(data.rawData, data.schema, recs);
      setAggregatedCharts(aggregates);
      updateAgentState('aggregation', 'complete');

      // Sequential render
      for (let i = 1; i <= aggregates.length; i++) {
        await new Promise((resolve) => setTimeout(resolve, 800));
        setRenderedChartsCount(i);
        agentLogger.log(
          'Aggregation Agent',
          'INFO',
          `Chart #${i} render complete: "${aggregates[i-1].question}"`
        );
      }

      // Re-run Insights
      updateAgentState('insight', 'running');
      setIsInsightsStreaming(true);

      await runInsightAgent(
        calculatedKpis,
        aggregates,
        activeQuestions,
        apiKey,
        (bulletPoints) => {
          setInsights(bulletPoints);
        }
      );

      updateAgentState('insight', 'complete');
      setIsInsightsStreaming(false);
    } catch (err) {
      setIsInsightsStreaming(false);
    } finally {
      setIsPipelineRunning(false);
    }
  };

  return (
    <div className="app-container">
      <Header
        dateRange={metadata?.dateRange}
        sourceUrl={csvUrl}
        onRefresh={step === 4 ? handleRefreshPipeline : null}
        onApiKeyChange={handleApiKeyChange}
        isPipelineRunning={isPipelineRunning}
      />

      {/* Main Flow Controller */}
      {step === 1 && (
        <div className="step-container">
          <div className="step-header">
            <h2>Step 1: Connect CSV Data Source</h2>
            <p className="step-subtitle">Paste your Google Sheet CSV export link to discover data schema details.</p>
          </div>

          <div className="glass-panel step-card">
            <form onSubmit={handleIngestionSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="form-group">
                <label className="form-label" htmlFor="sheet-url">Google Sheet CSV URL</label>
                <input
                  id="sheet-url"
                  type="url"
                  placeholder="https://docs.google.com/spreadsheets/d/.../export?format=csv"
                  value={tempCsvUrl}
                  onChange={(e) => setTempCsvUrl(e.target.value)}
                  className="form-input"
                  required
                />
              </div>
              <button 
                type="submit" 
                className="btn btn-primary"
                disabled={agentStates.ingestion === 'running' || !tempCsvUrl}
              >
                <span>Fetch and Analyze Schema</span>
                <ArrowRight size={16} />
              </button>
            </form>

            {agentStates.ingestion === 'failed' && (
              <div className="insight-item" style={{ border: '1px solid var(--danger)', background: 'rgba(239,68,68,0.05)', color: 'var(--danger)', fontSize: '0.85rem', marginTop: '1rem' }}>
                <ShieldAlert size={16} style={{ flexShrink: 0 }} />
                <span><strong>Ingestion Failed:</strong> Could not retrieve or parse CSV. Please verify that the Google Sheet URL is correct and shared publicly (sharing settings: "Anyone with the link can view" or "Published to the web").</span>
              </div>
            )}

            {/* Ingestion results and Schema preview */}
            {agentStates.ingestion === 'complete' && rawData.length > 0 && (
              <div className="schema-preview-container">
                <div className="metadata-strip">
                  <span><strong>Rows:</strong> {metadata.totalRows.toLocaleString()}</span>
                  <span><strong>Columns:</strong> {metadata.columnCount}</span>
                  {metadata.dateRange !== 'N/A' && (
                    <span><strong>Dates:</strong> {metadata.dateRange}</span>
                  )}
                </div>

                <h3 style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>Schema Typing:</h3>
                <div className="schema-grid">
                  {Object.entries(schema).map(([col, type]) => (
                    <div key={col} className="schema-badge">
                      <span style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis' }}>{col}</span>
                      <span className={`schema-type type-${type}`}>{type}</span>
                    </div>
                  ))}
                </div>

                <h3 style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>Data Sample (First 3 rows):</h3>
                <div className="table-wrapper">
                  <table className="preview-table">
                    <thead>
                      <tr>
                        {headers.map(h => <th key={h}>{h}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {rawData.slice(0, 3).map((row, rIdx) => (
                        <tr key={rIdx}>
                          {headers.map(h => (
                            <td key={h}>
                              {row[h] === null ? <em className="text-dark">null</em> : String(row[h])}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
                  <button className="btn btn-primary" onClick={handleConfirmData}>
                    Confirm and Proceed
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="step-container">
          <div className="step-header">
            <h2>Step 2: Business Questions</h2>
            <p className="step-subtitle">What key metrics, categories, or trends do you want to explore in your data?</p>
          </div>

          <div className="glass-panel step-card">
            <form onSubmit={handleQuestionsSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {!apiKey && (
                <div className="insight-item" style={{ border: '1px solid var(--danger)', background: 'rgba(239,68,68,0.05)', color: 'var(--danger)', fontSize: '0.85rem' }}>
                  <ShieldAlert size={16} />
                  <span><strong>Missing API Key:</strong> Please input your Gemini API Key in the header input to retrieve recommendations.</span>
                </div>
              )}

              <div className="question-fields">
                {questions.map((q, index) => (
                  <div key={index} className="question-row">
                    <span className="question-number">{index + 1}</span>
                    <input
                      type="text"
                      placeholder={PLACEHOLDERS[index % PLACEHOLDERS.length]}
                      value={q}
                      onChange={(e) => handleQuestionChange(index, e.target.value)}
                      className="form-input"
                      required={index === 0}
                    />
                    {questions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveQuestion(index)}
                        className="remove-question-btn"
                        title="Remove question"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={handleAddQuestion}
                  disabled={questions.length >= 5}
                  className="btn btn-secondary"
                >
                  <Plus size={16} />
                  <span>Add Question</span>
                </button>
                
                <button 
                  type="submit" 
                  className="btn btn-primary" 
                  disabled={!apiKey || questions.filter(Boolean).length === 0}
                >
                  <span>Generate Chart Recommendations</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {step === 3 && (
        <RecommendationCards
          recommendations={recommendations}
          schema={schema}
          onUpdateCard={handleUpdateRecommendationCard}
          onConfirmConfigs={handleConfirmConfigurations}
        />
      )}

      {step === 4 && (
        <div className="dashboard-grid">
          {/* Left Panel: Statuses & Console logs */}
          <AgentConsole
            agentStates={agentStates}
            logs={logs}
          />

          {/* Right Panel: Metrics, Charts, & Insights */}
          <div className="main-dashboard-column">
            {/* KPI metrics summary */}
            {kpis.length > 0 && <KPICards kpis={kpis} />}

            {/* AI Actionable Bullet Insights */}
            {(insights.length > 0 || isInsightsStreaming) && (
              <StrategicInsights
                insights={insights}
                isStreaming={isInsightsStreaming}
              />
            )}

            {/* Dynamic Charts visual boards */}
            {aggregatedCharts.length > 0 && (
              <DashboardCharts
                aggregatedCharts={aggregatedCharts}
                renderedChartsCount={renderedChartsCount}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
