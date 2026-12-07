import type { Group, MockState, NotificationPrefs, Role } from '../../types';
import { CURRENT_USER_ID } from '../emptyState';

export const markNotificationRead = (s: MockState, id: string): MockState => ({
  ...s,
  notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
});
export const markAllNotificationsRead = (s: MockState, userId: string): MockState => ({
  ...s,
  notifications: s.notifications.map((n) => (n.userId === userId ? { ...n, read: true } : n)),
});
export const updatePrefs = (s: MockState, patch: Partial<NotificationPrefs>): MockState => ({
  ...s,
  prefs: { ...s.prefs, ...patch },
  users: s.users.map((u) =>
    u.id === CURRENT_USER_ID
      ? { ...u, quietStart: patch.quietStart ?? u.quietStart, quietEnd: patch.quietEnd ?? u.quietEnd }
      : u,
  ),
});
export const updateGroup = (s: MockState, groupId: string, patch: Partial<Omit<Group, 'id'>>): MockState => ({
  ...s,
  groups: s.groups.map((g) => (g.id === groupId ? { ...g, ...patch } : g)),
});
export const setMemberRole = (s: MockState, groupId: string, userId: string, role: Role): MockState => ({
  ...s,
  members: s.members.map((m) =>
    m.groupId === groupId && m.userId === userId ? { ...m, role, ...(role === 'member' ? { onDuty: true } : {}) } : m,
  ),
});
