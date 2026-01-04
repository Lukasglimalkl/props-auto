import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeftIcon,
  PhoneIcon,
  EnvelopeIcon,
  GlobeAltIcon,
  MapPinIcon,
  StarIcon,
} from '@heroicons/react/24/outline';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { leadApi } from '../services/api';
import { Lead, Conversation, LeadStatus, LeadTemperature } from '../types';
import toast from 'react-hot-toast';

export default function LeadDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [lead, setLead] = useState<Lead | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (id) {
      loadLead();
    }
  }, [id]);

  const loadLead = async () => {
    try {
      const response = await leadApi.get(id!);
      const data = response.data.data as Lead & { conversations: Conversation[] };
      setLead(data);
      setConversations(data.conversations || []);
    } catch {
      toast.error('Erro ao carregar lead');
      navigate('/leads');
    } finally {
      setIsLoading(false);
    }
  };

  const updateLead = async (updates: Record<string, unknown>) => {
    if (!lead) return;

    try {
      setIsSaving(true);
      await leadApi.update(lead.id, updates);
      setLead({ ...lead, ...updates } as Lead);
      toast.success('Lead atualizado');
    } catch {
      toast.error('Erro ao atualizar lead');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!lead) {
    return null;
  }

  const getStatusColor = (status: LeadStatus) => {
    const colors: Record<LeadStatus, string> = {
      NEW: 'badge-gray',
      CONTACTED: 'badge-blue',
      ENGAGED: 'badge-yellow',
      QUALIFIED: 'badge-green',
      CALL_SCHEDULED: 'badge-green',
      CONVERTED: 'badge-green',
      LOST: 'badge-red',
      UNRESPONSIVE: 'badge-gray',
    };
    return colors[status];
  };

  const getTemperatureColor = (temp: LeadTemperature) => {
    const colors: Record<LeadTemperature, string> = {
      COLD: 'badge-blue',
      WARM: 'badge-yellow',
      HOT: 'badge-red',
    };
    return colors[temp];
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate('/leads')}
          className="p-2 hover:bg-gray-100 rounded-lg"
        >
          <ArrowLeftIcon className="h-5 w-5 text-gray-600" />
        </button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">{lead.businessName}</h1>
          <p className="text-gray-600">{lead.niche?.name}</p>
        </div>
        <div className="flex gap-2">
          <span className={`badge ${getStatusColor(lead.status)}`}>
            {lead.status}
          </span>
          <span className={`badge ${getTemperatureColor(lead.temperature)}`}>
            {lead.temperature}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Lead Info */}
        <div className="lg:col-span-2 space-y-6">
          {/* Contact Info */}
          <div className="card p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Informações de Contato</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {lead.phone && (
                <div className="flex items-center gap-3">
                  <PhoneIcon className="h-5 w-5 text-gray-400" />
                  <span className="text-gray-900">{lead.phone}</span>
                </div>
              )}
              {lead.email && (
                <div className="flex items-center gap-3">
                  <EnvelopeIcon className="h-5 w-5 text-gray-400" />
                  <span className="text-gray-900">{lead.email}</span>
                </div>
              )}
              {lead.website && (
                <div className="flex items-center gap-3">
                  <GlobeAltIcon className="h-5 w-5 text-gray-400" />
                  <a
                    href={lead.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary-600 hover:underline"
                  >
                    {lead.website}
                  </a>
                </div>
              )}
              {lead.address && (
                <div className="flex items-center gap-3">
                  <MapPinIcon className="h-5 w-5 text-gray-400" />
                  <span className="text-gray-900">{lead.address}</span>
                </div>
              )}
              {lead.rating && (
                <div className="flex items-center gap-3">
                  <StarIcon className="h-5 w-5 text-yellow-400" />
                  <span className="text-gray-900">
                    {lead.rating} ({lead.reviewCount} avaliações)
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Conversations */}
          <div className="card p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Conversas</h3>
            {conversations.length === 0 ? (
              <p className="text-gray-500">Nenhuma conversa ainda</p>
            ) : (
              <div className="space-y-4">
                {conversations.map((conv) => (
                  <div key={conv.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <span className="badge badge-blue">{conv.channel}</span>
                      <span className="text-sm text-gray-500">
                        {conv.lastMessageAt
                          ? format(new Date(conv.lastMessageAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })
                          : 'Sem mensagens'}
                      </span>
                    </div>
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {conv.messages?.map((msg) => (
                        <div
                          key={msg.id}
                          className={`p-3 rounded-lg ${
                            msg.direction === 'OUTBOUND'
                              ? 'bg-primary-50 ml-8'
                              : 'bg-gray-100 mr-8'
                          }`}
                        >
                          <p className="text-sm text-gray-900">{msg.content}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-xs text-gray-500">
                              {format(new Date(msg.createdAt), 'HH:mm')}
                            </span>
                            {msg.isAiGenerated && (
                              <span className="text-xs text-purple-600">AI</span>
                            )}
                            {msg.sentiment && (
                              <span className="text-xs text-gray-500">{msg.sentiment}</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Quick Actions */}
          <div className="card p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Ações Rápidas</h3>
            <div className="space-y-3">
              <div>
                <label className="label">Status</label>
                <select
                  value={lead.status}
                  onChange={(e) => updateLead({ status: e.target.value })}
                  disabled={isSaving}
                  className="input"
                >
                  <option value="NEW">Novo</option>
                  <option value="CONTACTED">Contatado</option>
                  <option value="ENGAGED">Engajado</option>
                  <option value="QUALIFIED">Qualificado</option>
                  <option value="CALL_SCHEDULED">Ligação Agendada</option>
                  <option value="CONVERTED">Convertido</option>
                  <option value="LOST">Perdido</option>
                  <option value="UNRESPONSIVE">Sem Resposta</option>
                </select>
              </div>

              <div>
                <label className="label">Temperatura</label>
                <select
                  value={lead.temperature}
                  onChange={(e) => updateLead({ temperature: e.target.value })}
                  disabled={isSaving}
                  className="input"
                >
                  <option value="COLD">Frio</option>
                  <option value="WARM">Morno</option>
                  <option value="HOT">Quente</option>
                </select>
              </div>

              <div>
                <label className="label">Prioridade (0-100)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={lead.priority}
                  onChange={(e) => updateLead({ priority: parseInt(e.target.value) || 0 })}
                  disabled={isSaving}
                  className="input"
                />
              </div>
            </div>
          </div>

          {/* Qualification Score */}
          {lead.qualificationScore !== null && (
            <div className="card p-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Score de Qualificação</h3>
              <div className="text-center">
                <div className="text-4xl font-bold text-primary-600">
                  {lead.qualificationScore}
                </div>
                <div className="w-full bg-gray-200 rounded-full h-3 mt-3">
                  <div
                    className="bg-primary-600 h-3 rounded-full transition-all"
                    style={{ width: `${lead.qualificationScore}%` }}
                  ></div>
                </div>
              </div>
            </div>
          )}

          {/* Notes */}
          <div className="card p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Notas</h3>
            <textarea
              value={lead.notes || ''}
              onChange={(e) => updateLead({ notes: e.target.value })}
              disabled={isSaving}
              rows={4}
              placeholder="Adicionar notas..."
              className="input"
            />
          </div>

          {/* Tags */}
          <div className="card p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Tags</h3>
            <div className="flex flex-wrap gap-2">
              {lead.tags?.map((tag, i) => (
                <span key={i} className="badge badge-gray">
                  {tag}
                </span>
              ))}
              {(!lead.tags || lead.tags.length === 0) && (
                <span className="text-gray-500 text-sm">Nenhuma tag</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
