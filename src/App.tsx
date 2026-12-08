import React, { useCallback, useEffect, useRef, useState } from 'react';
import { navigate, useHashRoute } from './router';
import { useAppStore } from './state/useAppStore';
import { ProjectListPage } from './pages/ProjectListPage';
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import { MonsterDetailPage } from './pages/MonsterDetailPage';
import { MonsterFormPage } from './pages/MonsterFormPage';
import { Toast } from './components/Toast';

export const App: React.FC = () => {
  const route = useHashRoute();
  const {
    projects,
    createProject,
    updateProject,
    deleteProject,
    addMonster,
    updateMonster,
    deleteMonster,
    importProjects,
    loadSampleProject,
  } = useAppStore();

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      timerRef.current = null;
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const renderPage = () => {
    if (route.page === 'projects') {
      return (
        <ProjectListPage
          projects={projects}
          onCreateProject={createProject}
          onUpdateProject={updateProject}
          onDeleteProject={deleteProject}
          onImportProjects={importProjects}
          onLoadSample={loadSampleProject}
          onToast={showToast}
        />
      );
    }

    const project = projects.find((p) => p.id === route.projectId);
    if (!project) {
      return (
        <div className="page-shell">
          <main className="page-content">
            <section className="empty-card">
              <h1 className="empty-title">プロジェクトが見つかりません</h1>
              <p className="empty-desc">
                削除されたか、URLが正しくない可能性があります。
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => navigate('/')}
              >
                プロジェクト一覧に戻る
              </button>
            </section>
          </main>
        </div>
      );
    }

    if (route.page === 'project') {
      return (
        <ProjectDetailPage
          project={project}
          initialSpeciesFilter={route.speciesFilter}
          onUpdateProject={updateProject}
          onToast={showToast}
        />
      );
    }

    if (route.page === 'monster-new') {
      return (
        <MonsterFormPage
          key={`new-${project.id}-${route.initialName ?? ''}`}
          project={project}
          mode="create"
          initialName={route.initialName}
          onSave={(input) => addMonster(project.id, input)}
          onToast={showToast}
        />
      );
    }

    const monster = project.monsters.find((m) => m.id === route.monsterId);
    if (!monster) {
      return (
        <div className="page-shell">
          <main className="page-content">
            <section className="empty-card">
              <h1 className="empty-title">モンスターが見つかりません</h1>
              <p className="empty-desc">
                削除されたか、URLが正しくない可能性があります。
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => navigate(`/project/${encodeURIComponent(project.id)}`)}
              >
                プロジェクトへ戻る
              </button>
            </section>
          </main>
        </div>
      );
    }

    if (route.page === 'monster-edit') {
      return (
        <MonsterFormPage
          key={`edit-${monster.id}`}
          project={project}
          mode="edit"
          monster={monster}
          onSave={(input) => updateMonster(project.id, monster.id, input)}
          onToast={showToast}
        />
      );
    }

    return (
      <MonsterDetailPage
        project={project}
        monster={monster}
        onDeleteMonster={deleteMonster}
        onToast={showToast}
      />
    );
  };

  return (
    <>
      {renderPage()}
      <Toast message={toastMessage} />
    </>
  );
};

export default App;
