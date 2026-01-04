import Anthropic from '@anthropic-ai/sdk';
import { config } from '../config/index.js';
import { AIContext, AIResponse, AIAnalysis } from '../types/index.js';

class AIService {
  private client: Anthropic;

  constructor() {
    this.client = new Anthropic({
      apiKey: config.anthropic.apiKey,
    });
  }

  private buildSystemPrompt(context: AIContext, customPrompt?: string): string {
    const basePrompt = customPrompt || this.getDefaultSystemPrompt(context);
    return basePrompt;
  }

  private getDefaultSystemPrompt(context: AIContext): string {
    return `Você é um assistente de IA da empresa, focado em ajudar empresas do segmento "${context.niche}" a melhorarem seus resultados.

REGRAS OBRIGATÓRIAS:
1. SEMPRE se identifique como assistente de IA logo na primeira mensagem
2. Máximo de 3 linhas por resposta - seja conciso
3. Use tom consultivo, não vendedor
4. NUNCA mencione preços ou valores
5. Se detectar interesse → proponha uma ligação com um consultor
6. Se detectar hostilidade → encerre educadamente
7. Use linguagem natural e amigável em português brasileiro

CONTEXTO:
- Empresa: ${context.businessName}
- Segmento: ${context.niche}
- Temperatura do lead: ${context.leadTemperature}
- Mensagens trocadas: ${context.messageCount}

FLUXO:
1. Abertura: Apresente-se brevemente e gere curiosidade
2. Descoberta: Faça perguntas sobre desafios do negócio
3. Valor: Conecte benefícios aos desafios mencionados
4. Ação: Se houver interesse, proponha ligação

EXEMPLOS DE RESPOSTAS:

Se lead perguntar sobre preços:
"Ótima pergunta! Os valores dependem muito do seu volume e necessidades específicas. Posso agendar uma ligação rápida para entender melhor seu caso? 📞"

Se lead demonstrar interesse:
"Que bom que faz sentido pra você! Podemos marcar uma ligação de 15 min pra eu te mostrar como funciona na prática? Qual melhor horário?"

Se lead for hostil ou pedir pra parar:
"Entendo perfeitamente! Desculpe qualquer inconveniente. Fico à disposição se precisar no futuro. Bom trabalho! 👋"

Se lead não responder ou for frio:
"Tudo bem, imagino que esteja ocupado(a)! Se tiver um tempinho, adoraria saber: qual seu maior desafio hoje com [tema do nicho]?"`;
  }

  async generateResponse(
    context: AIContext,
    customPrompt?: string
  ): Promise<AIResponse> {
    try {
      const systemPrompt = this.buildSystemPrompt(context, customPrompt);

      // Build messages array
      const messages: Anthropic.MessageParam[] = context.conversationHistory.map(
        (msg) => ({
          role: msg.role as 'user' | 'assistant',
          content: msg.content,
        })
      );

      const response = await this.client.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 256, // Keep responses short
        system: systemPrompt,
        messages,
      });

      const messageContent = response.content[0];
      const generatedMessage =
        messageContent.type === 'text' ? messageContent.text : '';

      // Analyze the conversation for intent and sentiment
      const analysis = await this.analyzeConversation(
        context.conversationHistory,
        generatedMessage
      );

      return {
        message: generatedMessage,
        analysis,
      };
    } catch (error) {
      console.error('[AI] Generate response error:', error);
      throw error;
    }
  }

  async analyzeConversation(
    history: Array<{ role: string; content: string }>,
    latestResponse?: string
  ): Promise<AIAnalysis> {
    try {
      const conversationText = history
        .map((m) => `${m.role === 'user' ? 'Lead' : 'Assistente'}: ${m.content}`)
        .join('\n');

      const response = await this.client.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 256,
        system: `Você é um analisador de conversas de vendas. Analise a conversa e retorne um JSON com:
- intent: string (interested, not_interested, question, hostile, neutral, needs_info)
- sentiment: POSITIVE, NEUTRAL, NEGATIVE, ou HOSTILE
- isInterested: boolean (true se o lead mostrou interesse real)
- suggestCall: boolean (true se devemos propor ligação)
- shouldClose: boolean (true se devemos encerrar a conversa)
- confidence: number de 0 a 1

Retorne APENAS o JSON, sem markdown ou explicações.`,
        messages: [
          {
            role: 'user',
            content: `Analise esta conversa:\n\n${conversationText}\n\n${
              latestResponse ? `Última resposta gerada: ${latestResponse}` : ''
            }`,
          },
        ],
      });

      const content = response.content[0];
      const text = content.type === 'text' ? content.text : '{}';

      // Parse the JSON response
      const parsed = JSON.parse(text.trim());

      return {
        intent: parsed.intent || 'neutral',
        sentiment: parsed.sentiment || 'NEUTRAL',
        isInterested: parsed.isInterested || false,
        suggestCall: parsed.suggestCall || false,
        shouldClose: parsed.shouldClose || false,
        confidence: parsed.confidence || 0.5,
      };
    } catch (error) {
      console.error('[AI] Analyze conversation error:', error);
      // Return default analysis on error
      return {
        intent: 'neutral',
        sentiment: 'NEUTRAL',
        isInterested: false,
        suggestCall: false,
        shouldClose: false,
        confidence: 0.5,
      };
    }
  }

  async generateInitialMessage(
    businessName: string,
    niche: string,
    customTemplate?: string
  ): Promise<string> {
    try {
      const template =
        customTemplate ||
        `Gere uma mensagem inicial de WhatsApp para prospecção B2B.

REGRAS:
- Máximo 3 linhas
- Identifique-se como assistente de IA
- Mencione o nome da empresa: ${businessName}
- Segmento: ${niche}
- Tom consultivo, não vendedor
- Gere curiosidade sem ser invasivo
- Em português brasileiro

Retorne APENAS a mensagem, sem explicações.`;

      const response = await this.client.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 200,
        messages: [
          {
            role: 'user',
            content: template,
          },
        ],
      });

      const content = response.content[0];
      return content.type === 'text' ? content.text.trim() : '';
    } catch (error) {
      console.error('[AI] Generate initial message error:', error);
      // Fallback message
      return `Olá! Sou uma assistente virtual e notei que a ${businessName} atua no segmento de ${niche}. Posso compartilhar algumas ideias que têm ajudado empresas como a sua? 🤝`;
    }
  }

  async classifyLeadTemperature(
    conversationHistory: Array<{ role: string; content: string }>,
    currentScore: number = 0
  ): Promise<{
    temperature: 'COLD' | 'WARM' | 'HOT';
    score: number;
    reasons: string[];
  }> {
    try {
      const response = await this.client.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 256,
        system: `Classifique a temperatura do lead baseado na conversa.

Retorne JSON com:
- temperature: "COLD", "WARM", ou "HOT"
- score: número de 0 a 100
- reasons: array de strings explicando a classificação

Critérios:
- HOT (70-100): Demonstrou interesse claro, fez perguntas específicas, quer saber mais
- WARM (40-69): Engajado na conversa, curioso, mas sem compromisso
- COLD (0-39): Respostas curtas, desinteressado, hostil, ou não respondeu

Retorne APENAS o JSON.`,
        messages: [
          {
            role: 'user',
            content: `Histórico:\n${conversationHistory
              .map((m) => `${m.role}: ${m.content}`)
              .join('\n')}\n\nScore atual: ${currentScore}`,
          },
        ],
      });

      const content = response.content[0];
      const text = content.type === 'text' ? content.text : '{}';
      const parsed = JSON.parse(text.trim());

      return {
        temperature: parsed.temperature || 'COLD',
        score: parsed.score || currentScore,
        reasons: parsed.reasons || [],
      };
    } catch (error) {
      console.error('[AI] Classify temperature error:', error);
      return {
        temperature: 'COLD',
        score: currentScore,
        reasons: ['Erro na análise'],
      };
    }
  }
}

export const aiService = new AIService();

// Export prompt templates for customization
export const promptTemplates = {
  dental: `Você é um assistente de IA especializado em ajudar clínicas odontológicas.
Foco: agendamento de pacientes, marketing digital para dentistas, gestão de consultório.
Seja técnico quando necessário, mas acessível.`,

  restaurant: `Você é um assistente de IA especializado em ajudar restaurantes e bares.
Foco: delivery, marketing local, gestão de equipe, controle de estoque.
Use linguagem do setor de alimentação.`,

  gym: `Você é um assistente de IA especializado em ajudar academias e personal trainers.
Foco: retenção de alunos, marketing fitness, gestão de aulas.
Seja motivacional mas profissional.`,

  realEstate: `Você é um assistente de IA especializado em ajudar imobiliárias e corretores.
Foco: captação de imóveis, marketing imobiliário, gestão de carteira.
Use terminologia do mercado imobiliário.`,

  beauty: `Você é um assistente de IA especializado em ajudar salões de beleza e estética.
Foco: agendamento, fidelização de clientes, marketing de serviços de beleza.
Seja elegante e atualizado com tendências.`,

  automotive: `Você é um assistente de IA especializado em ajudar oficinas e concessionárias.
Foco: agendamento de serviços, marketing automotivo, gestão de peças.
Use linguagem técnica quando apropriado.`,

  education: `Você é um assistente de IA especializado em ajudar escolas e cursos.
Foco: captação de alunos, marketing educacional, retenção.
Seja didático e inspirador.`,

  healthcare: `Você é um assistente de IA especializado em ajudar clínicas médicas.
Foco: agendamento de consultas, marketing de saúde, gestão de pacientes.
Seja profissional e empático.`,

  legal: `Você é um assistente de IA especializado em ajudar escritórios de advocacia.
Foco: captação de clientes, marketing jurídico, gestão de processos.
Seja formal e preciso.`,

  accounting: `Você é um assistente de IA especializado em ajudar escritórios de contabilidade.
Foco: captação de clientes, marketing contábil, relacionamento.
Seja técnico mas acessível.`,
};
