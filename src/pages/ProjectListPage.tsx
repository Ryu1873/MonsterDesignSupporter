import React, { useRef, useState } from 'react';
import {
  BookOpen,
  ChevronRight,
  Download,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { Project } from '../types';
import { buildProjectPath, navigate } from '../router';
import { collectAllSpecies } from '../utils/suggest';
import {
  createExportAllJson,
  downloadJsonFile,
  parseImportJson,
} from '../utils/storage';
import { ProjectModal } from '../components/ProjectModal';
import { ImportModal } from '../components/ImportModal';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface ProjectListPageProps {
  projects: Project[];
  onCreateProject: (name: string, description: string) => Project;
  onUpdateProject: (id: string, name: string, description: string) => void;
  onDeleteProject: (id: string) => void;
  onImportProjects: (incoming: Project[], mode: 'merge' | 'replace') => void;
  onLoadSample: () => Project;
  onToast: (message: string) => void;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('ja-JP', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

export const ProjectListPage: React.FC<ProjectListPageProps> = ({
  projects,
  onCreateProject,
  onUpdateProject,
  onDeleteProject,
  onImportProjects,
  onLoadSample,
  onToast,
}) => {
  const [createOpen, setCreateOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [deletingProject, setDeletingProject] = useState<Project | null>(null);
  const [pendingImport, setPendingImport] = useState<Project[] | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExportAll = () => {
    const json = createExportAllJson(projects);
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadJsonFile(`monster-design-all-${dateStamp}.json`, json);
    onToast('全プロジェクトをJSONでエクスポートしました');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = parseImportJson(text);
      if (parsed.error) {
        onToast(parsed.error);
        return;
      }
      setPendingImport(parsed.projects);
    } catch {
      onToast('ファイルの読み込みに失敗しました');
    }
  };

  return (
    <div className="page-shell">
      <header className="app-header">
        <div className="app-header-main">
          <div className="brand-title-wrap">
            <BookOpen size={22} className="brand-icon" />
            <div>
              <h1 className="header-title">モンスターデザインサポーター</h1>
              <p className="header-subtitle">配合ゲーム向けモンスター設計ノート</p>
            </div>
          </div>
          <div className="header-actions">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={handleFileChange}
            />
            <button
              type="button"
              className="btn-icon-label"
              onClick={() => fileInputRef.current?.click()}
              title="JSONインポート"
            >
              <Upload size={16} />
              <span>読込</span>
            </button>
            <button
              type="button"
              className="btn-icon-label"
              onClick={handleExportAll}
              disabled={projects.length === 0}
              title="全データJSONエクスポート"
            >
              <Download size={16} />
              <span>書出</span>
            </button>
          </div>
        </div>
      </header>

      <main className="page-content">
        {projects.length === 0 ? (
          <section className="empty-card">
            <div className="empty-icon-circle">
              <Sparkles size={28} />
            </div>
            <h2 className="empty-title">プロジェクトがありません</h2>
            <p className="empty-desc">
              新しいモンスター配合プロジェクトを作成するか、サンプルデータを読み込んで動作を確認できます。データはブラウザのLocalStorageに自動保存されます。
            </p>
            <div className="empty-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setCreateOpen(true)}
              >
                <Plus size={18} />
                <span>プロジェクトを作成</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  const sample = onLoadSample();
                  onToast('サンプルプロジェクトを追加しました');
                  navigate(buildProjectPath(sample.id));
                }}
              >
                <Sparkles size={18} />
                <span>サンプルを読み込む</span>
              </button>
            </div>
          </section>
        ) : (
          <div className="card-list">
            {projects.map((project) => {
              const speciesCount = collectAllSpecies(project.monsters).length;
              return (
                <article
                  key={project.id}
                  className="project-card"
                  onClick={() => navigate(buildProjectPath(project.id))}
                >
                  <div className="project-card-top">
                    <div className="project-card-info">
                      <h2 className="project-card-title">{project.name}</h2>
                      {project.description && (
                        <p className="project-card-desc">{project.description}</p>
                      )}
                    </div>
                    <ChevronRight size={20} className="card-chevron" />
                  </div>

                  <div className="project-card-footer">
                    <div className="project-stats">
                      <span className="stat-pill">
                        モンスター {project.monsters.length}体
                      </span>
                      <span className="stat-pill">種族 {speciesCount}種</span>
                      <span className="stat-date">
                        更新 {formatDate(project.updatedAt)}
                      </span>
                    </div>

                    <div
                      className="card-row-actions"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`${project.name}を編集`}
                        onClick={() => setEditingProject(project)}
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn-danger"
                        aria-label={`${project.name}を削除`}
                        onClick={() => setDeletingProject(project)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <button
        type="button"
        className="fab"
        onClick={() => setCreateOpen(true)}
      >
        <Plus size={20} />
        <span>プロジェクト作成</span>
      </button>

      <ProjectModal
        open={createOpen}
        mode="create"
        onClose={() => setCreateOpen(false)}
        onSubmit={(name, desc) => {
          const created = onCreateProject(name, desc);
          onToast('プロジェクトを作成しました');
          navigate(buildProjectPath(created.id));
        }}
      />

      <ProjectModal
        open={Boolean(editingProject)}
        mode="edit"
        initialName={editingProject?.name ?? ''}
        initialDescription={editingProject?.description ?? ''}
        onClose={() => setEditingProject(null)}
        onSubmit={(name, desc) => {
          if (editingProject) {
            onUpdateProject(editingProject.id, name, desc);
            onToast('プロジェクトを更新しました');
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingProject)}
        title="プロジェクトを削除"
        message={`「${deletingProject?.name ?? ''}」（登録モンスター ${deletingProject?.monsters.length ?? 0}体）を削除しますか？この操作は取り消せません。`}
        onCancel={() => setDeletingProject(null)}
        onConfirm={() => {
          if (deletingProject) {
            onDeleteProject(deletingProject.id);
            onToast('プロジェクトを削除しました');
            setDeletingProject(null);
          }
        }}
      />

      <ImportModal
        open={Boolean(pendingImport)}
        projects={pendingImport ?? []}
        onClose={() => setPendingImport(null)}
        onConfirm={(mode) => {
          if (pendingImport) {
            onImportProjects(pendingImport, mode);
            onToast(
              mode === 'replace'
                ? 'データを置き換えました'
                : 'プロジェクトを追加しました'
            );
            setPendingImport(null);
          }
        }}
      />
    </div>
  );
};
