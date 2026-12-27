import { provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';

import { AuthService } from '../../../../core/auth/auth.service';
import { AuthSession } from '../../../../core/auth/auth.models';
import { Project, ProjectStatus } from '../../../../core/projects/project.models';
import { ProjectService } from '../../../../core/projects/project.service';
import {
  failure,
  fileSelectEvent,
  inputValueOf,
  makeFile,
  makeProject,
  makeProjectImage,
  makeSession,
  ok,
} from '@testing';

import { ProjectsListComponent } from './projects-list';

const TEN_MB = 10 * 1024 * 1024;

describe('ProjectsListComponent', () => {
  let fixture: ComponentFixture<ProjectsListComponent>;
  let component: ProjectsListComponent;
  let session: ReturnType<typeof signal<AuthSession | null>>;
  let getAllProjects: ReturnType<typeof vi.fn>;
  let createProjectWithImages: ReturnType<typeof vi.fn>;

  function setUp(options: { role?: string; projects?: Project[] } = {}) {
    const { role = 'PROJECT_MANAGER', projects = [] } = options;

    session = signal<AuthSession | null>(makeSession({ role }));
    getAllProjects = vi.fn(() => of(ok(projects)));
    createProjectWithImages = vi.fn(() => of(ok(makeProject())));

    TestBed.configureTestingModule({
      imports: [ProjectsListComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: AuthService, useValue: { session } },
        { provide: ProjectService, useValue: { getAllProjects, createProjectWithImages } },
      ],
    });

    fixture = TestBed.createComponent(ProjectsListComponent);
    component = fixture.componentInstance;
  }

  /** Renders the component, which runs ngOnInit and so loads the projects. */
  async function render() {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function cardCount(): number {
    return fixture.nativeElement.querySelectorAll('.project-card').length;
  }

  describe('loading', () => {
    it('loads the projects on init, newest first', async () => {
      setUp({
        projects: [
          makeProject({ id: 1, name: 'Oldest', createdAt: '2026-01-01T00:00:00Z' }),
          makeProject({ id: 2, name: 'Newest', createdAt: '2026-03-01T00:00:00Z' }),
          makeProject({ id: 3, name: 'Middle', createdAt: '2026-02-01T00:00:00Z' }),
        ],
      });

      await render();

      expect(getAllProjects).toHaveBeenCalledTimes(1);
      expect(component.projects().map((project) => project.name)).toEqual([
        'Newest',
        'Middle',
        'Oldest',
      ]);
      expect(component.isLoading()).toBe(false);
      expect(component.loadError()).toBeNull();
      expect(cardCount()).toBe(3);
    });

    it('reports a failing envelope and keeps the list empty', async () => {
      setUp();
      getAllProjects.mockReturnValue(of(failure('Not allowed.')));

      await render();

      expect(component.loadError()).toBe('Unable to load projects.');
      expect(component.projects()).toEqual([]);
      expect(component.isLoading()).toBe(false);
      expect(fixture.nativeElement.querySelector('.empty-state.error')).not.toBeNull();
    });

    it('reports a transport error', async () => {
      setUp();
      getAllProjects.mockReturnValue(throwError(() => ({ status: 500 })));

      await render();

      expect(component.loadError()).toBe('Unable to load projects. Please try again.');
      expect(component.isLoading()).toBe(false);
    });

    it('stays loading while the request is in flight', async () => {
      setUp();
      getAllProjects.mockReturnValue(new Observable());

      await render();

      expect(component.isLoading()).toBe(true);
      expect(fixture.nativeElement.textContent).toContain('Loading projects...');
    });

    it('shows the empty state when there is nothing to show', async () => {
      setUp({ projects: [] });

      await render();

      expect(fixture.nativeElement.textContent).toContain('No projects found.');
    });
  });

  describe('statistics', () => {
    it('counts each status it tracks', async () => {
      setUp({
        projects: [
          makeProject({ id: 1, status: 'IN_PROGRESS' }),
          makeProject({ id: 2, status: 'IN_PROGRESS' }),
          makeProject({ id: 3, status: 'COMPLETED' }),
          makeProject({ id: 4, status: 'ON_HOLD' }),
          makeProject({ id: 5, status: 'PLANNING' }),
        ],
      });

      await render();

      const byTitle = new Map(
        component.statistics().map((stat) => [stat.title, stat.value] as const),
      );

      expect(byTitle.get('Total Projects')).toBe(5);
      expect(byTitle.get('In Progress')).toBe(2);
      expect(byTitle.get('Completed')).toBe(1);
      expect(byTitle.get('On Hold')).toBe(1);
    });
  });

  describe('search and filters', () => {
    beforeEach(async () => {
      setUp({
        projects: [
          makeProject({
            id: 1,
            name: 'Riverside Tower',
            locationName: 'Amman',
            status: 'IN_PROGRESS',
          }),
          makeProject({ id: 2, name: 'Desert Villas', locationName: 'Aqaba', status: 'COMPLETED' }),
          makeProject({ id: 3, name: 'Airport Annex', locationName: null, status: 'ON_HOLD' }),
        ],
      });

      await render();
    });

    it('matches the project name regardless of case', () => {
      component.setSearch('riverside');

      expect(component.filteredProjects().map((project) => project.id)).toEqual([1]);
    });

    it('matches the location as well', () => {
      component.setSearch('aqaba');

      expect(component.filteredProjects().map((project) => project.id)).toEqual([2]);
    });

    it('ignores surrounding whitespace', () => {
      component.setSearch('  tower  ');

      expect(component.filteredProjects().map((project) => project.id)).toEqual([1]);
    });

    it('survives a project with no location', () => {
      component.setSearch('annex');

      expect(component.filteredProjects().map((project) => project.id)).toEqual([3]);
    });

    it('filters by status', () => {
      component.setFilter('COMPLETED');

      expect(component.filteredProjects().map((project) => project.id)).toEqual([2]);
    });

    it('combines the search and the status filter', () => {
      component.setFilter('IN_PROGRESS');
      component.setSearch('desert');

      expect(component.filteredProjects()).toEqual([]);
    });

    it('returns everything for ALL and an empty search', () => {
      component.setFilter('ALL');
      component.setSearch('');

      expect(component.filteredProjects()).toHaveLength(3);
    });

    it('goes back to the first page whenever the view changes', () => {
      component.goToPage(1);
      component.currentPage.set(2);

      component.setFilter('ALL');
      expect(component.currentPage()).toBe(1);

      component.currentPage.set(2);
      component.setSearch('a');
      expect(component.currentPage()).toBe(1);
    });
  });

  describe('pagination', () => {
    beforeEach(async () => {
      setUp({
        projects: Array.from({ length: 9 }, (_, index) =>
          makeProject({
            id: index + 1,
            name: `Project ${index + 1}`,
            createdAt: `2026-01-0${9 - index}T00:00:00Z`,
          }),
        ),
      });

      await render();
    });

    it('splits the list into pages of four', () => {
      expect(component.pageSize).toBe(4);
      expect(component.totalPages()).toBe(3);
      expect(component.pageNumbers()).toEqual([1, 2, 3]);
      expect(component.paginatedProjects()).toHaveLength(4);
      expect(cardCount()).toBe(4);
    });

    it('shows the remainder on the last page', () => {
      component.goToPage(3);

      expect(component.paginatedProjects()).toHaveLength(1);
    });

    it('refuses a page outside the range', () => {
      component.goToPage(4);
      expect(component.currentPage()).toBe(1);

      component.goToPage(0);
      expect(component.currentPage()).toBe(1);

      component.goToPage(2);
      expect(component.currentPage()).toBe(2);
    });

    it('always reports at least one page, even with nothing to show', () => {
      component.setSearch('nothing matches this');

      expect(component.totalPages()).toBe(1);
      expect(component.paginatedProjects()).toEqual([]);
    });
  });

  describe('the create modal', () => {
    it('opens for a project manager', async () => {
      setUp({ role: 'PROJECT_MANAGER' });
      await render();

      component.openCreateModal();

      expect(component.isProjectManager()).toBe(true);
      expect(component.isModalOpen()).toBe(true);
    });

    it('stays shut for anyone else', async () => {
      setUp({ role: 'TEAM_MEMBER' });
      await render();

      component.openCreateModal();

      expect(component.isProjectManager()).toBe(false);
      expect(component.isModalOpen()).toBe(false);
    });

    it('cannot be closed while the project is being created', async () => {
      setUp();
      await render();

      component.openCreateModal();
      component.isCreating.set(true);
      component.closeCreateModal();

      expect(component.isModalOpen()).toBe(true);
    });

    it('clears the form, the images and the errors when closed', async () => {
      setUp();
      await render();

      component.openCreateModal();
      component.projectForm.patchValue({ name: 'Half typed' });
      component.selectedImages.set([makeFile('a.jpg', 'image/jpeg')]);
      component.createError.set('Previous failure.');
      component.imageError.set('Previous image problem.');

      component.closeCreateModal();

      expect(component.isModalOpen()).toBe(false);
      expect(component.projectForm.value.name).toBeNull();
      expect(component.selectedImages()).toEqual([]);
      expect(component.createError()).toBeNull();
      expect(component.imageError()).toBeNull();
    });
  });

  describe('choosing images', () => {
    beforeEach(async () => {
      setUp();
      await render();
    });

    it('accepts every format the backend allows', () => {
      const files = [
        makeFile('a.jpg', 'image/jpeg'),
        makeFile('b.jpg', 'image/jpg'),
        makeFile('c.png', 'image/png'),
        makeFile('d.gif', 'image/gif'),
        makeFile('e.bmp', 'image/bmp'),
        makeFile('f.webp', 'image/webp'),
      ];

      component.onImagesSelected(fileSelectEvent(files));

      expect(component.selectedImages()).toHaveLength(6);
      expect(component.imageError()).toBeNull();
    });

    it('accepts a type the browser reported in upper case', () => {
      component.onImagesSelected(fileSelectEvent([makeFile('a.jpg', 'IMAGE/JPEG')]));

      expect(component.selectedImages()).toHaveLength(1);
      expect(component.imageError()).toBeNull();
    });

    it('skips an unsupported type and names it', () => {
      component.onImagesSelected(fileSelectEvent([makeFile('plan.pdf', 'application/pdf')]));

      expect(component.selectedImages()).toEqual([]);
      expect(component.imageError()).toBe(
        'Only JPEG, PNG, GIF, BMP and WebP images can be uploaded, so plan.pdf was skipped.',
      );
    });

    it('uses the plural form for several skipped files', () => {
      component.onImagesSelected(
        fileSelectEvent([
          makeFile('plan.pdf', 'application/pdf'),
          makeFile('notes.txt', 'text/plain'),
        ]),
      );

      expect(component.imageError()).toBe(
        'Only JPEG, PNG, GIF, BMP and WebP images can be uploaded, so plan.pdf, notes.txt were skipped.',
      );
    });

    it('skips an image over 10 MB', () => {
      component.onImagesSelected(fileSelectEvent([makeFile('huge.jpg', 'image/jpeg', TEN_MB + 1)]));

      expect(component.selectedImages()).toEqual([]);
      expect(component.imageError()).toBe(
        'Each image must be under 10 MB, so huge.jpg was skipped.',
      );
    });

    it('accepts an image of exactly 10 MB', () => {
      component.onImagesSelected(fileSelectEvent([makeFile('edge.jpg', 'image/jpeg', TEN_MB)]));

      expect(component.selectedImages()).toHaveLength(1);
      expect(component.imageError()).toBeNull();
    });

    it('reports both problems at once and keeps the good file', () => {
      component.onImagesSelected(
        fileSelectEvent([
          makeFile('good.png', 'image/png'),
          makeFile('plan.pdf', 'application/pdf'),
          makeFile('huge.jpg', 'image/jpeg', TEN_MB + 1),
        ]),
      );

      expect(component.selectedImages().map((file) => file.name)).toEqual(['good.png']);
      expect(component.imageError()).toBe(
        'Only JPEG, PNG, GIF, BMP and WebP images can be uploaded, so plan.pdf was skipped. ' +
          'Each image must be under 10 MB, so huge.jpg was skipped.',
      );
    });

    it('adds to the files already chosen and clears a stale message', () => {
      component.onImagesSelected(fileSelectEvent([makeFile('plan.pdf', 'application/pdf')]));
      expect(component.imageError()).not.toBeNull();

      component.onImagesSelected(fileSelectEvent([makeFile('first.png', 'image/png')]));
      component.onImagesSelected(fileSelectEvent([makeFile('second.png', 'image/png')]));

      expect(component.selectedImages().map((file) => file.name)).toEqual([
        'first.png',
        'second.png',
      ]);
      expect(component.imageError()).toBeNull();
    });

    it('clears the input so the same file can be chosen again', () => {
      const event = fileSelectEvent([makeFile('a.png', 'image/png')]);

      component.onImagesSelected(event);

      expect(inputValueOf(event)).toBe('');
    });

    it('does nothing when the picker was dismissed', () => {
      component.onImagesSelected({ target: { files: null } } as unknown as Event);

      expect(component.selectedImages()).toEqual([]);
      expect(component.imageError()).toBeNull();
    });

    it('removes one chosen image by index', () => {
      component.onImagesSelected(
        fileSelectEvent([
          makeFile('a.png', 'image/png'),
          makeFile('b.png', 'image/png'),
          makeFile('c.png', 'image/png'),
        ]),
      );

      component.removeImage(1);

      expect(component.selectedImages().map((file) => file.name)).toEqual(['a.png', 'c.png']);
    });
  });

  describe('creating a project', () => {
    beforeEach(async () => {
      setUp();
      await render();
      component.openCreateModal();
    });

    it('does not call the API while the name is missing', () => {
      component.createProject();

      expect(createProjectWithImages).not.toHaveBeenCalled();
      expect(component.projectForm.controls.name.touched).toBe(true);
    });

    it('rejects a negative budget', () => {
      component.projectForm.patchValue({ name: 'Riverside Tower', budget: -1 });

      component.createProject();

      expect(createProjectWithImages).not.toHaveBeenCalled();
      expect(component.projectForm.controls.budget.hasError('min')).toBe(true);
    });

    it('rejects a name over 150 characters', () => {
      component.projectForm.patchValue({ name: 'x'.repeat(151) });

      component.createProject();

      expect(createProjectWithImages).not.toHaveBeenCalled();
      expect(component.projectForm.controls.name.hasError('maxlength')).toBe(true);
    });

    it('trims the name and sends empty optional fields as null', () => {
      component.projectForm.patchValue({ name: '  Riverside Tower  ', description: '' });

      component.createProject();

      expect(createProjectWithImages).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Riverside Tower',
          description: null,
          locationName: null,
          locationUrl: null,
          startDate: null,
          endDate: null,
          latitude: null,
          longitude: null,
          budget: null,
        }),
        [],
      );
    });

    it('sends the chosen images along', () => {
      const image = makeFile('front.png', 'image/png');

      component.projectForm.patchValue({ name: 'Riverside Tower' });
      component.onImagesSelected(fileSelectEvent([image]));

      component.createProject();

      expect(createProjectWithImages).toHaveBeenCalledWith(expect.anything(), [image]);
    });

    it('closes the modal, resets the view and reloads on success', async () => {
      component.projectForm.patchValue({ name: 'Riverside Tower' });
      component.setFilter('COMPLETED');
      component.setSearch('old search');

      component.createProject();
      await fixture.whenStable();

      expect(component.isModalOpen()).toBe(false);
      expect(component.isCreating()).toBe(false);
      expect(component.selectedImages()).toEqual([]);
      expect(component.selectedFilter()).toBe('ALL');
      expect(component.searchTerm()).toBe('');
      expect(component.currentPage()).toBe(1);
      expect(getAllProjects).toHaveBeenCalledTimes(2);
    });

    it('keeps the modal open and shows the server message on a failing envelope', async () => {
      createProjectWithImages.mockReturnValue(of(failure('A project with that name exists.')));
      component.projectForm.patchValue({ name: 'Riverside Tower' });

      component.createProject();
      await fixture.whenStable();

      expect(component.createError()).toBe('A project with that name exists.');
      expect(component.isModalOpen()).toBe(true);
      expect(component.isCreating()).toBe(false);
      expect(getAllProjects).toHaveBeenCalledTimes(1);
    });

    it('falls back to a generic message when the envelope carries none', async () => {
      createProjectWithImages.mockReturnValue(of({ success: false, message: '', data: null }));
      component.projectForm.patchValue({ name: 'Riverside Tower' });

      component.createProject();
      await fixture.whenStable();

      expect(component.createError()).toBe('Unable to create project.');
    });

    it('reports a transport failure', async () => {
      createProjectWithImages.mockReturnValue(
        throwError(() => ({ status: 500, error: { message: 'Disk full.' } })),
      );
      component.projectForm.patchValue({ name: 'Riverside Tower' });

      component.createProject();
      await fixture.whenStable();

      expect(component.createError()).toBe('Disk full.');
      expect(component.isCreating()).toBe(false);
      expect(component.isModalOpen()).toBe(true);
    });

    it('falls back to a generic message on a bodyless transport failure', async () => {
      createProjectWithImages.mockReturnValue(throwError(() => ({ status: 0 })));
      component.projectForm.patchValue({ name: 'Riverside Tower' });

      component.createProject();
      await fixture.whenStable();

      expect(component.createError()).toBe('Something went wrong while creating the project.');
    });
  });

  describe('presentation helpers', () => {
    beforeEach(async () => {
      setUp();
      await render();
    });

    it('labels every status', () => {
      const labels: Record<ProjectStatus, string> = {
        PLANNING: 'Planning',
        IN_PROGRESS: 'In Progress',
        COMPLETED: 'Completed',
        ON_HOLD: 'On Hold',
        CANCELLED: 'Cancelled',
      };

      for (const [status, label] of Object.entries(labels)) {
        expect(component.getStatusLabel(status as ProjectStatus)).toBe(label);
      }
    });

    it('formats an ISO date as day, short month and year', () => {
      expect(component.formatDate('2026-02-01')).toBe('01 Feb 2026');
    });

    it('says when a date is missing or unusable', () => {
      expect(component.formatDate(null)).toBe('Not specified');
      expect(component.formatDate(undefined)).toBe('Not specified');
      expect(component.formatDate('')).toBe('Not specified');
      expect(component.formatDate('not a date')).toBe('Not specified');
    });

    it('picks the cover image, or none at all', () => {
      const cover = makeProjectImage({ id: 2, cover: true });
      const project = makeProject({ images: [makeProjectImage({ id: 1 }), cover] });

      expect(component.getCoverImage(project)).toEqual(cover);
      expect(component.getCoverImage(makeProject({ images: [] }))).toBeUndefined();
    });
  });

  // The tests above call the component's methods. These press the real controls,
  // so a button bound to the wrong handler fails here and nowhere else.
  describe('the template is wired to the component', () => {
    function press(selector: string) {
      (fixture.nativeElement.querySelector(selector) as HTMLElement).click();
    }

    async function settle() {
      fixture.detectChanges();
      await fixture.whenStable();
    }

    it('opens the modal from the Add New Project button', async () => {
      setUp({ projects: [makeProject()] });
      await render();

      press('.add-project-btn');
      await settle();

      expect(component.isModalOpen()).toBe(true);
      expect(fixture.nativeElement.querySelector('.project-modal')).not.toBeNull();
    });

    it('filters from the status tabs', async () => {
      setUp({
        projects: [
          makeProject({ id: 1, status: 'IN_PROGRESS' }),
          makeProject({ id: 2, status: 'COMPLETED' }),
        ],
      });
      await render();

      const completed = [...fixture.nativeElement.querySelectorAll('.filter-tab')].find((tab) =>
        (tab as HTMLElement).textContent?.includes('Completed'),
      ) as HTMLElement;

      completed.click();
      await settle();

      expect(component.selectedFilter()).toBe('COMPLETED');
      expect(cardCount()).toBe(1);
    });

    it('searches from the search box', async () => {
      setUp({
        projects: [
          makeProject({ id: 1, name: 'Riverside Tower' }),
          makeProject({ id: 2, name: 'Desert Villas' }),
        ],
      });
      await render();

      const search = fixture.nativeElement.querySelector(
        'input[type="search"]',
      ) as HTMLInputElement;

      search.value = 'desert';
      search.dispatchEvent(new Event('input'));
      await settle();

      expect(component.searchTerm()).toBe('desert');
      expect(cardCount()).toBe(1);
    });

    it('pages from the pagination buttons', async () => {
      setUp({
        projects: Array.from({ length: 9 }, (_, index) => makeProject({ id: index + 1 })),
      });
      await render();

      const pageButtons = [...fixture.nativeElement.querySelectorAll('.pagination button')];

      (
        pageButtons.find((b) => (b as HTMLElement).textContent?.trim() === '3') as HTMLElement
      ).click();
      await settle();
      expect(component.currentPage()).toBe(3);

      // The arrows step one page at a time.
      (pageButtons[0] as HTMLElement).click();
      await settle();
      expect(component.currentPage()).toBe(2);

      (pageButtons[pageButtons.length - 1] as HTMLElement).click();
      await settle();
      expect(component.currentPage()).toBe(3);
    });

    it('opens a project from its View Details button', async () => {
      setUp({ projects: [makeProject({ id: 42 })] });
      await render();

      const router = TestBed.inject(Router);
      const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

      press('.view-details-btn');
      await settle();

      expect(navigate).toHaveBeenCalledWith(['/dashboard/projects', 42]);
    });

    describe('inside the modal', () => {
      beforeEach(async () => {
        setUp({ projects: [makeProject()] });
        await render();
        press('.add-project-btn');
        await settle();
      });

      it('closes from the × button', async () => {
        press('.modal-close-btn');
        await settle();

        expect(component.isModalOpen()).toBe(false);
      });

      it('closes from Cancel', async () => {
        press('.cancel-btn');
        await settle();

        expect(component.isModalOpen()).toBe(false);
      });

      it('closes when the overlay behind it is clicked', async () => {
        press('.modal-overlay');
        await settle();

        expect(component.isModalOpen()).toBe(false);
      });

      it('stays open when the modal itself is clicked', async () => {
        press('.project-modal');
        await settle();

        expect(component.isModalOpen()).toBe(true);
      });

      it('takes the chosen files from the file input', async () => {
        const input = fixture.nativeElement.querySelector('input[type="file"]') as HTMLInputElement;

        Object.defineProperty(input, 'files', {
          value: [makeFile('front.png', 'image/png')],
          configurable: true,
        });

        input.dispatchEvent(new Event('change'));
        await settle();

        expect(component.selectedImages().map((file) => file.name)).toEqual(['front.png']);
      });

      it('removes a chosen file from its × button', async () => {
        component.selectedImages.set([makeFile('front.png', 'image/png')]);
        await settle();

        press('[aria-label="Remove image"]');
        await settle();

        expect(component.selectedImages()).toEqual([]);
      });

      it('creates the project when the form is submitted', async () => {
        component.projectForm.patchValue({ name: 'Marina Bridge' });
        await settle();

        press('.create-btn');
        await settle();

        expect(createProjectWithImages).toHaveBeenCalledTimes(1);
        expect(component.isModalOpen()).toBe(false);
      });
    });
  });
});
