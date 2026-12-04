import { api } from './api';
import { getAuthUser, saveAuthUser } from './storage';

export interface ProjectItem {
  id: number;
  name: string;
  description?: string | null;
  status?: string | null;
}

type ProjectChangeListener = (project: ProjectItem | null) => void;

let cachedActiveProject: ProjectItem | null = null;
let cachedProjects: ProjectItem[] = [];
const listeners = new Set<ProjectChangeListener>();

/**
 * Fetch available public projects for signup / onboarding
 */
export async function fetchPublicProjects(): Promise<ProjectItem[]> {
  try {
    const res = await api.get<{ status: boolean; data: ProjectItem[] }>('/public/projects', {
      skipAuth: true,
    });
    const items = Array.isArray(res) ? res : res?.data || [];
    return items;
  } catch (err) {
    console.warn('[ProjectService] fetchPublicProjects error:', err);
    return [];
  }
}

/**
 * Load projects assigned to the current user and their active working project
 */
export async function loadUserProjects(): Promise<{
  activeProject: ProjectItem | null;
  projects: ProjectItem[];
}> {
  try {
    const res = await api.get<{
      status: boolean;
      projects?: ProjectItem[];
      activeProject?: ProjectItem | null;
      activeProjects?: ProjectItem[];
      user?: any;
    }>('/profile/me');

    const projectList = Array.isArray(res?.projects) ? res.projects : [];
    let current = res?.activeProject || null;

    if (!current && projectList.length > 0) {
      current = projectList[0];
    }

    cachedProjects = projectList;
    cachedActiveProject = current;

    // Sync active_project_id with stored user
    if (res?.user) {
      await saveAuthUser(res.user);
    } else if (current) {
      const stored = await getAuthUser();
      if (stored) {
        await saveAuthUser({
          ...stored,
          active_project_id: current.id,
          project_name: current.name,
        });
      }
    }

    return { activeProject: cachedActiveProject, projects: cachedProjects };
  } catch (err) {
    console.warn('[ProjectService] loadUserProjects error:', err);
    // Fallback to cached user in local storage
    const stored = await getAuthUser();
    if (stored?.active_project_id && stored?.project_name) {
      cachedActiveProject = {
        id: Number(stored.active_project_id),
        name: String(stored.project_name),
      };
    }
    return { activeProject: cachedActiveProject, projects: cachedProjects };
  }
}

/**
 * Switch the active project (matching frontend behavior)
 */
export async function switchUserProject(projectId: number): Promise<ProjectItem | null> {
  try {
    const res = await api.put<{
      status: boolean;
      activeProject?: ProjectItem;
      user?: any;
    }>('/profile/me/project', {
      projectId,
    });

    const targetProject =
      res?.activeProject ||
      cachedProjects.find((p) => p.id === projectId) || {
        id: projectId,
        name: `Project #${projectId}`,
      };

    cachedActiveProject = targetProject;

    // Update stored user
    const stored = await getAuthUser();
    if (stored) {
      await saveAuthUser({
        ...stored,
        active_project_id: targetProject.id,
        project_name: targetProject.name,
      });
    }

    // Notify all subscribers (location, tree upload, records, etc.)
    listeners.forEach((fn) => {
      try {
        fn(cachedActiveProject);
      } catch (e) {
        console.warn('[ProjectService] Listener error:', e);
      }
    });

    return cachedActiveProject;
  } catch (err: any) {
    console.error('[ProjectService] switchUserProject failed:', err);
    throw err;
  }
}

/**
 * Subscribe to active project switch events across the app
 */
export function onActiveProjectChange(callback: ProjectChangeListener): () => void {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

/**
 * Synchronous or quick accessor to last known active project
 */
export function getCachedActiveProject(): ProjectItem | null {
  return cachedActiveProject;
}
