# ShopEasy Data Analyst Agent: Agent Architecture

This document outlines the multi-agent architecture designed to process dynamic user datasets, configure visualizations, compute key metrics, and generate strategic business insights.

## Multi-Agent Workflow Overview

The system runs as a sequential pipeline where each agent performs a specific, isolated task. The state of the dashboard transitions step-by-step, feeding the outputs of previous agents as inputs to the next.

```mermaid
graph TD
    UserCSV[Google Sheet CSV URL] --> |Step 1| IngestionAgent[Data Ingestion Agent]
    IngestionAgent --> |Parsed Data & Schema| RecAgent[Recommendation Agent]
    UserQuestions[Plain English Questions] --> |Step 2| RecAgent
    RecAgent --> |Step 3: Recommended Configs| UserConfirm{User Customizes & Confirms}
    UserConfirm --> |Step 4| KPIAgent[KPI Execution Agent]
    UserConfirm --> |Step 4| AggAgent[Data Aggregation Agent]
    KPIAgent --> |KPI Outputs| Render[Dashboard Rendered]
    AggAgent --> |Aggregated Chart Data| Render
    Render --> |Step 5: Full Dashboard State| InsightAgent[Strategic Insight Agent]
    InsightAgent --> |Streamed Actionable Insights| UserDashboard[Final Analyst Report]
```

---

## 1. Data Ingestion Agent

*   **Role**: Parse raw CSV inputs and perform dynamic schema discovery.
*   **Behavior**: Non-LLM rule-based agent.
*   **Inputs**: Google Sheet CSV export URL.
*   **Outputs**:
    *   `rawData`: Array of row objects.
    *   `schema`: Map of column names to detected data types (`date`, `number`, `category`, `text`).
    *   `metadata`: Total rows, detected date ranges, column counts.
*   **Core Responsibilities**:
    *   Fetch CSV data via client-side fetch.
    *   Parse rows using a robust parser (e.g., PapaParse).
    *   Dynamically classify data types:
        *   **Date**: Matches `DD-MM-YYYY` format patterns.
        *   **Number**: Parses successfully to a number (removing currency symbols, commas).
        *   **Category**: Text columns with low cardinality (unique values < 20% of total rows or < 15 unique values).
        *   **Text**: Text columns with high cardinality (names, descriptions).

---

## 2. Chart Recommendation Agent

*   **Role**: Analyze the schema and user questions to recommend optimal visualizations.
*   **Behavior**: LLM-driven agent powered by **Gemini 2.5 Flash**.
*   **Inputs**:
    *   `schema` (columns & types).
    *   First 3 sample rows (for context).
    *   Array of up to 5 business questions.
*   **Outputs**: An array of configuration recommendations matching the structure:
    ```json
    [
      {
        "question": "What is the monthly sales trend?",
        "chartType": "line",
        "xAxisColumn": "Date",
        "yAxisColumn": "Revenue",
        "reasoning": "A line chart is ideal for visualizing trends over time using date values."
      }
    ]
    ```
*   **Core Responsibilities**:
    *   Construct a precise system prompt providing the schema and sample data.
    *   Request structured JSON output from Gemini.
    *   Support fallback recommendations if the LLM output is malformed or invalid.

---

## 3. KPI Execution Agent

*   **Role**: Dynamically scan the dataset to calculate high-level performance metrics.
*   **Behavior**: Non-LLM dynamic analytical agent.
*   **Inputs**: `rawData` and `schema`.
*   **Outputs**: List of KPI metrics with label, value, and unit.
*   **Core Responsibilities**:
    *   Scan column names for synonyms:
        *   *Revenue*: `revenue`, `sales`, `amount`, `price`, `turnover`, `total_pay`.
        *   *Orders*: `order_id`, `id`, `transaction_id`, `order_number`, or count of rows if none match.
        *   *Delivery Days*: `delivery_days`, `delivery_time`, `shipping_days`, `days_to_ship`.
    *   Dynamically compute values:
        *   `Total Revenue`: Sum of the detected revenue column.
        *   `Total Orders`: Unique count of order IDs, or row count.
        *   `Average Delivery Days`: Mean of the detected delivery days column.
    *   Provide safe fallback displays if columns are not present in the user's dataset.

---

## 4. Data Aggregation Agent

*   **Role**: Group, filter, and aggregate the raw dataset for the final charts based on user-approved configurations.
*   **Behavior**: Non-LLM relational data agent.
*   **Inputs**:
    *   `rawData` and `schema`.
    *   Confirmed chart configurations (X-axis, Y-axis, Chart Type).
*   **Outputs**: Aggregated arrays optimized for Chart/Recharts rendering (e.g., grouped by X-axis category with Y-axis sum or average).
*   **Core Responsibilities**:
    *   Detect if the X-axis is a date, category, or number.
    *   If date: group by day, week, or month (depending on range) and sort chronologically.
    *   If category: group by unique values, aggregate Y-axis values (Sum or Average based on metrics), and sort by value.
    *   Handle outliers, empty values, and null values gracefully.

---

## 5. Strategic Insight Agent

*   **Role**: Generate high-level, actionable business recommendations from the final dashboard state.
*   **Behavior**: LLM-driven streaming agent powered by **Gemini 2.5 Flash**.
*   **Inputs**:
    *   Computed KPI metrics.
    *   Summarized/aggregated data for each chart.
    *   Original business questions.
*   **Outputs**: Streams of up to 5 strategic insights bullet points in real-time.
*   **Core Responsibilities**:
    *   Contextualize the dataset to the LLM with computed metrics and chart trends.
    *   Enforce a strict format: "Actionable observation + specific number + concrete business recommendation."
    *   Prevent generic boilerplate or technical jargon.
    *   Implement SSE/chunk streaming to make insights appear word-by-word.
