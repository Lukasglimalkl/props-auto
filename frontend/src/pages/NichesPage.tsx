import { useEffect, useState, Fragment } from 'react';
import { Dialog, Transition } from '@headlessui/react';
import { PlusIcon, PencilIcon, TrashIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { nicheApi } from '../services/api';
import { Niche } from '../types';
import toast from 'react-hot-toast';

export default function NichesPage() {
  const [niches, setNiches] = useState<Niche[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingNiche, setEditingNiche] = useState<Niche | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    keywords: '',
  });

  useEffect(() => {
    loadNiches();
  }, []);

  const loadNiches = async () => {
    try {
      const response = await nicheApi.list();
      setNiches(response.data.data as Niche[]);
    } catch {
      toast.error('Erro ao carregar nichos');
    } finally {
      setIsLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingNiche(null);
    setFormData({ name: '', description: '', keywords: '' });
    setIsModalOpen(true);
  };

  const openEditModal = (niche: Niche) => {
    setEditingNiche(niche);
    setFormData({
      name: niche.name,
      description: niche.description || '',
      keywords: niche.keywords.join(', '),
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const data = {
      name: formData.name,
      description: formData.description || undefined,
      keywords: formData.keywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean),
    };

    try {
      if (editingNiche) {
        await nicheApi.update(editingNiche.id, data);
        toast.success('Nicho atualizado');
      } else {
        await nicheApi.create(data);
        toast.success('Nicho criado');
      }
      setIsModalOpen(false);
      loadNiches();
    } catch {
      toast.error(editingNiche ? 'Erro ao atualizar nicho' : 'Erro ao criar nicho');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (niche: Niche) => {
    if (!confirm(`Deseja excluir o nicho "${niche.name}"?`)) return;

    try {
      await nicheApi.delete(niche.id);
      toast.success('Nicho excluído');
      loadNiches();
    } catch {
      toast.error('Erro ao excluir nicho. Verifique se não há leads ou campanhas vinculados.');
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
          <h1 className="text-2xl font-bold text-gray-900">Nichos</h1>
          <p className="text-gray-600">Gerencie os segmentos de mercado</p>
        </div>
        <button onClick={openCreateModal} className="btn-primary">
          <PlusIcon className="h-5 w-5 mr-2" />
          Novo Nicho
        </button>
      </div>

      {/* Niches Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {niches.length === 0 ? (
          <div className="col-span-full card p-12 text-center">
            <p className="text-gray-500">Nenhum nicho criado ainda</p>
            <button onClick={openCreateModal} className="btn-primary mt-4">
              Criar primeiro nicho
            </button>
          </div>
        ) : (
          niches.map((niche) => (
            <div key={niche.id} className="card p-6">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="font-medium text-gray-900">{niche.name}</h3>
                  {niche.description && (
                    <p className="text-sm text-gray-500 mt-1">{niche.description}</p>
                  )}
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => openEditModal(niche)}
                    className="p-1.5 hover:bg-gray-100 rounded"
                  >
                    <PencilIcon className="h-4 w-4 text-gray-500" />
                  </button>
                  <button
                    onClick={() => handleDelete(niche)}
                    className="p-1.5 hover:bg-red-50 rounded"
                  >
                    <TrashIcon className="h-4 w-4 text-red-500" />
                  </button>
                </div>
              </div>

              {niche.keywords.length > 0 && (
                <div className="flex flex-wrap gap-1 mb-4">
                  {niche.keywords.map((keyword, i) => (
                    <span key={i} className="badge badge-gray text-xs">
                      {keyword}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex justify-between text-sm text-gray-500 pt-4 border-t border-gray-100">
                <span>{niche._count?.leads || 0} leads</span>
                <span>{niche._count?.campaigns || 0} campanhas</span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Create/Edit Modal */}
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
                      {editingNiche ? 'Editar Nicho' : 'Novo Nicho'}
                    </Dialog.Title>
                    <button
                      onClick={() => setIsModalOpen(false)}
                      className="p-1 hover:bg-gray-100 rounded"
                    >
                      <XMarkIcon className="h-5 w-5 text-gray-500" />
                    </button>
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                      <label className="label">Nome do Nicho</label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="input"
                        placeholder="Ex: Clínicas Odontológicas"
                      />
                    </div>

                    <div>
                      <label className="label">Descrição</label>
                      <textarea
                        value={formData.description}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                        className="input"
                        rows={2}
                        placeholder="Descrição opcional do nicho"
                      />
                    </div>

                    <div>
                      <label className="label">Palavras-chave (separadas por vírgula)</label>
                      <input
                        type="text"
                        value={formData.keywords}
                        onChange={(e) => setFormData({ ...formData, keywords: e.target.value })}
                        className="input"
                        placeholder="dentista, clínica odontológica, ortodontia"
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        Usadas para buscar no Google Maps
                      </p>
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
                        {isSubmitting ? 'Salvando...' : editingNiche ? 'Salvar' : 'Criar'}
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
