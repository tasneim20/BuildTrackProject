import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../environments/environment.local';
import { makeFile, makeProject, ok, okEmpty } from '@testing';

import { CreateProjectRequest, ProjectService } from './project.service';

const PROJECTS_URL = environment.api.projects;

const NEW_PROJECT: CreateProjectRequest = {
  name: 'Riverside Tower',
  description: null,
  locationName: 'Amman',
  latitude: null,
  longitude: null,
  locationUrl: null,
  startDate: '2026-02-01',
  endDate: null,
  budget: 250000,
};

describe('ProjectService', () => {
  let service: ProjectService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(ProjectService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('gets every project with the session cookie', () => {
    const projects = [makeProject(), makeProject({ id: 2 })];
    let received: unknown = null;

    service.getAllProjects().subscribe((response) => (received = response.data));

    const request = httpTesting.expectOne(PROJECTS_URL);

    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);

    request.flush(ok(projects));

    expect(received).toEqual(projects);
  });

  it('gets one project by id', () => {
    service.getProjectById(7).subscribe();

    const request = httpTesting.expectOne(`${PROJECTS_URL}/7`);

    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);

    request.flush(ok(makeProject({ id: 7 })));
  });

  it('does not swallow a failing envelope: it reaches the caller as-is', () => {
    let received!: { success: boolean; message: string };

    service.getAllProjects().subscribe((response) => (received = response));

    httpTesting
      .expectOne(PROJECTS_URL)
      .flush({ success: false, message: 'Not allowed.', data: null });

    expect(received.success).toBe(false);
    expect(received.message).toBe('Not allowed.');
  });

  describe('createProjectWithImages', () => {
    it('sends the project as a JSON blob part and every image under "images"', async () => {
      const images = [makeFile('front.jpg', 'image/jpeg'), makeFile('back.png', 'image/png')];

      service.createProjectWithImages(NEW_PROJECT, images).subscribe();

      const request = httpTesting.expectOne(`${PROJECTS_URL}/with-images`);

      expect(request.request.method).toBe('POST');
      expect(request.request.withCredentials).toBe(true);

      const body = request.request.body as FormData;

      expect(body).toBeInstanceOf(FormData);

      const projectPart = body.get('project') as Blob;

      expect(projectPart).toBeInstanceOf(Blob);
      expect(projectPart.type).toBe('application/json');
      expect(JSON.parse(await projectPart.text())).toEqual(NEW_PROJECT);

      const imageParts = body.getAll('images') as File[];

      expect(imageParts.map((file) => file.name)).toEqual(['front.jpg', 'back.png']);

      request.flush(ok(makeProject()));
    });

    it('still sends the JSON part when no image was chosen', () => {
      service.createProjectWithImages(NEW_PROJECT, []).subscribe();

      const request = httpTesting.expectOne(`${PROJECTS_URL}/with-images`);
      const body = request.request.body as FormData;

      expect(body.get('project')).toBeInstanceOf(Blob);
      expect(body.getAll('images')).toEqual([]);

      request.flush(ok(makeProject()));
    });

    it('lets the caller see a 413 from the upload', () => {
      let status: number | null = null;

      service
        .createProjectWithImages(NEW_PROJECT, [makeFile('huge.jpg', 'image/jpeg')])
        .subscribe({ error: (error: { status: number }) => (status = error.status) });

      httpTesting
        .expectOne(`${PROJECTS_URL}/with-images`)
        .flush(null, { status: 413, statusText: 'Payload Too Large' });

      expect(status).toBe(413);
    });
  });

  it('uploads a single image under "file"', () => {
    service.uploadProjectImage(3, makeFile('extra.webp', 'image/webp')).subscribe();

    const request = httpTesting.expectOne(`${PROJECTS_URL}/3/images`);
    const body = request.request.body as FormData;

    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    expect((body.get('file') as File).name).toBe('extra.webp');

    request.flush(
      ok({ id: 9, imageUrl: '/9.webp', createdAt: '2026-01-10T09:00:00Z', cover: false }),
    );
  });

  it('deletes an image by project and image id', () => {
    service.deleteProjectImage(3, 9).subscribe();

    const request = httpTesting.expectOne(`${PROJECTS_URL}/3/images/9`);

    expect(request.request.method).toBe('DELETE');
    expect(request.request.withCredentials).toBe(true);

    request.flush(okEmpty());
  });
});
