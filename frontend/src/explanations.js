// Plain-language explanations shown in the (i) tooltips.
// Thresholds match backend/analyzer/smells.py.

export const SECTION_INFO = {
  metrics:
    "Totals for all supported source files (.py, .js, .jsx, .ts, .tsx). Folders like node_modules, venv, dist and build are ignored.",

  smells:
    "A code smell is a sign that code may be hard to read, change or test. It isn't a bug, but it's a good place to look when refactoring.",

  details:
    "Every smell found, with its file and line. High severity means fix first, Medium means plan to fix, Low means nice to fix.",

  complexity:
    "Cyclomatic complexity counts the independent paths through a function (every if, loop, case, catch, && and ||). Higher means harder to understand and test. Above 10 is a warning, 20 or more is critical. Time complexity is only a rough estimate based on loop nesting.",
};

export const SMELL_INFO = {
  "Long Function":
    "A function over 50 lines. It usually does too many things, which makes it hard to read and test. Split it into smaller functions.",

  "Long File":
    "A file over 300 lines. Big files are hard to navigate and tend to mix responsibilities. Split it into smaller modules.",

  "Too Many Parameters":
    "A function with more than 5 parameters. It's easy to pass them in the wrong order. Group related values into an object.",

  "High Complexity":
    "A function with a cyclomatic complexity above 10, meaning many branches. It needs many tests and breaks easily. Simplify the conditions or split it.",

  "Deep Nesting":
    "Code nested more than 4 levels deep (ifs inside loops inside ifs). It's hard to follow. Use early returns or move inner blocks into functions.",

  "TODO/FIXME":
    "A comment marking unfinished work or a known problem. A few are fine, but they pile up. Finish them or turn them into tracked issues.",
};