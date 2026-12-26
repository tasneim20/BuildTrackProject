export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED';

export interface ProjectInvitation {
  id: number;
  projectId: number;
  projectName: string;
  invitedUserId: number;
  invitedUserName: string;
  invitedUserEmail: string;
  invitedByName: string;
  status: InvitationStatus;
  createdAt: string;
  respondedAt: string | null;
}

export interface InvitableUser {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
}

export interface InvitableUsersApiResponse {
  success: boolean;
  message: string;
  data: InvitableUser[] | null;
}

export interface InvitationsApiResponse {
  success: boolean;
  message: string;
  data: ProjectInvitation[] | null;
}

export interface InvitationApiResponse {
  success: boolean;
  message: string;
  data: ProjectInvitation | null;
}
