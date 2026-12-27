import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../environments/environment.local';
import { makeInvitableUser, makeInvitation, ok } from '@testing';

import { InvitationService } from './invitation.service';

const PROJECTS_URL = environment.api.projects;
const INVITATIONS_URL = environment.api.invitations;

describe('InvitationService', () => {
  let service: InvitationService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(InvitationService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('invites a user under the project it belongs to', () => {
    service.invite(4, { userId: 2 }).subscribe();

    const request = httpTesting.expectOne(`${PROJECTS_URL}/4/invitations`);

    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.body).toEqual({ userId: 2 });

    request.flush(ok(makeInvitation({ projectId: 4 })));
  });

  it('loads the users who may still be invited', () => {
    let received: unknown = null;

    service.getInvitableUsers(4).subscribe((response) => (received = response.data));

    const request = httpTesting.expectOne(`${PROJECTS_URL}/4/invitable-users`);

    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);

    request.flush(ok([makeInvitableUser()]));

    expect(received).toEqual([makeInvitableUser()]);
  });

  it('loads the invitations sent for one project', () => {
    service.getProjectInvitations(4).subscribe();

    const request = httpTesting.expectOne(`${PROJECTS_URL}/4/invitations`);

    expect(request.request.method).toBe('GET');
    request.flush(ok([makeInvitation()]));
  });

  describe('getMyInvitations', () => {
    it('asks for every invitation when no status is given', () => {
      service.getMyInvitations().subscribe();

      const request = httpTesting.expectOne(INVITATIONS_URL);

      expect(request.request.method).toBe('GET');
      expect(request.request.withCredentials).toBe(true);
      expect(request.request.urlWithParams).toBe(INVITATIONS_URL);

      request.flush(ok([makeInvitation()]));
    });

    it('filters by status when one is given', () => {
      service.getMyInvitations('PENDING').subscribe();

      const request = httpTesting.expectOne(`${INVITATIONS_URL}?status=PENDING`);

      // The status is concatenated into the URL, not sent as an HttpParam.
      expect(request.request.params.keys()).toEqual([]);
      expect(request.request.urlWithParams).toBe(`${INVITATIONS_URL}?status=PENDING`);

      request.flush(ok([makeInvitation({ status: 'PENDING' })]));
    });
  });

  it('accepts an invitation by its own id, not the project id', () => {
    service.accept(11).subscribe();

    const request = httpTesting.expectOne(`${INVITATIONS_URL}/11/accept`);

    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.body).toEqual({});

    request.flush(ok(makeInvitation({ id: 11, status: 'ACCEPTED' })));
  });

  it('declines an invitation by its own id', () => {
    service.decline(11).subscribe();

    const request = httpTesting.expectOne(`${INVITATIONS_URL}/11/decline`);

    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);

    request.flush(ok(makeInvitation({ id: 11, status: 'DECLINED' })));
  });
});
