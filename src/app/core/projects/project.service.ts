import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment.local';

import {
  ProjectsApiResponse,
  ProjectApiResponse,
  ProjectImageApiResponse,
  ApiResponse,
} from './project.models';

export interface CreateProjectRequest {
  name: string;
  description: string | null;
  locationName: string | null;
  latitude: number | null;
  longitude: number | null;
  locationUrl: string | null;
  startDate: string | null;
  endDate: string | null;
  budget: number | null;
}

@Injectable({
  providedIn: 'root',
})
export class ProjectService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = environment.api.projects;

  // Get all projects
  getAllProjects(): Observable<ProjectsApiResponse> {
    return this.http.get<ProjectsApiResponse>(this.apiUrl, {
      withCredentials: true,
    });
  }

  // Get project by ID
  getProjectById(projectId: number): Observable<ProjectApiResponse> {
    return this.http.get<ProjectApiResponse>(`${this.apiUrl}/${projectId}`, {
      withCredentials: true,
    });
  }

  // Create project with images
  createProjectWithImages(
    project: CreateProjectRequest,
    images: File[],
  ): Observable<ProjectApiResponse> {
    const formData = new FormData();

    formData.append(
      'project',
      new Blob([JSON.stringify(project)], {
        type: 'application/json',
      }),
    );

    images.forEach((image) => {
      formData.append('images', image);
    });

    return this.http.post<ProjectApiResponse>(`${this.apiUrl}/with-images`, formData, {
      withCredentials: true,
    });
  }

  // Upload project image
  uploadProjectImage(projectId: number, file: File): Observable<ProjectImageApiResponse> {
    const formData = new FormData();

    formData.append('file', file);

    return this.http.post<ProjectImageApiResponse>(`${this.apiUrl}/${projectId}/images`, formData, {
      withCredentials: true,
    });
  }

  // Delete project image
  deleteProjectImage(projectId: number, imageId: number): Observable<ApiResponse> {
    return this.http.delete<ApiResponse>(`${this.apiUrl}/${projectId}/images/${imageId}`, {
      withCredentials: true,
    });
  }
}
