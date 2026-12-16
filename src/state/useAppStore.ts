import { useCallback, useEffect, useState } from 'react';
import type { Monster, Project } from '../types';
import { propagateMonsterRename } from '../utils/breeding';
import {
  createSampleProject,
  deleteProjectViewState,
  generateId,
  loadAppData,
  mergeProjects,
  saveAppData,
} from '../utils/storage';

export type MonsterInput = Omit<Monster, 'id' | 'createdAt' | 'updatedAt'>;

export function useAppStore() {
  const [projects, setProjects] = useState<Project[]>(() => loadAppData().projects);

  useEffect(() => {
    saveAppData({ version: 1, projects });
  }, [projects]);

  const createProject = useCallback((name: string, description: string): Project => {
    const now = new Date().toISOString();
    const project: Project = {
      id: generateId(),
      name: name.trim(),
      description: description.trim(),
      createdAt: now,
      updatedAt: now,
      monsters: [],
    };
    setProjects((prev) => [project, ...prev]);
    return project;
  }, []);

  const updateProject = useCallback(
    (projectId: string, name: string, description: string): void => {
      const now = new Date().toISOString();
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? {
                ...p,
                name: name.trim(),
                description: description.trim(),
                updatedAt: now,
              }
            : p
        )
      );
    },
    []
  );

  const deleteProject = useCallback((projectId: string): void => {
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    deleteProjectViewState(projectId);
  }, []);

  const addMonster = useCallback(
    (projectId: string, input: MonsterInput): Monster => {
      const now = new Date().toISOString();
      const monster: Monster = {
        ...input,
        id: generateId(),
        createdAt: now,
        updatedAt: now,
      };
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? {
                ...p,
                updatedAt: now,
                monsters: [monster, ...p.monsters],
              }
            : p
        )
      );
      return monster;
    },
    []
  );

  const updateMonster = useCallback(
    (projectId: string, monsterId: string, input: MonsterInput): void => {
      const now = new Date().toISOString();
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== projectId) return p;
          const existing = p.monsters.find((m) => m.id === monsterId);
          if (!existing) return p;

          let nextMonsters = p.monsters.map((m) =>
            m.id === monsterId
              ? {
                  ...m,
                  ...input,
                  updatedAt: now,
                }
              : m
          );

          if (existing.name.trim() !== input.name.trim()) {
            nextMonsters = propagateMonsterRename(
              nextMonsters,
              existing.name,
              input.name
            );
          }

          return {
            ...p,
            updatedAt: now,
            monsters: nextMonsters,
          };
        })
      );
    },
    []
  );

  const deleteMonster = useCallback((projectId: string, monsterId: string): void => {
    const now = new Date().toISOString();
    setProjects((prev) =>
      prev.map((p) =>
        p.id === projectId
          ? {
              ...p,
              updatedAt: now,
              monsters: p.monsters.filter((m) => m.id !== monsterId),
            }
          : p
      )
    );
  }, []);

  const importProjects = useCallback(
    (incoming: Project[], mode: 'merge' | 'replace'): void => {
      setProjects((prev) =>
        mode === 'replace' ? incoming : mergeProjects(prev, incoming)
      );
    },
    []
  );

  const loadSampleProject = useCallback((): Project => {
    const sample = createSampleProject();
    setProjects((prev) => [sample, ...prev]);
    return sample;
  }, []);

  return {
    projects,
    createProject,
    updateProject,
    deleteProject,
    addMonster,
    updateMonster,
    deleteMonster,
    importProjects,
    loadSampleProject,
  };
}
