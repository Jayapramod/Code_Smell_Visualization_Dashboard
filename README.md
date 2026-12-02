# Code Smell Visualization Dashboard (CodeLens)

A web dashboard that analyzes any **public GitHub repository** and shows where the code is hard to maintain: long functions, high complexity, deep nesting and more. Paste a repository URL, click **Analyze**, and get metrics, charts and a detailed list of problems with file and line numbers.

<!-- Add a screenshot of the dashboard here, for example:
![Dashboard](docs/screenshot.png)
-->

## Why this project?

Messy code is expensive. It slows down changes, hides bugs and makes onboarding harder, but the cost is usually invisible. This tool turns "the code feels messy" into numbers, so developers, reviewers and managers can see where to refactor first.

## Features

- **Repository metrics:** total files, lines of code, functions, classes, smells, and average and maximum cyclomatic complexity.
- **Health rating:** an overall verdict from *Excellent* to *Poor*, with a summary written from the real results.
- **6 code smell types** with Low / Medium / High severity (see below).
- **Smell distribution chart:** a donut chart of smells by type.
- **Detailed tables:** every smell with its file, line and value, and every function with its complexity. Sorted by severity and complexity, with a "Show all" toggle.
- **Info tooltips:** plain-language explanations of cyclomatic complexity and each smell.
- **Light and dark theme**, and a live "Analyzer Online / Offline" status indicator.
- **Clear error messages** for invalid URLs, missing branches, clone failures and an unreachable backend.

## What it detects

| Smell | Meaning | Flagged when | High severity |
|---|---|---|---|
| **Long Function** | A function that does too much | over 50 lines | 100+ lines |
| **Long File** | A file that should be split up | over 300 lines | 600+ lines |
| **Too Many Parameters** | Hard to call correctly | more than 5 parameters | 8+ |
| **High Complexity** | Too many branches in one function | cyclomatic complexity over 10 | 20+ |
| **Deep Nesting** | `if` inside loop inside `if`... | nesting deeper than 4 | 6+ |
| **TODO / FIXME** | Unfinished work or known problems | the word appears in a line | always Low |

Anything flagged but below the High level is rated Medium. Thresholds are constants at the top of `backend/analyzer/smells.py`, so they are easy to change.

**Health rating:**

| Rating | Condition |
|---|---|
| Excellent | 0 smells and average complexity of 5 or less |
| Good | up to 10 smells and average complexity of 10 or less |
| Needs Improvement | up to 30 smells and average complexity of 15 or less |
| Poor | anything worse |

**Supported files:** `.py`, `.js`, `.jsx`, `.ts`, `.tsx`.
**Ignored folders:** `.git`, `node_modules`, `venv`, `.venv`, `__pycache__`, `dist`, `build`, `.next`, `coverage`.

## How it works

1. You paste a GitHub URL in the browser. The frontend sends it to the backend (`POST /api/analyze`).
2. The backend validates the URL and branch, then clones the repository into a temporary folder (`git clone --depth 1`, 120 s timeout).
3. The analyzer scans the supported files. For each one, three modules run:
   - `metrics.py` counts lines of code, functions and classes.
   - `smells.py` checks the six smell rules.
   - `complexity.py` calculates cyclomatic complexity and estimates time complexity per function.
4. The results are combined into totals and a health rating, and returned as one JSON response. The temporary clone is always deleted.
5. The frontend renders the cards, chart and tables from that single response.

Python files are analyzed with Python's `ast` module (a real syntax tree). JS/TS files are analyzed with regular expressions, which is an approximation (see Limitations).

## Tech stack

| Part | Technology |
|---|---|
| Frontend | React 19, Vite, Recharts |
| Backend | Python, FastAPI, Uvicorn |
| Analysis | Python `ast` module, regular expressions, Git |

## Project structure

```
Code_Smell_Visualization_Dashboard/
├── backend/
│   ├── analysis.py              # FastAPI app: /api/analyze and /api/health
│   ├── requirements.txt         # Python dependencies
│   └── analyzer/
│       ├── analyzer.py          # Finds files, runs the modules, builds the summary
│       ├── metrics.py           # Lines of code, functions, classes
│       ├── smells.py            # The 6 smell rules and their thresholds
│       └── complexity.py        # Cyclomatic and time complexity per function
└── frontend/
    ├── index.html
    ├── package.json
    └── src/
        ├── main.jsx             # App entry point
        ├── App.jsx              # Main page, calls the API and renders results
        ├── App.css              # Main styles, light and dark theme
        ├── SmellChart.jsx/.css  # Donut chart
        ├── InfoTooltip.jsx/.css # (i) tooltip component
        └── explanations.js      # Tooltip texts
```

## Getting started

### Prerequisites

- **Python 3.10+**
- **Node.js 20.19+** (or 22.12+) and npm
- **Git** (the backend uses it to clone repositories)

### 1. Clone this project

```bash
git clone https://github.com/Jayapramod/Code_Smell_Visualization_Dashboard.git
cd Code_Smell_Visualization_Dashboard
```

### 2. Start the backend

```bash
cd backend
python3 -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn analysis:app --reload
```

The API runs at **http://127.0.0.1:8000**. Check it at http://127.0.0.1:8000/api/health, and see the interactive docs at http://127.0.0.1:8000/docs.

### 3. Start the frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**.

### 4. Use it

1. Paste a public repository URL, for example `https://github.com/user/repo`.
2. Click **Analyze Repository** (or press Enter).
3. Read the metrics, charts and tables. Click the **(i)** icons for explanations.

## Configuration

| Setting | Where | Default |
|---|---|---|
| Backend URL used by the frontend | `VITE_API_URL` in `frontend/.env` | `http://127.0.0.1:8000` |
| Allowed frontend origins (CORS) | `allow_origins` in `backend/analysis.py` | `localhost:5173` and `127.0.0.1:5173` |
| Smell thresholds | constants in `backend/analyzer/smells.py` | see the table above |
| Ignored folders and file types | `backend/analyzer/analyzer.py` | see above |

If you host the frontend somewhere else, add its address to `allow_origins`.

## API

### `POST /api/analyze`

Request:

```json
{
  "repository_url": "https://github.com/user/repo",
  "branch": "main"
}
```

`branch` is optional. If you leave it out, the repository's default branch is analyzed.

Response (shortened):

```json
{
  "repository": { "url": "https://github.com/user/repo", "branch": "main" },
  "analysis": {
    "metrics": {
      "totalFiles": 10,
      "loc": 2079,
      "totalSmells": 26,
      "avgComplexity": 3.81,
      "maxComplexity": 19,
      "filesWithSmells": 6,
      "functionsAnalyzed": 47,
      "classesAnalyzed": 1
    },
    "summary": { "health": "Needs Improvement", "message": "..." },
    "smells": [
      { "file": "backend/analysis.py", "type": "Long Function", "severity": "High",
        "line": 42, "metric": 120, "message": "..." }
    ],
    "complexity": [
      { "file": "backend/analysis.py", "function": "validate_repository_url",
        "line": 40, "cyclomaticComplexity": 1, "timeComplexity": "O(1)" }
    ]
  }
}
```

### `GET /api/health`

Returns `{ "status": "ok", "service": "CodeLens API" }`. The frontend polls this to show the Analyzer Online / Offline status.

## Troubleshooting

| Problem | What to do |
|---|---|
| Status shows **Analyzer Offline** | Start the backend and check it's running on port 8000 |
| "Cannot reach the analyzer" | Same as above, or check `VITE_API_URL` |
| "Unable to clone repository" | Check the URL is a **public** repo and that `git` is installed |
| "Remote branch ... not found" | Remove the branch, or use a branch that exists |
| Blank page and "Invalid hook call" in the browser console | Run `npm install` only inside `frontend/`, and make sure there is no stray `node_modules` or `package.json` in the project root. Then run `rm -rf node_modules/.vite` and restart |
| Analysis is slow | Large repositories take longer to clone and scan. The clone times out after 120 seconds |

## Limitations

- JS/TS analysis is **regex-based**, so it is an approximation. It can misread some arrow functions and JSX text.
- **High Complexity** and **Deep Nesting** are detected as smells for Python files only. JS/TS files get Long Function, Too Many Parameters, Long File and TODO/FIXME.
- The time complexity (Big-O) value is only a rough estimate from loop nesting.
- The health rating uses total smell counts, not smells per line of code, so very large repositories tend to rate lower.
- TODO/FIXME detection matches the word anywhere in a line, not only in comments.
- Only **public GitHub** repositories and the five file types above are supported.

## Roadmap

- More charts: severity breakdown, complexity histogram, top complex functions, worst files
- Fix suggestions per smell, and filters and search on the tables
- Saved dark mode and a mobile-friendly layout
- A real parser (Tree-sitter) for accurate JS/TS analysis and more languages
- More smells: duplicate code, god classes, unused code
- Trend history, git hotspots (change frequency x complexity), and CI integration
- Automated tests and Docker support

## Author

Built by **Jayapramod**.
