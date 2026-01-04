import { useEffect, useState } from 'react';
import { useAuthStore } from '../context/store';
import { workspaceApi } from '../services/api';
import toast from 'react-hot-toast';

interface WorkspaceMember {
  id: string;
  role: string;
  user: {
    id: string;
    email: string;
    name: string;
  };
}

interface WorkspaceData {
  id: string;
  name: string;
  slug: string;
  plan: string;
  members: WorkspaceMember[];
}

export default function SettingsPage() {
  const { currentWorkspace, user } = useAuthStore();
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('MEMBER');
  const [isInviting, setIsInviting] = useState(false);

  useEffect(() => {
    loadWorkspace();
  }, [currentWorkspace]);

  const loadWorkspace = async () => {
    if (!currentWorkspace) return;

    try {
      const response = await workspaceApi.getCurrent();
      setWorkspace(response.data.data as WorkspaceData);
    } catch {
      toast.error('Erro ao carregar configurações');
    } finally {
      setIsLoading(false);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsInviting(true);

    try {
      await workspaceApi.inviteMember(inviteEmail, inviteRole);
      toast.success('Membro convidado com sucesso');
      setInviteEmail('');
      loadWorkspace();
    } catch {
      toast.error('Erro ao convidar membro. Verifique se o email está cadastrado.');
    } finally {
      setIsInviting(false);
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!confirm('Deseja remover este membro?')) return;

    try {
      await workspaceApi.removeMember(memberId);
      toast.success('Membro removido');
      loadWorkspace();
    } catch {
      toast.error('Erro ao remover membro');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Configurações</h1>
        <p className="text-gray-600">Gerencie sua conta e workspace</p>
      </div>

      {/* Workspace Info */}
      <div className="card p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Informações do Workspace</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label">Nome</label>
            <p className="text-gray-900">{workspace?.name}</p>
          </div>
          <div>
            <label className="label">Slug</label>
            <p className="text-gray-900">{workspace?.slug}</p>
          </div>
          <div>
            <label className="label">Plano</label>
            <span className="badge badge-blue">{workspace?.plan}</span>
          </div>
        </div>
      </div>

      {/* Team Members */}
      <div className="card p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Membros da Equipe</h3>

        <div className="space-y-4 mb-6">
          {workspace?.members.map((member) => (
            <div
              key={member.id}
              className="flex items-center justify-between py-3 border-b border-gray-100 last:border-0"
            >
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 font-medium">
                  {member.user.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="font-medium text-gray-900">{member.user.name}</p>
                  <p className="text-sm text-gray-500">{member.user.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="badge badge-gray">{member.role}</span>
                {member.role !== 'OWNER' && member.user.id !== user?.id && (
                  <button
                    onClick={() => handleRemoveMember(member.id)}
                    className="text-sm text-red-600 hover:text-red-700"
                  >
                    Remover
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Invite Form */}
        <form onSubmit={handleInvite} className="border-t border-gray-200 pt-6">
          <h4 className="font-medium text-gray-900 mb-4">Convidar Novo Membro</h4>
          <div className="flex gap-4">
            <div className="flex-1">
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                className="input"
                placeholder="email@exemplo.com"
              />
            </div>
            <div>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
                className="input"
              >
                <option value="MEMBER">Membro</option>
                <option value="ADMIN">Admin</option>
              </select>
            </div>
            <button type="submit" disabled={isInviting} className="btn-primary">
              {isInviting ? 'Convidando...' : 'Convidar'}
            </button>
          </div>
          <p className="text-xs text-gray-500 mt-2">
            O usuário precisa ter uma conta registrada para ser convidado.
          </p>
        </form>
      </div>

      {/* API Keys Info */}
      <div className="card p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Integrações</h3>
        <div className="space-y-4">
          <div className="flex items-center justify-between py-3 border-b border-gray-100">
            <div>
              <p className="font-medium text-gray-900">WhatsApp (Evolution API)</p>
              <p className="text-sm text-gray-500">Integração para envio de mensagens</p>
            </div>
            <span className="badge badge-gray">Configurar no .env</span>
          </div>
          <div className="flex items-center justify-between py-3 border-b border-gray-100">
            <div>
              <p className="font-medium text-gray-900">Outscraper</p>
              <p className="text-sm text-gray-500">Busca de leads no Google Maps</p>
            </div>
            <span className="badge badge-gray">Configurar no .env</span>
          </div>
          <div className="flex items-center justify-between py-3">
            <div>
              <p className="font-medium text-gray-900">Claude AI</p>
              <p className="text-sm text-gray-500">IA para qualificação de leads</p>
            </div>
            <span className="badge badge-gray">Configurar no .env</span>
          </div>
        </div>
      </div>
    </div>
  );
}
