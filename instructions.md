# ShopEasy Data Analyst Agent: System Instructions & Rules

This document outlines the implementation rules, LLM prompts, parsing guidelines, and logical checks for all agents in the ShopEasy system.

---

## 1. Schema Parsing & Dynamic Typing (Ingestion Agent)

To avoid hardcoding, the Ingestion Agent must inspect the first 100 rows of the parsed CSV to determine column types dynamically using these regexes and cardinality ratios:

### Data Type Classifications
1.  **Date (`date`)**:
    *   Regex: `/^\d{2}-\d{2}-\d{4}$/` (matches `DD-MM-YYYY`).
    *   Action: Parse into JS `Date` objects using `DD-MM-YYYY` format for sorting and comparisons, but format output exactly as `DD-MM-YYYY`.
2.  **Number (`number`)**:
    *   Rule: After removing commas, spaces, currency symbols (`$`, `€`, `£`), and percentage signs (`%`), the value is numeric (`!isNaN(parsedValue)`).
3.  **Category (`category`)**:
    *   Rule: Text data where the ratio of unique values to total rows is `< 0.2` (20%) OR the total number of unique values is `< 15`.
4.  **Text (`text`)**:
    *   Rule: Anything that does not fit the above categories (e.g., product descriptions, unique names).

---

## 2. LLM Prompt templates (Gemini 2.5 Flash)

Use these exact prompts and parameters when calling the Gemini 2.5 Flash API.

### A. Chart Recommendation Prompt (Step 3)

*   **API Model**: `gemini-2.5-flash`
*   **Response Format**: `application/json`
*   **System Prompt**:
    ```text
    You are the Data Visualisation Expert Agent in a multi-agent system.
    Your task is to recommend the best chart type and axis configuration for a set of business questions based on the provided schema and sample data.

    Available chart types: "bar", "line", "donut", "scatter", "area".

    Rules:
    1. For time-series analysis (e.g., trends, changes over dates), recommend "line" or "area" with a date column on the X-axis.
    2. For comparisons across groups/categories, recommend "bar" with a category column on the X-axis and a number column on the Y-axis.
    3. For composition/market share of categories (e.g. breakdown of revenue), recommend "donut" with a category column on X-axis/Label and a number on Y-axis/Value.
    4. For relationship between two numeric columns, recommend "scatter" with a number on X-axis and Y-axis.
    5. Keep axis column names matching the exact schema keys.
    6. Provide a concise, jargon-free business reasoning (1 sentence).

    You must output valid JSON matching this schema:
    [
      {
        "question": "Original question text",
        "chartType": "bar | line | donut | scatter | area",
        "xAxisColumn": "ExactColumnName",
        "yAxisColumn": "ExactColumnName",
        "reasoning": "Reasoning sentence."
      }
    ]
    ```
*   **User Prompt**:
    ```text
    Schema:
    ${JSON.stringify(schema)}

    Sample Data (First 3 Rows):
    ${JSON.stringify(sampleRows)}

    Questions to analyse:
    ${JSON.stringify(questions)}
    ```

---

## 3. KPI Extraction Mapping Rules (KPI Agent)

To compute total metrics dynamically without hardcoding, scan the columns (case-insensitive) for these matches:

| Metric | Target Column Synonyms | Default Aggregation | Fallback if Missing |
| :--- | :--- | :--- | :--- |
| **Total Revenue** | `revenue`, `sales`, `amount`, `price`, `turnover`, `sales_amount` | `Sum` | Show "N/A" |
| **Total Orders** | `order_id`, `id`, `transaction_id`, `order_number`, `invoice` | `Count Unique` | Row count of dataset |
| **Avg. Delivery Days** | `delivery_days`, `delivery_time`, `shipping_days`, `days_to_ship`, `lead_time` | `Average` | Show "N/A" |

---

## 4. Chart Data Aggregation Rules (Aggregation Agent)

When preparing raw data for a chart configuration:
1.  **Date X-Axis**:
    *   Sort dates chronologically.
    *   If there are more than 30 unique dates, group them by Month (`MMM-YYYY`) to avoid cluttered chart axes.
2.  **Category X-Axis**:
    *   Group by the category.
    *   Compute the SUM of the Y-axis column if the Y-axis is monetary/revenue-related, or the AVERAGE if it represents rates, percentages, or delivery times.
    *   Limit to the top 10 categories by Y-axis value, grouping the rest into "Other" to keep charts clean.
3.  **Scatter Plots**:
    *   Do not aggregate. Map X and Y coordinates directly for each row.

---

## 5. LLM Prompt: Strategic Insights (Insight Agent)

*   **API Model**: `gemini-2.5-flash`
*   **Parameters**: `stream: true` (for real-time streaming of response)
*   **System Prompt**:
    ```text
    You are the Lead Strategic Retail Analyst Agent.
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
    - [CategoryName] accounts for [X]% of total sales but experiences an average shipping delay of [Y] days — streamline supply operations for this category immediately.
    ```
*   **User Prompt**:
    ```text
    Overall KPIs:
    ${JSON.stringify(kpis)}

    Chart Aggregate Data:
    ${JSON.stringify(chartSummaries)}
    ```

---

## 6. Real-time Agent Logging Guidelines

To provide a dark terminal console experience, the dashboard must log every operation with this timestamp structure:
`[HH:MM:SS] [Agent Name] [Status] Message`

*   **Ingestion Agent**:
    *   `[INFO] Connecting to Google Sheet CSV source...`
    *   `[SUCCESS] Fetched CSV. Detected X columns and Y rows.`
*   **Chart Recommendation Agent**:
    *   `[INFO] Analyzing schema patterns and user questions...`
    *   `[INFO] Requesting chart types from Gemini 2.5 Flash...`
    *   `[SUCCESS] Received recommendations for Z charts.`
*   **KPI & Aggregation Agents**:
    *   `[INFO] Running KPI Scan...`
    *   `[INFO] Mapping columns for Revenue, Orders, and Delivery...`
    *   `[SUCCESS] KPIs calculated. Aggregating chart data groups.`
*   **Strategic Insight Agent**:
    *   `[INFO] Contextualizing dashboard results for Strategic Insight Agent...`
    *   `[INFO] Activating Gemini 2.5 Flash streaming pipeline...`
    *   `[SUCCESS] Insights generation complete.`
