"""
Adaptive Salary Recommendation Service.

Computes a recommended salary offer for a candidate based on:
- The vacancy's salary range (salary_min, salary_max)
- The AI Match Score of the candidate (0..100)

Tiering:
  0..50%   -> "low"     (offer ~= salary_min, candidate barely matches)
  50..70%  -> "medium"  (offer between min and mid-range)
  70..100% -> "high"    (offer between mid-range and max, top candidate)

The exact number is interpolated linearly within each band so two candidates
with scores 75% and 90% receive different offers.
"""

from typing import Optional


def _round_to_nearest(value: float, step: int = 1000) -> int:
    """Round a number to the nearest `step` (for nicer human-readable salaries)."""
    return int(round(value / step) * step)


def recommend_salary(
    match_score: float,
    salary_min: Optional[int],
    salary_max: Optional[int],
    salary_currency: Optional[str] = "KZT",
) -> dict:
    """
    Compute a recommended salary based on AI Match Score and the vacancy's salary range.

    Args:
        match_score: 0..100 percentage from cosine similarity.
        salary_min: minimum salary offered for the vacancy (e.g. 300000).
        salary_max: maximum salary offered for the vacancy (e.g. 700000).
        salary_currency: ISO-style currency tag (default "KZT").

    Returns:
        Dictionary with recommended_amount, band, label, and the inputs.
        If salary_min or salary_max are missing, recommended_amount is None
        and only the band/label are returned.
    """
    band: str
    label: str
    if match_score >= 70:
        band = "high"
        label = "Top candidate — high salary band"
    elif match_score >= 50:
        band = "medium"
        label = "Solid match — medium salary band"
    else:
        band = "low"
        label = "Weak match — minimum salary band"

    if salary_min is None or salary_max is None or salary_max < salary_min:
        return {
            "recommended_amount": None,
            "band": band,
            "label": label,
            "salary_min": salary_min,
            "salary_max": salary_max,
            "currency": salary_currency or "KZT",
            "match_score": round(match_score, 2),
            "rationale": "Salary range is not configured for this vacancy.",
        }

    # Interpolate inside the band.
    span = salary_max - salary_min
    if band == "low":
        # 0..50% -> [min .. min + 0.25 * span]
        t = max(0.0, match_score / 50.0) if match_score < 50 else 1.0
        amount = salary_min + 0.25 * span * t
    elif band == "medium":
        # 50..70% -> [min + 0.25 * span .. min + 0.6 * span]
        t = (match_score - 50) / 20.0  # 0..1 inside the band
        amount = salary_min + (0.25 + 0.35 * t) * span
    else:  # high
        # 70..100% -> [min + 0.6 * span .. salary_max]
        t = min(1.0, (match_score - 70) / 30.0)
        amount = salary_min + (0.6 + 0.4 * t) * span

    amount = max(salary_min, min(salary_max, amount))
    recommended = _round_to_nearest(amount, 1000)

    rationale = (
        f"Match Score = {round(match_score, 1)}% falls into the '{band}' band. "
        f"Linearly interpolating inside [{salary_min:,}..{salary_max:,}] "
        f"{salary_currency or 'KZT'} yields {recommended:,}."
    ).replace(",", " ")

    return {
        "recommended_amount": recommended,
        "band": band,
        "label": label,
        "salary_min": salary_min,
        "salary_max": salary_max,
        "currency": salary_currency or "KZT",
        "match_score": round(match_score, 2),
        "rationale": rationale,
    }
