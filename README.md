# NeuroRecruit — AI-Powered Applicant Tracking System

> **Дипломная работа:** «Разработка системы автоматического подбора персонала по резюме и описаниям вакансий»

**EN:** NeuroRecruit is a full-stack recruitment platform that matches CVs to job descriptions by *meaning*, not just keywords. Resumes and vacancies are converted into vector embeddings (`all-MiniLM-L6-v2`) and compared with cosine similarity, so qualified candidates are not rejected just because their CV uses different wording. Built with FastAPI, React + TypeScript and sentence-transformers.

---

## Содержание

1. [Проблема](#проблема)
2. [О проекте](#о-проекте)
3. [Технологии](#технологии)
4. [Требования](#требования)
5. [Установка](#установка)
6. [Запуск](#запуск)
7. [Использование](#использование)
8. [Структура проекта](#структура-проекта)
9. [API Документация](#api-документация)

---

## Проблема

Многие компании используют автоматические системы отбора резюме (ATS), которые фильтруют кандидатов по точному совпадению ключевых слов. Из-за этого подходящие кандидаты часто отсеиваются уже на первом этапе — просто потому, что в резюме навык назван иначе, чем в вакансии (например, «ML» вместо «машинное обучение»).

**NeuroRecruit** решает эту проблему: система сравнивает резюме и вакансию **по смыслу** с помощью нейросетевых эмбеддингов и косинусного сходства, а не по буквальному совпадению слов.

---

## О проекте

**NeuroRecruit** — это интеллектуальная система подбора персонала, которая использует **искусственный интеллект** для автоматического анализа резюме и сопоставления кандидатов с вакансиями.

### Ключевые возможности

| Функция | Описание |
|---------|----------|
| **AI Matching** | Семантический анализ резюме с помощью нейросетей |
| **Skills Extraction** | Автоматическое извлечение навыков из текста |
| **Skills Matching** | Сравнение навыков кандидата с требованиями вакансии |
| **Две роли** | Рекрутеры создают вакансии, соискатели откликаются |
| **Kanban Board** | Визуальное управление кандидатами |
| **CSV Export** | Экспорт данных кандидатов |

### Как работает AI

1. **Загрузка резюме** → извлечение текста из PDF
2. **Генерация эмбеддингов** → модель `all-MiniLM-L6-v2` превращает текст в вектор
3. **Сравнение векторов** → cosine similarity между резюме и вакансией
4. **Извлечение навыков** → NLP-анализ для поиска технических навыков
5. **Результат** → Match Score (%) + список совпадающих и недостающих навыков

---

## Технологии

### Backend
- **Python 3.9+**
- **FastAPI** — веб-фреймворк
- **SQLModel** — ORM для работы с базой данных
- **SQLite** — база данных
- **sentence-transformers** — AI-модель для эмбеддингов
- **PyPDF** — извлечение текста из PDF
- **JWT** — аутентификация

### Frontend
- **React 18** + **TypeScript**
- **Vite** — сборщик
- **Tailwind CSS** — стилизация
- **React Router** — маршрутизация
- **Axios** — HTTP-клиент
- **Lucide React** — иконки

---

## Требования

| Программа | Версия | Проверить |
|-----------|--------|-----------|
| **Python** | 3.9 или выше | `python --version` |
| **Node.js** | 18 или выше | `node --version` |
| **npm** | 9 или выше | `npm --version` |

---

## Установка

### Шаг 1: Скачайте проект

```bash
git clone https://github.com/asmyuuu/NeuroRecruit.git
cd NeuroRecruit
```

Или нажмите **Code → Download ZIP** на странице репозитория и распакуйте архив.

### Шаг 2: Установка Backend

Откройте **первый терминал** в папке проекта:

```powershell
cd backend

# Создайте виртуальное окружение Python
python -m venv venv

# Активируйте его
.\venv\Scripts\activate

# Установите зависимости
pip install -r requirements.txt
```

> **Важно:** при первом запуске будет скачана AI-модель (~90 MB). Это может занять несколько минут.

### Шаг 3: Установка Frontend

Откройте **второй терминал** в папке проекта:

```powershell
cd frontend
npm install
```

---

## Запуск

### Терминал 1 — Backend (API-сервер)

```powershell
cd backend
.\venv\Scripts\activate
python -m uvicorn app.main:app --reload
```

Если видите `Application startup complete` — backend запущен.

- **API:** http://localhost:8000
- **Документация Swagger:** http://localhost:8000/docs

### Терминал 2 — Frontend (веб-интерфейс)

```powershell
cd frontend
npm run dev
```

Если видите `Local: http://localhost:5173/` — frontend запущен.

- **Интерфейс:** http://localhost:5173

---

## Использование

### Сценарий 1: Рекрутер

1. **Регистрация**
   - Откройте http://localhost:5173/register
   - Выберите роль **Recruiter**
   - Заполните форму и нажмите **Create Account**

2. **Создание вакансии**
   - Нажмите **Create Job** в меню
   - Заполните название и описание
   - В описании укажите требуемые навыки (React, Python, Docker и т. д.)
   - Нажмите **Create Job**

3. **Загрузка резюме**
   - Откройте созданную вакансию
   - Перетащите PDF-файл с резюме в область загрузки
   - Система автоматически проанализирует резюме

4. **Просмотр кандидатов**
   - Кандидаты отсортированы по Match Score (от высокого к низкому)
   - Нажмите 👁️, чтобы увидеть детали и **AI Skills Analysis**
   - Используйте Kanban Board для управления статусами

### Сценарий 2: Соискатель

1. **Регистрация**
   - Откройте http://localhost:5173/register
   - Выберите роль **Job Seeker**
   - Заполните форму

2. **Поиск вакансий**
   - На главной странице видны все доступные вакансии
   - Используйте поиск для фильтрации

3. **Отклик на вакансию**
   - Нажмите **Apply Now**
   - Загрузите своё резюме (PDF)
   - Система покажет ваш Match Score

4. **Отслеживание откликов**
   - Нажмите **My Applications** в меню
   - Видны все ваши отклики и решения рекрутеров

---

## Структура проекта

```
NeuroRecruit/
├── backend/                   # Python API-сервер
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py           # Главный файл с API endpoints
│   │   ├── models.py         # Модели базы данных
│   │   ├── schemas.py        # Pydantic-схемы
│   │   ├── auth.py           # Аутентификация JWT
│   │   └── ai_service.py     # AI-сервис (эмбеддинги, навыки)
│   ├── .env.example          # Пример настроек окружения
│   └── requirements.txt      # Python-зависимости
│
├── frontend/                  # React-приложение
│   ├── src/
│   │   ├── components/       # React-компоненты
│   │   ├── contexts/         # AuthContext
│   │   ├── pages/            # Страницы приложения
│   │   ├── services/         # API-клиент
│   │   └── App.tsx           # Главный компонент
│   ├── package.json          # npm-зависимости
│   └── index.html
│
└── README.md
```

База данных `neurorecruit.db` и папка `uploads/` создаются автоматически при первом запуске.

---

## API Документация

После запуска backend откройте http://localhost:8000/docs для интерактивной документации Swagger.

### Основные endpoints

| Метод | Путь | Описание |
|-------|------|----------|
| POST | `/auth/register` | Регистрация |
| POST | `/auth/login` | Вход (получение JWT) |
| GET | `/auth/me` | Текущий пользователь |
| GET | `/vacancies/` | Список вакансий (рекрутера) |
| POST | `/vacancies/` | Создать вакансию |
| GET | `/public/vacancies` | Все вакансии (для соискателей) |
| POST | `/public/vacancies/{id}/apply` | Откликнуться на вакансию |
| GET | `/public/my-applications` | Мои отклики (соискатель) |
| POST | `/upload/{vacancy_id}` | Загрузить резюме PDF |
| GET | `/vacancies/{id}/candidates` | Список кандидатов |
| GET | `/candidates/{id}/skills-match` | AI-анализ навыков |
| GET | `/stats` | Статистика дашборда |

---

## Решение проблем

### Backend не запускается

```powershell
# Убедитесь, что активировано виртуальное окружение
.\venv\Scripts\activate

# Если ошибка с зависимостями
pip install -r requirements.txt --force-reinstall
```

### Frontend не запускается

```powershell
# Удалите node_modules и переустановите
Remove-Item -Recurse -Force node_modules
npm install
```

### Ошибка с базой данных

```powershell
# Удалите базу данных и перезапустите сервер
cd backend
Remove-Item neurorecruit.db
python -m uvicorn app.main:app --reload
```

### AI-модель долго грузится

Первый запуск скачивает модель `all-MiniLM-L6-v2` (~90 MB). Это нормально, подождите 1–2 минуты.

---

## Автор

- **Разработчик:** [Ваше имя]
- **Руководитель:** [Имя руководителя]
- **Университет:** [Название]
- **Год:** [Год защиты]

---

## Лицензия

Проект создан в образовательных целях как дипломная работа.
