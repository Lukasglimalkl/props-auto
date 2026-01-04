import { useEffect, useState } from 'react';
import {
  UsersIcon,
  ChatBubbleLeftRightIcon,
  PhoneIcon,
  FireIcon,
} from '@heroicons/react/24/outline';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { workspaceApi } from '../services/api';
import { DashboardStats, DailyStat } from '../types';
import toast from 'react-hot-toast';

const statusLabels: Record<string, string> = {
  NEW: 'Novos',
  CONTACTED: 'Contatados',
  ENGAGED: 'Engajados',
  QUALIFIED: 'Qualificados',
  CALL_SCHEDULED: 'Ligação Agendada',
  CONVERTED: 'Convertidos',
  LOST: 'Perdidos',
  UNRESPONSIVE: 'Sem Resposta',
};

const temperatureLabels: Record<string, { label: string; color: string }> = {
  COLD: { label: 'Frios', color: 'text-blue-600 bg-blue-100' },
  WARM: { label: 'Mornos', color: 'text-yellow-600 bg-yellow-100' },
  HOT: { label: 'Quentes', color: 'text-red-600 bg-red-100' },
};

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const response = await workspaceApi.getStats();
      setStats(response.data.data as DashboardStats);
    } catch {
      toast.error('Erro ao carregar estatísticas');
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  const statCards = [
    {
      name: 'Total de Leads',
      value: stats?.totalLeads || 0,
      icon: UsersIcon,
      color: 'bg-blue-500',
    },
    {
      name: 'Leads Quentes',
      value: stats?.leadsByTemperature?.HOT || 0,
      icon: FireIcon,
      color: 'bg-red-500',
    },
    {
      name: 'Conversas Ativas',
      value: stats?.activeConversations || 0,
      icon: ChatBubbleLeftRightIcon,
      color: 'bg-green-500',
    },
    {
      name: 'Ligações Agendadas',
      value: stats?.leadsByStatus?.CALL_SCHEDULED || 0,
      icon: PhoneIcon,
      color: 'bg-purple-500',
    },
  ];

  const chartData = (stats?.dailyStats || []).map((stat: DailyStat) => ({
    date: new Date(stat.date).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }),
    leads: stat.leadsScraped,
    mensagens: stat.messagesInbound + stat.messagesOutbound,
    qualificados: stat.leadsQualified,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-600">Visão geral do seu pipeline de prospecção</p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => (
          <div key={stat.name} className="card p-6">
            <div className="flex items-center gap-4">
              <div className={`${stat.color} p-3 rounded-lg`}>
                <stat.icon className="h-6 w-6 text-white" />
              </div>
              <div>
                <p className="text-sm text-gray-600">{stat.name}</p>
                <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Chart */}
      <div className="card p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Atividade dos últimos 30 dias</h3>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Area
                type="monotone"
                dataKey="leads"
                stackId="1"
                stroke="#3b82f6"
                fill="#3b82f6"
                fillOpacity={0.3}
                name="Leads"
              />
              <Area
                type="monotone"
                dataKey="mensagens"
                stackId="2"
                stroke="#22c55e"
                fill="#22c55e"
                fillOpacity={0.3}
                name="Mensagens"
              />
              <Area
                type="monotone"
                dataKey="qualificados"
                stackId="3"
                stroke="#ef4444"
                fill="#ef4444"
                fillOpacity={0.3}
                name="Qualificados"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Status and Temperature breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* By Status */}
        <div className="card p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Leads por Status</h3>
          <div className="space-y-3">
            {Object.entries(stats?.leadsByStatus || {}).map(([status, count]) => (
              <div key={status} className="flex items-center justify-between">
                <span className="text-sm text-gray-600">{statusLabels[status] || status}</span>
                <span className="text-sm font-medium text-gray-900">{count as number}</span>
              </div>
            ))}
          </div>
        </div>

        {/* By Temperature */}
        <div className="card p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Leads por Temperatura</h3>
          <div className="space-y-3">
            {Object.entries(stats?.leadsByTemperature || {}).map(([temp, count]) => (
              <div key={temp} className="flex items-center justify-between">
                <span className={`badge ${temperatureLabels[temp]?.color}`}>
                  {temperatureLabels[temp]?.label || temp}
                </span>
                <span className="text-sm font-medium text-gray-900">{count as number}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
