import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment.local';

import { ApiResponse } from '../auth/auth.models';

import { NotificationsApiResponse, UnreadCountApiResponse } from './notification.models';

@Injectable({
  providedIn: 'root',
})
export class NotificationService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = environment.api.notifications;

  // Get all notifications for the current user, newest first
  getMyNotifications(): Observable<NotificationsApiResponse> {
    return this.http.get<NotificationsApiResponse>(this.apiUrl, {
      withCredentials: true,
    });
  }

  // Get the unread count on its own, for the topbar badge
  getUnreadCount(): Observable<UnreadCountApiResponse> {
    return this.http.get<UnreadCountApiResponse>(`${this.apiUrl}/unread-count`, {
      withCredentials: true,
    });
  }

  // Mark one notification as read
  markAsRead(notificationId: number): Observable<ApiResponse<null>> {
    return this.http.patch<ApiResponse<null>>(
      `${this.apiUrl}/${notificationId}/read`,
      {},
      { withCredentials: true },
    );
  }

  // Mark every notification as read
  markAllAsRead(): Observable<ApiResponse<null>> {
    return this.http.patch<ApiResponse<null>>(
      `${this.apiUrl}/read-all`,
      {},
      { withCredentials: true },
    );
  }
}
