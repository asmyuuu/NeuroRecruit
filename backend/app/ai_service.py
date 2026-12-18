"""
AI Service for NeuroRecruit.
Handles PDF parsing, text extraction, and semantic embedding generation.
"""

import re
import json
from io import BytesIO
from typing import Optional
from sentence_transformers import SentenceTransformer
from sklearn.metrics.pairwise import cosine_similarity
from pypdf import PdfReader
import numpy as np


class AIService:
    """
    Singleton service for AI/NLP operations.
    Uses all-MiniLM-L6-v2 for generating 384-dimensional embeddings.
    """
    
    _instance = None
    _model = None
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance
    
    def __init__(self):
        if AIService._model is None:
            print("Loading sentence-transformers model (all-MiniLM-L6-v2)...")
            AIService._model = SentenceTransformer('all-MiniLM-L6-v2')
            print("Model loaded successfully!")
    
    @property
    def model(self) -> SentenceTransformer:
        return AIService._model
    
    def extract_text_from_pdf(self, file_bytes: bytes) -> str:
        """
        Extract text content from a PDF file.
        
        Args:
            file_bytes: Raw PDF file bytes
            
        Returns:
            Extracted text as a single string
        """
        try:
            reader = PdfReader(BytesIO(file_bytes))
            text_parts = []
            
            for page in reader.pages:
                page_text = page.extract_text()
                if page_text:
                    text_parts.append(page_text)
            
            full_text = "\n".join(text_parts)
            # Clean up excessive whitespace
            full_text = re.sub(r'\s+', ' ', full_text).strip()
            return full_text
            
        except Exception as e:
            print(f"Error extracting PDF text: {e}")
            return ""
    
    def generate_embedding(self, text: str) -> list[float]:
        """
        Generate a 384-dimensional embedding vector for the given text.
        
        Args:
            text: Input text to embed
            
        Returns:
            List of floats representing the embedding
        """
        if not text or not text.strip():
            return [0.0] * 384  # Return zero vector for empty text
        
        # Truncate very long texts to avoid memory issues
        max_chars = 10000
        if len(text) > max_chars:
            text = text[:max_chars]
        
        embedding = self.model.encode(text, convert_to_numpy=True)
        return embedding.tolist()
    
    def calculate_similarity(self, embedding1: list, embedding2: list) -> float:
        """
        Calculate cosine similarity between two embeddings.
        
        Args:
            embedding1: First embedding vector
            embedding2: Second embedding vector
            
        Returns:
            Similarity score as percentage (0-100)
        """
        if not embedding1 or not embedding2:
            return 0.0
        
        # Reshape for sklearn
        vec1 = np.array(embedding1).reshape(1, -1)
        vec2 = np.array(embedding2).reshape(1, -1)
        
        # Calculate cosine similarity
        similarity = cosine_similarity(vec1, vec2)[0][0]
        
        # Convert to percentage (0-100)
        # Cosine similarity ranges from -1 to 1, but for text it's usually 0 to 1
        percentage = max(0, min(100, similarity * 100))
        
        return round(percentage, 2)
    
    def extract_contact_info(self, text: str) -> dict:
        """
        Extract name, email, and phone from resume text using regex.
        
        Args:
            text: Resume text content
            
        Returns:
            Dictionary with 'name', 'email', 'phone' keys
        """
        result = {
            "name": "Unknown Candidate",
            "email": None,
            "phone": None
        }
        
        if not text:
            return result
        
        # Email pattern
        email_pattern = r'[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}'
        email_match = re.search(email_pattern, text)
        if email_match:
            result["email"] = email_match.group()
        
        # Phone pattern (various formats)
        phone_pattern = r'[\+]?[(]?[0-9]{1,3}[)]?[-\s\.]?[(]?[0-9]{1,4}[)]?[-\s\.]?[0-9]{1,4}[-\s\.]?[0-9]{1,9}'
        phone_match = re.search(phone_pattern, text)
        if phone_match:
            phone = phone_match.group().strip()
            # Only accept if it looks like a real phone number (at least 7 digits)
            digits_only = re.sub(r'\D', '', phone)
            if len(digits_only) >= 7:
                result["phone"] = phone
        
        # Name extraction (heuristic: first line or text before email)
        # Look for capitalized words at the beginning
        lines = text.split('\n')
        for line in lines[:5]:  # Check first 5 lines
            line = line.strip()
            if line and len(line) < 50:  # Name shouldn't be too long
                # Check if it looks like a name (2-4 capitalized words)
                words = line.split()
                if 1 <= len(words) <= 4:
                    # Check if words are capitalized
                    if all(word[0].isupper() for word in words if word):
                        # Exclude common non-name words
                        non_names = {'resume', 'cv', 'curriculum', 'vitae', 'profile', 'summary'}
                        if not any(word.lower() in non_names for word in words):
                            result["name"] = line
                            break
        
        return result
    
    def extract_skills(self, text: str) -> list[str]:
        """
        Extract technical and professional skills from text.
        Uses a comprehensive skills database and pattern matching.
        
        Args:
            text: Resume or job description text
            
        Returns:
            List of unique skills found in the text
        """
        if not text:
            return []
        
        text_lower = text.lower()
        
        # Comprehensive skills database by category
        skills_db = {
            # Programming Languages
            "python", "javascript", "typescript", "java", "c++", "c#", "ruby", "go", "golang",
            "rust", "swift", "kotlin", "php", "scala", "r", "matlab", "perl", "lua", "dart",
            "objective-c", "groovy", "elixir", "clojure", "haskell", "f#",
            
            # Frontend
            "react", "react.js", "reactjs", "vue", "vue.js", "vuejs", "angular", "angularjs",
            "svelte", "next.js", "nextjs", "nuxt", "nuxt.js", "gatsby", "html", "html5", "css",
            "css3", "sass", "scss", "less", "tailwind", "tailwindcss", "bootstrap", "material-ui",
            "mui", "chakra", "styled-components", "emotion", "webpack", "vite", "parcel", "rollup",
            
            # Backend
            "node.js", "nodejs", "express", "express.js", "fastapi", "django", "flask", "spring",
            "spring boot", "springboot", "laravel", "rails", "ruby on rails", "asp.net", ".net",
            "dotnet", "gin", "fiber", "phoenix", "nestjs", "koa", "hapi",
            
            # Databases
            "sql", "mysql", "postgresql", "postgres", "mongodb", "redis", "elasticsearch",
            "cassandra", "dynamodb", "sqlite", "oracle", "mssql", "sql server", "mariadb",
            "neo4j", "couchdb", "firebase", "firestore", "supabase",
            
            # Cloud & DevOps
            "aws", "amazon web services", "azure", "gcp", "google cloud", "docker", "kubernetes",
            "k8s", "jenkins", "gitlab", "github actions", "ci/cd", "terraform", "ansible",
            "puppet", "chef", "prometheus", "grafana", "datadog", "nginx", "apache",
            
            # AI/ML
            "machine learning", "deep learning", "tensorflow", "pytorch", "keras", "scikit-learn",
            "sklearn", "pandas", "numpy", "nlp", "natural language processing", "computer vision",
            "opencv", "hugging face", "transformers", "bert", "gpt", "llm",
            
            # Mobile
            "ios", "android", "react native", "flutter", "xamarin", "ionic", "cordova",
            "swiftui", "jetpack compose",
            
            # Tools & Practices
            "git", "github", "gitlab", "bitbucket", "jira", "confluence", "scrum", "agile",
            "kanban", "rest", "rest api", "restful", "graphql", "grpc", "websocket",
            "microservices", "api", "soap", "oauth", "jwt",
            
            # Testing
            "jest", "mocha", "cypress", "selenium", "playwright", "pytest", "junit",
            "testing", "unit testing", "integration testing", "tdd", "bdd",
            
            # Other tech
            "linux", "unix", "bash", "powershell", "vim", "vscode", "figma", "sketch",
            "photoshop", "illustrator", "ui/ux", "ux design", "ui design", "blockchain",
            "solidity", "web3", "ethereum", "kafka", "rabbitmq", "celery", "airflow",
            
            # Soft skills
            "leadership", "communication", "teamwork", "problem solving", "critical thinking",
            "project management", "time management", "analytical", "presentation"
        }
        
        found_skills = set()
        
        for skill in skills_db:
            # Use word boundaries for better matching
            pattern = r'\b' + re.escape(skill) + r'\b'
            if re.search(pattern, text_lower):
                # Normalize skill name (capitalize properly)
                normalized = skill.title() if len(skill) > 3 else skill.upper()
                found_skills.add(normalized)
        
        # Sort alphabetically
        return sorted(list(found_skills))
    
    def match_skills(self, candidate_skills: list[str], vacancy_skills: list[str]) -> dict:
        """
        Match candidate skills against vacancy requirements.
        
        Args:
            candidate_skills: Skills from candidate's resume
            vacancy_skills: Skills from job description
            
        Returns:
            Dictionary with matched, missing, and extra skills
        """
        candidate_set = set(s.lower() for s in candidate_skills)
        vacancy_set = set(s.lower() for s in vacancy_skills)
        
        matched = candidate_set & vacancy_set
        missing = vacancy_set - candidate_set
        extra = candidate_set - vacancy_set
        
        # Calculate match percentage
        if len(vacancy_set) > 0:
            match_percentage = (len(matched) / len(vacancy_set)) * 100
        else:
            match_percentage = 100 if len(candidate_set) == 0 else 0
        
        return {
            "matched": sorted([s.title() if len(s) > 3 else s.upper() for s in matched]),
            "missing": sorted([s.title() if len(s) > 3 else s.upper() for s in missing]),
            "extra": sorted([s.title() if len(s) > 3 else s.upper() for s in extra]),
            "match_percentage": round(match_percentage, 1),
            "total_required": len(vacancy_set),
            "total_matched": len(matched)
        }
    
    def embedding_to_json(self, embedding: list) -> str:
        """Serialize embedding to JSON string for database storage."""
        return json.dumps(embedding)
    
    def json_to_embedding(self, json_str: str) -> list:
        """Deserialize embedding from JSON string."""
        if not json_str:
            return []
        return json.loads(json_str)


# Singleton instance
ai_service = AIService()
