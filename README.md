# InkluSteam.uz Backend

NestJS backend for the InkluSteam.uz digital education platform.

## Active Roles

The platform has only three active user roles:

- `admin`
- `teacher`
- `student`

Historical role strings such as methodist, expert or moderator are not issued to new users. Existing database users that only have removed roles are treated as inactive-role accounts and should be manually normalized by an administrator.

## Main Areas

- Auth, JWT sessions and role guards
- User, group, course, module, lesson, material, assignment and test management
- Admin reports, audit, moderation and AI settings
- Teacher and student dashboards
- AI assistant endpoints for admin, teacher and student workflows

## Commands

```bash
npm install
npm run build
npm test
npm run seed
```

`.env` variable names are preserved. Update values such as `APP_NAME`, `FRONTEND_URL`, `ADMIN_EMAIL`, `DEFAULT_PASSWORD`, and provider metadata as needed for InkluSteam.uz deployments.
