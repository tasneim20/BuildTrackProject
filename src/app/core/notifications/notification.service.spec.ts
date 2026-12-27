import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../environments/environment.local';
import { makeNotification, ok, okEmpty } from '@testing';

import { NotificationService } from './notification.service';

const NOTIFICATIONS_URL = environment.api.notifications;

describe('NotificationService', () => {
  let service: NotificationService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(NotificationService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('loads the notifications of the signed-in user', () => {
    let received: unknown = null;

    service.getMyNotifications().subscribe((response) => (received = response.data));

    const request = httpTesting.expectOne(NOTIFICATIONS_URL);

    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);

    request.flush(ok([makeNotification()]));

    expect(received).toEqual([makeNotification()]);
  });

  it('loads the unread count on its own endpoint', () => {
    let count: number | null = null;

    service.getUnreadCount().subscribe((response) => (count = response.data));

    const request = httpTesting.expectOne(`${NOTIFICATIONS_URL}/unread-count`);

    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);

    request.flush(ok(3));

    expect(count).toBe(3);
  });

  it('marks one notification as read with PATCH', () => {
    service.markAsRead(5).subscribe();

    const request = httpTesting.expectOne(`${NOTIFICATIONS_URL}/5/read`);

    expect(request.request.method).toBe('PATCH');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.body).toEqual({});

    request.flush(okEmpty());
  });

  it('marks every notification as read', () => {
    service.markAllAsRead().subscribe();

    const request = httpTesting.expectOne(`${NOTIFICATIONS_URL}/read-all`);

    expect(request.request.method).toBe('PATCH');
    expect(request.request.withCredentials).toBe(true);

    request.flush(okEmpty());
  });
});
