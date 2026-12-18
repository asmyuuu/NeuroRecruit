# NeuroRecruit — Полная сводка проекта

> AI-система автоматического подбора персонала. Дипломный проект 2026.

Этот документ описывает **всё что сделано**, **как настроить `.env`** и **как запустить проект**.

---

## 1. Что умеет система

### Базовое (было в стартовом варианте)
- **AI Match Score**: загружаешь PDF резюме → нейросеть `all-MiniLM-L6-v2` преобразует его и описание вакансии в 384-мерные векторы → считает косинусное сходство → выдаёт процент соответствия от 0 до 100.
- **Skills Matching**: автоматическое извлечение технических навыков (Python, React, Docker и т.д.) из резюме + сравнение с требованиями вакансии. Видно что совпало, чего не хватает, и что бонусом.
- **PDF parsing**: извлечение текста + контактов (email, телефон, имя) из загруженного PDF.
- **JWT-авторизация**: две роли — `recruiter` и `seeker`.
- **Kanban-доска**: статусы кандидатов New / Interview / Hired / Rejected с drag-and-drop.
- **CSV-экспорт** списка кандидатов.

### Что мы добавили в этой сессии

#### 1) Главная страница (Landing Page)
- `/landing` — публичная страница для незалогиненных
- Описание системы, 6 фич с иконками, блок "Как работает AI", статы (384 / ~95% / 3-5x / <1s)
- Кнопки: Try Demo, Sign Up, Sign In

#### 2) Demo Version
- `/demo` — без регистрации
- 3 готовые вакансии (Junior Python, Middle React, ML Engineer)
- Выбираешь вакансию + опционально загружаешь свой PDF (или используешь пример)
- AI считает Match Score и Skills Match за секунды

#### 3) Profile editing
- `/profile` — для любого залогиненного пользователя
- Поля: **ФИО**, **Avatar URL**, **Company**, **Bio**
- **Загрузка аватара файлом** (jpg/png/webp/gif до 4 MB)
- Файл сохраняется в `backend/uploads/avatars/<user_id>.<ext>`
- Отдаётся через статический endpoint `/static/avatars/...`
- Cache-busting через `?v=<timestamp>` чтобы браузер обновлял

#### 4) Light / Dark Mode
- Toggle (☀/☾) в Navbar
- Сохраняется в `localStorage` под ключом `theme`
- Реализован через CSS-переменные на `:root` и `:root.light`
- Цвета чипов (`text-green-300`, `text-red-400` и т.п.) специально переопределены для светлой темы, чтобы оставались читаемыми

#### 5) Adaptive Salary Recommendation
- Рекрутер при создании вакансии задаёт диапазон зарплат (min / max / валюта)
- Для каждой заявки на CandidateDetails автоматически считается рекомендуемый оффер по формуле:
  - **0–50% Match Score** → "low" band, оффер ближе к минимуму
  - **50–70%** → "medium" band, середина
  - **70–100%** → "high" band, ближе к максимуму
- Линейная интерполяция внутри band'а, округление до 1000
- Поясняющий rationale показывается рекрутеру

#### 6) AI Interview
- **Только для соискателя**, рекрутер интервью не проходит, видит только результат
- Кнопка "Пройти AI Interview" на странице кандидата
- AI генерирует **5 вопросов** на основе skills вакансии (через OpenAI или fallback)
- На каждый вопрос **таймер 2 минуты**, автопереход при истечении
- **Анти-чит**: блокировка вставки и контекстного меню в поле ответа
- Скоринг ответа = взвешенная сумма:
  - **Keyword Coverage** (45%) — сколько ключевых слов из ожидаемых попало в ответ
  - **Length Score** (20%) — длина (целевая 50-300 слов)
  - **Semantic Similarity** (35%) — косинусное сходство эмбеддингов ответа и ожидаемых ключевых слов
- AI feedback по каждому вопросу (GPT даёт уникальный комментарий)
- **3 попытки** на заявку, лучшая помечается 🏆
- Все попытки сохраняются в БД и видны рекрутеру (read-only)

#### 7) Interview-required flow (новая логика)
- Рекрутер при создании вакансии включает чекбокс **"Требовать AI Interview перед откликом"**
- На JobBoard вакансии с этим флагом получают бейдж **"AI Interview required"**
- Кандидат не может откликнуться напрямую — только через `/apply/:vacancyId`
- Сценарий: проходит интервью (до 3 попыток) → загружает PDF → создаётся заявка с привязкой всех пройденных сессий
- Без интервью отклик на такую вакансию блокируется на бэке (HTTP 400)

#### 8) AI Chat — два режима по роли
- **Для рекрутера**: тон HR-эксперта, в третьем лице. Suggested questions: "Стоит ли брать?", "В чём сильные/слабые стороны?", "Что спросить на интервью?", "Какую зарплату предложить?"
- **Для соискателя**: тон карьерного коуча, на "вы". Suggested questions: "Почему мой Match Score не высокий?", "Какие навыки улучшить?", "Возьмут ли меня?", "Как подготовиться к интервью?"
- Под капотом — два разных system prompt'а в `llm_service.py`
- Если OpenAI недоступен → rule-based fallback с конкретными ответами на основе skills/score

#### 9) AI Verdict (рекрутер)
- Кнопка **"AI вердикт по кандидату"** на странице кандидата (только для рекрутера)
- Один клик → структурированный JSON-ответ от GPT:
  - Вердикт: `strong_hire` / `consider` / `weak_hire` / `no_hire` + цветной бейдж
  - Summary (3-4 предложения)
  - Сильные стороны (5 пунктов)
  - Слабые стороны (5 пунктов)
  - 6 конкретных вопросов для интервью
  - Совет по зарплате

#### 10) i18n — 3 языка
- **Русский**, **Қазақша**, **English**
- Переключатель (🌐 RU/KK/EN) в Navbar, выбор сохраняется в `localStorage`
- Покрыты все страницы: Navbar, Landing, Login, Register, Dashboard, JobBoard, MyApplications, Profile, CreateJob, CandidateDetails, AIChat, AIInterview, ApplyWithInterview, Demo, JobDetails, KanbanBoard
- Локали хранятся в `frontend/src/i18n/locales/{ru,kk,en}.ts`
- Даты отображаются с учётом локали (`ru-RU`, `kk-KZ`, `en-US`)

#### 11) Responsive (адаптив)
- Tailwind breakpoint `xs` (420px) для очень маленьких экранов
- Navbar превращается в адаптивный: на мобиле — лого + переключатели + аватар + **бургер-меню**
- На всех страницах:
  - Заголовки масштабируются (`text-xl sm:text-2xl`)
  - Кнопки в столбик на мобиле, в ряд на десктопе
  - Карточки и контейнеры с компактными отступами на мобиле
  - Никакого горизонтального скролла
- Проверено в preview на `mobile (375px)` и `desktop (1280px)`

#### 12) Большой seed БД (`seed_big.py`)
- **3 рекрутера** (Acme Corp, ByteForge, NovaCloud)
- **22 вакансии** разных ролей: Junior/Middle/Senior Python, React, Next.js, Go, ML, DevOps, SRE, Cloud, DBA, Security, iOS, Android, RN, QA, Designer, Data Analyst, Engineering Manager
- **31 соискатель** с реалистичными PDF резюме (от Junior с 6 месяцами опыта до Senior с 8 годами)
- **~96 заявок** в статусах New / Interview / Hired / Rejected
- Множество интервью-сессий для interview-required вакансий с разными скорами
- **Реальный PDF пользователя** загружен как один из кандидатов (`Рысалиев Азамат`)

---

## 2. Структура проекта

```
diploma/
├── HANDOFF.md                  ← этот файл
├── PROJECT_DESCRIPTION.md      ← исходное описание для диплома
├── README.md                   ← README для GitHub
├── .gitignore                  ← корневой gitignore
├── .claude/launch.json         ← конфиг для запуска фронта
├── backend/
│   ├── .env                    ← OPENAI_API_KEY (НЕ В GIT)
│   ├── .env.example            ← шаблон с пустыми значениями
│   ├── .gitignore              ← backend gitignore
│   ├── requirements.txt        ← Python зависимости
│   ├── seed_demo.py            ← маленький seed (1 рекрутер, 6 вакансий)
│   ├── seed_big.py             ← большой seed (3 рекрутера, 22 вакансии)
│   ├── neurorecruit.db         ← SQLite БД (создаётся автоматически, НЕ В GIT)
│   ├── uploads/                ← загруженные PDF и аватары (НЕ В GIT)
│   ├── venv/                   ← Python virtualenv (НЕ В GIT)
│   └── app/
│       ├── main.py             ← FastAPI приложение + все endpoints
│       ├── models.py           ← SQLModel схемы (User, Vacancy, Candidate, Application, InterviewSession, ...)
│       ├── schemas.py          ← Pydantic-схемы для API
│       ├── database.py         ← подключение к БД + миграции на ходу
│       ├── auth.py             ← JWT, хеширование паролей
│       ├── ai_service.py       ← эмбеддинги, cosine similarity, skills extraction
│       ├── salary_service.py   ← Adaptive Salary calculator
│       └── llm_service.py      ← OpenAI integration + rule-based fallback
└── frontend/
    ├── package.json
    ├── vite.config.ts
    ├── tailwind.config.js      ← breakpoint xs, palette
    ├── tsconfig.json
    ├── index.html
    └── src/
        ├── main.tsx
        ├── App.tsx             ← все роуты
        ├── index.css           ← CSS-переменные для light/dark
        ├── i18n/
        │   ├── index.ts        ← инициализация react-i18next
        │   └── locales/
        │       ├── ru.ts       ← ~250 ключей
        │       ├── kk.ts
        │       └── en.ts
        ├── contexts/
        │   ├── AuthContext.tsx ← login/logout, профиль, аватар
        │   └── ThemeContext.tsx ← светлая/тёмная тема
        ├── services/
        │   └── api.ts          ← axios клиент + все API типы
        ├── components/
        │   ├── Navbar.tsx       ← адаптивный, с language switcher и бургером
        │   ├── CandidateList.tsx
        │   ├── VacancyCard.tsx
        │   └── FileUpload.tsx
        └── pages/
            ├── Landing.tsx
            ├── Demo.tsx
            ├── Login.tsx / Register.tsx
            ├── Dashboard.tsx (для рекрутера)
            ├── JobBoard.tsx (для соискателя)
            ├── MyApplications.tsx (для соискателя)
            ├── Profile.tsx
            ├── CreateJob.tsx
            ├── JobDetails.tsx
            ├── KanbanBoard.tsx
            ├── CandidateDetails.tsx (с AI Verdict)
            ├── AIChat.tsx
            ├── AIInterview.tsx
            └── ApplyWithInterview.tsx (interview gate flow)
```

---

## 3. Как работает `.env`

### Где лежит
`backend/.env` — простой текстовый файл с переменными окружения.

### Что внутри
```bash
OPENAI_API_KEY=sk-proj-...твой_ключ_здесь...
OPENAI_MODEL=gpt-4o-mini
```

### Как это работает

1. **При старте бэкенда** в `backend/app/main.py` есть строка:
   ```python
   from dotenv import load_dotenv
   load_dotenv()
   ```
   Это читает файл `.env` из текущей рабочей директории и подгружает переменные в `os.environ`.

2. **`llm_service.py`** читает их при инициализации:
   ```python
   self.api_key = os.getenv("OPENAI_API_KEY", "").strip()
   self.model = os.getenv("OPENAI_MODEL", "gpt-4o-mini").strip()
   ```

3. **Если ключ есть и валидный** → AI Chat / AI Interview / AI Verdict работают через настоящий **OpenAI GPT-4o-mini**.

4. **Если ключа нет, он битый или закончился баланс** → автоматически включается **rule-based fallback**:
   - Chat отвечает по шаблонам на основе skills/score из БД
   - Interview генерирует вопросы из встроенного банка (по skills вакансии)
   - Скоринг ответов всё равно работает через эмбеддинги (этот этап не требует OpenAI)

### Безопасность
- **`.env` в `.gitignore`** — он никогда не попадёт в git. Я проверял.
- Если случайно вставишь ключ в чат (например в pull request) — **отзывай его в OpenAI dashboard**, потому что он уже скомпрометирован.
- Для команды/деплоя — выкладывай в репо только `.env.example` с пустыми значениями.

### Если хочешь сменить ключ
1. Открой `backend/.env`
2. Замени строку `OPENAI_API_KEY=...` на новый ключ
3. **Перезапусти бэкенд** (Python кеширует переменные при старте, hot-reload не помогает):
   - Останови uvicorn (Ctrl+C в терминале где он крутится)
   - Снова запусти `uvicorn app.main:app --host 0.0.0.0 --port 8000`
4. Проверь: `GET http://localhost:8000/llm/status` — там видно префикс нового ключа

### Как протестировать что OpenAI работает
```bash
curl http://localhost:8000/llm/status
# {"openai_key_present":true,"openai_key_prefix":"sk-proj-...","openai_model":"gpt-4o-mini"}
```

После этого зайди как рекрутер, открой кандидата, нажми **"AI вердикт"** — если работает OpenAI, будет надпись `Mode: OpenAI` под заголовком. Если нет — `Mode: Rule-based`.

---

## 4. Как запустить проект (с нуля)

### Предварительные требования
- **Python 3.9+** (у нас в venv именно 3.9)
- **Node.js 18+** и **npm**
- **OpenAI API key** (опционально — без него работает на правилах)

### Шаг 1 — Подготовка backend

```bash
cd backend

# Создать виртуальное окружение Python (если его нет)
python -m venv venv

# Активировать (Windows PowerShell)
venv\Scripts\Activate.ps1
# Активировать (Windows CMD)
venv\Scripts\activate.bat
# Активировать (Linux / Mac)
source venv/bin/activate

# Установить зависимости
pip install -r requirements.txt
```

Это поставит: `fastapi`, `uvicorn`, `sqlmodel`, `sentence-transformers`, `scikit-learn`, `pypdf`, `passlib`, `python-jose`, `python-dotenv`, `openai`, `reportlab` и др.

### Шаг 2 — Создать `.env`

```bash
# Скопировать шаблон
cp .env.example .env
```

Открой `.env` и впиши свой OpenAI ключ:
```
OPENAI_API_KEY=sk-proj-...твой_ключ...
OPENAI_MODEL=gpt-4o-mini
```

Без ключа тоже работает (на rule-based fallback). Можно оставить пустым.

### Шаг 3 — Заполнить базу

```bash
# Большой seed: 3 рекрутера, 22 вакансии, 31 соискатель, 96 заявок
python seed_big.py

# ИЛИ маленький seed: 1 рекрутер, 6 вакансий, 6 соискателей
python seed_demo.py
```

Скрипт сам:
- Удалит старую `neurorecruit.db` (если была)
- Создаст таблицы
- Сгенерирует PDF резюме для каждого соискателя через reportlab
- Прикрепит твой PDF (`Рысалиев Азамат`) если он лежит в `C:/Users/azama/Downloads/`
- Подсчитает Match Score для каждой заявки через настоящие эмбеддинги
- Создаст интервью-сессии для interview-required вакансий

Это занимает ~30 секунд (сначала грузится модель `all-MiniLM-L6-v2`).

### Шаг 4 — Запустить backend

```bash
# Из папки backend, с активированным venv
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

При первом запуске будет грузиться модель `all-MiniLM-L6-v2` (~80 MB) и кешироваться в `~/.cache/huggingface`. Дальше будет быстро.

Когда увидишь:
```
INFO:     Uvicorn running on http://0.0.0.0:8000
```
бэкенд готов. Проверка: `http://localhost:8000/health` → должно вернуть `{"status":"healthy"}`.

### Шаг 5 — Подготовка и запуск frontend

```bash
# Из корня проекта
cd frontend

# Установить npm-зависимости (один раз)
npm install

# Запустить dev-сервер
npm run dev
```

Vite поднимется на **http://localhost:5173**.

### Шаг 6 — Открыть в браузере

http://localhost:5173 → попадёшь на Landing.

---

## 5. Аккаунты для тестирования

После `python seed_big.py` в базе будут готовые аккаунты:

### Рекрутеры (`test1234`)
| Email | Компания | Вакансий |
|---|---|---|
| `recruiter@acme.com` | Acme Corp | 7 |
| `hr@byteforge.io` | ByteForge | 7 |
| `recruit@novacloud.cloud` | NovaCloud | 8 |

### Соискатели (`test1234`)
| Email | Специализация |
|---|---|
| `azamat.real@example.com` | **Твой реальный PDF** (Рысалиев Азамат) |
| `anna.strong@example.com` | Junior Python (хороший матч на Acme) |
| `bob.weak@example.com` | WordPress (слабый матч везде) |
| `dmitry.react@example.com` | Middle React |
| `elena.ml@example.com` | ML Engineer (NLP) |
| `igor.devops@example.com` | DevOps |
| `maria.qa@example.com` | QA Automation |
| `sergey.go@example.com` | Senior Golang |
| `nikita.swift@example.com` | iOS |
| `alibek.kotlin@example.com` | Senior Android |
| `diana.next@example.com` | Senior Frontend (Next.js) |
| ... | и ещё 20 разных |

---

## 6. Что куда смотреть в коде (быстрый ориентир)

| Хочешь посмотреть | Файл |
|---|---|
| Все REST endpoints | `backend/app/main.py` |
| Модели БД | `backend/app/models.py` |
| AI Match Score / эмбеддинги | `backend/app/ai_service.py` |
| Adaptive Salary логика | `backend/app/salary_service.py` |
| OpenAI integration + fallback | `backend/app/llm_service.py` |
| Все роуты фронта | `frontend/src/App.tsx` |
| Переводы | `frontend/src/i18n/locales/{ru,kk,en}.ts` |
| Тема + CSS-переменные | `frontend/src/index.css` |
| API типы для фронта | `frontend/src/services/api.ts` |

---

## 7. Endpoints API (краткая шпаргалка)

### Авторизация
- `POST /auth/register` — регистрация
- `POST /auth/login` — логин, возвращает JWT
- `GET /auth/me` — текущий пользователь
- `PATCH /auth/me` — обновить профиль
- `POST /auth/me/avatar` — загрузить аватар (multipart)

### Вакансии
- `GET /public/vacancies` — публичный список (для seekers)
- `GET /vacancies/` — мои вакансии (recruiter)
- `POST /vacancies/` — создать вакансию
- `PUT /vacancies/{id}` — обновить
- `DELETE /vacancies/{id}` — удалить

### Заявки (отклики)
- `POST /public/vacancies/{id}/apply` — отклик (для НЕ-interview-required)
- `POST /public/vacancies/{id}/apply-after-interview` — отклик после прохождения интервью
- `GET /public/my-applications` — мои отклики

### Интервью
- `GET /public/vacancies/{id}/interview-status` — попыток осталось, прошлые сессии
- `POST /public/vacancies/{id}/pre-interview/generate` — сгенерировать вопросы (до отклика)
- `POST /public/vacancies/{id}/pre-interview/score` — отправить ответы (до отклика)
- `POST /interview/generate` — после отклика
- `POST /interview/score` — после отклика
- `GET /interview/sessions/{application_id}` — история сессий

### AI
- `POST /chat/ask` — AI Chat (роль определяет тон)
- `GET /applications/{id}/verdict` — AI Verdict (только рекрутер)
- `GET /applications/{id}/salary-recommendation` — Adaptive Salary

### Дебаг
- `GET /health` — статус сервера
- `GET /llm/status` — настройки OpenAI

---

## 8. Если что-то сломалось

### Backend падает при старте
- Удали `backend/neurorecruit.db` и запусти `python seed_big.py` снова
- Проверь что `.env` существует (даже пустой — load_dotenv это переживёт)
- Проверь что в venv установлены все из `requirements.txt`

### Frontend белый экран
- Открой DevTools → Console → посмотри ошибки
- Скорее всего бэкенд не запущен или vite не подтянул новые файлы (попробуй `npm run dev` ещё раз)

### OpenAI не работает
- `GET http://localhost:8000/llm/status` → видишь префикс ключа?
- Если префикс есть, но AI Chat возвращает `mode: fallback` — значит ключ невалидный или закончился баланс. Проверь в OpenAI dashboard.
- Перезапусти бэкенд после смены ключа — обязательно.

### `.env` обновил, но бэкенд использует старый ключ
- Python грузит переменные окружения **при старте**. `--reload` не помогает с `.env`.
- **Полностью убей все python-процессы** и запусти uvicorn заново:
  ```powershell
  Get-Process python | Stop-Process -Force
  ```
  Потом снова `python -m uvicorn app.main:app --host 0.0.0.0 --port 8000`

---

## 9. Технологический стек

### Backend
- **Python 3.9** + **FastAPI** (async REST API)
- **SQLModel** (= SQLAlchemy + Pydantic) + **SQLite**
- **sentence-transformers** + **all-MiniLM-L6-v2** (384-D эмбеддинги)
- **scikit-learn** (cosine similarity)
- **PyPDF** (извлечение текста из PDF)
- **passlib + python-jose** (JWT auth, bcrypt пароли)
- **OpenAI Python SDK** (GPT-4o-mini для chat/verdict/interview)
- **reportlab** (генерация тестовых PDF для seed)

### Frontend
- **React 18** + **TypeScript** + **Vite**
- **Tailwind CSS** (стили + темизация через CSS-переменные)
- **react-router-dom** (роутинг)
- **axios** (HTTP клиент)
- **react-i18next** (i18n)
- **lucide-react** (иконки)

---

**Готово.** Если есть вопросы — всё описано выше. Бэкенд на http://localhost:8000, фронтенд на http://localhost:5173.
