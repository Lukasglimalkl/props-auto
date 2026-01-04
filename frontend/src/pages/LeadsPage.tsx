import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { MagnifyingGlassIcon, FunnelIcon } from '@heroicons/react/24/outline';
import { leadApi, nicheApi } from '../services/api';
import { Lead, Niche, LeadStatus, LeadTemperature } from '../types';
import { useLeadFiltersStore } from '../context/store';
import toast from 'react-hot-toast';

const statusOptions: { value: LeadStatus; label: string; color: string }[] = [
  { value: 'NEW', label: 'Novo', color: 'badge-gray' },
  { value: 'CONTACTED', label: 'Contatado', color: 'badge-blue' },
  { value: 'ENGAGED', label: 'Engajado', color: 'badge-yellow' },
  { value: 'QUALIFIED', label: 'Qualificado', color: 'badge-green' },
  { value: 'CALL_SCHEDULED', label: 'Ligação Agendada', color: 'badge-green' },
  { value: 'CONVERTED', label: 'Convertido', color: 'badge-green' },
  { value: 'LOST', label: 'Perdido', color: 'badge-red' },
  { value: 'UNRESPONSIVE', label: 'Sem Resposta', color: 'badge-gray' },
];

const temperatureOptions: { value: LeadTemperature; label: string; color: string }[] = [
  { value: 'COLD', label: 'Frio', color: 'badge-blue' },
  { value: 'WARM', label: 'Morno', color: 'badge-yellow' },
  { value: 'HOT', label: 'Quente', color: 'badge-red' },
];

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [niches, setNiches] = useState<Niche[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);

  const {
    status,
    temperature,
    nicheId,
    search,
    page,
    setFilter,
    setSearch,
    setPage,
    resetFilters,
  } = useLeadFiltersStore();

  const loadLeads = useCallback(async () => {
    try {
      setIsLoading(true);
      const params: Record<string, unknown> = {
        page,
        limit: 20,
        ...(status && { status }),
        ...(temperature && { temperature }),
        ...(nicheId && { nicheId }),
        ...(search && { search }),
      };

      const response = await leadApi.list(params);
      setLeads(response.data.data as Lead[]);
      setTotal(response.data.meta?.total || 0);
    } catch {
      toast.error('Erro ao carregar leads');
    } finally {
      setIsLoading(false);
    }
  }, [page, status, temperature, nicheId, search]);

  const loadNiches = async () => {
    try {
      const response = await nicheApi.list();
      setNiches(response.data.data as Niche[]);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    loadNiches();
  }, []);

  useEffect(() => {
    loadLeads();
  }, [loadLeads]);

  const getStatusBadge = (status: LeadStatus) => {
    const option = statusOptions.find((o) => o.value === status);
    return <span className={`badge ${option?.color}`}>{option?.label}</span>;
  };

  const getTemperatureBadge = (temp: LeadTemperature) => {
    const option = temperatureOptions.find((o) => o.value === temp);
    return <span className={`badge ${option?.color}`}>{option?.label}</span>;
  };

  const totalPages = Math.ceil(total / 20);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Leads</h1>
          <p className="text-gray-600">{total} leads encontrados</p>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="card p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 relative">
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar por nome, telefone ou email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input pl-10"
            />
          </div>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`btn-secondary ${showFilters ? 'bg-gray-100' : ''}`}
          >
            <FunnelIcon className="h-5 w-5 mr-2" />
            Filtros
          </button>
        </div>

        {showFilters && (
          <div className="mt-4 pt-4 border-t border-gray-200 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="label">Status</label>
              <select
                value={status || ''}
                onChange={(e) => setFilter('status', e.target.value || null)}
                className="input"
              >
                <option value="">Todos</option>
                {statusOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">Temperatura</label>
              <select
                value={temperature || ''}
                onChange={(e) => setFilter('temperature', e.target.value || null)}
                className="input"
              >
                <option value="">Todas</option>
                {temperatureOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">Nicho</label>
              <select
                value={nicheId || ''}
                onChange={(e) => setFilter('nicheId', e.target.value || null)}
                className="input"
              >
                <option value="">Todos</option>
                {niches.map((niche) => (
                  <option key={niche.id} value={niche.id}>
                    {niche.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <button onClick={resetFilters} className="text-sm text-primary-600 hover:text-primary-700">
                Limpar filtros
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Leads Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Empresa
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Contato
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Nicho
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Temperatura
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Score
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto"></div>
                  </td>
                </tr>
              ) : leads.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-500">
                    Nenhum lead encontrado
                  </td>
                </tr>
              ) : (
                leads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <Link to={`/leads/${lead.id}`} className="block">
                        <div className="font-medium text-gray-900 hover:text-primary-600">
                          {lead.businessName}
                        </div>
                        {lead.city && (
                          <div className="text-sm text-gray-500">{lead.city}, {lead.state}</div>
                        )}
                      </Link>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-gray-900">{lead.phone || '-'}</div>
                      <div className="text-sm text-gray-500">{lead.email || '-'}</div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {lead.niche?.name || '-'}
                    </td>
                    <td className="px-6 py-4">
                      {getStatusBadge(lead.status)}
                    </td>
                    <td className="px-6 py-4">
                      {getTemperatureBadge(lead.temperature)}
                    </td>
                    <td className="px-6 py-4">
                      {lead.qualificationScore !== null ? (
                        <div className="flex items-center gap-2">
                          <div className="w-16 bg-gray-200 rounded-full h-2">
                            <div
                              className="bg-primary-600 h-2 rounded-full"
                              style={{ width: `${lead.qualificationScore}%` }}
                            ></div>
                          </div>
                          <span className="text-sm text-gray-600">{lead.qualificationScore}</span>
                        </div>
                      ) : (
                        '-'
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="bg-gray-50 px-6 py-3 flex items-center justify-between border-t border-gray-200">
            <div className="text-sm text-gray-500">
              Página {page} de {totalPages}
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setPage(page - 1)}
                disabled={page === 1}
                className="btn-secondary"
              >
                Anterior
              </button>
              <button
                onClick={() => setPage(page + 1)}
                disabled={page === totalPages}
                className="btn-secondary"
              >
                Próxima
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
