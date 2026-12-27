import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';

import { Project } from '../../../../core/projects/project.models';
import { ProjectService } from '../../../../core/projects/project.service';
import { failure, makeProject, ok } from '@testing';

import { DashboardHomeComponent } from './dashboard-home';

describe('DashboardHomeComponent', () => {
  let fixture: ComponentFixture<DashboardHomeComponent>;
  let component: DashboardHomeComponent;
  let getAllProjects: ReturnType<typeof vi.fn>;

  function setUp(projects: Project[] = []) {
    getAllProjects = vi.fn(() => of(ok(projects)));

    TestBed.configureTestingModule({
      imports: [DashboardHomeComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: ProjectService, useValue: { getAllProjects } },
      ],
    });

    fixture = TestBed.createComponent(DashboardHomeComponent);
    component = fixture.componentInstance;
  }

  async function render() {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function statisticValue(title: string): string | number | null {
    return component.statistics().find((stat) => stat.title === title)?.value ?? null;
  }

  it('counts planning and in-progress projects as active', async () => {
    setUp([
      makeProject({ id: 1, status: 'PLANNING' }),
      makeProject({ id: 2, status: 'IN_PROGRESS' }),
      makeProject({ id: 3, status: 'COMPLETED' }),
      makeProject({ id: 4, status: 'ON_HOLD' }),
      makeProject({ id: 5, status: 'CANCELLED' }),
    ]);

    await render();

    expect(statisticValue('Active Projects')).toBe(2);
  });

  it('leaves the statistics it has no data for empty', async () => {
    setUp([makeProject()]);

    await render();

    expect(statisticValue('Tasks in Progress')).toBeNull();
    expect(statisticValue('Collaborators')).toBeNull();
    expect(statisticValue('Overall Progress')).toBeNull();
    expect(component.overallProgress()).toBeNull();
    expect(component.totalIncome()).toBeNull();
    expect(component.totalExpenses()).toBeNull();
  });

  it('lists the active projects with their location', async () => {
    setUp([
      makeProject({ id: 1, name: 'Riverside Tower', locationName: 'Amman', status: 'IN_PROGRESS' }),
      makeProject({ id: 2, name: 'Finished Block', status: 'COMPLETED' }),
    ]);

    await render();

    expect(component.projects()).toEqual([
      { id: 1, name: 'Riverside Tower', location: 'Amman', progress: null },
    ]);
    expect(fixture.nativeElement.textContent).toContain('Riverside Tower');
    expect(fixture.nativeElement.textContent).not.toContain('Finished Block');
  });

  it('says when a project has no location', async () => {
    setUp([makeProject({ locationName: null, status: 'PLANNING' })]);

    await render();

    expect(component.projects()[0].location).toBe('Location not specified');
  });

  it('shows the empty state when nothing is active', async () => {
    setUp([makeProject({ status: 'COMPLETED' })]);

    await render();

    expect(component.projects()).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain('No projects available yet.');
  });

  it('has no activities to show yet', async () => {
    setUp();

    await render();

    expect(component.activities()).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain('No recent activities.');
  });

  it('reports a failing envelope without touching the statistics', async () => {
    setUp();
    getAllProjects.mockReturnValue(of(failure()));

    await render();

    expect(component.loadError()).toBe('Unable to load projects.');
    expect(statisticValue('Active Projects')).toBeNull();
    expect(component.isLoading()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Unable to load projects.');
  });

  it('reports a transport error', async () => {
    setUp();
    getAllProjects.mockReturnValue(throwError(() => ({ status: 500 })));

    await render();

    expect(component.loadError()).toBe('Unable to load projects. Please try again.');
    expect(component.isLoading()).toBe(false);
  });

  it('shows the loading state while the request is in flight', async () => {
    setUp();
    getAllProjects.mockReturnValue(new Observable());

    await render();

    expect(component.isLoading()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Loading projects...');
  });
});
