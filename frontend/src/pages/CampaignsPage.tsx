import { useEffect, useState, Fragment } from 'react';
import { Dialog, Transition } from '@headlessui/react';
import { PlusIcon, PlayIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { campaignApi, nicheApi } from '../services/api';
import { Campaign, Niche, CampaignStatus } from '../types';
import toast from 'react-hot-toast';

const statusLabels: Record<CampaignStatus, { label: string; color: string }> = {
  DRAFT: { label: 'Rascunho', color: 'badge-gray' },
  SCRAPING: { label: 'Buscando...', color: 'badge-yellow' },
  SCRAPED: { label: 'Concluído', color: 'badge-green' },
  ACTIVE: { label: 'Ativo', color: 'badge-blue' },
  PAUSED: { label: 'Pausado', color: 'badge-gray' },
  COMPLETED: { label: 'Finalizado', color: 'badge-green' },
};

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [niches, setNiches] = useState<Niche[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    nicheId: '',
    city: '',
    state: '',
    country: 'BR',
  });

  useEffect(() => {
    loadCampaigns();
    loadNiches();
  }, []);

  const loadCampaigns = async () => {
    try {
      const response = await campaignApi.list();
      setCampaigns(response.data.data as Campaign[]);
    } catch {
      toast.error('Erro ao carregar campanhas');
    } finally {
      setIsLoading(false);
    }
  };

  const loadNiches = async () => {
    try {
      const response = await nicheApi.list();
      setNiches(response.data.data as Niche[]);
    } catch {
      // Ignore
    }
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      await campaignApi.create(formData);
      toast.success('Campanha criada com sucesso');
      setIsModalOpen(false);
      setFormData({ name: '', nicheId: '', city: '', state: '', country: 'BR' });
      loadCampaigns();
    } catch {
      toast.error('Erro ao criar campanha');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartScraping = async (campaignId: string) => {
    try {
      await campaignApi.startScraping(campaignId, 100);
      toast.success('Busca iniciada! Isso pode levar alguns minutos.');
      loadCampaigns();
    } catch {
      toast.error('Erro ao iniciar busca');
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Campanhas</h1>
          <p className="text-gray-600">Gerencie suas campanhas de prospecção</p>
        </div>
        <button onClick={() => setIsModalOpen(true)} className="btn-primary">
          <PlusIcon className="h-5 w-5 mr-2" />
          Nova Campanha
        </button>
      </div>

      {/* Campaigns Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {campaigns.length === 0 ? (
          <div className="col-span-full card p-12 text-center">
            <p className="text-gray-500">Nenhuma campanha criada ainda</p>
            <button
              onClick={() => setIsModalOpen(true)}
              className="btn-primary mt-4"
            >
              Criar primeira campanha
            </button>
          </div>
        ) : (
          campaigns.map((campaign) => (
            <div key={campaign.id} className="card p-6">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="font-medium text-gray-900">{campaign.name}</h3>
                  <p className="text-sm text-gray-500">{campaign.niche?.name}</p>
                </div>
                <span className={`badge ${statusLabels[campaign.status].color}`}>
                  {statusLabels[campaign.status].label}
                </span>
              </div>

              <div className="space-y-2 text-sm text-gray-600">
                <div className="flex justify-between">
                  <span>Cidade:</span>
                  <span className="text-gray-900">{campaign.city}</span>
                </div>
                <div className="flex justify-between">
                  <span>Leads:</span>
                  <span className="text-gray-900">{campaign._count?.leads || campaign.totalScraped}</span>
                </div>
                {campaign.scrapedAt && (
                  <div className="flex justify-between">
                    <span>Última busca:</span>
                    <span className="text-gray-900">
                      {format(new Date(campaign.scrapedAt), 'dd/MM/yyyy', { locale: ptBR })}
                    </span>
                  </div>
                )}
              </div>

              {campaign.status === 'DRAFT' && (
                <button
                  onClick={() => handleStartScraping(campaign.id)}
                  className="btn-primary w-full mt-4"
                >
                  <PlayIcon className="h-5 w-5 mr-2" />
                  Iniciar Busca
                </button>
              )}

              {campaign.status === 'SCRAPING' && (
                <div className="mt-4 flex items-center justify-center gap-2 text-yellow-600">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-yellow-600"></div>
                  <span className="text-sm">Buscando leads...</span>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Create Campaign Modal */}
      <Transition appear show={isModalOpen} as={Fragment}>
        <Dialog as="div" className="relative z-50" onClose={() => setIsModalOpen(false)}>
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-300"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="ease-in duration-200"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-black/25" />
          </Transition.Child>

          <div className="fixed inset-0 overflow-y-auto">
            <div className="flex min-h-full items-center justify-center p-4">
              <Transition.Child
                as={Fragment}
                enter="ease-out duration-300"
                enterFrom="opacity-0 scale-95"
                enterTo="opacity-100 scale-100"
                leave="ease-in duration-200"
                leaveFrom="opacity-100 scale-100"
                leaveTo="opacity-0 scale-95"
              >
                <Dialog.Panel className="w-full max-w-md transform overflow-hidden rounded-2xl bg-white p-6 shadow-xl transition-all">
                  <div className="flex items-center justify-between mb-4">
                    <Dialog.Title className="text-lg font-medium text-gray-900">
                      Nova Campanha
                    </Dialog.Title>
                    <button
                      onClick={() => setIsModalOpen(false)}
                      className="p-1 hover:bg-gray-100 rounded"
                    >
                      <XMarkIcon className="h-5 w-5 text-gray-500" />
                    </button>
                  </div>

                  <form onSubmit={handleCreateCampaign} className="space-y-4">
                    <div>
                      <label className="label">Nome da Campanha</label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="input"
                        placeholder="Ex: Dentistas São Paulo"
                      />
                    </div>

                    <div>
                      <label className="label">Nicho</label>
                      <select
                        required
                        value={formData.nicheId}
                        onChange={(e) => setFormData({ ...formData, nicheId: e.target.value })}
                        className="input"
                      >
                        <option value="">Selecione um nicho</option>
                        {niches.map((niche) => (
                          <option key={niche.id} value={niche.id}>
                            {niche.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="label">Cidade</label>
                        <input
                          type="text"
                          required
                          value={formData.city}
                          onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                          className="input"
                          placeholder="São Paulo"
                        />
                      </div>
                      <div>
                        <label className="label">Estado</label>
                        <input
                          type="text"
                          value={formData.state}
                          onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                          className="input"
                          placeholder="SP"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-3 pt-4">
                      <button
                        type="button"
                        onClick={() => setIsModalOpen(false)}
                        className="btn-secondary"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="btn-primary"
                      >
                        {isSubmitting ? 'Criando...' : 'Criar Campanha'}
                      </button>
                    </div>
                  </form>
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </Dialog>
      </Transition>
    </div>
  );
}
