import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { AuthService } from '../../../../core/auth/auth.service';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { Project, ProjectStatus, ProjectImage } from '../../../../core/projects/project.models';

import { ProjectService, CreateProjectRequest } from '../../../../core/projects/project.service';
import { Router } from '@angular/router';

type ProjectFilter = 'ALL' | ProjectStatus;

@Component({
  selector: 'app-projects-list',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './projects-list.html',
  styleUrl: './projects-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectsListComponent implements OnInit {
  private readonly projectService = inject(ProjectService);
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly isProjectManager = computed(
    () => this.authService.session()?.role === 'PROJECT_MANAGER',
  );
  readonly isLoading = signal(false);
  readonly loadError = signal<string | null>(null);

  readonly projects = signal<Project[]>([]);

  readonly isModalOpen = signal(false);
  readonly isCreating = signal(false);
  readonly createError = signal<string | null>(null);

  readonly selectedImages = signal<File[]>([]);

  /**
   * Mirrors the server's allowlist. This is for the person choosing the file,
   * not for security: the browser reports the type from the file name, and the
   * API can be called directly, so ImageValidationService is the real gate.
   */
  private static readonly ACCEPTED_IMAGE_TYPES = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/gif',
    'image/bmp',
    'image/webp',
  ];

  /** Matches spring.servlet.multipart.max-file-size. */
  private static readonly MAX_IMAGE_BYTES = 10 * 1024 * 1024;

  readonly imageError = signal<string | null>(null);

  readonly searchTerm = signal('');
  readonly selectedFilter = signal<ProjectFilter>('ALL');

  readonly currentPage = signal(1);
  readonly pageSize = 4;

  // Create Project Form
  readonly projectForm = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(150)]],
    description: [''],
    locationName: [''],
    latitude: [null as number | null],
    longitude: [null as number | null],
    locationUrl: [''],
    startDate: [''],
    endDate: [''],
    budget: [null as number | null, [Validators.min(0)]],
  });

  // Statistics
  readonly statistics = computed(() => {
    const projects = this.projects();

    return [
      {
        title: 'Total Projects',
        value: projects.length,
        icon: '▦',
        type: 'gold',
      },
      {
        title: 'In Progress',
        value: projects.filter((p) => p.status === 'IN_PROGRESS').length,
        icon: '◷',
        type: 'blue',
      },
      {
        title: 'Completed',
        value: projects.filter((p) => p.status === 'COMPLETED').length,
        icon: '✓',
        type: 'green',
      },
      {
        title: 'On Hold',
        value: projects.filter((p) => p.status === 'ON_HOLD').length,
        icon: 'Ⅱ',
        type: 'purple',
      },
    ];
  });

  // Filters
  readonly filters = computed(() => [
    { label: 'All', value: 'ALL' as ProjectFilter },
    { label: 'In Progress', value: 'IN_PROGRESS' as ProjectFilter },
    { label: 'Completed', value: 'COMPLETED' as ProjectFilter },
    { label: 'On Hold', value: 'ON_HOLD' as ProjectFilter },
  ]);

  // Filtered Projects
  readonly filteredProjects = computed(() => {
    const search = this.searchTerm().trim().toLowerCase();
    const filter = this.selectedFilter();

    return this.projects().filter((project) => {
      const matchesSearch =
        project.name.toLowerCase().includes(search) ||
        (project.locationName ?? '').toLowerCase().includes(search);

      const matchesFilter = filter === 'ALL' || project.status === filter;

      return matchesSearch && matchesFilter;
    });
  });

  // Pagination
  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredProjects().length / this.pageSize)),
  );

  readonly paginatedProjects = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;

    return this.filteredProjects().slice(start, start + this.pageSize);
  });

  readonly pageNumbers = computed(() => Array.from({ length: this.totalPages() }, (_, i) => i + 1));

  ngOnInit(): void {
    this.loadProjects();
  }

  // Load Projects
  private loadProjects(): void {
    this.isLoading.set(true);
    this.loadError.set(null);

    this.projectService.getAllProjects().subscribe({
      next: (response) => {
        if (!response.success) {
          this.loadError.set('Unable to load projects.');
          this.isLoading.set(false);
          return;
        }

        const sortedProjects = [...(response.data ?? [])].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );

        this.projects.set(sortedProjects);
        this.isLoading.set(false);
      },

      error: () => {
        this.loadError.set('Unable to load projects. Please try again.');
        this.isLoading.set(false);
      },
    });
  }

  // Get Cover Image
  getCoverImage(project: Project): ProjectImage | undefined {
    return project.images?.find((image) => image.cover);
  }

  openCreateModal(): void {
    if (!this.isProjectManager()) return;

    this.projectForm.reset();
    this.selectedImages.set([]);
    this.createError.set(null);
    this.imageError.set(null);
    this.isModalOpen.set(true);
  }

  // Close Modal
  closeCreateModal(): void {
    if (this.isCreating()) return;

    this.isModalOpen.set(false);
    this.createError.set(null);
    this.selectedImages.set([]);
    this.imageError.set(null);
    this.projectForm.reset();
  }

  // Select Images
  onImagesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;

    if (!input.files) return;

    const accepted: File[] = [];
    const wrongType: string[] = [];
    const tooLarge: string[] = [];

    for (const file of Array.from(input.files)) {
      const type = file.type.toLowerCase();

      if (!ProjectsListComponent.ACCEPTED_IMAGE_TYPES.includes(type)) {
        wrongType.push(file.name);
        continue;
      }

      if (file.size > ProjectsListComponent.MAX_IMAGE_BYTES) {
        tooLarge.push(file.name);
        continue;
      }

      accepted.push(file);
    }

    // A file used to be dropped without a word, which looked like the picker
    // had failed. Say what was skipped and why.
    const problems: string[] = [];

    if (wrongType.length > 0) {
      problems.push(
        `Only JPEG, PNG, GIF, BMP and WebP images can be uploaded, so ` +
          `${wrongType.join(', ')} ` +
          `${wrongType.length === 1 ? 'was' : 'were'} skipped.`,
      );
    }

    if (tooLarge.length > 0) {
      problems.push(
        `Each image must be under 10 MB, so ${tooLarge.join(', ')} ` +
          `${tooLarge.length === 1 ? 'was' : 'were'} skipped.`,
      );
    }

    this.imageError.set(problems.length > 0 ? problems.join(' ') : null);

    if (accepted.length > 0) {
      this.selectedImages.update((current) => [...current, ...accepted]);
    }

    input.value = '';
  }

  // Remove Selected Image
  removeImage(index: number): void {
    this.selectedImages.update((images) => images.filter((_, i) => i !== index));
  }

  // Create Project
  createProject(): void {
    if (this.projectForm.invalid) {
      this.projectForm.markAllAsTouched();
      return;
    }

    const formValue = this.projectForm.getRawValue();

    const request: CreateProjectRequest = {
      name: formValue.name!.trim(),
      description: formValue.description || null,
      locationName: formValue.locationName || null,
      latitude: formValue.latitude,
      longitude: formValue.longitude,
      locationUrl: formValue.locationUrl || null,
      startDate: formValue.startDate || null,
      endDate: formValue.endDate || null,
      budget: formValue.budget,
    };

    this.isCreating.set(true);
    this.createError.set(null);

    this.projectService.createProjectWithImages(request, this.selectedImages()).subscribe({
      next: (response) => {
        if (!response.success) {
          this.createError.set(response.message || 'Unable to create project.');
          this.isCreating.set(false);
          return;
        }

        this.isCreating.set(false);
        this.isModalOpen.set(false);

        this.projectForm.reset();
        this.selectedImages.set([]);

        this.selectedFilter.set('ALL');
        this.searchTerm.set('');
        this.currentPage.set(1);

        this.loadProjects();
      },

      error: (error) => {
        this.createError.set(
          error.error?.message || 'Something went wrong while creating the project.',
        );

        this.isCreating.set(false);
      },
    });
  }

  // Search and Filters
  setFilter(filter: ProjectFilter): void {
    this.selectedFilter.set(filter);
    this.currentPage.set(1);
  }

  setSearch(value: string): void {
    this.searchTerm.set(value);
    this.currentPage.set(1);
  }

  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages()) {
      this.currentPage.set(page);
    }
  }

  // Format Date
  formatDate(date: string | null | undefined): string {
    if (!date) return 'Not specified';

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return 'Not specified';
    }

    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(parsedDate);
  }

  // Status Label
  getStatusLabel(status: ProjectStatus): string {
    const labels: Record<ProjectStatus, string> = {
      PLANNING: 'Planning',
      IN_PROGRESS: 'In Progress',
      COMPLETED: 'Completed',
      ON_HOLD: 'On Hold',
      CANCELLED: 'Cancelled',
    };

    return labels[status];
  }
}
