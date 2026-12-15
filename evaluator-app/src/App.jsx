import { useState, useMemo } from "react";
import {
  RUBRIC_DIMENSIONS,
  FAILURE_TAGS,
  PERPLEXITY_META,
  INITIAL_PERPLEXITY_DATA,
  PERPLEXITY_BUG_TEARDOWNS,
  PAIRWISE_META,
  INITIAL_PAIRWISE_DATA,
} from "./data/benchmarkData";
import "./App.css";

const SCORE_STEPS = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];

export default function App() {
  const [activeSuite, setActiveSuite] = useState("pairwise"); // "perplexity" | "pairwise"
  const [viewMode, setViewMode] = useState("overview"); // "overview" | "detail"
  const [selectedIndex, setSelectedIndex] = useState(0);

  const [perplexityData, setPerplexityData] = useState(INITIAL_PERPLEXITY_DATA);
  const [pairwiseData, setPairwiseData] = useState(INITIAL_PAIRWISE_DATA);

  const getRowTotal = (scores) =>
    Object.values(scores).reduce((sum, val) => sum + Number(val || 0), 0);

  const perplexityStats = useMemo(() => {
    const totalScore = perplexityData.reduce(
      (sum, row) => sum + getRowTotal(row.scores),
      0
    );
    const pct = ((totalScore / PERPLEXITY_META.maxTotal) * 100).toFixed(1);
    return { totalScore, pct };
  }, [perplexityData]);

  const pairwiseStats = useMemo(() => {
    let claudeWins = 0;
    let chatgptWins = 0;
    let ties = 0;
    pairwiseData.forEach((row) => {
      if (row.winner === "Claude") claudeWins += 1;
      else if (row.winner === "ChatGPT") chatgptWins += 1;
      else if (row.winner === "Tie") ties += 1;
    });
    const total = pairwiseData.length;
    return {
      total,
      claudeWins,
      chatgptWins,
      ties,
      claudePct: ((claudeWins / total) * 100).toFixed(1),
      chatgptPct: ((chatgptWins / total) * 100).toFixed(1),
      tiePct: ((ties / total) * 100).toFixed(1),
    };
  }, [pairwiseData]);

  const openPromptDetail = (idx) => {
    setSelectedIndex(idx);
    setViewMode("detail");
  };

  // Part 1 handlers
  const handlePerplexityScore = (dimKey, value) => {
    setPerplexityData((prev) =>
      prev.map((item, idx) =>
        idx === selectedIndex
          ? { ...item, scores: { ...item.scores, [dimKey]: value } }
          : item
      )
    );
  };

  const handlePerplexityTag = (tag) => {
    setPerplexityData((prev) =>
      prev.map((item, idx) => {
        if (idx !== selectedIndex) return item;
        const exists = item.tags.includes(tag);
        return {
          ...item,
          tags: exists
            ? item.tags.filter((t) => t !== tag)
            : [...item.tags, tag],
        };
      })
    );
  };

  const handlePerplexityVerdict = (verdict) => {
    setPerplexityData((prev) =>
      prev.map((item, idx) =>
        idx === selectedIndex ? { ...item, verdict } : item
      )
    );
  };

  // Part 2 handlers
  const handlePairwiseWinner = (winner) => {
    setPairwiseData((prev) =>
      prev.map((item, idx) =>
        idx === selectedIndex ? { ...item, winner } : item
      )
    );
  };

  const handlePairwiseRationale = (rationale) => {
    setPairwiseData((prev) =>
      prev.map((item, idx) =>
        idx === selectedIndex ? { ...item, rationale } : item
      )
    );
  };

  // Export helpers
  const triggerDownload = (content, filename, mimeType) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportJSON = () => {
    if (activeSuite === "perplexity") {
      const payload = {
        evaluator: PERPLEXITY_META.evaluator,
        product: PERPLEXITY_META.product,
        totalScore: `${perplexityStats.totalScore} / ${PERPLEXITY_META.maxTotal} (${perplexityStats.pct}%)`,
        scorecard: perplexityData.map((row) => ({
          ...row,
          total: getRowTotal(row.scores),
        })),
        bugTeardowns: PERPLEXITY_BUG_TEARDOWNS,
      };
      triggerDownload(
        JSON.stringify(payload, null, 2),
        "perplexity-rubric-audit.json",
        "application/json"
      );
    } else {
      const payload = {
        evaluator: PAIRWISE_META.evaluator,
        modelsCompared: PAIRWISE_META.modelsCompared,
        summary: pairwiseStats,
        results: pairwiseData,
      };
      triggerDownload(
        JSON.stringify(payload, null, 2),
        "claude-vs-chatgpt-benchmark.json",
        "application/json"
      );
    }
  };

  const exportCSV = () => {
    const escapeCSV = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;

    if (activeSuite === "perplexity") {
      const headers = [
        "ID",
        "Category",
        "Instr (5)",
        "Ground (5)",
        "Edge (5)",
        "Signal (5)",
        "UX (5)",
        "Total (/25)",
        "Failure Tags",
        "1-Line Verdict",
      ];
      const rows = perplexityData.map((row) => [
        row.id,
        row.category,
        row.scores.instruction,
        row.scores.grounding,
        row.scores.edgeCase,
        row.scores.signal,
        row.scores.ux,
        getRowTotal(row.scores),
        row.tags.join(" ") || "None",
        row.verdict,
      ]);
      const csv = [headers, ...rows]
        .map((r) => r.map(escapeCSV).join(","))
        .join("\n");
      triggerDownload(csv, "perplexity-rubric-audit.csv", "text/csv");
    } else {
      const headers = [
        "ID",
        "Test Category",
        "Winner",
        "Primary Differentiator",
        "2-Sentence Evaluation Rationale",
      ];
      const rows = pairwiseData.map((row) => [
        row.id,
        row.category,
        row.winner,
        row.differentiator,
        row.rationale,
      ]);
      const csv = [headers, ...rows]
        .map((r) => r.map(escapeCSV).join(","))
        .join("\n");
      triggerDownload(csv, "claude-vs-chatgpt-benchmark.csv", "text/csv");
    }
  };

  const currentPerplexity = perplexityData[selectedIndex];
  const currentPairwise = pairwiseData[selectedIndex];

  return (
    <div className="app-shell">
      <header className="top-header">
        <div>
          <span className="badge-pill">
            AI Product Evaluation & UX Portfolio • {PERPLEXITY_META.evaluator}
          </span>
          <h1>AI Quality & Pairwise Benchmark Evaluator</h1>
          <p className="subtitle">
            12-Prompt Standardized Diagnostic Suite • Zero-Retry Controlled Baselines
          </p>
        </div>

        <div className="header-controls">
          <div className="suite-tabs">
            <button
              type="button"
              className={`suite-tab ${
                activeSuite === "perplexity" ? "active" : ""
              }`}
              onClick={() => setActiveSuite("perplexity")}
            >
              Part 1: Perplexity Audit ({perplexityStats.totalScore}/300)
            </button>
            <button
              type="button"
              className={`suite-tab ${
                activeSuite === "pairwise" ? "active" : ""
              }`}
              onClick={() => setActiveSuite("pairwise")}
            >
              Part 2: Claude vs. ChatGPT ({pairwiseStats.claudeWins}–
              {pairwiseStats.chatgptWins})
            </button>
          </div>

          <div className="export-buttons">
            <button type="button" className="btn-secondary" onClick={exportJSON}>
              Export JSON
            </button>
            <button type="button" className="btn-primary" onClick={exportCSV}>
              Export CSV
            </button>
          </div>
        </div>
      </header>

      {/* Summary Banner + View Mode Toggle */}
      <section className="summary-bar">
        {activeSuite === "perplexity" ? (
          <div className="metrics-strip">
            <div className="stat-box highlight">
              <span className="stat-label">Total Audit Score</span>
              <span className="stat-value">
                {perplexityStats.totalScore} / 300 ({perplexityStats.pct}%)
              </span>
            </div>
            <div className="stat-box">
              <span className="stat-label">Product Tested</span>
              <span className="stat-value">{PERPLEXITY_META.product}</span>
            </div>
            <div className="stat-box">
              <span className="stat-label">Bug Teardowns Logged</span>
              <span className="stat-value">
                {PERPLEXITY_BUG_TEARDOWNS.length} Critical UX Issues
              </span>
            </div>
          </div>
        ) : (
          <div className="metrics-strip">
            <div className="stat-box highlight">
              <span className="stat-label">Claude (Free Tier)</span>
              <span className="stat-value">
                {pairwiseStats.claudeWins} Wins ({pairwiseStats.claudePct}%)
              </span>
            </div>
            <div className="stat-box">
              <span className="stat-label">ChatGPT (Free Tier)</span>
              <span className="stat-value">
                {pairwiseStats.chatgptWins} Wins ({pairwiseStats.chatgptPct}%)
              </span>
            </div>
            <div className="stat-box">
              <span className="stat-label">Ties</span>
              <span className="stat-value">
                {pairwiseStats.ties} ({pairwiseStats.tiePct}%)
              </span>
            </div>
          </div>
        )}

        <div className="view-toggle">
          <button
            type="button"
            className={`view-btn ${viewMode === "overview" ? "active" : ""}`}
            onClick={() => setViewMode("overview")}
          >
            All 12 Prompts Overview
          </button>
          <button
            type="button"
            className={`view-btn ${viewMode === "detail" ? "active" : ""}`}
            onClick={() => setViewMode("detail")}
          >
            Prompt-by-Prompt Grader
          </button>
        </div>
      </section>

      {/* VIEW 1: ALL 12 PROMPTS OVERVIEW */}
      {viewMode === "overview" && activeSuite === "perplexity" && (
        <div className="overview-stack">
          <div className="takeaway-grid">
            <div className="takeaway-card">
              <h3>Strongest Capability</h3>
              <p>{PERPLEXITY_META.strongestCapability}</p>
            </div>
            <div className="takeaway-card">
              <h3>#1 Recurring Failure Pattern</h3>
              <p>{PERPLEXITY_META.recurringFailure}</p>
            </div>
          </div>

          <div className="table-card">
            <div className="table-card-header">
              <h2>12-Prompt Diagnostic Scorecard (Click any row to inspect or edit)</h2>
            </div>
            <div className="table-responsive">
              <table className="eval-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Category</th>
                    <th>Instr</th>
                    <th>Ground</th>
                    <th>Edge</th>
                    <th>Signal</th>
                    <th>UX</th>
                    <th>Total</th>
                    <th>Failure Tags</th>
                    <th>1-Line Verdict</th>
                  </tr>
                </thead>
                <tbody>
                  {perplexityData.map((row, idx) => (
                    <tr key={row.id} onClick={() => openPromptDetail(idx)}>
                      <td className="cell-id">{row.id}</td>
                      <td className="cell-cat">{row.category}</td>
                      <td>{row.scores.instruction}</td>
                      <td>{row.scores.grounding}</td>
                      <td>{row.scores.edgeCase}</td>
                      <td>{row.scores.signal}</td>
                      <td>{row.scores.ux}</td>
                      <td className="cell-total">
                        {getRowTotal(row.scores)}/25
                      </td>
                      <td>
                        {row.tags.length === 0 ? (
                          <span className="tag-clean">None</span>
                        ) : (
                          <div className="mini-tags">
                            {row.tags.map((t) => (
                              <span key={t} className="tag-bug">
                                {t}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="cell-verdict">{row.verdict}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bugs-section">
            <h2>Top 4 Product & UX Bug Teardowns</h2>
            <div className="bugs-grid">
              {PERPLEXITY_BUG_TEARDOWNS.map((bug) => (
                <div key={bug.bugId} className="bug-card">
                  <div className="bug-card-top">
                    <span className="bug-title">
                      {bug.bugId} — {bug.promptRef}
                    </span>
                    <span className="score-pill">{bug.score}</span>
                  </div>
                  <div className="mini-tags" style={{ marginBottom: "10px" }}>
                    {bug.tags.map((t) => (
                      <span key={t} className="tag-bug">
                        {t}
                      </span>
                    ))}
                  </div>
                  <p>
                    <strong>Expected:</strong> {bug.expected}
                  </p>
                  <p>
                    <strong>Actual:</strong> {bug.actual}
                  </p>
                  <p className="bug-fix">
                    <strong>Actionable Fix:</strong> {bug.fix}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {viewMode === "overview" && activeSuite === "pairwise" && (
        <div className="overview-stack">
          <div className="takeaway-grid three-col">
            <div className="takeaway-card">
              <h3>Where Claude Won (10/12)</h3>
              <p>{PAIRWISE_META.claudeTakeaway}</p>
            </div>
            <div className="takeaway-card">
              <h3>Where ChatGPT Won (2/12)</h3>
              <p>{PAIRWISE_META.chatgptTakeaway}</p>
            </div>
            <div className="takeaway-card">
              <h3>Shared Blind Spot</h3>
              <p>{PAIRWISE_META.sharedBlindSpot}</p>
            </div>
          </div>

          <div className="table-card">
            <div className="table-card-header">
              <h2>Head-to-Head Results Table (Click any row to inspect or edit)</h2>
            </div>
            <div className="table-responsive">
              <table className="eval-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Test Category</th>
                    <th>Winner</th>
                    <th>Primary Differentiator</th>
                    <th>2-Sentence Evaluation Rationale</th>
                  </tr>
                </thead>
                <tbody>
                  {pairwiseData.map((row, idx) => (
                    <tr key={row.id} onClick={() => openPromptDetail(idx)}>
                      <td className="cell-id">{row.id}</td>
                      <td className="cell-cat">{row.category}</td>
                      <td>
                        <span
                          className={`winner-chip winner-${row.winner.toLowerCase()}`}
                        >
                          {row.winner}
                        </span>
                      </td>
                      <td className="cell-diff">{row.differentiator}</td>
                      <td className="cell-verdict">{row.rationale}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: PROMPT-BY-PROMPT GRADER */}
      {viewMode === "detail" && (
        <div className="workspace-grid">
          <aside className="prompt-sidebar">
            <div className="sidebar-title">Select Prompt (12)</div>
            <div className="prompt-list">
              {(activeSuite === "perplexity"
                ? perplexityData
                : pairwiseData
              ).map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  className={`prompt-nav-item ${
                    idx === selectedIndex ? "active" : ""
                  }`}
                  onClick={() => setSelectedIndex(idx)}
                >
                  <div className="nav-item-top">
                    <span className="prompt-id">{item.id}</span>
                    {activeSuite === "perplexity" ? (
                      <span className="winner-chip winner-claude">
                        {getRowTotal(item.scores)}/25
                      </span>
                    ) : (
                      <span
                        className={`winner-chip winner-${item.winner.toLowerCase()}`}
                      >
                        {item.winner}
                      </span>
                    )}
                  </div>
                  <span className="prompt-cat">{item.category}</span>
                </button>
              ))}
            </div>
          </aside>

          <main className="grading-main">
            {activeSuite === "perplexity" ? (
              <>
                <section className="prompt-card">
                  <div className="prompt-card-header">
                    <span className="prompt-tag">
                      {currentPerplexity.id} • {currentPerplexity.category}
                    </span>
                    <div className="step-controls">
                      <button
                        type="button"
                        className="btn-ghost"
                        disabled={selectedIndex === 0}
                        onClick={() => setSelectedIndex((i) => i - 1)}
                      >
                        ← Prev
                      </button>
                      <button
                        type="button"
                        className="btn-ghost"
                        disabled={selectedIndex === perplexityData.length - 1}
                        onClick={() => setSelectedIndex((i) => i + 1)}
                      >
                        Next →
                      </button>
                    </div>
                  </div>
                  <p className="prompt-text">{currentPerplexity.prompt}</p>
                </section>

                <section className="model-card">
                  <div className="model-card-header">
                    <h2>Perplexity Web Rubric Scoring</h2>
                    <span className="score-pill">
                      {getRowTotal(currentPerplexity.scores)} / 25
                    </span>
                  </div>

                  <div className="rubric-block">
                    {RUBRIC_DIMENSIONS.map((dim) => (
                      <div key={dim.key} className="rubric-row">
                        <span className="rubric-label">{dim.label}</span>
                        <div className="score-buttons">
                          {SCORE_STEPS.map((num) => (
                            <button
                              key={num}
                              type="button"
                              className={`score-btn ${
                                currentPerplexity.scores[dim.key] === num
                                  ? "selected"
                                  : ""
                              }`}
                              onClick={() =>
                                handlePerplexityScore(dim.key, num)
                              }
                            >
                              {num}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="tags-block">
                    <h3>Standardized Failure Tags</h3>
                    <div className="tag-pills">
                      {FAILURE_TAGS.map((tag) => {
                        const active = currentPerplexity.tags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            className={`failure-pill ${active ? "active" : ""}`}
                            onClick={() => handlePerplexityTag(tag)}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div style={{ marginTop: "16px" }}>
                    <label
                      className="rationale-label"
                      htmlFor="perplexity-verdict"
                    >
                      1-Line Verdict
                    </label>
                    <textarea
                      id="perplexity-verdict"
                      rows={3}
                      value={currentPerplexity.verdict}
                      onChange={(e) => handlePerplexityVerdict(e.target.value)}
                    />
                  </div>
                </section>
              </>
            ) : (
              <>
                <section className="prompt-card">
                  <div className="prompt-card-header">
                    <span className="prompt-tag">
                      {currentPairwise.id} • {currentPairwise.category} (
                      {currentPairwise.differentiator})
                    </span>
                    <div className="step-controls">
                      <button
                        type="button"
                        className="btn-ghost"
                        disabled={selectedIndex === 0}
                        onClick={() => setSelectedIndex((i) => i - 1)}
                      >
                        ← Prev
                      </button>
                      <button
                        type="button"
                        className="btn-ghost"
                        disabled={selectedIndex === pairwiseData.length - 1}
                        onClick={() => setSelectedIndex((i) => i + 1)}
                      >
                        Next →
                      </button>
                    </div>
                  </div>
                  <p className="prompt-text">{currentPairwise.prompt}</p>
                </section>

                <section className="comparison-columns">
                  <div className="model-card">
                    <div className="model-card-header">
                      <h2>Claude (Free Tier)</h2>
                      {currentPairwise.winner === "Claude" && (
                        <span className="winner-chip winner-claude">Winner</span>
                      )}
                    </div>
                    <p className="summary-text">
                      {currentPairwise.claudeSummary}
                    </p>
                  </div>

                  <div className="model-card">
                    <div className="model-card-header">
                      <h2>ChatGPT (Free Tier)</h2>
                      {currentPairwise.winner === "ChatGPT" && (
                        <span className="winner-chip winner-chatgpt">
                          Winner
                        </span>
                      )}
                    </div>
                    <p className="summary-text">
                      {currentPairwise.chatgptSummary}
                    </p>
                  </div>
                </section>

                <section className="verdict-card">
                  <div className="verdict-top">
                    <h3>Pairwise Verdict</h3>
                    <div className="winner-toggle-group">
                      {["Claude", "ChatGPT", "Tie"].map((option) => (
                        <button
                          key={option}
                          type="button"
                          className={`verdict-btn ${
                            currentPairwise.winner === option ? "selected" : ""
                          }`}
                          onClick={() => handlePairwiseWinner(option)}
                        >
                          {option === "Tie" ? "Tie" : `${option} Wins`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label
                    className="rationale-label"
                    htmlFor="pairwise-rationale"
                  >
                    2-Sentence Evaluation Rationale
                  </label>
                  <textarea
                    id="pairwise-rationale"
                    rows={4}
                    value={currentPairwise.rationale}
                    onChange={(e) => handlePairwiseRationale(e.target.value)}
                  />
                </section>
              </>
            )}
          </main>
        </div>
      )}
    </div>
  );
}