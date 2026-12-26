export type ProjectStatus = 'PLANNING' | 'IN_PROGRESS' | 'COMPLETED' | 'ON_HOLD' | 'CANCELLED';

export interface ProjectImage {
  id: number;
  imageUrl: string;
  createdAt: string;
  cover: boolean;
}

export interface Project {
  id: number;
  name: string;
  description: string | null;
  locationName: string | null;
  latitude: number | null;
  longitude: number | null;
  locationUrl: string | null;
  status: ProjectStatus;
  startDate: string | null;
  endDate: string | null;
  budget: number | null;
  createdAt: string;
  images: ProjectImage[];
}

export interface ProjectsApiResponse {
  success: boolean;
  message: string;
  data: Project[] | null;
}

export interface ProjectApiResponse {
  success: boolean;
  message: string;
  data: Project | null;
}

export interface ProjectImageApiResponse {
  success: boolean;
  message: string;
  data: ProjectImage | null;
}

export interface ApiResponse {
  success: boolean;
  message: string;
  data: null;
}
