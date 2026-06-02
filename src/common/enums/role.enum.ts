export enum Role {
  Student = 'student',
  Teacher = 'teacher',
  Admin = 'admin',
}

export const ACTIVE_ROLES = Object.values(Role);

export function normalizeActiveRoles(roles: string[] = []): Role[] {
  return roles.filter((role): role is Role => ACTIVE_ROLES.includes(role as Role));
}
