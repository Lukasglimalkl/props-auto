import axios, { AxiosInstance } from 'axios';
import { config } from '../config/index.js';

interface EvolutionInstance {
  instanceName: string;
  state: string;
  qrcode?: string;
}

interface SendMessageResponse {
  key: {
    remoteJid: string;
    fromMe: boolean;
    id: string;
  };
  status: string;
}

class EvolutionService {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: config.evolution.apiUrl,
      headers: {
        'apikey': config.evolution.apiKey,
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });
  }

  // Instance Management
  async createInstance(instanceName: string): Promise<EvolutionInstance> {
    try {
      const response = await this.client.post('/instance/create', {
        instanceName,
        qrcode: true,
        integration: 'WHATSAPP-BAILEYS',
      });

      return response.data;
    } catch (error) {
      console.error('[Evolution] Create instance error:', error);
      throw error;
    }
  }

  async getInstanceStatus(instanceName: string): Promise<EvolutionInstance> {
    try {
      const response = await this.client.get(`/instance/connectionState/${instanceName}`);
      return response.data;
    } catch (error) {
      console.error('[Evolution] Get instance status error:', error);
      throw error;
    }
  }

  async getQRCode(instanceName: string): Promise<string | null> {
    try {
      const response = await this.client.get(`/instance/connect/${instanceName}`);
      return response.data?.qrcode?.base64 || null;
    } catch (error) {
      console.error('[Evolution] Get QR code error:', error);
      throw error;
    }
  }

  async disconnectInstance(instanceName: string): Promise<void> {
    try {
      await this.client.delete(`/instance/logout/${instanceName}`);
    } catch (error) {
      console.error('[Evolution] Disconnect instance error:', error);
      throw error;
    }
  }

  async deleteInstance(instanceName: string): Promise<void> {
    try {
      await this.client.delete(`/instance/delete/${instanceName}`);
    } catch (error) {
      console.error('[Evolution] Delete instance error:', error);
      throw error;
    }
  }

  // Messaging
  async sendTextMessage(
    instanceName: string,
    phoneNumber: string,
    message: string
  ): Promise<SendMessageResponse> {
    try {
      // Format phone number for WhatsApp (remove any non-numeric characters)
      const formattedNumber = phoneNumber.replace(/\D/g, '');

      const response = await this.client.post(`/message/sendText/${instanceName}`, {
        number: formattedNumber,
        text: message,
      });

      console.log(`[Evolution] Message sent to ${formattedNumber}`);
      return response.data;
    } catch (error) {
      console.error('[Evolution] Send message error:', error);
      throw error;
    }
  }

  async sendMediaMessage(
    instanceName: string,
    phoneNumber: string,
    mediaUrl: string,
    mediaType: 'image' | 'video' | 'audio' | 'document',
    caption?: string
  ): Promise<SendMessageResponse> {
    try {
      const formattedNumber = phoneNumber.replace(/\D/g, '');

      const response = await this.client.post(`/message/sendMedia/${instanceName}`, {
        number: formattedNumber,
        mediatype: mediaType,
        media: mediaUrl,
        caption,
      });

      return response.data;
    } catch (error) {
      console.error('[Evolution] Send media error:', error);
      throw error;
    }
  }

  async markAsRead(
    instanceName: string,
    remoteJid: string,
    messageId: string
  ): Promise<void> {
    try {
      await this.client.post(`/chat/markMessageAsRead/${instanceName}`, {
        readMessages: [
          {
            remoteJid,
            id: messageId,
          },
        ],
      });
    } catch (error) {
      console.error('[Evolution] Mark as read error:', error);
      // Non-critical error, don't throw
    }
  }

  // Webhook Configuration
  async setWebhook(
    instanceName: string,
    webhookUrl: string,
    events: string[] = ['MESSAGES_UPSERT', 'MESSAGES_UPDATE', 'CONNECTION_UPDATE']
  ): Promise<void> {
    try {
      await this.client.post(`/webhook/set/${instanceName}`, {
        url: webhookUrl,
        webhook_by_events: true,
        events,
      });

      console.log(`[Evolution] Webhook set for ${instanceName}: ${webhookUrl}`);
    } catch (error) {
      console.error('[Evolution] Set webhook error:', error);
      throw error;
    }
  }

  // Contact Verification
  async checkNumberExists(
    instanceName: string,
    phoneNumber: string
  ): Promise<boolean> {
    try {
      const formattedNumber = phoneNumber.replace(/\D/g, '');

      const response = await this.client.post(`/chat/whatsappNumbers/${instanceName}`, {
        numbers: [formattedNumber],
      });

      const result = response.data?.[0];
      return result?.exists === true;
    } catch (error) {
      console.error('[Evolution] Check number error:', error);
      return false;
    }
  }

  async getProfilePicture(
    instanceName: string,
    phoneNumber: string
  ): Promise<string | null> {
    try {
      const formattedNumber = phoneNumber.replace(/\D/g, '');

      const response = await this.client.post(`/chat/fetchProfilePictureUrl/${instanceName}`, {
        number: formattedNumber,
      });

      return response.data?.profilePictureUrl || null;
    } catch (error) {
      console.error('[Evolution] Get profile picture error:', error);
      return null;
    }
  }

  // Chat History
  async getChatMessages(
    instanceName: string,
    remoteJid: string,
    limit: number = 50
  ): Promise<unknown[]> {
    try {
      const response = await this.client.post(`/chat/findMessages/${instanceName}`, {
        where: {
          key: {
            remoteJid,
          },
        },
        limit,
      });

      return response.data || [];
    } catch (error) {
      console.error('[Evolution] Get chat messages error:', error);
      return [];
    }
  }
}

export const evolutionService = new EvolutionService();
