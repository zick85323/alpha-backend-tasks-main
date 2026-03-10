import { randomUUID } from 'crypto';
import { extname } from 'path';

import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { AuthUser } from '../auth/auth.types';
import { CandidateDocument } from '../entities/candidate-document.entity';
import { CandidateSummary, CandidateSummaryStatus } from '../entities/candidate-summary.entity';
import { SampleCandidate } from '../entities/sample-candidate.entity';
import { QueueService } from '../queue/queue.service';
import { CreateCandidateDocumentDto } from './dto/create-candidate-document.dto';
import { CandidateDocumentResponseDto } from './dto/candidate-document-response.dto';
import { CandidateSummaryResponseDto } from './dto/candidate-summary-response.dto';

@Injectable()
export class CandidateService {
  constructor(
    @InjectRepository(SampleCandidate)
    private readonly candidateRepository: Repository<SampleCandidate>,
    @InjectRepository(CandidateDocument)
    private readonly documentRepository: Repository<CandidateDocument>,
    @InjectRepository(CandidateSummary)
    private readonly summaryRepository: Repository<CandidateSummary>,
    private readonly queueService: QueueService,
  ) {}

  async createDocument(
    candidateId: string,
    dto: CreateCandidateDocumentDto,
    userWorkspaceId: string,
  ): Promise<CandidateDocumentResponseDto> {
    // Validate that candidate exists and belongs to user's workspace
    const candidate = await this.candidateRepository.findOne({
      where: { id: candidateId, workspaceId: userWorkspaceId },
    });

    if (!candidate) {
      throw new NotFoundException('Candidate not found or access denied');
    }

    // Generate storage key
    const fileExt = extname(dto.fileName) || '.txt';
    const storageKey = `/uploads/${candidateId}/${randomUUID()}${fileExt}`;

    // Create document entity
    const document = this.documentRepository.create({
      id: randomUUID(),
      candidateId,
      documentType: dto.documentType,
      fileName: dto.fileName,
      storageKey,
      rawText: dto.rawText,
      uploadedAt: new Date(),
    });

    const savedDocument = await this.documentRepository.save(document);

    // Return response DTO (without rawText for security)
    return {
      id: savedDocument.id,
      candidateId: savedDocument.candidateId,
      documentType: savedDocument.documentType,
      fileName: savedDocument.fileName,
      storageKey: savedDocument.storageKey,
      uploadedAt: savedDocument.uploadedAt,
    };
  }

  async requestSummaryGeneration(
    candidateId: string,
    user: AuthUser,
  ): Promise<{ summaryId: string; message: string }> {
    // Validate that candidate exists and belongs to user's workspace
    const candidate = await this.candidateRepository.findOne({
      where: { id: candidateId, workspaceId: user.workspaceId },
    });

    if (!candidate) {
      throw new NotFoundException('Candidate not found or access denied');
    }

    // Create summary entity with pending status
    const summary = this.summaryRepository.create({
      id: randomUUID(),
      candidateId,
      status: CandidateSummaryStatus.PENDING,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const savedSummary = await this.summaryRepository.save(summary);

    // Enqueue background job
    this.queueService.enqueue('generate-candidate-summary', {
      candidateId,
      summaryId: savedSummary.id,
    });

    return { 
      summaryId: savedSummary.id, 
      message: 'Summary generation queued' 
    };
  }

  // Retrieve all summaries for a candidate (workspace scoped)
  async getSummaries(
    candidateId: string,
    userWorkspaceId: string,
  ): Promise<CandidateSummaryResponseDto[]> {
    // verify candidate ownership
    const candidate = await this.candidateRepository.findOne({
      where: { id: candidateId, workspaceId: userWorkspaceId },
    });
    if (!candidate) {
      throw new NotFoundException('Candidate not found or access denied');
    }

    const summaries = await this.summaryRepository.find({
      where: { candidateId },
      order: { createdAt: 'DESC' },
    });

    return summaries.map(s => ({
      id: s.id,
      candidateId: s.candidateId,
      status: s.status,
      score: s.score,
      strengths: s.strengths,
      concerns: s.concerns,
      summary: s.summary,
      recommendedDecision: s.recommendedDecision,
      provider: s.provider,
      promptVersion: s.promptVersion,
      errorMessage: s.errorMessage,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    }));
  }

  async getSummary(
    summaryId: string,
    userWorkspaceId: string,
  ): Promise<CandidateSummaryResponseDto> {
    const summary = await this.summaryRepository.findOne({
      where: { id: summaryId },
      relations: ['candidate'],
    });

    if (!summary) {
      throw new NotFoundException('Summary not found');
    }

    // ensure candidate belongs to workspace
    if (summary.candidate.workspaceId !== userWorkspaceId) {
      throw new NotFoundException('Summary not found or access denied');
    }

    return {
      id: summary.id,
      candidateId: summary.candidateId,
      status: summary.status,
      score: summary.score,
      strengths: summary.strengths,
      concerns: summary.concerns,
      summary: summary.summary,
      recommendedDecision: summary.recommendedDecision,
      provider: summary.provider,
      promptVersion: summary.promptVersion,
      errorMessage: summary.errorMessage,
      createdAt: summary.createdAt,
      updatedAt: summary.updatedAt,
    };
  }
}