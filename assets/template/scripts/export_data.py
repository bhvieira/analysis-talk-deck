"""Export the numbers the talk shows, with a provenance manifest.

Reads the analysis's result tables and writes data/aggregates.json and
data/source-manifest.json. Every slide number comes from here: slides read
it, never type it. Only aggregates leave this script unless the presenter
explicitly asks for points about individual people (then say so in the
manifest's `individual_level` and in the README).

Standard library only, so a fresh deck runs without the analysis's
environment. A real exporter usually reads pandas tables from the analysis
and runs in its environment: set PYTHON to the command that starts that
environment's Python, for example PYTHON="uv run --project ../.. python".

Run from the deck folder:  npm run data
"""

from __future__ import annotations

import csv
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
# The analysis's results folder. Point it at the real one, for example
# HERE.parent.parent / "analyses" / "analysis_4" / "results".
RESULTS = HERE / "example-results"
OUT = HERE / "data"

used: dict[str, set[str]] = {}


def record(path: Path, key: str) -> Path:
    """Record a source file under a slide's source key, so the manifest hashes
    it and the notes panel lists it. table() calls this; call it directly for
    a source that is not a table, such as the plan that states a decision
    rule the slides quote."""
    used.setdefault(str(path.relative_to(HERE.parent) if path.is_relative_to(HERE.parent) else path), set()).add(key)
    return path


def table(name: str, key: str) -> list[dict]:
    """Read a result table and record which source key used it. A slide's
    sourceKeys name these keys, so its notes list the files and hashes."""
    path = record(RESULTS / name, key)
    with path.open(newline="") as handle:
        return list(csv.DictReader(handle))


def one(rows: list[dict], **match) -> dict:
    """The single row matching every column=value pair; anything else is an
    error, so a renamed column or a duplicated row stops the export."""
    found = [r for r in rows if all(r[k] == str(v) for k, v in match.items())]
    if len(found) != 1:
        raise ValueError(f"expected one row for {match}, found {len(found)}")
    return found[0]


def est(value, low=None, high=None, scale=1.0) -> dict:
    out = {"est": float(value) * scale}
    if low is not None:
        out["lo"] = float(low) * scale
        out["hi"] = float(high) * scale
    return out


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


# --------------------------------------------------------------------- data

def effects() -> dict:
    rows = table("effects.csv", "effects")
    return {
        r["contrast"]: {**est(r["estimate"], r["ci_low"], r["ci_high"]), "n_case": int(r["n_case"]), "n_control": int(r["n_control"])}
        for r in rows
    }


def by_age() -> dict:
    """Model curves (mean and quantiles) and held-out group means in the
    reference group's age bins, per site. Groups share the reference's bins,
    so their means compare at the same ages."""
    curves = table("curves.csv", "by-age")
    bins = table("bins.csv", "by-age")
    sites = list(dict.fromkeys(r["site"] for r in curves))
    out = {"sites": sites, "curves": {}, "bins": {}}
    for site in sites:
        rows = [r for r in curves if r["site"] == site]
        ages = sorted({int(r["age"]) for r in rows})
        stats = list(dict.fromkeys(r["statistic"] for r in rows))
        out["curves"][site] = {"ages": ages, **{
            s: [round(float(one(rows, age=a, statistic=s)["value"]), 3) for a in ages] for s in stats
        }}
        out["bins"][site] = {}
        for group in dict.fromkeys(r["group"] for r in bins):
            g = sorted((r for r in bins if r["site"] == site and r["group"] == group), key=lambda r: int(r["bin"]))
            out["bins"][site][group] = {
                "age": [round(float(r["age_mean"]), 1) for r in g],
                "n": [int(r["n"]) for r in g],
                "values": [[round(float(r[c]), 3) for c in ("value", "ci_low", "ci_high")] for r in g],
            }
    return out


# ------------------------------------------------------------------ manifest

def manifest(notes: list[str]) -> dict:
    files = []
    for path in sorted(used):
        full = HERE.parent / path if not Path(path).is_absolute() else Path(path)
        files.append({
            "path": path, "sha256": sha256(full), "bytes": full.stat().st_size,
            "modified": datetime.fromtimestamp(full.stat().st_mtime, timezone.utc).isoformat(timespec="seconds"),
            "keys": sorted(used[path]),
        })
    return {
        "generated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "generator": "scripts/export_data.py",
        "results": str(RESULTS),
        "files": files,
        "extraction_notes": notes,
        "individual_level": "None: every exported value is an aggregate.",
    }


def main() -> None:
    res = {"effects": effects(), "by_age": by_age()}
    # Reproduce what the analysis already published before writing anything,
    # for example group counts against its own summary table, and stop on a
    # mismatch rather than presenting a different number.
    assert all(v["n_control"] == 400 for v in res["effects"].values()), "control counts disagree between contrasts"
    notes = [
        "Example data: synthetic tables standing in for an analysis's results/.",
        "Group means use the reference group's age bins (bins.csv).",
    ]
    OUT.mkdir(exist_ok=True)
    (OUT / "aggregates.json").write_text(json.dumps(res, indent=1, allow_nan=False) + "\n")
    (OUT / "source-manifest.json").write_text(json.dumps(manifest(notes), indent=1, allow_nan=False) + "\n")
    print("wrote", ", ".join(p.name for p in sorted(OUT.glob("*.json"))))


if __name__ == "__main__":
    main()
