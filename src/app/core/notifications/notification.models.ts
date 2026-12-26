export type NotificationType =
  'PROJECT_INVITATION_RECEIVED' | 'PROJECT_INVITATION_ACCEPTED' | 'PROJECT_INVITATION_DECLINED';

export interface AppNotification {
  id: number;
  type: NotificationType;
  message: string;
  projectId: number | null;
  projectName: string | null;

  /** Set only while an invitation is still answerable. */
  invitationId: number | null;
  actionable: boolean;

  read: boolean;
  createdAt: string;
}

export interface NotificationsApiResponse {
  success: boolean;
  message: string;
  data: AppNotification[] | null;
}

export interface UnreadCountApiResponse {
  success: boolean;
  message: string;
  data: number | null;
}
