import { useEffect, useMemo, useState } from "react";
import "./App.css";
import SmellChart from "./SmellChart";
import InfoTooltip from "./InfoTooltip";
import { SECTION_INFO, SMELL_INFO } from "./explanations";
// ============================================================
// Config
// ============================================================

// Override with a .env file:  VITE_API_URL=https://your-backend.example.com
const API_URL = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";

// How many rows the tables show before "Show all" is clicked.
const INITIAL_ROWS = 10;

// Cards in the "Repository Metrics" section.
// `key` is the field name in the backend's `analysis.metrics`.
const METRIC_CARDS = [
  { key: "totalFiles", title: "Total Files", icon: "📄" },
  { key: "loc", title: "Lines of Code", icon: "📝" },
  { key: "totalSmells", title: "Total Code Smells", icon: "⚠️" },
  { key: "avgComplexity", title: "Average Complexity", icon: "📊" },
  { key: "maxComplexity", title: "Maximum Complexity", icon: "🔥" },
  { key: "filesWithSmells", title: "Files with Smells", icon: "📁" },
  { key: "functionsAnalyzed", title: "Functions Analyzed", icon: "ƒ" },
  { key: "classesAnalyzed", title: "Classes Analyzed", icon: "{}" },
];

// Smell types the analyzer can report. They are always listed (even
// with a count of 0). Any type the backend adds later is appended
// automatically.
const KNOWN_SMELL_TYPES = [
  "Long Function",
  "Long File",
  "Too Many Parameters",
  "High Complexity",
  "Deep Nesting",
  "TODO/FIXME",
];

const SEVERITY_RANK = { High: 3, Medium: 2, Low: 1 };

// Headline shown in the Analysis Summary, chosen by the backend's
// `summary.health` value.
const HEALTH_HEADLINES = {
  Excellent: "Excellent shape. Very little needs attention.",
  Good: "Good foundation, but some refactoring is recommended.",
  "Needs Improvement": "Several quality issues need attention.",
  Poor: "Significant refactoring is recommended.",
  "No Data": "No supported source files were found.",
};

// ============================================================
// Helpers
// ============================================================

/** "https://github.com/user/repo" -> "user/repo" */
function getRepositoryName(url = "") {
  return url
    .replace(/^https?:\/\/github\.com\//, "")
    .replace(/\.git$/, "")
    .replace(/\/$/, "");
}

/** The backend sends a raw number, the table wants readable text. */
function formatSmellMetric(smell) {
  const value = smell.metric;

  switch (smell.type) {
    case "Long Function":
    case "Long File":
      return `${Number(value).toLocaleString()} lines`;
    case "Too Many Parameters":
      return `${value} parameters`;
    case "High Complexity":
      return `Complexity: ${value}`;
    case "Deep Nesting":
      return `Depth: ${value}`;
    default:
      return String(value ?? "");
  }
}

/** Same thresholds as the backend: >10 is a smell, >=20 is critical. */
function complexityLevel(value) {
  if (value >= 20) return "high";
  if (value > 10) return "medium";
  return "low";
}

/** Highest severity first, then biggest value, then file name. */
function compareSmells(a, b) {
  const bySeverity =
    (SEVERITY_RANK[b.severity] ?? 0) - (SEVERITY_RANK[a.severity] ?? 0);
  if (bySeverity !== 0) return bySeverity;

  if (typeof a.metric === "number" && typeof b.metric === "number") {
    if (b.metric !== a.metric) return b.metric - a.metric;
  }

  return String(a.file).localeCompare(String(b.file));
}

/** FastAPI sends `detail` as a string, or a list for validation errors. */
function getErrorMessage(detail) {
  if (!detail) return "Failed to analyze repository.";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail.map((item) => item.msg ?? String(item)).join(", ");
  }
  return "Failed to analyze repository.";
}

// ============================================================
// Small components
// ============================================================

function MetricCard({ title, value, icon }) {
  return (
    <div className="metric-card">
      <div className="metric-icon">{icon}</div>

      <div>
        <p className="metric-title">{title}</p>
        <h2>{value}</h2>
      </div>
    </div>
  );
}

function SeverityBadge({ severity }) {
  return (
    <span className={`severity ${severity.toLowerCase()}`}>{severity}</span>
  );
}

function ShowMoreButton({ expanded, total, onToggle }) {
  if (total <= INITIAL_ROWS) return null;

  return (
    <button className="show-more-button" onClick={onToggle}>
      {expanded ? "Show less" : `Show all ${total}`}
    </button>
  );
}

function BackendStatus() {
  const [online, setOnline] = useState(false);

  useEffect(() => {
    const checkBackend = async () => {
      try {
        const response = await fetch(`${API_URL}/api/health`);
        setOnline(response.ok);
      } catch {
        setOnline(false);
      }
    };

    // Check immediately, then every 5 seconds.
    checkBackend();
    const interval = setInterval(checkBackend, 5000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="header-status">
      <span className={`status-dot ${online ? "online" : "offline"}`}></span>

      <span>{online ? "Analyzer Online" : "Analyzer Offline"}</span>
    </div>
  );
}

// ============================================================
// App
// ============================================================

function App() {
  const [repoUrl, setRepoUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  // The full backend response: { repository, analysis }
  const [result, setResult] = useState(null);

  const [showAllSmells, setShowAllSmells] = useState(false);
  const [showAllComplexity, setShowAllComplexity] = useState(false);

  const handleAnalyze = async () => {
    setError("");

    if (!repoUrl.trim()) {
      setError("Please enter a GitHub repository URL.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // No branch -> the backend analyzes the repo's default branch.
        body: JSON.stringify({ repository_url: repoUrl.trim() }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(getErrorMessage(data.detail));
      }

      setResult(data);
      setShowAllSmells(false);
      setShowAllComplexity(false);
    } catch (err) {
      console.error("Analysis error:", err);

      setResult(null);
      setError(
        err instanceof TypeError
          ? "Cannot reach the analyzer. Is the backend running?"
          : err.message
      );
    } finally {
      setLoading(false);
    }
  };

  // ----------------------------------------------------------
  // Everything below is derived from the backend response.
  // ----------------------------------------------------------

  const analysis = result?.analysis ?? null;
  const repository = result?.repository ?? null;

  const view = useMemo(() => {
    if (!analysis) return null;

    const smells = [...(analysis.smells ?? [])].sort(compareSmells);

    const functions = [...(analysis.complexity ?? [])].sort(
      (a, b) => b.cyclomaticComplexity - a.cyclomaticComplexity
    );

    // Count smells per type.
    const counts = {};
    for (const smell of smells) {
      counts[smell.type] = (counts[smell.type] ?? 0) + 1;
    }

    const extraTypes = Object.keys(counts).filter(
      (type) => !KNOWN_SMELL_TYPES.includes(type)
    );

    const smellTypes = [...KNOWN_SMELL_TYPES, ...extraTypes].map((type) => ({
      type,
      count: counts[type] ?? 0,
    }));

    // The most common smell type (if any).
    const topSmell = smellTypes
      .filter((item) => item.count > 0)
      .sort((a, b) => b.count - a.count)[0];

    return {
      smells,
      functions,
      smellTypes,
      topSmell,
      worstFunction: functions[0] ?? null,
    };
  }, [analysis]);

  const metrics = analysis?.metrics ?? {};
  const summary = analysis?.summary ?? {};

  const visibleSmells = view
    ? showAllSmells
      ? view.smells
      : view.smells.slice(0, INITIAL_ROWS)
    : [];

  const visibleFunctions = view
    ? showAllComplexity
      ? view.functions
      : view.functions.slice(0, INITIAL_ROWS)
    : [];

  const hasResult = Boolean(analysis) && !loading;

  return (
    <div className={`app ${darkMode ? "dark" : "light"}`}>
      {/* Header */}
      <header className="header">
        <div className="brand">
          <div className="brand-logo">&lt;/&gt;</div>

          <div>
            <h1>Code Smell Visualization dashboard</h1>
          </div>
        </div>

        <div className="header-actions">
          <button
            className="theme-toggle"
            onClick={() => setDarkMode(!darkMode)}
            aria-label="Toggle dark mode"
          >
            <span className="theme-icon">{darkMode ? "☀" : "☾"}</span>

            <span>{darkMode ? "Light" : "Dark"}</span>
          </button>

          <div className="brand">
            <h1>CodeLens</h1>
          </div>

          <BackendStatus />
        </div>
      </header>

      <main className="container">
        {/* Hero */}
        <section className="hero">
          <div>
            <span className="eyebrow">CODE QUALITY ANALYZER</span>

            <h1>
              Understand your
              <span> codebase.</span>
            </h1>

            <p>
              Analyze your repository for code smells, complexity,
              maintainability and other important engineering metrics.
            </p>
          </div>
        </section>

        {/* Repository Input */}
        <section className="repo-section">
          <div className="repo-input-wrapper">
            <div className="input-icon">⌘</div>

            <input
              type="text"
              placeholder="https://github.com/username/repository"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !loading) handleAnalyze();
              }}
            />

            <button
              className="analyze-button"
              onClick={handleAnalyze}
              disabled={loading}
            >
              {loading ? "Analyzing..." : "Analyze Repository"}
            </button>
          </div>

          {error && <div className="error-message">{error}</div>}

          <div className="input-hint">
            Enter a public GitHub repository URL to start analysis.
          </div>
        </section>

        {/* Loading */}
        {loading && (
          <div className="loading-card">
            <div className="spinner"></div>

            <div>
              <strong>Analyzing repository...</strong>
              <p>Scanning files, functions, complexity and code smells.</p>
            </div>
          </div>
        )}

        {/* Dashboard */}
        {hasResult && view && (
          <>
            {/* Repository Info */}
            <section className="repo-info">
              <div>
                <span className="section-label">ANALYZED REPOSITORY</span>

                <h2>{getRepositoryName(repository?.url)}</h2>

                {repository?.branch && (
                  <span className="repo-branch">
                    branch: {repository.branch}
                  </span>
                )}
              </div>

              <span className="analyzed-badge">✓ Analysis Complete</span>
            </section>

            {/* Metrics */}
            <section>
              <div className="section-heading">
                <div>
                  <span className="section-label">OVERVIEW</span>
                  <h2>
                    Repository Metrics
                    <InfoTooltip text={SECTION_INFO.metrics} />
                  </h2>
                </div>

                <span className="metric-count">
                  {METRIC_CARDS.length} metrics
                </span>
              </div>

              <div className="metrics-grid">
                {METRIC_CARDS.map((card) => (
                  <MetricCard
                    key={card.key}
                    title={card.title}
                    icon={card.icon}
                    value={(metrics[card.key] ?? 0).toLocaleString()}
                  />
                ))}
              </div>
            </section>

            {/* Summary */}
            <section className="summary-card">
              <div className="summary-icon">✦</div>

              <div>
                <span className="section-label">ANALYSIS SUMMARY</span>

                <h2>
                  {HEALTH_HEADLINES[summary.health] ??
                    summary.health ??
                    "Analysis complete."}
                </h2>

                {metrics.totalFiles > 0 ? (
                  <>
                    <p>
                      The repository contains{" "}
                      <strong>
                        {metrics.totalFiles.toLocaleString()}{" "}
                        {metrics.totalFiles === 1 ? "file" : "files"}
                      </strong>{" "}
                      with approximately{" "}
                      <strong>{metrics.loc.toLocaleString()} lines</strong> of
                      code. We detected{" "}
                      <strong>
                        {metrics.totalSmells.toLocaleString()} code{" "}
                        {metrics.totalSmells === 1 ? "smell" : "smells"}
                      </strong>{" "}
                      across{" "}
                      <strong>
                        {metrics.filesWithSmells.toLocaleString()}{" "}
                        {metrics.filesWithSmells === 1 ? "file" : "files"}
                      </strong>
                      .
                    </p>

                    <p>
                      The average cyclomatic complexity is{" "}
                      <strong>{metrics.avgComplexity}</strong>, while the most
                      complex function has a complexity of{" "}
                      <strong>{metrics.maxComplexity}</strong>
                      {view.worstFunction && (
                        <>
                          {" "}
                          (<code>{view.worstFunction.function}()</code> in{" "}
                          <code>{view.worstFunction.file}</code>)
                        </>
                      )}
                      .{" "}
                      {view.topSmell && (
                        <>
                          The most common smell is{" "}
                          <strong>{view.topSmell.type}</strong> (
                          {view.topSmell.count}).{" "}
                        </>
                      )}
                      {summary.message}
                    </p>
                  </>
                ) : (
                  <p>{summary.message}</p>
                )}
              </div>
            </section>

            {/* Code Smells */}
            <section className="smells-section">
              <div className="section-heading">
                <div>
                  <span className="section-label">QUALITY</span>
                  <h2>
                    Code Smells
                    <InfoTooltip text={SECTION_INFO.smells} />
                  </h2>
                </div>

                <span className="danger-count">
                  {view.smells.length} detected
                </span>
              </div>

              <div className="smell-types">
                {view.smellTypes.map((item) => (
                  <div className="smell-type" key={item.type}>
                    <span>
                      {item.type}
                      {SMELL_INFO[item.type] && (
                        <InfoTooltip text={SMELL_INFO[item.type]} />
                      )}
                    </span>
                    <strong>{item.count}</strong>
                  </div>
                ))}
              </div>
            </section>

            {/* Charts Section */}
            <SmellChart smells={view.smells} />
            
            {/* Smell Details */}
            <section className="table-section">
              <div className="section-heading">
                <div>
                  <span className="section-label">DETAILED FINDINGS</span>
                  <h2>
                    Smell Details
                    <InfoTooltip text={SECTION_INFO.details} />
                  </h2>
                </div>

                <span className="table-count">
                  {visibleSmells.length} of {view.smells.length} shown
                </span>
              </div>

              {view.smells.length === 0 ? (
                <div className="table-empty">
                  No code smells detected. Nice work! 🎉
                </div>
              ) : (
                <>
                  <div className="table-container">
                    <table>
                      <thead>
                        <tr>
                          <th>File</th>
                          <th>Smell Type</th>
                          <th>Severity</th>
                          <th>Line</th>
                          <th>Metric / Value</th>
                        </tr>
                      </thead>

                      <tbody>
                        {visibleSmells.map((smell, index) => (
                          <tr
                            key={`${smell.file}:${smell.line}:${smell.type}:${index}`}
                            title={smell.message}
                          >
                            <td className="file-name">{smell.file}</td>

                            <td>{smell.type}</td>

                            <td>
                              <SeverityBadge severity={smell.severity} />
                            </td>

                            <td>
                              <span className="line-number">{smell.line}</span>
                            </td>

                            <td className="metric-value">
                              {formatSmellMetric(smell)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <ShowMoreButton
                    expanded={showAllSmells}
                    total={view.smells.length}
                    onToggle={() => setShowAllSmells(!showAllSmells)}
                  />
                </>
              )}
            </section>

            {/* Complexity */}
            <section className="table-section">
              <div className="section-heading">
                <div>
                  <span className="section-label">PERFORMANCE</span>
                  <h2>
                    Complexity Analysis
                    <InfoTooltip text={SECTION_INFO.complexity} />
                  </h2>
                </div>

                <span className="table-count">
                  {visibleFunctions.length} of {view.functions.length} shown
                </span>
              </div>

              <div className="complexity-grid">
                <div className="complexity-card">
                  <span>Average Complexity</span>
                  <strong>{metrics.avgComplexity ?? 0}</strong>
                  <small>Cyclomatic complexity</small>
                </div>

                <div className="complexity-card">
                  <span>Maximum Complexity</span>
                  <strong>{metrics.maxComplexity ?? 0}</strong>
                  <small>Highest function complexity</small>
                </div>
              </div>

              {view.functions.length === 0 ? (
                <div className="table-empty">
                  No functions were found to analyze.
                </div>
              ) : (
                <>
                  <div className="table-container">
                    <table>
                      <thead>
                        <tr>
                          <th>File</th>
                          <th>Function</th>
                          <th>Line</th>
                          <th>Cyclomatic Complexity</th>
                          <th>Time Complexity (est.)</th>
                        </tr>
                      </thead>

                      <tbody>
                        {visibleFunctions.map((item, index) => (
                          <tr
                            key={`${item.file}:${item.line}:${item.function}:${index}`}
                          >
                            <td className="file-name">{item.file}</td>

                            <td className="function-name">
                              {item.function}()
                            </td>

                            <td>
                              <span className="line-number">{item.line}</span>
                            </td>

                            <td>
                              <span
                                className={`complexity ${complexityLevel(
                                  item.cyclomaticComplexity
                                )}`}
                              >
                                {item.cyclomaticComplexity}
                              </span>
                            </td>

                            <td>
                              <code className="big-o">
                                {item.timeComplexity}
                              </code>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <ShowMoreButton
                    expanded={showAllComplexity}
                    total={view.functions.length}
                    onToggle={() => setShowAllComplexity(!showAllComplexity)}
                  />
                </>
              )}
            </section>

            {/* Footer */}
            <footer>
              <span>Code Smell Visualization dashboard</span>
              <span>Repository analysis dashboard</span>
            </footer>
          </>
        )}

        {!hasResult && !loading && (
          <div className="empty-state">
            <div className="empty-icon">{`{ }`}</div>

            <h2>Ready to analyze your repository</h2>

            <p>
              Enter a repository URL above and click{" "}
              <strong>Analyze Repository</strong>.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;