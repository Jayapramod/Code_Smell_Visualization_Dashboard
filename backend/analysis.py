from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, HttpUrl
from pathlib import Path
import subprocess
import tempfile
import shutil
import re
from fastapi.middleware.cors import CORSMiddleware
from analyzer.analyzer import analyze_repository

app = FastAPI(
    title="CodeLens API",
    description="Backend API for repository code analysis",
    version="1.0.0",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ============================================================
# Request / Response Models
# ============================================================

class AnalyzeRequest(BaseModel):
    repository_url: HttpUrl

    # Optional. When omitted, the repository's default branch is used
    # (so repositories that use "master" or anything else just work).
    branch: str | None = None


# ============================================================
# Repository URL Validation
# ============================================================

def validate_repository_url(repository_url: str) -> bool:
    """
    Validate that the supplied URL looks like a GitHub repository URL.
    """

    pattern = r"^https://github\.com/[^/]+/[^/]+/?$"

    return bool(re.match(pattern, repository_url))


# ============================================================
# Clone Repository
# ============================================================

def clone_repository(
    repository_url: str,
    branch: str | None,
    destination: Path,
) -> None:
    """
    Clone the requested repository into destination.

    If no branch is given, the repository's default branch is cloned.
    """

    command = ["git", "clone", "--depth", "1"]

    if branch:
        command += ["--branch", branch]

    command += [repository_url, str(destination)]

    try:
        result = subprocess.run(
            command,
            capture_output=True,
            text=True,
            timeout=120,
        )

    except subprocess.TimeoutExpired:
        raise HTTPException(
            status_code=408,
            detail="Repository cloning timed out.",
        )

    if result.returncode != 0:
        raise HTTPException(
            status_code=400,
            detail=f"Unable to clone repository: {result.stderr.strip()}",
        )


def get_current_branch(repository_path: Path) -> str | None:
    """
    Return the branch that was actually cloned.
    """

    try:
        result = subprocess.run(
            ["git", "-C", str(repository_path),
             "rev-parse", "--abbrev-ref", "HEAD"],
            capture_output=True,
            text=True,
            timeout=10,
        )
    except (subprocess.TimeoutExpired, OSError):
        return None

    branch = result.stdout.strip()

    return branch if result.returncode == 0 and branch else None


# ============================================================
# POST /api/analyze
# ============================================================

@app.post("/api/analyze")
def analyze_repository_endpoint(request: AnalyzeRequest):
    """
    Clone a repository and analyze it.

    Request:

    {
        "repository_url": "https://github.com/user/repository",
        "branch": "main"
    }
    """

    repository_url = str(request.repository_url)
    branch = (request.branch or "").strip() or None

    # --------------------------------------------------------
    # Validate URL
    # --------------------------------------------------------

    if not validate_repository_url(repository_url):
        raise HTTPException(
            status_code=400,
            detail="Invalid GitHub repository URL.",
        )

    # --------------------------------------------------------
    # Validate branch (optional)
    # --------------------------------------------------------

    if branch and not re.fullmatch(r"[\w./-]+", branch):
        raise HTTPException(
            status_code=400,
            detail="Invalid branch name.",
        )

    # --------------------------------------------------------
    # Create temporary directory
    # --------------------------------------------------------

    temp_directory = Path(
        tempfile.mkdtemp(prefix="codelens_")
    )

    repository_path = temp_directory / "repository"

    try:

        # ----------------------------------------------------
        # Clone repository
        # ----------------------------------------------------

        clone_repository(
            repository_url=repository_url,
            branch=branch,
            destination=repository_path,
        )

        # ----------------------------------------------------
        # Run analyzer
        # ----------------------------------------------------

        analysis_result = analyze_repository(repository_path)

        # ----------------------------------------------------
        # Add repository information
        # ----------------------------------------------------

        response = {
            "repository": {
                "url": repository_url,
                "branch": get_current_branch(repository_path) or branch,
            },
            "analysis": analysis_result,
        }

        return response

    finally:

        # ----------------------------------------------------
        # Always remove cloned repository
        # ----------------------------------------------------

        shutil.rmtree(
            temp_directory,
            ignore_errors=True,
        )


# ============================================================
# Health Check
# ============================================================

@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "service": "CodeLens API",
    }