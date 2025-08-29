import { IWorkspace } from '../types/workspace';

const WORKSPACE_STORAGE_KEY = 'workspaces';

export function saveWorkspace(workspace: IWorkspace): void {
  try {
    const allWorkspaces = getAllWorkspaces();
    const existingIndex = allWorkspaces.findIndex(w => w.id === workspace.id);
    
    if (existingIndex >= 0) {
      allWorkspaces[existingIndex] = workspace;
    } else {
      allWorkspaces.push(workspace);
    }
    
    localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(allWorkspaces));
  } catch (error) {
    console.error('Failed to save workspace:', error);
  }
}

export function getAllWorkspaces(): IWorkspace[] {
  try {
    const workspacesJson = localStorage.getItem(WORKSPACE_STORAGE_KEY);
    return workspacesJson ? JSON.parse(workspacesJson) : [];
  } catch (error) {
    console.error('Failed to get workspaces:', error);
    return [];
  }
}

export function checkWorkspaceNameExists(name: string, excludeId?: string): boolean {
  try {
    const allWorkspaces = getAllWorkspaces();
    return allWorkspaces.some(workspace => 
      workspace.name === name && workspace.id !== excludeId
    );
  } catch (error) {
    console.error('Failed to check workspace name:', error);
    return false;
  }
}

export function deleteWorkspace(workspaceId: string): void {
  try {
    const allWorkspaces = getAllWorkspaces();
    const filteredWorkspaces = allWorkspaces.filter(workspace => workspace.id !== workspaceId);
    localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(filteredWorkspaces));
  } catch (error) {
    console.error('Failed to delete workspace:', error);
  }
}

export function getWorkspace(workspaceId: string): IWorkspace | null {
  try {
    const allWorkspaces = getAllWorkspaces();
    return allWorkspaces.find(workspace => workspace.id === workspaceId) || null;
  } catch (error) {
    console.error('Failed to get workspace:', error);
    return null;
  }
}

export function clearAllWorkspaces(): void {
  try {
    localStorage.removeItem(WORKSPACE_STORAGE_KEY);
  } catch (error) {
    console.error('Failed to clear workspaces:', error);
  }
} 