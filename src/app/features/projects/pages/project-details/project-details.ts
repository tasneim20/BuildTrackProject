import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ProjectService } from '../../../../core/projects/project.service';
import { Project } from '../../../../core/projects/project.models';
import { DecimalPipe, DatePipe } from '@angular/common';
@Component({
  selector: 'app-project-details',
  standalone: true,
  imports: [DecimalPipe, DatePipe],
  templateUrl: './project-details.html',
  styleUrl: './project-details.scss',
})
export class ProjectDetailsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly projectService = inject(ProjectService);

  project = signal<Project | null>(null);
  isLoading = signal(true);
  errorMessage = signal('');

  ngOnInit(): void {
    const projectId = Number(this.route.snapshot.paramMap.get('id'));

    if (!projectId || isNaN(projectId)) {
      this.errorMessage.set('Invalid project ID');
      this.isLoading.set(false);
      return;
    }

    this.loadProject(projectId);
  }

  loadProject(projectId: number): void {
    this.isLoading.set(true);

    this.projectService.getProjectById(projectId).subscribe({
      next: (response) => {
        this.project.set(response.data);
        this.isLoading.set(false);
      },
      error: (error) => {
        console.error('Error loading project:', error);
        this.errorMessage.set('Failed to load project details.');
        this.isLoading.set(false);
      },
    });
  }

  goBack(): void {
    this.router.navigate(['/dashboard/projects']);
  }
}
