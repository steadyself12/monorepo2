import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SosService {
  constructor(private prisma: PrismaService) {}

  async createEpisode(userId: string, startedAt: string) {
    const episode = await this.prisma.episode.create({
      data: {
        userId,
        startedAt: new Date(startedAt),
      },
    });
    return { id: episode.id };
  }

  async endEpisode(id: string, userId: string, endedAt: string, peakIntensity?: number, notes?: string, triggerTags?: string[]) {
    const episode = await this.prisma.episode.findFirst({
      where: { id, userId },
    });

    if (!episode) {
      throw new NotFoundException('Episode not found');
    }

    await this.prisma.episode.update({
      where: { id },
      data: {
        endedAt: new Date(endedAt),
        peakIntensity,
        notes,
        triggerTags: triggerTags || [],
      },
    });

    return { success: true };
  }

  async getEpisodes(userId: string, since?: string) {
    const where: any = { userId };
    if (since) {
      where.startedAt = { gte: new Date(since) };
    }

    const episodes = await this.prisma.episode.findMany({
      where,
      orderBy: { startedAt: 'desc' },
    });

    return episodes.map(episode => ({
      id: episode.id,
      userId: episode.userId,
      startedAt: episode.startedAt.toISOString(),
      endedAt: episode.endedAt?.toISOString() || null,
      peakIntensity: episode.peakIntensity,
      triggerTags: episode.triggerTags,
      notes: episode.notes,
    }));
  }
}
