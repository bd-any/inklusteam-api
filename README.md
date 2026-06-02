# InkluSteam.uz Backend

Production-oriented NestJS modular monolith for the InkluSteam.uz astronomy education platform.

## Stack

- NestJS
- MongoDB + Mongoose
- TypeScript
- JWT access/refresh tokens
- RBAC
- Swagger/OpenAPI
- Class-validator
- Multer memory upload flow with storage abstraction
- Configurable AI provider integration
- Docker

## Folder Structure

```text
inklusteam/
├─ src/
│  ├─ common/
│  │  ├─ decorators/
│  │  ├─ dto/
│  │  ├─ enums/
│  │  ├─ filters/
│  │  ├─ guards/
│  │  ├─ interceptors/
│  │  ├─ pipes/
│  │  ├─ schemas/
│  │  └─ utils/
│  ├─ config/
│  ├─ modules/
│  │  ├─ admin/
│  │  ├─ ai/
│  │  ├─ assignments/
│  │  ├─ audit/
│  │  ├─ auth/
│  │  ├─ courses/
│  │  ├─ dashboard/
│  │  ├─ files/
│  │  ├─ interactive/
│  │  ├─ materials/
│  │  ├─ notes/
│  │  ├─ notifications/
│  │  ├─ scenarios/
│  │  ├─ storage/
│  │  └─ users/
│  ├─ app.controller.ts
│  ├─ app.module.ts
│  ├─ app.service.ts
│  ├─ main.ts
│  └─ seed.ts
├─ test/
├─ uploads/
├─ .env.example
├─ docker-compose.yml
├─ Dockerfile
└─ package.json
```

## Environment

1. Copy `.env.example` to `.env`
2. Update secrets, MongoDB and AI provider settings

Required highlights:

- `MONGO_URI`
- `MONGO_FALLBACK_URI` for Atlas environments where `mongodb+srv://` DNS SRV lookup fails locally
- `JWT_ACCESS_SECRET`
- `JWT_REFRESH_SECRET`
- `GEMINI_API_KEY` remains supported for the existing AI provider
- `STORAGE_DRIVER=local|s3`

## Local Run

```bash
npm install
npm run seed
npm run start:dev
```

Swagger:

```text
http://localhost:7000/docs
```

Health:

```text
GET /api/health
```

## Docker

```bash
docker compose up --build
```

Then run the seed inside the container or locally:

```bash
docker compose exec api npm run seed
```

## Seeded Demo Users

- `admin@inklusteam.uz` / `inklusteam123!`
- `teacher@inklusteam.uz` / `inklusteam123!`
- `student@inklusteam.uz` / `inklusteam123!`

## Main Modules

- Auth and users
- Courses, modules, lessons, micro-lessons, enrollments, progress
- Teacher material library with upload/download/preview
- AI monitoring, rule-based recommendations and teacher generators
- Interactive package records and attempt/result tracking
- Virtual lab and interactive astronomy simulator records
- AstroData Hub query cache and normalized result endpoints
- Portfolio, lab reports and certificates
- Notes
- Assignments and submissions
- Notifications
- Dashboards
- Admin overview and audit logs

## Sample API Requests

### Register student

```http
POST /api/auth/register
Content-Type: application/json

{
  "firstName": "Ali",
  "lastName": "Valiyev",
  "email": "ali@example.com",
  "password": "StrongPassword123!"
}
```

### Login

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "student@inklusteam.uz",
  "password": "inklusteam123!"
}
```

Response excerpt:

```json
{
  "user": {
    "email": "student@inklusteam.uz",
    "roles": ["student"]
  },
  "tokens": {
    "accessToken": "jwt-access-token",
    "refreshToken": "jwt-refresh-token"
  }
}
```

All users use the same login endpoint. The response includes the authenticated user's role set, so the frontend can route admin, teacher, and student sessions from one form.

### Create course

```http
POST /api/courses
Authorization: Bearer <admin-token>
Content-Type: application/json

{
  "title": "Fizika kirish",
  "slug": "fizika-kirish",
  "description": "Kirish darajadagi fizika kursi",
  "tags": ["fizika", "mexanika"],
  "difficultyLevel": "beginner",
  "estimatedDurationMinutes": 120,
  "mediaType": "mixed",
  "language": "uz"
}
```

### Upload teacher material

```http
POST /api/materials/upload
Authorization: Bearer <teacher-token>
Content-Type: multipart/form-data

file=<binary>
title=Qo'shimcha slayd
description=Uyga tayyorgarlik uchun
lessonId=<lessonId>
visibility=enrolled_students
downloadable=true
previewable=true
order=1
```

### AI teacher generation

```http
POST /api/ai/teacher/quiz
Authorization: Bearer <teacher-token>
Content-Type: application/json

{
  "topic": "Kasrlarni qo'shish mavzusi",
  "sourceText": "Kasrlarni qo'shish va ayirish bo'yicha asosiy qoidalar",
  "questionCount": 5,
  "language": "uz",
  "difficultyLevel": "intermediate"
}
```

### Forgot password

```http
POST /api/auth/forgot-password
Content-Type: application/json

{
  "email": "student@inklusteam.uz"
}
```

Response:

```json
{
  "message": "Parolni tiklash uchun administrator bilan bog‘laning."
}
```

### Student submission

```http
POST /api/assignments/<assignmentId>/submissions
Authorization: Bearer <student-token>
Content-Type: application/json

{
  "textContent": "Mening yechimim shu yerda",
  "status": "submitted"
}
```

## Notes

- International astronomy data integrations are exposed through backend proxy/cache endpoints.
- SIMBAD, NASA Exoplanet Archive and SDSS URLs can be configured through optional environment variables.
- S3 support is abstracted through the storage module.
- Email-driven flows are intentionally removed; password reset is handled through administrator support.
# inklusteam-api
