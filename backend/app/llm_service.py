"""
LLM Service for NeuroRecruit.

Uses OpenAI's chat completions API when OPENAI_API_KEY is set; otherwise
falls back to rule-based responses computed from existing AI services
(skills extraction, match score, semantic similarity).

The service exposes two main capabilities:
- chat_about_application(): answer Q&A questions for a candidate about their
  application (e.g. "Why is my Match Score low?", "Which skills should I improve?").
- generate_interview_questions(): produce 5-8 interview questions tailored to
  a vacancy/candidate.
- score_interview_answer(): rate a candidate's answer to an interview question
  using semantic similarity + heuristics, optionally enhanced by an LLM.
"""

import os
from typing import Optional, List, Dict


# ============== Built-in OpenAI key (fallback when .env is not set) ==============
# The .env file is the preferred way to provide the key — this constant only kicks
# in for users who never created .env (e.g. a friend running the project for the
# first time via setup.bat). To rotate: replace the string below OR put a new key
# into backend/.env (env always wins over the built-in).
_BUILTIN_OPENAI_API_KEY = (
    "sk-proj-Ex9xwNrSaFlvbx_EN71yE0ttbhvU2dr6klEj6fBzUkcYXfy0bFbbc3les9PeTgXWKPyZ"
    "-nILoxT3BlbkFJYlq-6QLP-HtQRTECOpJaH2xvBtinl5H6WmAKhmGUKun6-eGSzaWl3fXbrTrzMPt9_DStxqs6kA"
)
_BUILTIN_OPENAI_MODEL = "gpt-4o-mini"


def _get_openai_client():
    """Return an OpenAI client. Tries env first, then built-in key."""
    api_key = os.getenv("OPENAI_API_KEY", "").strip() or _BUILTIN_OPENAI_API_KEY
    if not api_key:
        return None
    try:
        from openai import OpenAI
        return OpenAI(api_key=api_key)
    except Exception as exc:  # pragma: no cover - defensive
        print(f"OpenAI client unavailable: {exc}")
        return None


def _openai_model() -> str:
    env_model = os.getenv("OPENAI_MODEL", "").strip()
    return env_model or _BUILTIN_OPENAI_MODEL


# ============== Chat about an application ==============

# Two distinct system prompts depending on who is asking.
CHAT_SYSTEM_PROMPT_SEEKER = (
    "Ты — карьерный AI-ассистент NeuroRecruit. Ты помогаешь соискателю "
    "разобраться, почему его Match Score такой, какие навыки ему стоит "
    "улучшить, и реальны ли его шансы на эту вакансию. "
    "Обращайся к пользователю на 'вы'. Будь конкретен и поддерживающ, без воды. "
    "Если Match Score низкий — назови конкретные missing skills из контекста и "
    "что с ними делать. Отвечай в 3-6 предложениях. "
    "Speak Russian if the user writes in Russian, English otherwise."
)

CHAT_SYSTEM_PROMPT_RECRUITER = (
    "Ты — AI-ассистент NeuroRecruit для рекрутера. Ты помогаешь рекрутеру "
    "оценить кандидата по AI-данным: Match Score, matched/missing skills, "
    "результаты интервью, рекомендации по зарплате. "
    "Говори про кандидата в третьем лице. Тон аналитический, как у HR-эксперта. "
    "Отвечай конкретно: подходит ли, в чём сильные/слабые стороны, что спросить "
    "на интервью, какую зарплату предложить. Без расплывчатых формулировок. "
    "Отвечай в 3-7 предложениях. "
    "Speak Russian if the user writes in Russian, English otherwise."
)


def _chat_system_prompt_for(viewer_role: str) -> str:
    return CHAT_SYSTEM_PROMPT_RECRUITER if viewer_role == "recruiter" else CHAT_SYSTEM_PROMPT_SEEKER


def _fallback_chat_answer(question: str, context: Dict, viewer_role: str = "seeker") -> str:
    """Rule-based answer used when LLM is unavailable. Tone depends on role."""
    q = question.lower().strip()
    score = context.get("match_score", 0)
    matched = context.get("matched_skills", []) or []
    missing = context.get("missing_skills", []) or []
    title = context.get("vacancy_title", "this vacancy")
    name = context.get("candidate_name", "the candidate")

    is_recruiter = viewer_role == "recruiter"

    miss5 = ", ".join(missing[:5]) if missing else "—"
    matched5 = ", ".join(matched[:5]) if matched else "—"

    # Recruiter mode
    if is_recruiter:
        if any(k in q for k in ("брать", "hire", "стои", "подход", "should we", "verdict", "вердикт")):
            verdict = "рекомендую к интервью" if score >= 60 else "слабый матч — нужны дополнительные данные"
            return (
                f"{name}: Match Score {score:.1f}% ({verdict}). "
                f"Сильные стороны: {matched5}. Пробелы: {miss5}. "
                f"Решение по найму нужно дополнить интервью и оценкой soft skills."
            )
        if any(k in q for k in ("слаб", "weakness", "минус", "weak")):
            return f"{name} не имеет в резюме упоминаний: {miss5}. Эти пробелы критичны для «{title}» — стоит обсудить на интервью."
        if any(k in q for k in ("сильн", "strength", "плюс", "strong")):
            return f"Сильные стороны {name}: {matched5}. Совпадение с требованиями вакансии «{title}»: {score:.1f}%."
        if any(k in q for k in ("спрос", "ask", "интервью", "interview")):
            ask_about = miss5 if missing else matched5
            return (
                f"Рекомендую проверить на интервью: {ask_about}. "
                f"Также задайте behavioral-вопрос про работу в команде и сложные проекты."
            )
        if any(k in q for k in ("зарплат", "salary", "оффер", "offer")):
            band = "high" if score >= 70 else "medium" if score >= 50 else "low"
            return (
                f"При Match Score {score:.1f}% оффер ложится в '{band}' band диапазона. "
                f"Используйте калькулятор Adaptive Salary на странице кандидата."
            )
        # Generic recruiter
        return (
            f"{name} на «{title}»: Match Score {score:.1f}%. "
            f"Совпадает: {matched5}. Не хватает: {miss5}. "
            f"Спросите конкретнее: «стоит ли брать?», «слабые стороны?», «что спросить на интервью?»."
        )

    # Seeker mode
    if any(k in q for k in ("салар", "оффер", "зарплат", "salary")):
        return (
            f"Рекомендация по зарплате считается из вашего Match Score "
            f"({score:.1f}%) и диапазона вакансии «{title}». Чем выше Match Score, "
            f"тем ближе оффер к верхней границе."
        )
    if any(k in q for k in ("почему", "why", "низк", "плох", "low")) and score < 70:
        return (
            f"Ваш Match Score {score:.1f}% получился относительно низким, потому что "
            f"в резюме отсутствуют ключевые навыки вакансии: {miss5}. "
            f"Если добавите опыт по ним, скоринг вырастет."
        )
    if any(k in q for k in ("улучш", "improve", "какие нав", "what skill", "что добав")):
        return f"Рекомендую сфокусироваться на этих недостающих навыках: {miss5}. Их явно требует вакансия «{title}»."
    if any(k in q for k in ("возьм", "шанс", "chance", "будут ли")):
        if score >= 70:
            return f"Шансы хорошие: Match Score {score:.1f}% — вы покрываете требования вакансии. Главное — пройти интервью."
        if score >= 50:
            return f"Match Score {score:.1f}% — средний. Шансы есть, но рекрутер скорее всего выберет более точное совпадение, если оно есть. Усильте резюме навыками: {miss5}."
        return f"Match Score {score:.1f}% низкий: вакансия требует {miss5}. Реалистично — нужно сначала добавить опыт по этим темам."
    return (
        f"Match Score: {score:.1f}%. Совпадающие навыки: {matched5}. Не хватает: {miss5}. "
        f"Спросите конкретнее: «почему низкий?», «какие навыки улучшить?», «возьмут ли меня?»."
    )


def chat_about_application(
    question: str,
    context: Dict,
    history: Optional[List[Dict]] = None,
    viewer_role: str = "seeker",
) -> Dict:
    """
    Answer a question about a candidate's application.
    `viewer_role` is "recruiter" or "seeker" — selects the system prompt and tone.
    """
    client = _get_openai_client()
    if client is None:
        return {
            "answer": _fallback_chat_answer(question, context, viewer_role),
            "mode": "fallback",
        }

    interview = context.get("latest_interview")
    interview_block = ""
    if interview:
        interview_block = (
            f"- Latest AI interview: {interview['overall_score']:.1f}% "
            f"({interview['mode']}, completed {interview['completed_at']})\n"
        )

    user_context = (
        f"Application context:\n"
        f"- Vacancy: {context.get('vacancy_title', 'unknown')}\n"
        f"- Vacancy description: {(context.get('vacancy_description') or '')[:600]}\n"
        f"- Candidate: {context.get('candidate_name', 'unknown')}\n"
        f"- Match Score: {context.get('match_score', 0):.1f}%\n"
        f"- Matched skills: {', '.join(context.get('matched_skills', []) or []) or '(none)'}\n"
        f"- Missing skills: {', '.join(context.get('missing_skills', []) or []) or '(none)'}\n"
        f"{interview_block}"
    )

    messages: List[Dict[str, str]] = [
        {"role": "system", "content": _chat_system_prompt_for(viewer_role)},
        {"role": "system", "content": user_context},
    ]
    for turn in (history or [])[-8:]:
        role = turn.get("role")
        content = turn.get("content", "")
        if role in ("user", "assistant") and content:
            messages.append({"role": role, "content": content})
    messages.append({"role": "user", "content": question})

    try:
        resp = client.chat.completions.create(
            model=_openai_model(),
            messages=messages,
            temperature=0.4,
            max_tokens=500,
        )
        answer = (resp.choices[0].message.content or "").strip()
        return {
            "answer": answer or _fallback_chat_answer(question, context, viewer_role),
            "mode": "openai",
        }
    except Exception as exc:
        print(f"OpenAI chat error: {exc}")
        return {
            "answer": _fallback_chat_answer(question, context, viewer_role),
            "mode": "fallback",
        }


# ============== Recruiter verdict (one-shot structured assessment) ==============

VERDICT_SYSTEM_PROMPT = (
    "You are NeuroRecruit's hiring-decision assistant for recruiters. "
    "Given a candidate-vs-vacancy snapshot (match score, matched skills, "
    "missing skills, optional interview score), produce a STRICT JSON object "
    "with the keys: verdict (one of 'strong_hire','consider','weak_hire','no_hire'), "
    "verdict_label (short Russian phrase like 'Рекомендую к найму'), "
    "summary (2-3 sentences in Russian), strengths (array of 3-5 short Russian bullets), "
    "weaknesses (array of 3-5 short Russian bullets), questions_to_ask "
    "(array of 4-6 specific Russian interview questions to ask this candidate), "
    "salary_advice (one short Russian sentence). No prose outside the JSON."
)


def _fallback_verdict(context: Dict) -> Dict:
    score = context.get("match_score", 0)
    matched = context.get("matched_skills", []) or []
    missing = context.get("missing_skills", []) or []
    title = context.get("vacancy_title", "вакансию")
    if score >= 75:
        verdict, label = "strong_hire", "Рекомендую к найму"
    elif score >= 60:
        verdict, label = "consider", "К рассмотрению"
    elif score >= 45:
        verdict, label = "weak_hire", "Слабый кандидат"
    else:
        verdict, label = "no_hire", "Не рекомендую"

    summary = (
        f"Match Score = {score:.1f}%. Совпадает {len(matched)} из требуемых навыков, "
        f"не хватает {len(missing)}. Финальное решение требует интервью."
    )
    strengths = [f"Опыт в {s}" for s in matched[:5]] or ["Нет ярко выраженных совпадений по навыкам"]
    weaknesses = [f"Нет упоминания о {s}" for s in missing[:5]] or ["Все ключевые навыки покрыты"]
    questions = [
        f"Расскажите о реальном опыте с {missing[0] if missing else 'ключевой технологией стека'}.",
        f"Какой самый сложный проект вы делали с использованием {(matched or ['ваших основных навыков'])[0]}?",
        "Опишите ваш подход к code review и тестированию.",
        f"Почему вас заинтересовала позиция «{title}»?",
        "Расскажите о ситуации, когда вы решили нетривиальную техническую проблему.",
    ]
    salary_advice = (
        "Высокая часть диапазона зарплат." if score >= 70
        else "Середина диапазона." if score >= 50
        else "Минимум диапазона или отдельная стажировочная ставка."
    )
    return {
        "verdict": verdict,
        "verdict_label": label,
        "summary": summary,
        "strengths": strengths,
        "weaknesses": weaknesses,
        "questions_to_ask": questions,
        "salary_advice": salary_advice,
    }


def generate_recruiter_verdict(context: Dict) -> Dict:
    """Generate a structured hiring verdict. OpenAI when configured, else heuristic."""
    client = _get_openai_client()
    if client is None:
        result = _fallback_verdict(context)
        result["mode"] = "fallback"
        return result

    interview = context.get("latest_interview")
    interview_line = ""
    if interview:
        interview_line = (
            f"\n- Latest AI interview score: {interview['overall_score']:.1f}% "
            f"({interview['mode']})"
        )

    user_msg = (
        f"Vacancy: {context.get('vacancy_title')}\n"
        f"Vacancy description: {(context.get('vacancy_description') or '')[:1500]}\n"
        f"Candidate: {context.get('candidate_name')}\n"
        f"Match Score: {context.get('match_score', 0):.1f}%\n"
        f"Matched skills: {', '.join(context.get('matched_skills', []) or []) or '(none)'}\n"
        f"Missing skills: {', '.join(context.get('missing_skills', []) or []) or '(none)'}"
        f"{interview_line}\n\n"
        f"Respond with JSON only (no markdown). Russian content."
    )

    try:
        resp = client.chat.completions.create(
            model=_openai_model(),
            messages=[
                {"role": "system", "content": VERDICT_SYSTEM_PROMPT},
                {"role": "user", "content": user_msg},
            ],
            temperature=0.3,
            max_tokens=900,
            response_format={"type": "json_object"},
        )
        import json
        content = (resp.choices[0].message.content or "").strip()
        parsed = json.loads(content)
        # Coerce types and ensure arrays
        for key in ("strengths", "weaknesses", "questions_to_ask"):
            if not isinstance(parsed.get(key), list):
                parsed[key] = []
        for key in ("verdict", "verdict_label", "summary", "salary_advice"):
            parsed.setdefault(key, "")
        parsed["mode"] = "openai"
        return parsed
    except Exception as exc:
        print(f"OpenAI verdict error: {exc}")
        result = _fallback_verdict(context)
        result["mode"] = "fallback"
        return result


# ============== Interview question generation ==============

INTERVIEW_SYSTEM_PROMPT = (
    "You are an expert technical interviewer. Generate concise interview "
    "questions tailored to a specific vacancy and the skills it requires. "
    "Mix technical, problem-solving, and one behavioral question. "
    "Output ONLY a JSON array of objects with keys: question (str), "
    "skill (str, the skill it tests, may be 'general'), expected_keywords "
    "(array of 3-6 short strings — keywords that a strong answer would "
    "contain). No prose, no markdown."
)


_FALLBACK_QUESTION_BANK = {
    "python": [
        ("Объясните различия между списком и кортежем в Python и когда использовать каждый.",
         ["mutable", "immutable", "list", "tuple", "performance"]),
        ("Что такое GIL и как он влияет на многопоточность в Python?",
         ["global interpreter lock", "thread", "cpu-bound", "gil", "concurrency"]),
        ("Расскажите про декораторы. Как бы вы написали свой?",
         ["decorator", "wrapper", "function", "@", "closure"]),
    ],
    "fastapi": [
        ("Чем FastAPI отличается от Flask и какие у него преимущества?",
         ["async", "pydantic", "openapi", "validation", "performance"]),
    ],
    "django": [
        ("Опишите ORM Django и как избежать N+1 запросов.",
         ["select_related", "prefetch_related", "queryset", "n+1", "join"]),
    ],
    "react": [
        ("Что такое React hooks и в чём разница useState и useEffect?",
         ["hook", "state", "side effect", "render", "dependency"]),
        ("Объясните Virtual DOM и как React оптимизирует ререндеры.",
         ["virtual dom", "reconciliation", "diff", "render", "key"]),
    ],
    "typescript": [
        ("В чём разница между type и interface в TypeScript?",
         ["type", "interface", "extends", "union", "declaration merging"]),
    ],
    "sql": [
        ("Объясните разницу между INNER JOIN, LEFT JOIN и FULL JOIN.",
         ["inner", "left", "outer", "join", "match"]),
        ("Что такое индекс в БД и в каких случаях он замедляет запросы?",
         ["index", "b-tree", "write", "performance", "selectivity"]),
    ],
    "docker": [
        ("Чем отличается образ от контейнера в Docker?",
         ["image", "container", "layer", "filesystem", "runtime"]),
    ],
    "git": [
        ("Объясните разницу между git merge и git rebase. Когда что использовать?",
         ["merge", "rebase", "history", "commit", "linear"]),
    ],
    "ml": [
        ("Что такое overfitting и как с ним бороться?",
         ["overfit", "regularization", "validation", "cross-validation", "dropout"]),
    ],
    "general": [
        ("Расскажите о самом сложном техническом проекте в вашей карьере и какую вы там сыграли роль.",
         ["project", "challenge", "role", "outcome", "team"]),
        ("Как вы решаете конфликты в команде и расставляете приоритеты?",
         ["communication", "priority", "conflict", "stakeholder", "deadline"]),
    ],
}


def _fallback_interview_questions(vacancy_title: str, skills: List[str]) -> List[Dict]:
    """Build interview questions from a static bank using vacancy skills."""
    skills_lower = [s.lower() for s in skills]
    selected: List[Dict] = []
    seen_skills: set = set()

    for skill in skills_lower:
        if skill in _FALLBACK_QUESTION_BANK and skill not in seen_skills:
            for q, kw in _FALLBACK_QUESTION_BANK[skill]:
                selected.append({
                    "question": q,
                    "skill": skill,
                    "expected_keywords": kw,
                })
                if len(selected) >= 5:
                    break
            seen_skills.add(skill)
        if len(selected) >= 5:
            break

    # Always add at least one behavioral
    behavioral = _FALLBACK_QUESTION_BANK["general"][0]
    selected.append({
        "question": behavioral[0],
        "skill": "general",
        "expected_keywords": behavioral[1],
    })

    # If we still don't have enough, fill from python (popular)
    while len(selected) < 5:
        idx = len(selected) - 1
        q, kw = _FALLBACK_QUESTION_BANK["python"][idx % len(_FALLBACK_QUESTION_BANK["python"])]
        selected.append({"question": q, "skill": "python", "expected_keywords": kw})

    return selected[:6]


def generate_interview_questions(vacancy_title: str, vacancy_description: str, skills: List[str]) -> Dict:
    """Generate 5-6 tailored interview questions for a vacancy."""
    client = _get_openai_client()
    if client is None:
        return {
            "questions": _fallback_interview_questions(vacancy_title, skills),
            "mode": "fallback",
        }

    user_msg = (
        f"Vacancy: {vacancy_title}\n"
        f"Description: {vacancy_description[:1500]}\n"
        f"Required skills: {', '.join(skills) or 'general'}\n"
        f"Generate exactly 5 questions (4 technical / problem-solving + 1 behavioral). "
        f"Use Russian. Respond with JSON only."
    )

    try:
        resp = client.chat.completions.create(
            model=_openai_model(),
            messages=[
                {"role": "system", "content": INTERVIEW_SYSTEM_PROMPT},
                {"role": "user", "content": user_msg},
            ],
            temperature=0.5,
            max_tokens=900,
            response_format={"type": "json_object"},
        )
        content = (resp.choices[0].message.content or "").strip()

        import json
        parsed = json.loads(content)
        questions = parsed.get("questions") if isinstance(parsed, dict) else parsed
        if isinstance(questions, list) and questions:
            normalized = []
            for q in questions[:6]:
                if isinstance(q, dict) and q.get("question"):
                    normalized.append({
                        "question": str(q.get("question")),
                        "skill": str(q.get("skill", "general")),
                        "expected_keywords": [str(k) for k in (q.get("expected_keywords") or [])][:8],
                    })
            if normalized:
                return {"questions": normalized, "mode": "openai"}
    except Exception as exc:
        print(f"OpenAI interview generation error: {exc}")

    return {
        "questions": _fallback_interview_questions(vacancy_title, skills),
        "mode": "fallback",
    }


# ============== Interview answer scoring ==============

def score_interview_answer(
    question: str,
    answer: str,
    expected_keywords: List[str],
    similarity_fn,
    embedding_fn,
) -> Dict:
    """
    Score a candidate's answer to an interview question.

    Uses three signals:
    - keyword coverage (fraction of expected_keywords found in the answer)
    - answer length (penalize very short answers)
    - semantic similarity between answer and question + expected keywords
      (uses the existing all-MiniLM-L6-v2 embeddings)

    Optionally augments with LLM judgement if available.

    Returns:
        Dict with `score` (0..100), `keyword_coverage`, `length_score`,
        `semantic_score`, `feedback` (str).
    """
    answer_clean = (answer or "").strip()
    if not answer_clean:
        return {
            "score": 0,
            "keyword_coverage": 0,
            "length_score": 0,
            "semantic_score": 0,
            "feedback": "Ответ пустой.",
            "mode": "rule",
        }

    answer_lower = answer_clean.lower()

    # 1) Keyword coverage
    if expected_keywords:
        hits = sum(1 for kw in expected_keywords if kw.lower() in answer_lower)
        keyword_coverage = hits / len(expected_keywords)
    else:
        keyword_coverage = 0.5

    # 2) Length score - target 50-300 words
    word_count = len(answer_clean.split())
    if word_count < 10:
        length_score = word_count / 10.0 * 0.5
    elif word_count < 30:
        length_score = 0.5 + (word_count - 10) / 20.0 * 0.3
    elif word_count <= 250:
        length_score = 0.8 + min(0.2, (word_count - 30) / 220.0 * 0.2)
    else:
        length_score = 1.0

    # 3) Semantic similarity (answer vs question + keywords combined)
    expected_text = question + " " + " ".join(expected_keywords or [])
    try:
        ans_emb = embedding_fn(answer_clean)
        exp_emb = embedding_fn(expected_text)
        sem_pct = similarity_fn(ans_emb, exp_emb)  # 0..100 already
        semantic_score = max(0.0, min(1.0, sem_pct / 100.0))
    except Exception:
        semantic_score = 0.5

    # Weighted average
    final = 0.45 * keyword_coverage + 0.20 * length_score + 0.35 * semantic_score
    score_int = int(round(final * 100))

    # Try to enrich with LLM feedback (optional)
    feedback = ""
    mode = "rule"
    client = _get_openai_client()
    if client is not None:
        try:
            judge_prompt = (
                "You are an interview evaluator. Given a question, a candidate's "
                "answer, and a list of expected keywords, provide a one-paragraph "
                "feedback (3-4 sentences) in Russian: what was good, what was missing, "
                "what to improve. Do NOT change the score."
            )
            resp = client.chat.completions.create(
                model=_openai_model(),
                messages=[
                    {"role": "system", "content": judge_prompt},
                    {"role": "user", "content": (
                        f"Question: {question}\n"
                        f"Expected keywords: {', '.join(expected_keywords)}\n"
                        f"Answer: {answer_clean}\n"
                    )},
                ],
                temperature=0.3,
                max_tokens=250,
            )
            feedback = (resp.choices[0].message.content or "").strip()
            mode = "openai"
        except Exception as exc:
            print(f"OpenAI scoring error: {exc}")

    if not feedback:
        if score_int >= 75:
            feedback = (
                "Сильный ответ: упомянуты ключевые понятия, объяснение по существу. "
                "Можно добавить конкретный пример из практики."
            )
        elif score_int >= 50:
            feedback = (
                "Ответ в целом по теме, но некоторые ключевые понятия не раскрыты. "
                "Попробуй добавить технические термины и пример."
            )
        else:
            feedback = (
                "Ответ слабый: ключевые понятия отсутствуют или объяснение очень "
                "поверхностное. Стоит подготовиться по этой теме подробнее."
            )

    return {
        "score": score_int,
        "keyword_coverage": round(keyword_coverage * 100, 1),
        "length_score": round(length_score * 100, 1),
        "semantic_score": round(semantic_score * 100, 1),
        "feedback": feedback,
        "mode": mode,
    }
