import Papa from 'papaparse';
import { GoogleGenerativeAI } from '@google/generative-ai';

// Simple logger mechanism to pipe logs in real time to the UI console
class AgentLogger {
  constructor() {
    this.listeners = [];
  }

  subscribe(listener) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  log(agent, status, message) {
    const timestamp = new Date().toLocaleTimeString();
    const logEntry = { timestamp, agent, status, message };
    this.listeners.forEach(l => l(logEntry));
    console.log(`[${timestamp}] [${agent}] [${status}] ${message}`);
  }
}

export const agentLogger = new AgentLogger();

/**
 * Normalizes Google Sheets URLs to direct CSV export links.
 */
function normalizeSheetUrl(url) {
  if (!url) return '';
  let cleanUrl = url.trim();
  if (cleanUrl.includes('docs.google.com/spreadsheets')) {
    // Check if it's a published spreadsheet (contains /d/e/)
    if (cleanUrl.includes('/d/e/')) {
      const deMatches = cleanUrl.match(/\/d\/e\/([a-zA-Z0-9-_]+)/);
      if (deMatches && deMatches[1]) {
        const pubId = deMatches[1];
        if (!cleanUrl.includes('/pub?')) {
          const gidMatches = cleanUrl.match(/gid=([0-9]+)/);
          const gidQuery = gidMatches ? `&gid=${gidMatches[1]}` : '';
          return `https://docs.google.com/spreadsheets/d/e/${pubId}/pub?output=csv${gidQuery}`;
        }
        return cleanUrl;
      }
    } else {
      // Standard spreadsheet /d/ID/edit
      const matches = cleanUrl.match(/\/d\/([a-zA-Z0-9-_]+)/);
      if (matches && matches[1]) {
        const sheetId = matches[1];
        const gidMatches = cleanUrl.match(/gid=([0-9]+)/);
        const gid = gidMatches ? gidMatches[1] : '0';
        return `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`;
      }
    }
  }
  return cleanUrl;
}

/**
 * 1. Data Ingestion Agent
 * Fetches and parses CSV, auto-detects schema typing.
 */
export async function runIngestionAgent(csvUrl) {
  agentLogger.log('Data Ingestion Agent', 'INFO', 'Initializing ingestion pipeline...');
  const targetUrl = normalizeSheetUrl(csvUrl);
  agentLogger.log('Data Ingestion Agent', 'INFO', `Fetching data from: ${targetUrl.substring(0, 60)}...`);

  try {
    const response = await fetch(targetUrl);
    if (!response.ok) {
      throw new Error(`Failed to fetch CSV: status ${response.status}`);
    }
    const csvText = await response.text();
    agentLogger.log('Data Ingestion Agent', 'INFO', 'CSV fetched. Initiating parse...');

    return new Promise((resolve, reject) => {
      Papa.parse(csvText, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          const rawRows = results.data;
          const headers = results.meta.fields || [];

          if (rawRows.length === 0) {
            agentLogger.log('Data Ingestion Agent', 'FAILED', 'No data rows found in the CSV.');
            reject(new Error('CSV is empty or could not be parsed.'));
            return;
          }

          agentLogger.log('Data Ingestion Agent', 'INFO', `Parsed ${rawRows.length} rows and ${headers.length} columns. Running schema analysis...`);

          // Schema auto-discovery
          const schema = {};
          const firstRows = rawRows.slice(0, Math.min(100, rawRows.length));

          headers.forEach(col => {
            let dateCount = 0;
            let numberCount = 0;
            let filledCount = 0;
            const uniqueValues = new Set();

            firstRows.forEach(row => {
              const val = (row[col] || '').trim();
              if (val === '') return;
              filledCount++;
              uniqueValues.add(val);

              // Date regex: DD-MM-YYYY
              if (/^\d{2}-\d{2}-\d{4}$/.test(val)) {
                dateCount++;
              }

              // Number check: strip currency, commas, %, and spaces
              const cleanNum = val.replace(/[$,€,£,%, ]/g, '').replace(/,/g, '');
              if (cleanNum !== '' && !isNaN(Number(cleanNum))) {
                numberCount++;
              }
            });

            // If majority of populated values match date pattern
            if (filledCount > 0 && dateCount / filledCount > 0.7) {
              schema[col] = 'date';
            }
            // If majority match number pattern
            else if (filledCount > 0 && numberCount / filledCount > 0.7) {
              schema[col] = 'number';
            }
            // Category vs. High-cardinality Text
            else {
              const uniqueRatio = uniqueValues.size / (filledCount || 1);
              if (uniqueValues.size < 15 || (filledCount > 0 && uniqueRatio < 0.2)) {
                schema[col] = 'category';
              } else {
                schema[col] = 'text';
              }
            }
          });

          // Standardize and clean row values based on schema
          const cleanedRows = rawRows.map(row => {
            const cleanRow = { ...row };
            headers.forEach(col => {
              const val = (row[col] || '').trim();
              if (schema[col] === 'number') {
                const cleanNum = val.replace(/[$,€,£,%, ]/g, '').replace(/,/g, '');
                cleanRow[col] = val === '' ? null : Number(cleanNum);
              } else {
                cleanRow[col] = val === '' ? null : val;
              }
            });
            return cleanRow;
          });

          // Metadata calculations
          const metadata = {
            totalRows: cleanedRows.length,
            columnCount: headers.length,
            dateRange: 'N/A'
          };

          // Find date columns and calculate date range
          const dateCols = Object.keys(schema).filter(c => schema[c] === 'date');
          if (dateCols.length > 0) {
            const dateCol = dateCols[0];
            const parsedDates = cleanedRows
              .map(row => {
                if (!row[dateCol]) return null;
                // Parse DD-MM-YYYY
                const parts = row[dateCol].split('-');
                if (parts.length === 3) {
                  return new Date(parts[2], parts[1] - 1, parts[0]);
                }
                return null;
              })
              .filter(d => d instanceof Date && !isNaN(d));

            if (parsedDates.length > 0) {
              const minDate = new Date(Math.min(...parsedDates));
              const maxDate = new Date(Math.max(...parsedDates));
              
              const formatD = (d) => {
                const dd = String(d.getDate()).padStart(2, '0');
                const mm = String(d.getMonth() + 1).padStart(2, '0');
                const yyyy = d.getFullYear();
                return `${dd}-${mm}-${yyyy}`;
              };
              metadata.dateRange = `${formatD(minDate)} to ${formatD(maxDate)}`;
            }
          }

          agentLogger.log('Data Ingestion Agent', 'SUCCESS', `Schema discovery completed. Range: ${metadata.dateRange}`);
          resolve({
            rawData: cleanedRows,
            schema,
            headers,
            metadata
          });
        },
        error: (err) => {
          agentLogger.log('Data Ingestion Agent', 'FAILED', `Parsing error: ${err.message}`);
          reject(err);
        }
      });
    });
  } catch (error) {
    agentLogger.log('Data Ingestion Agent', 'FAILED', `Ingestion error: ${error.message}`);
    throw error;
  }
}

/**
 * 2. Chart Recommendation Agent
 * Uses Gemini 2.5 Flash to recommend visual configs for each business question.
 */
export async function runRecommendationAgent(schema, sampleRows, questions, apiKey) {
  agentLogger.log('Chart Recommendation Agent', 'INFO', 'Analyzing schema parameters...');
  agentLogger.log('Chart Recommendation Agent', 'INFO', 'Connecting to Gemini 2.5 Flash...');

  if (!apiKey) {
    agentLogger.log('Chart Recommendation Agent', 'FAILED', 'Gemini API Key missing.');
    throw new Error('API Key is required to call the Recommendation Agent.');
  }

  const sampleContext = sampleRows.slice(0, 3);
  
  const systemPrompt = `You are the Data Visualisation Expert Agent in a multi-agent system.
Your task is to recommend the best chart type and axis configuration for a set of business questions based on the provided schema and sample data.

Available chart types: "bar", "line", "donut", "scatter", "area".

Rules:
1. For time-series analysis (e.g., trends, changes over dates), recommend "line" or "area" with a date column on the X-axis.
2. For comparisons across groups/categories, recommend "bar" with a category column on the X-axis and a number column on the Y-axis.
3. For composition/market share of categories (e.g. breakdown of revenue), recommend "donut" with a category column on X-axis/Label and a number on Y-axis/Value.
4. For relationship between two numeric columns, recommend "scatter" with a number on X-axis and Y-axis.
5. Keep axis column names matching the exact schema keys.
6. Provide a concise, jargon-free business reasoning (1 sentence).

You must output valid JSON matching this schema structure:
[
  {
    "question": "Original question text",
    "chartType": "bar | line | donut | scatter | area",
    "xAxisColumn": "ExactColumnName",
    "yAxisColumn": "ExactColumnName",
    "reasoning": "Reasoning sentence."
  }
]`;

  const userPrompt = `Schema:
${JSON.stringify(schema, null, 2)}

Sample Data (First 3 Rows):
${JSON.stringify(sampleContext, null, 2)}

Questions to analyse:
${JSON.stringify(questions, null, 2)}`;

  try {
    // Note: The google-generative-ai SDK has a GoogleGenAI or GoogleGenerativeAI client.
    // The standard package imports { GoogleGenAI } or { GoogleGenerativeAI }
    // Let's use a safe client initialization
    // Let's dynamically handle both potential SDK exports
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.5-flash',
      generationConfig: {
        responseMimeType: 'application/json',
      }
    });

    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }]
    });

    const responseText = result.response.text();
    const recommendations = JSON.parse(responseText);

    agentLogger.log('Chart Recommendation Agent', 'SUCCESS', `Successfully retrieved configurations for ${recommendations.length} charts.`);
    return recommendations;
  } catch (error) {
    agentLogger.log('Chart Recommendation Agent', 'WARNING', `LLM recommendation failed: ${error.message}. Activating rule-based fallback...`);
    
    // Rule-based Fallback Recommendation if LLM fails or is unavailable
    const dateCol = Object.keys(schema).find(c => schema[c] === 'date') || '';
    const numCols = Object.keys(schema).filter(c => schema[c] === 'number');
    const catCol = Object.keys(schema).find(c => schema[c] === 'category') || Object.keys(schema).find(c => schema[c] === 'text') || '';
    
    const fallbackY = numCols.length > 0 ? numCols[0] : '';

    const fallbacks = questions.map((q, idx) => {
      let chartType = 'bar';
      let xAxisColumn = catCol;
      let yAxisColumn = fallbackY;
      let reasoning = 'Fallback recommendation based on available data columns.';

      const lowerQ = q.toLowerCase();
      if (lowerQ.includes('trend') || lowerQ.includes('over time') || lowerQ.includes('monthly') || lowerQ.includes('date')) {
        chartType = 'line';
        xAxisColumn = dateCol || catCol;
      } else if (lowerQ.includes('share') || lowerQ.includes('percentage') || lowerQ.includes('breakdown') || lowerQ.includes('portion')) {
        chartType = 'donut';
      } else if (lowerQ.includes('correlation') || lowerQ.includes('vs') || lowerQ.includes('relation')) {
        chartType = 'scatter';
        xAxisColumn = numCols.length > 0 ? numCols[0] : catCol;
        yAxisColumn = numCols.length > 1 ? numCols[1] : fallbackY;
      }

      return {
        question: q,
        chartType,
        xAxisColumn,
        yAxisColumn,
        reasoning
      };
    });

    agentLogger.log('Chart Recommendation Agent', 'SUCCESS', `Fallback configurations created for ${fallbacks.length} charts.`);
    return fallbacks;
  }
}

/**
 * 3. KPI Execution Agent
 * Computes high-level summaries using synonym checking.
 */
export async function runKPIAgent(rawData, schema) {
  agentLogger.log('KPI Execution Agent', 'INFO', 'Scanning dataset for standard business metrics...');
  
  const columns = Object.keys(schema);

  // Helper to find a match in columns case-insensitively
  const findColumn = (synonyms) => {
    return columns.find(col => {
      const lowerCol = col.toLowerCase().replace(/[^a-z0-9_]/g, '');
      return synonyms.some(syn => {
        const lowerSyn = syn.toLowerCase().replace(/[^a-z0-9_]/g, '');
        return lowerCol === lowerSyn || lowerCol.includes(lowerSyn);
      });
    });
  };

  // Synonyms definitions
  const revenueCol = findColumn(['revenue', 'sales', 'amount', 'price', 'turnover', 'sales_amount', 'total_pay', 'total']);
  const orderCol = findColumn(['order_id', 'id', 'transaction_id', 'order_number', 'invoice', 'receipt']);
  const deliveryCol = findColumn(['delivery_days', 'delivery_time', 'shipping_days', 'days_to_ship', 'lead_time', 'transit_days']);

  const kpis = [];

  // Total Revenue Calculation
  if (revenueCol && schema[revenueCol] === 'number') {
    const totalRev = rawData.reduce((sum, row) => sum + (Number(row[revenueCol]) || 0), 0);
    kpis.push({
      id: 'total-revenue',
      label: 'Total Revenue',
      value: totalRev,
      unit: '$',
      formatted: new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(totalRev)
    });
    agentLogger.log('KPI Execution Agent', 'INFO', `Total Revenue mapped to: ${revenueCol}`);
  } else {
    kpis.push({ id: 'total-revenue', label: 'Total Revenue', value: null, unit: '', formatted: 'N/A' });
  }

  // Total Orders Calculation
  if (orderCol) {
    const uniqueOrders = new Set(rawData.map(row => row[orderCol]).filter(Boolean));
    kpis.push({
      id: 'total-orders',
      label: 'Total Orders',
      value: uniqueOrders.size,
      unit: 'orders',
      formatted: uniqueOrders.size.toLocaleString()
    });
    agentLogger.log('KPI Execution Agent', 'INFO', `Total Orders mapped to unique values in: ${orderCol}`);
  } else {
    kpis.push({
      id: 'total-orders',
      label: 'Total Orders',
      value: rawData.length,
      unit: 'rows',
      formatted: rawData.length.toLocaleString()
    });
    agentLogger.log('KPI Execution Agent', 'INFO', 'No order identifier found. Displaying row count as Total Orders.');
  }

  // Average Delivery Days Calculation
  if (deliveryCol && schema[deliveryCol] === 'number') {
    const validDelivs = rawData.map(row => Number(row[deliveryCol])).filter(val => !isNaN(val) && val !== null);
    const avgDeliv = validDelivs.length > 0 ? (validDelivs.reduce((sum, val) => sum + val, 0) / validDelivs.length) : 0;
    kpis.push({
      id: 'avg-delivery',
      label: 'Avg. Delivery Days',
      value: avgDeliv,
      unit: 'days',
      formatted: `${avgDeliv.toFixed(1)} days`
    });
    agentLogger.log('KPI Execution Agent', 'INFO', `Average Delivery Days mapped to: ${deliveryCol}`);
  } else {
    kpis.push({ id: 'avg-delivery', label: 'Avg. Delivery Days', value: null, unit: '', formatted: 'N/A' });
  }

  agentLogger.log('KPI Execution Agent', 'SUCCESS', 'KPI scans completed.');
  return kpis;
}

/**
 * 4. Data Aggregation Agent
 * Groups, filters, aggregates raw data based on chart configs.
 */
export function runAggregationAgent(rawData, schema, configs) {
  agentLogger.log('Data Aggregation Agent', 'INFO', 'Structuring data groupings for visual components...');

  const results = configs.map(cfg => {
    const { xAxisColumn, yAxisColumn, chartType, question } = cfg;

    if (!xAxisColumn || !yAxisColumn) {
      return { question, chartData: [] };
    }

    const xType = schema[xAxisColumn];
    const yType = schema[yAxisColumn];

    // Helper to group by key
    const groups = {};

    rawData.forEach(row => {
      let xVal = row[xAxisColumn];
      let yVal = Number(row[yAxisColumn]);

      if (xVal === null || xVal === undefined) return;
      if (isNaN(yVal)) yVal = 0;

      // Date parsing check: group by month if dates range is large
      if (xType === 'date') {
        const parts = String(xVal).split('-');
        if (parts.length === 3) {
          const dateObj = new Date(parts[2], parts[1] - 1, parts[0]);
          if (!isNaN(dateObj.getTime())) {
            // Group by Month (MMM-YYYY) for cleaner rendering
            xVal = dateObj.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
          }
        }
      }

      if (!groups[xVal]) {
        groups[xVal] = { sum: 0, count: 0, rawValues: [] };
      }
      groups[xVal].sum += yVal;
      groups[xVal].count += 1;
      groups[xVal].rawValues.push(yVal);
    });

    // Format final aggregation array
    let aggregated = Object.keys(groups).map(key => {
      const yColName = yAxisColumn.toLowerCase();
      // Decide sum vs. average based on column name synonyms
      const isAverageVal = yColName.includes('day') || yColName.includes('time') || yColName.includes('rating') || yColName.includes('percentage') || yColName.includes('pct') || yColName.includes('ratio');
      const finalVal = isAverageVal ? (groups[key].sum / groups[key].count) : groups[key].sum;

      return {
        name: key,
        value: Number(finalVal.toFixed(2))
      };
    });

    // Date sorting
    if (xType === 'date') {
      const monthOrder = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
      aggregated.sort((a, b) => {
        const partsA = a.name.split(' ');
        const partsB = b.name.split(' ');
        if (partsA.length === 2 && partsB.length === 2) {
          const yearA = parseInt(partsA[1]);
          const yearB = parseInt(partsB[1]);
          if (yearA !== yearB) return yearA - yearB;
          return monthOrder[partsA[0]] - monthOrder[partsB[0]];
        }
        return a.name.localeCompare(b.name);
      });
    } else {
      // Sort other columns descending by value
      aggregated.sort((a, b) => b.value - a.value);

      // Top 10 + Other binning for categories if cardinality is high
      if (aggregated.length > 12) {
        const top10 = aggregated.slice(0, 10);
        const others = aggregated.slice(10);
        const otherSum = others.reduce((sum, item) => sum + item.value, 0);
        top10.push({
          name: 'Other',
          value: Number(otherSum.toFixed(2))
        });
        aggregated = top10;
      }
    }

    return {
      question,
      chartType,
      xAxisColumn,
      yAxisColumn,
      chartData: aggregated
    };
  });

  agentLogger.log('Data Aggregation Agent', 'SUCCESS', `Data formatted for ${results.length} active visual boards.`);
  return results;
}

/**
 * 5. Strategic Insight Agent (Streaming)
 * Stream strategic summaries bullet-by-bullet using Gemini 2.5 Flash.
 */
export async function runInsightAgent(kpis, chartAggregates, questions, apiKey, onChunk) {
  agentLogger.log('Strategic Insight Agent', 'INFO', 'Packaging metrics state for Gemini analysis...');
  agentLogger.log('Strategic Insight Agent', 'INFO', 'Establishing live text generation stream...');

  if (!apiKey) {
    agentLogger.log('Strategic Insight Agent', 'FAILED', 'Gemini API Key missing.');
    throw new Error('API Key is required to call the Strategic Insight Agent.');
  }

  const systemPrompt = `You are the Lead Strategic Retail Analyst Agent.
You will analyze a summarized dataset containing overall business KPIs and the aggregated charts configurations/data.
Your goal is to write a maximum of 5 highly strategic, actionable insights for a business leader.

Rules for each insight:
1. Must be a single crisp bullet point.
2. Must contain specific numbers or metrics directly from the data provided (e.g. 38%, 5.2 days, $45,000).
3. Must highlight a clear business problem or opportunity.
4. Must offer a concrete recommendation to address it.
5. Avoid any technical, database, or LLM jargon (e.g. "x-axis", "null values", "correlation coefficient", "the data shows"). Write as a human business advisor.
6. Do not include boilerplate introductory sentences. Start writing the first bullet immediately.

Example Format:
- [CategoryName] accounts for [X]% of total sales but experiences an average shipping delay of [Y] days — streamline supply operations for this category immediately.`;

  const chartSummarized = chartAggregates.map(c => ({
    question: c.question,
    xAxis: c.xAxisColumn,
    yAxis: c.yAxisColumn,
    chartType: c.chartType,
    summaryPoints: c.chartData.slice(0, 5) // Send top 5 items for context
  }));

  const userPrompt = `Overall KPIs:
${JSON.stringify(kpis, null, 2)}

Chart Aggregate Data summaries:
${JSON.stringify(chartSummarized, null, 2)}`;

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    // Request stream content
    const responseStream = await model.generateContentStream({
      contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }]
    });

    let fullText = '';
    for await (const chunk of responseStream.stream) {
      const chunkText = chunk.text();
      fullText += chunkText;
      
      // Parse fullText into individual bullet points and stream them back
      const lines = fullText
        .split('\n')
        .map(l => l.trim())
        .filter(l => l.startsWith('-') || l.startsWith('*'));
      
      onChunk(lines);
    }

    agentLogger.log('Strategic Insight Agent', 'SUCCESS', 'Insights stream generation complete.');
    
    // Return final list of parsed bullet points
    const finalLines = fullText
      .split('\n')
      .map(l => l.trim())
      .filter(l => l.startsWith('-') || l.startsWith('*'))
      .map(l => l.replace(/^[-*]\s*/, ''));

    return finalLines;
  } catch (error) {
    agentLogger.log('Strategic Insight Agent', 'FAILED', `Streaming failed: ${error.message}`);
    throw error;
  }
}
